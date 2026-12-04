import { timestampFromDate } from '@bufbuild/protobuf/wkt'
import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { isoSaat, isoTarih } from '@/govde/ortak/bicim'
import { KurTanimi, muhtelifDovizUygula } from './kur-tanimi'
import { belgeOdemeleri, nakitDisiFazla, paraUstu, tahsilatKalan } from './odeme'
import { dovizliTutarIndirimiMesaji, SatisSepeti } from './satis-sepeti'
import { belgeTuru, dovizliMuhtelifNotu, IADE_TURU, SATIS_TURU, satirKimligi, satisFaturasiKur } from './satis-faturasi'
import { kampanyaAdayi } from './sepet-kampanyasi'
import { kirilimCoz, yuvarla } from './sepet-hesap'
import { sepetJsonOku, sepetJsonYaz } from './sepet-json'
import {
  fisAlicisiKur,
  IndirimKaynak,
  IndirimTip,
  odemeKur,
  OdemeYontemi,
  PosIptalTuru,
  satirKur,
  sepetKur,
  seceneklerKur,
  type OdemeSatiri,
  type SepetSatiri,
} from './tipler'
import { webSepetDegeri, webSepetOku } from './web-sepet-json'
import { jsonOku, jsonYaz } from './json-sayi'

const p = (v: string | number) => Para.oku(String(v))
const m = (x: Para | string | undefined) => (typeof x === 'string' ? p(x).metin() : x?.metin())

const kalem = (fiyat: string | number, miktar: string | number = 1, kdv = 20, g: Partial<SepetSatiri> = {}): SepetSatiri =>
  satirKur({ urunUid: 'u1', ad: 'test', fiyat: p(fiyat), miktar: p(miktar), kdvOrani: kdv, ...g })
const odeme = (y: OdemeYontemi, tutar: string | number, hesapUid = 'h5'): OdemeSatiri => odemeKur({ yontem: y, tutar: p(tutar), hesapUid, aciklama: 'h-1' })
const S = seceneklerKur({ musteriUid: 'c1' })
const kurlar = (satis: string) =>
  new KurTanimi([
    { kod: 'TL', kurKodu: 1, alis: '', satis: '', secili: true },
    { kod: 'USD', kurKodu: 2, alis: '', satis, secili: true },
    { kod: 'EUR', kurKodu: 3, alis: '', satis: '45.12345678', secili: true },
  ])
const muhtelif = (fiyat: string | number, doviz: string | null, k: KurTanimi, miktar: string | number = 1) =>
  muhtelifDovizUygula(satirKur({ ad: 'Muhtelif Ürün', fiyat: p(fiyat), miktar: p(miktar), kdvOrani: 20, kdvDepartmani: 'd1' }), doviz, k)

describe('satış faturası girdisi', () => {
  it('TL satırın kur damgası birdir', () => {
    const g = satisFaturasiKur(sepetKur({ satirlar: [kalem(120)] }), [odeme(OdemeYontemi.Nakit, 120)], S, 'kur-secim')
    expect(g.lines).toHaveLength(1)
    expect([g.lines[0].curCode, g.lines[0].exchRate]).toEqual([1, '1'])
  })

  it('artık kaybolmaz: yüzde ve tutar fiş indiriminde toplam ekranla tutar', () => {
    const k = kirilimCoz(sepetKur({ satirlar: [kalem('33.33'), kalem('33.33'), kalem('33.34')], indirimTip: IndirimTip.Yuzde, indirimDeger: p(10) }))
    expect(m(Para.topla(k.satirlar.map((x) => x.kdvDahil)))).toBe('90')
    expect(m(k.toplamIndirim)).toBe('10')
    const t = kirilimCoz(sepetKur({ satirlar: Array.from({ length: 7 }, () => kalem('12.35')), indirimTip: IndirimTip.Tutar, indirimDeger: p(9) }))
    expect(m(t.toplamKdvDahil)).toBe('77.45')
    expect(m(t.toplamIndirim)).toBe('9')
  })

  it('her satırda brüt − indirim = dahil ve matrah + KDV = dahil', () => {
    const k = kirilimCoz(
      sepetKur({ satirlar: [kalem('9.99', 3, 20), kalem('7.77', 1, 10), kalem('1.35', 2, 1), kalem('4.5', '0.333', 20)], indirimTip: IndirimTip.Yuzde, indirimDeger: p(7) }),
    )
    for (const r of k.satirlar) {
      expect(m(r.kdvDahil)).toBe(m(yuvarla(r.brut.cikar(r.indirim))))
      expect(m(r.kdvDahil)).toBe(m(yuvarla(r.matrah.topla(r.kdv))))
      expect(r.indirim.negatifMi()).toBe(false)
    }
  })

  it('satır indirimi varken fiş indirimi indirimli nete dağıtılır; brüt toplamlar iskonto öncesidir', () => {
    const k = kirilimCoz(sepetKur({ satirlar: [kalem(100, 1, 20, { indirimTip: IndirimTip.Yuzde, indirimDeger: p(50) }), kalem(100)], indirimTip: IndirimTip.Yuzde, indirimDeger: p(10) }))
    expect(m(k.satirlar[0].indirim)).toBe('55')
    expect(m(k.satirlar[1].indirim)).toBe('10')
    expect(m(k.satirlar[0].kdvDahil.topla(k.satirlar[1].kdvDahil))).toBe('135')
    const b = kirilimCoz(sepetKur({ satirlar: [kalem(120, 1, 20), kalem(110, 1, 10)], indirimTip: IndirimTip.Tutar, indirimDeger: p(30) }))
    expect([m(b.brutToplam), m(b.brutMatrah), m(b.toplamIndirim), m(b.toplamKdvDahil)]).toEqual(['230', '200', '30', '200'])
  })

  it('KDV dahil fiyattan matrahı geriye hesaplar; tür servis seçimindedir', () => {
    const f = satisFaturasiKur(sepetKur({ satirlar: [kalem(120)] }), [odeme(OdemeYontemi.Nakit, 120)], S, 'uid-1')
    expect([m(f.taxExcAmount), m(f.taxAmount), m(f.taxIncAmount)]).toEqual(['100', '20', '120'])
    expect(f.vatIncluded).toBe(true)
    expect([m(f.lines[0].taxExclAmount), m(f.lines[0].price), m(f.lines[0].vatIncPrice)]).toEqual(['100', '100', '120'])
    expect([f.clientUid, f.partnerUid]).toEqual(['uid-1', 'c1'])
    expect([belgeTuru(false), belgeTuru(true)]).toEqual([SATIS_TURU, IADE_TURU])
    expect([SATIS_TURU, IADE_TURU]).toEqual([1021, 1117])
  })

  it('iade bağı yalnız aynı caride yazılır', () => {
    const bagli = kalem(50, 1, 20, { kaynakSatirUid: 'k1', kaynakCariUid: 'c1' })
    expect(satisFaturasiKur(sepetKur({ iade: true, satirlar: [bagli] }), [], S, 'u').lines[0].srcInvoiceLineUid).toBe('k1')
    expect(satisFaturasiKur(sepetKur({ iade: true, satirlar: [{ ...bagli, kaynakCariUid: 'c9' }] }), [], S, 'u').lines[0].srcInvoiceLineUid).toBe('')
  })

  it('fiş indirimini satırlara oransal dağıtır; matrah + KDV kuruş kaydırmaz', () => {
    const f = satisFaturasiKur(sepetKur({ satirlar: [kalem(100), kalem(200)], indirimTip: IndirimTip.Yuzde, indirimDeger: p(10) }), [], S, 'u')
    expect([m(f.lines[0].discountAmount), m(f.lines[1].discountAmount), m(f.discountAmount), m(f.taxIncAmount), m(f.docAmount)]).toEqual(['8.33', '16.67', '25', '270', '270'])
    const g = satisFaturasiKur(sepetKur({ satirlar: [kalem('9.99', 3, 20), kalem('7.77', 1, 10), kalem('1.35', 2, 1)], indirimTip: IndirimTip.Tutar, indirimDeger: p(5) }), [], S, 'u')
    expect(p(g.taxExcAmount).topla(p(g.taxAmount)).cikar(p(g.taxIncAmount)).mutlak().kucuk(p('0.01'))).toBe(true)
    expect(Para.topla(g.lines.map((l) => p(l.taxInclAmount))).cikar(p(g.taxIncAmount)).mutlak().kucuk(p('0.01'))).toBe(true)
  })

  it('veresiye ödeme listesine girmez; hesapsız ödeme elenir; havale 3, kart 2', () => {
    const f = satisFaturasiKur(sepetKur({ satirlar: [kalem(100)] }), [odeme(OdemeYontemi.Veresiye, 60), odeme(OdemeYontemi.Nakit, 40)], S, 'u')
    expect(f.payments).toHaveLength(1)
    expect([f.payments[0].method, m(f.payments[0].amount), m(f.payments[0].amountLocal)]).toEqual([1, '40', '40'])
    const g = satisFaturasiKur(
      sepetKur({ satirlar: [kalem(100)] }),
      [odeme(OdemeYontemi.Kart, 100, ''), odeme(OdemeYontemi.Kart, 30, 'h6'), odeme(OdemeYontemi.Havale, 70, 'h7')],
      S,
      'u',
    )
    expect(g.payments.map((x) => x.method)).toEqual([2, 3])
    expect(g.payments.map((x) => x.payAccountUid)).toEqual(['h6', 'h7'])
  })

  it('vardiya ve kanal damgası yalnız seçenekte varsa gider', () => {
    const sepet = sepetKur({ satirlar: [kalem(10)] })
    const d = satisFaturasiKur(sepet, [], seceneklerKur({ musteriUid: 'c1', posOturumUid: 'v7', kanalUid: 'k3' }), 'u1')
    expect([d.posSessionUid, d.salesChannelUid]).toEqual(['v7', 'k3'])
    const y = satisFaturasiKur(sepet, [], S, 'u2')
    expect([y.posSessionUid, y.salesChannelUid]).toEqual(['', ''])
  })

  it('kesim anı seçeneklerden gelir; tarih ve saat yereldir', () => {
    const an = new Date('2026-09-10T21:15:03+03:00')
    const f = satisFaturasiKur(sepetKur({ satirlar: [kalem(10)] }), [], seceneklerKur({ musteriUid: 'c1', kesimAni: an.toISOString() }), 'u')
    expect(f.issueDate).toBe(isoTarih(an))
    expect(f.dueDate).toBe(f.issueDate)
    expect(f.issueTime).toBe(isoSaat(an))
  })

  it('satır iptalleri posVoids olarak taşınır; tutar ve miktar metindir', () => {
    const an = new Date(Date.UTC(2026, 7, 26))
    const sepet = sepetKur({
      satirlar: [kalem(120)],
      posIptalleri: [
        { ad: 'deneme', tur: PosIptalTuru.Silindi, miktar: p(1), tutar: p(12), an: an.toISOString(), clientUid: '' },
        { ad: 'çay', tur: PosIptalTuru.Azaltildi, miktar: p(2), tutar: p(10), an: new Date(an.getTime() + 60000).toISOString(), clientUid: '' },
      ],
    })
    const f = satisFaturasiKur(sepet, [odeme(OdemeYontemi.Nakit, 120)], S, 'u')
    expect(f.posVoids.map((v) => v.kind)).toEqual(['removed', 'reduced'])
    expect(f.posVoids[0].amount).toBe('12.00')
    expect(f.posVoids[1].quantity).toBe('2')
    expect(f.posVoids[0].occurredAt).toEqual(timestampFromDate(an))
    expect(satisFaturasiKur(sepetKur({ satirlar: [kalem(120)] }), [], S, 'u').posVoids).toHaveLength(0)
  })

  it('lot ve SKT satır notuna, kampanya ve kupon başlığa yazılır; iadede kampanya yok', () => {
    const sepet = sepetKur({ satirlar: [kalem(10, 1, 20, { lotNo: 'L-7', skt: '2027-03-31' })], kuponKod: 'K1', promosyon: { uid: 'p-1', ad: 'Kampanya', indirim: p(5) } })
    const f = satisFaturasiKur(sepet, [], S, 'u')
    expect(f.lines[0].lineNote).toBe('Lot: L-7 · SKT: 2027-03-31')
    expect([f.promotionUid, f.couponCode]).toEqual(['p-1', 'K1'])
    const iade = satisFaturasiKur({ ...sepet, iade: true }, [], S, 'iade')
    expect([iade.promotionUid, iade.couponCode]).toEqual(['', ''])
  })

  it('fiş bilgileri alıcıyı ve açıklamayı belgeye yazar, cariyi değiştirmez', () => {
    const sepet = sepetKur({ satirlar: [kalem(120)] })
    const s = { ...S, musteriAd: 'Perakende Müşteri', alici: fisAlicisiKur({ ad: ' Ayşe Yılmaz ', vergiNo: '12345678901', telefon: '0555 000 00 00', adres: 'Moda Cd. 1' }), aciklama: ' hediye paketi ' }
    const f = satisFaturasiKur(sepet, [odeme(OdemeYontemi.Nakit, 120)], s, 'uid-1')
    expect([f.partnerUid, f.partnerName]).toEqual(['c1', 'Ayşe Yılmaz'])
    expect([f.taxNumber, f.phone, f.invoiceAddress, f.docNote, f.email, f.compName]).toEqual(['12345678901', '0555 000 00 00', 'Moda Cd. 1', 'hediye paketi', '', ''])
    const sade = satisFaturasiKur(sepet, [odeme(OdemeYontemi.Nakit, 120)], { ...S, musteriAd: 'Perakende Müşteri' }, 'uid-2')
    expect([sade.partnerName, sade.taxNumber, sade.docNote, sade.personnelUid]).toEqual(['Perakende Müşteri', '', '', undefined])
    expect(satisFaturasiKur(sepet, [], { ...S, personelUid: 'p7' }, 'uid-3').personnelUid).toBe('p7')
  })

  it('satır personeli: fiş personeli seçiliyse ezilir, değilse satırın kendisi, hiçbiri yoksa alan yok', () => {
    const a = kalem(100, 1, 20, { kimlik: 'a', personelUid: 'p-1' })
    const b = kalem(100, 1, 20, { kimlik: 'b', personelUid: 'p-2', personelAd: 'Eski askı' })
    const c = kalem(100, 1, 20, { kimlik: 'c' })
    const sepet = sepetKur({ satirlar: [a, b, c] })
    const od = [odeme(OdemeYontemi.Nakit, 300)]
    expect(satisFaturasiKur(sepet, od, { ...S, personelUid: 'p7' }, 'uid-p1').lines.map((l) => l.personnelUid)).toEqual(['p7', 'p7', 'p7'])
    const kendi = satisFaturasiKur(sepet, od, S, 'uid-p2')
    expect(kendi.lines.map((l) => l.personnelUid)).toEqual(['p-1', 'p-2', undefined])
    expect(kendi.personnelUid).toBeUndefined()
  })

  it('modern beyan girdisi: hesap sürümü, kırılım, kayıtlar ve kararlı satır kimliği', () => {
    const satir = kalem(120, 1, 20, { kimlik: 'eski-opak-satır', indirimTip: IndirimTip.Yuzde, indirimDeger: p(10) })
    const sepet = sepetKur({ satirlar: [satir], indirimTip: IndirimTip.Tutar, indirimDeger: p(10) })
    const sec = { ...S, kesimAni: new Date(Date.UTC(2026, 9, 3, 9)).toISOString() }
    const anahtar = '30000000-0000-0000-0000-000000000001'
    const g = satisFaturasiKur(sepet, [odeme(OdemeYontemi.Nakit, 98)], sec, anahtar)
    expect(g.calcVersion).toBe(1)
    expect([m(g.taxExcTotalAmount), m(g.discountAmount), m(g.taxExcAmount), m(g.taxAmount), m(g.payableAmount)]).toEqual(['100', '18.33', '81.67', '16.33', '98'])
    expect(g.allowanceCharges).toHaveLength(1)
    expect(g.allowanceCharges[0].amount).toBe('10')
    expect(g.lines[0].allowanceCharges[0].percent).toBe('10')
    expect([g.lines[0].vatRate, g.lines[0].exchRate]).toEqual(['20', '1'])
    expect(g.lines[0].lineUid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
    expect(satisFaturasiKur(sepet, [odeme(OdemeYontemi.Nakit, 98)], sec, anahtar).lines[0].lineUid).toBe(g.lines[0].lineUid)
  })

  it('satır kimliği: GUID kimlik aynen, opak kimlik anahtar ve sırayla kararlı türetilir', () => {
    expect(satirKimligi('k', 'AABBCCDD-0000-0000-0000-000000000001', 1)).toBe('aabbccdd-0000-0000-0000-000000000001')
    const a = satirKimligi('30000000-0000-0000-0000-000000000001', 'x', 1)
    expect(a).toBe(satirKimligi('30000000-0000-0000-0000-000000000001', 'x', 1))
    expect(a).not.toBe(satirKimligi('30000000-0000-0000-0000-000000000001', 'x', 2))
  })

  it('sıfır KDV kodu açık beyan olmadan üretilmez; askı ve kurtarma beyanı korur', () => {
    const satir = kalem(10, 1, 0)
    expect(() => satisFaturasiKur(sepetKur({ satirlar: [satir] }), [], S, 'u')).toThrow('KDV sıfır olan satır için açık istisna kodu seçilmeli.')
    const sepet = sepetKur({ satirlar: [{ ...satir, kdvIstisnaKodu: '351' }] })
    const geri = sepetJsonOku(sepetJsonYaz(sepet))!
    expect(geri.satirlar[0].kdvIstisnaKodu).toBe('351')
    expect(webSepetOku(jsonOku(jsonYaz(webSepetDegeri(sepet, null))))!.satirlar[0].kdvIstisnaKodu).toBe('351')
    expect(satisFaturasiKur(geri, [], S, 'u').lines[0].exemptionCode).toBe('351')
  })
})

describe('muhtelif dövizli satır (G59/10)', () => {
  it('TL belgeye gider, beyan notta görünür, askı ve kurtarmada yaşar', () => {
    const k = kurlar('41.6234')
    const satir = muhtelif(10, 'usd', k, 2)
    expect([satir.dovizKodu, m(satir.dovizFiyati), m(satir.kur), m(satir.fiyat)]).toEqual(['USD', '10', '41.6234', '416.23'])
    expect(muhtelif(10, 'TL', k).dovizKodu).toBeUndefined()
    expect(m(muhtelif(10, 'TL', k).fiyat)).toBe('10')
    const s = new SatisSepeti()
    const a = s.kalemEkle(satir)
    s.kalemEkle({ ...muhtelif('416.23', null, k), kimlik: crypto.randomUUID() })
    s.kalemEkle({ ...muhtelif(10, 'USD', k), kimlik: crypto.randomUUID() })
    expect([s.kalemler.length, m(a.miktar)]).toEqual([2, '3'])
    const g = satisFaturasiKur(s.goruntu(), [], seceneklerKur(), crypto.randomUUID())
    const l = g.lines[0]
    expect([l.curCode, l.exchRate, l.vatIncPrice, l.lineNote, g.curCode]).toEqual([1, '1', '416.23', '10,00 USD × 41,6234', 1])
    const web = webSepetOku(jsonOku(jsonYaz(webSepetDegeri(s.goruntu(), null))))!
    expect([web.satirlar[0].dovizKodu, web.satirlar[0].dovizParaKodu, m(web.satirlar[0].dovizFiyati), m(web.satirlar[0].kur)]).toEqual(['USD', 2, '10', '41.6234'])
    expect(sepetJsonOku(sepetJsonYaz(s.goruntu()))!.satirlar[0].dovizKodu).toBe('USD')
  })

  it('kuruş: 3 × 10 USD × 41,6234 → birim 416,23, satır 1.248,69', () => {
    const s = new SatisSepeti()
    s.kalemEkle(muhtelif(10, 'USD', kurlar('41.6234'), 3))
    expect(m(s.toplam)).toBe('1248.69')
    const g = satisFaturasiKur(s.goruntu(), [], seceneklerKur(), crypto.randomUUID())
    const l = g.lines[0]
    expect([l.curCode, l.exchRate, l.vatIncPrice, l.taxInclAmount, l.lineNote]).toEqual([1, '1', '416.23', '1248.69', '10,00 USD × 41,6234'])
    expect([g.payableAmount, g.exchRates.length, g.exchRates[0].curCode]).toEqual(['1248.69', 1, 1])
  })

  it('not biçimi', () => {
    const not = (fiyat: string, doviz: string, kur: string) =>
      dovizliMuhtelifNotu(satirKur({ ad: 'M', fiyat: p(1), miktar: p(1), kdvOrani: 20, dovizKodu: doviz, dovizParaKodu: 2, dovizFiyati: p(fiyat), kur: p(kur) }))
    expect(not('10', 'usd', '41.6234')).toBe('10,00 USD × 41,6234')
    expect(not('1234.5', 'EUR', '45.12345678')).toBe('1.234,50 EUR × 45,1235')
    expect(not('0.125', 'USD', '1')).toBe('0,13 USD × 1,0000')
    expect(dovizliMuhtelifNotu(satirKur({ ad: 'M', fiyat: p(5), miktar: p(1), kdvOrani: 20 }))).toBe('')
  })

  it('dövizli satırda tutar indirimi reddedilir, yüzde geçer; kampanyaya aday değildir', () => {
    const k = kurlar('40')
    const s = new SatisSepeti()
    const mu = s.kalemEkle(muhtelif(10, 'USD', k))
    expect(() => s.kalemIndirimi(mu.kimlik, IndirimTip.Tutar, p(5))).toThrow(dovizliTutarIndirimiMesaji('Muhtelif Ürün'))
    expect(mu.indirimTip).toBe(IndirimTip.Yok)
    s.kalemIndirimi(mu.kimlik, IndirimTip.Yuzde, p(10))
    expect(m(s.toplam)).toBe('360')
    const eski = sepetKur({ satirlar: [{ ...muhtelif(10, 'USD', k), indirimTip: IndirimTip.Tutar, indirimDeger: p(1) }] })
    expect(() => satisFaturasiKur(eski, [], seceneklerKur(), crypto.randomUUID())).toThrow(/tutar indirimi/)
    expect(kampanyaAdayi(muhtelif(10, 'USD', k))).toBe(false)
    expect(kampanyaAdayi(muhtelif(10, 'TL', k))).toBe(true)
  })
})

describe('tahsilat yardımcıları', () => {
  it('para üstü yalnız nakit fazlasındandır', () => {
    expect(m(paraUstu(p(80), [odeme(OdemeYontemi.Nakit, 100)]))).toBe('20')
    expect(m(paraUstu(p(80), [odeme(OdemeYontemi.Kart, 100)]))).toBe('0')
    expect(m(paraUstu(p(80), [odeme(OdemeYontemi.Kart, 70), odeme(OdemeYontemi.Nakit, 20)]))).toBe('10')
    expect(m(tahsilatKalan(p(80), [odeme(OdemeYontemi.Nakit, 50)]))).toBe('30')
    expect(m(tahsilatKalan(p(80), [odeme(OdemeYontemi.Nakit, 90)]))).toBe('0')
  })

  it('belge ödemeleri para üstünü nakitten düşer, kart fazlasını ayrı sayar', () => {
    expect(belgeOdemeleri(p(90), [odeme(OdemeYontemi.Nakit, 100)]).map((o) => m(o.tutar))).toEqual(['90'])
    expect(belgeOdemeleri(p(80), [odeme(OdemeYontemi.Kart, 70), odeme(OdemeYontemi.Nakit, 20)]).map((o) => m(o.tutar))).toEqual(['70', '10'])
    expect(belgeOdemeleri(p(35), [odeme(OdemeYontemi.Nakit, 40), odeme(OdemeYontemi.Nakit, 20)]).map((o) => m(o.tutar))).toEqual(['35', '0'])
    const tam = [odeme(OdemeYontemi.Nakit, 50)]
    expect(belgeOdemeleri(p(50), tam)[0]).toBe(tam[0])
    expect(m(nakitDisiFazla(p(80), [odeme(OdemeYontemi.Kart, 100)]))).toBe('20')
    expect(m(nakitDisiFazla(p(80), [odeme(OdemeYontemi.Kart, 70), odeme(OdemeYontemi.Nakit, 20)]))).toBe('0')
  })

  it('kampanya kaynaklı indirimli satır birleşir (birleşme kuralı kaynakla ayrılır)', () => {
    const s = new SatisSepeti()
    const a = s.kalemEkle(kalem(50, 1, 20, { indirimTip: IndirimTip.Tutar, indirimDeger: p(5), indirimKaynak: IndirimKaynak.Kampanya }))
    expect(s.kalemEkle(kalem(50))).toBe(a)
  })
})
