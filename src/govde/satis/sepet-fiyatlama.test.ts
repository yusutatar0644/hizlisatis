import { create } from '@bufbuild/protobuf'
import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { RpcHatasi } from '@/tel/api/connect'
import { Code } from '@connectrpc/connect'
import {
  PriceResolverPosBasketResolveResponseSchema,
  PriceResolverPosBasketResultSchema,
  type PriceResolverPosBasketResult,
} from '@/tel/rpc/ticari/v1/satispolitikalari/fiyat_cozucu_pb'
import { FiyatHataTuru, fiyatBasarili, fiyatTeklifiOku, SATIR_HATALARI, type FiyatTeklifi, type FiyatTeklifSatiri } from './fiyat-teklifi'
import { KurTanimi, muhtelifDovizUygula } from './kur-tanimi'
import { satisFaturasiKur } from './satis-faturasi'
import { SatisSepeti } from './satis-sepeti'
import { kampanyaAdayi } from './sepet-kampanyasi'
import { kirilimCoz, satirTutar } from './sepet-hesap'
import { KurYenilemesi, posSepetIstegi, SepetFiyatlayici, type FiyatSorgusu, type PosSepetIstegi } from './sepet-fiyatlama'
import { sepetJsonOku, sepetJsonYaz } from './sepet-json'
import { SepetKumesi } from './sepet-kumesi'
import { IndirimKaynak, IndirimTip, satirKur, sepetKur, seceneklerKur, type ListeIskontosu, type MusteriOzeti, type UrunOzeti } from './tipler'
import { webSepetDegeri, webSepetOku } from './web-sepet-json'
import { jsonOku, jsonYaz, type JsonSayi } from './json-sayi'

const p = (v: string | number) => Para.oku(String(v))
const m = (x: Para | undefined | null) => x?.metin()

const urun = (id: number, fiyat: string, oran?: string, listeUid = '', satirUid = '', ad = 'Ürün' + id): UrunOzeti => ({
  uid: 'u' + id,
  kod: 'K' + id,
  ad,
  barkod: '869' + id,
  posFiyat: fiyat,
  kdvOrani: 20,
  kdvDepartmanUid: 'd1',
  birim: 'Adet',
  tartili: false,
  listeIskontosu: oran === undefined ? null : { oran: p(oran), listeUid, satirUid },
  takipYontemi: 0,
})
const oneri = (oran: number, satir = ''): ListeIskontosu => ({ oran: p(oran), listeUid: 'L1', satirUid: satir })
const Ali: MusteriOzeti = { uid: 'm2', kod: 'CARI1', ad: 'Ali Veli', telefon: '', eposta: '', bakiye: '0' }

function teklif(s: SatisSepeti, listeUid: string, listeAdi: string, fiyatlar: Record<string, string>, g: Partial<FiyatTeklifi> = {}): FiyatTeklifi {
  return {
    sepetAnahtari: s.sepetAnahtari,
    revizyon: s.fiyatRevizyonu,
    listeUid,
    listeAdi,
    uygulanabilir: true,
    neden: '',
    mesaj: '',
    satirlar: s.kalemler
      .filter((k) => k.kimlik in fiyatlar)
      .map((k): FiyatTeklifSatiri => ({ anahtar: k.kimlik, urunUid: k.urunUid, fiyat: p(fiyatlar[k.kimlik]), kaynak: 'liste', neden: '', mesaj: '', oneri: null })),
    listedenSayisi: Object.keys(fiyatlar).length,
    temeldenSayisi: 0,
    ...g,
  }
}

function tsatir(key: string, urunUid: string, fiyat: string, oran?: string, satir = ''): PriceResolverPosBasketResult {
  return create(PriceResolverPosBasketResultSchema, {
    key,
    productUid: urunUid,
    price: fiyat,
    source: 'liste',
    ...(oran === undefined ? {} : { listDiscountPercent: oran, listDiscountListUid: 'L1', listDiscountRowUid: satir }),
  })
}

/** Sahte çözücü: her satır için (ürün, miktar) → (fiyat, öneri oranı). */
function sunucu(coz: (urunUid: string, miktar: Para) => [string, string | undefined], istekler: PosSepetIstegi[] = []): FiyatSorgusu {
  return async (istek) => {
    istekler.push(istek)
    return create(PriceResolverPosBasketResolveResponseSchema, {
      basketKey: istek.basketKey,
      revision: istek.revision,
      priceListUid: istek.priceListUid,
      priceListName: 'Toptan',
      applicable: true,
      lines: (istek.lines ?? []).map((l) => {
        const [f, o] = coz(l.productUid ?? '', p(l.quantity ?? '0'))
        return tsatir(l.key ?? '', l.productUid ?? '', f, o, o === undefined ? '' : 'R' + (l.productUid ?? '').slice(1))
      }),
    })
  }
}

const kurlar = (satis: string, alis = '41.20') =>
  new KurTanimi([
    { kod: 'TL', kurKodu: 1, alis: '', satis: '', secili: true },
    { kod: 'USD', kurKodu: 2, alis, satis, secili: true },
  ])
const muhtelif = (fiyat: string | number, doviz: string | null, k: KurTanimi, miktar: string | number = 1) =>
  muhtelifDovizUygula(satirKur({ ad: 'Muhtelif Ürün', fiyat: p(fiyat), miktar: p(miktar), kdvOrani: 20, kdvDepartmani: 'd1' }), doviz, k)

const bosSorgu: FiyatSorgusu = () => Promise.reject(new Error('sunucuya sorulmamalı'))

describe('fiyat listesi seçimi (G59/6)', () => {
  it('uygulama bütün satırları tek işlemde yeni fiyata geçirir; kimlik, lot ve personel korunur', () => {
    const s = new SatisSepeti()
    const a = s.urunEkle(urun(1, '10.00'), p(3), 'L1', '2027-01-01')
    const b = s.urunEkle(urun(2, '20.00'))
    s.kalemPersoneli(a.kimlik, 'p1', 'Veli')
    s.kalemIndirimi(b.kimlik, IndirimTip.Yuzde, p(10))
    let olay = 0
    s.degisti.dinle(() => olay++)
    const sonuc = s.fiyatlariUygula(teklif(s, 't1', 'Toptan', { [a.kimlik]: '8', [b.kimlik]: '15' }), 't1')
    expect(fiyatBasarili(sonuc)).toBe(true)
    expect(olay).toBe(1)
    expect(s.kalemler[0]).toBe(a)
    expect([m(a.fiyat), a.lotNo, a.skt, a.personelUid, m(a.miktar)]).toEqual(['8', 'L1', '2027-01-01', 'p1', '3'])
    expect([m(b.fiyat), b.indirimTip, m(b.indirimDeger)]).toEqual(['15', IndirimTip.Yuzde, '10'])
    expect(m(s.toplam)).toBe('37.5')
    expect([s.fiyatListesiUid, s.fiyatListesiAdi]).toEqual(['t1', 'Toptan'])
    expect(s.posIptalleri).toHaveLength(0)
  })

  it('eski yanıt başka revizyon, sepet ya da liste için uygulanmaz', () => {
    const s = new SatisSepeti()
    const a = s.urunEkle(urun(1, '10.00'))
    const eski = teklif(s, 't1', 'Toptan', { [a.kimlik]: '8' })
    s.miktarYaz(a.kimlik, p(2))
    expect(s.fiyatlariUygula(eski, 't1').tur).toBe(FiyatHataTuru.Bayat)
    const taze = teklif(s, 't1', 'Toptan', { [a.kimlik]: '8' })
    expect(s.fiyatlariUygula(taze, 't2').tur).toBe(FiyatHataTuru.Bayat)
    expect(new SatisSepeti().fiyatlariUygula(taze, 't1').tur).toBe(FiyatHataTuru.Bayat)
    expect(m(a.fiyat)).toBe('10')
    expect(s.standartKip).toBe(true)
  })

  it('bütün ya da hiç: satır hatası, sabit indirim aşımı ve kilit sepeti aynen bırakır', () => {
    const s = new SatisSepeti()
    const a = s.urunEkle(urun(1, '10.00'))
    const b = s.urunEkle(urun(2, '20.00', undefined, '', '', 'Ekmek'))
    s.kalemIndirimi(b.kimlik, IndirimTip.Tutar, p(18))
    const hatali: FiyatTeklifi = {
      ...teklif(s, 't1', 'Toptan', {}),
      uygulanabilir: false,
      neden: SATIR_HATALARI,
      satirlar: [
        { anahtar: a.kimlik, urunUid: 'u1', fiyat: p(8), kaynak: 'liste', neden: '', mesaj: '', oneri: null },
        { anahtar: b.kimlik, urunUid: 'u2', fiyat: null, kaynak: 'yok', neden: 'FORMULA_ERROR', mesaj: 'bölme hatası', oneri: null },
      ],
    }
    const r1 = s.fiyatlariUygula(hatali, 't1')
    expect([r1.tur, r1.neden, r1.satirAdi]).toEqual([FiyatHataTuru.SatirCozulemedi, 'FORMULA_ERROR', 'Ekmek'])
    const pasif = { ...teklif(s, 't1', 'Toptan', {}), uygulanabilir: false, neden: 'LIST_INACTIVE' }
    const r2 = s.fiyatlariUygula(pasif, 't1')
    expect([r2.tur, r2.neden]).toEqual([FiyatHataTuru.ListeGecersiz, 'LIST_INACTIVE'])
    const r3 = s.fiyatlariUygula(teklif(s, 't1', 'Toptan', { [a.kimlik]: '8', [b.kimlik]: '15' }), 't1')
    expect([r3.tur, r3.satirAdi]).toEqual([FiyatHataTuru.IndirimAsimi, 'Ekmek'])
    s.fiyatKilitle()
    expect(s.fiyatlariUygula(teklif(s, 't1', 'Toptan', { [a.kimlik]: '8', [b.kimlik]: '25' }), 't1').tur).toBe(FiyatHataTuru.Kilitli)
    s.fiyatKilidiniAc()
    expect([m(a.fiyat), m(b.fiyat), m(b.indirimDeger)]).toEqual(['10', '20', '18'])
    expect(s.standartKip).toBe(true)
  })

  it('kapsam dışı muhtelif ve fişten iade satırı fiyatını korur, kampanya payı temizlenir', () => {
    const s = new SatisSepeti()
    const a = s.urunEkle(urun(1, '10.00'), p(2))
    const mu = s.kalemEkle(satirKur({ ad: 'Muhtelif Ürün', fiyat: p(7), miktar: p(1), kdvOrani: 20 }))
    const bagli = s.kalemEkle(satirKur({ urunUid: 'u3', ad: 'İade', fiyat: p(5), miktar: p(1), kdvOrani: 20, kaynakSatirUid: 'k1', kaynakCariUid: 'c1' }))
    s.kampanyaUygula(new Map([[a.kimlik, p(2)]]), { uid: 'p1', ad: 'Kampanya', indirim: p(2) })
    expect(a.indirimKaynak).toBe(IndirimKaynak.Kampanya)
    const istek = posSepetIstegi(s, 't1')
    expect(istek.lines?.map((l) => l.key)).toEqual([a.kimlik])
    expect(istek.lines?.[0].quantity).toBe('2')
    const sonuc = s.fiyatlariUygula(teklif(s, 't1', 'Toptan', { [a.kimlik]: '9' }), 't1')
    expect([sonuc.uygulanan, sonuc.kapsamDisi]).toEqual([1, 2])
    expect([m(a.fiyat), m(mu.fiyat), m(bagli.fiyat)]).toEqual(['9', '7', '5'])
    expect([a.indirimTip, a.kampanyaUid, s.promosyon]).toEqual([IndirimTip.Yok, undefined, undefined])
  })

  it('kampanya payı yazımı fiyatlama revizyonunu artırmaz', () => {
    const s = new SatisSepeti()
    const a = s.urunEkle(urun(1, '10.00'))
    const t = teklif(s, 't1', 'Toptan', { [a.kimlik]: '8' })
    s.kampanyaUygula(new Map([[a.kimlik, p(1)]]), { uid: 'p1', ad: 'K', indirim: p(1) })
    expect(fiyatBasarili(s.fiyatlariUygula(t, 't1'))).toBe(true)
  })

  it('seçim boş sepette doğrudan yazılır, temizleyince Standart’a döner; müşteri bağlamı sunucu ister', () => {
    const s = new SatisSepeti()
    expect(s.fiyatSeciminiYaz('t1', 'Toptan')).toBe(true)
    expect(s.anlikFiyatYeterli).toBe(false)
    s.urunEkle(urun(1, '10.00'))
    expect(s.fiyatSeciminiYaz(null, null)).toBe(false)
    s.temizle()
    expect(s.standartKip).toBe(true)
    expect(s.anlikFiyatYeterli).toBe(true)
    s.musteri = Ali
    expect(s.anlikFiyatYeterli).toBe(false)
    s.musteri = null
    expect(s.anlikFiyatYeterli).toBe(true)
  })

  it('askı ve kurtarma JSON’u seçimi ve kaynağı taşır; eski kayıt Standart’tır; yükleme yeniden fiyatlamaz', () => {
    const s = new SatisSepeti()
    s.fiyatSeciminiYaz('t1', 'Toptan')
    s.fiyatliEkle(urun(1, '10.00'), p(1), { fiyat: p(8), kaynak: 'liste', oneri: null }, undefined, undefined, null, s.fiyatRevizyonu)
    const yerel = sepetJsonOku(sepetJsonYaz(s.goruntu()))!
    expect([yerel.fiyatListesiUid, yerel.fiyatListesiAdi, yerel.satirlar[0].fiyatKaynagi]).toEqual(['t1', 'Toptan', 'liste'])
    const web = webSepetDegeri(s.goruntu(), null)
    expect([web.fiyatListesiUid, web.fiyatListesiAdi]).toEqual(['t1', 'Toptan'])
    const geri = webSepetOku(jsonOku(jsonYaz(web)))!
    expect([geri.fiyatListesiUid, geri.fiyatListesiAdi, m(geri.satirlar[0].fiyat)]).toEqual(['t1', 'Toptan', '8'])
    const yuklenen = new SatisSepeti()
    yuklenen.yukle(geri)
    expect([yuklenen.fiyatListesiUid, m(yuklenen.kalemler[0].fiyat)]).toEqual(['t1', '8'])
    const eskiWeb = webSepetOku(jsonOku('{"items":[{"id":"x","uid":"u1","ad":"Su","fiyat":7.5,"miktar":1,"kdvOrani":20}]}'))!
    expect(eskiWeb.fiyatListesiUid).toBeUndefined()
    expect(m(eskiWeb.satirlar[0].fiyat)).toBe('7.5')
    const sepet = new SatisSepeti()
    sepet.yukle(eskiWeb)
    expect(sepet.standartKip).toBe(true)
  })

  it('fatura açık liste damgasını taşır, Standart’ta boş', () => {
    const sepet = sepetKur({ satirlar: [satirKur({ urunUid: 'u1', ad: 'Su', fiyat: p(8), miktar: p(1), kdvOrani: 20 })], fiyatListesiUid: 't1', fiyatListesiAdi: 'Toptan' })
    const sec = seceneklerKur({ musteriUid: 'c1' })
    const g = satisFaturasiKur(sepet, [], sec, 'c1')
    expect([g.priceListUid, g.priceListName]).toEqual(['t1', 'Toptan'])
    const std = satisFaturasiKur({ ...sepet, fiyatListesiUid: undefined, fiyatListesiAdi: undefined }, [], sec, 'c2')
    expect([std.priceListUid, std.priceListName]).toEqual(['', ''])
  })
})

describe('SepetFiyatlayici', () => {
  it('Standart müşterisiz eklemede ağa çıkılmaz; liste kipinde birleşik miktarın kademesi sorulur', async () => {
    const istekler: PosSepetIstegi[] = []
    const f = new SepetFiyatlayici(sunucu((_, mk) => [mk.buyukEsit(p(3)) ? '7.00' : '8.00', undefined], istekler))
    const s = new SatisSepeti()
    const r0 = await f.ekle(s, urun(1, '10.00'), p(1))
    expect(fiyatBasarili(r0.sonuc)).toBe(true)
    expect(m(r0.kalem?.fiyat)).toBe('10')
    expect(istekler).toHaveLength(0)
    s.temizle()
    s.fiyatSeciminiYaz('t1', 'Toptan')
    const k1 = (await f.ekle(s, urun(1, '10.00'), p('2.5'))).kalem!
    expect([m(k1.fiyat), m(k1.miktar)]).toEqual(['8', '2.5'])
    expect([istekler.at(-1)?.priceListUid, istekler.at(-1)?.lines?.[0].quantity]).toEqual(['t1', '2.5'])
    const k2 = (await f.ekle(s, urun(1, '10.00'), p(1))).kalem
    expect(k2).toBe(k1)
    expect(istekler.at(-1)?.lines?.[0].quantity).toBe('3.5')
    expect([m(k1.fiyat), m(k1.miktar)]).toEqual(['7', '3.5'])
    expect(s.kalemler).toHaveLength(1)
    const mf = await f.miktarFiyati(s, k1.kimlik, p(2))
    expect(fiyatBasarili(mf.sonuc)).toBe(true)
    expect(s.fiyatliMiktarYaz(k1.kimlik, p(2), mf.fiyat!, mf.revizyon)).toBe(true)
    expect([m(k1.fiyat), m(k1.miktar)]).toEqual(['8', '2'])
  })

  it('liste kipinde ağ hatası ya da sunucu reddi ürünü eklemez; Standart’a sessizce düşülmez', async () => {
    const s = new SatisSepeti()
    s.fiyatSeciminiYaz('t1', 'Toptan')
    const { AgHatasi } = await import('@/tel/api/istemci')
    let f = new SepetFiyatlayici(() => Promise.reject(new AgHatasi('ulaşılamadı')))
    let r = await f.ekle(s, urun(1, '10.00'), p(1))
    expect(r.kalem).toBeNull()
    expect(r.sonuc.tur).toBe(FiyatHataTuru.AgHatasi)
    expect(s.kalemler).toHaveLength(0)
    f = new SepetFiyatlayici(async (istek) =>
      create(PriceResolverPosBasketResolveResponseSchema, { basketKey: istek.basketKey, revision: istek.revision, priceListUid: istek.priceListUid, applicable: false, reason: 'LIST_OUT_OF_PERIOD' }),
    )
    r = await f.ekle(s, urun(1, '10.00'), p(1))
    expect([r.sonuc.tur, r.sonuc.neden]).toEqual([FiyatHataTuru.ListeGecersiz, 'LIST_OUT_OF_PERIOD'])
    expect(s.kalemler).toHaveLength(0)
    f = new SepetFiyatlayici(() => Promise.reject(new RpcHatasi(Code.PermissionDenied, 'yetki yok')))
    r = await f.ekle(s, urun(1, '10.00'), p(1))
    expect(r.sonuc.tur).toBe(FiyatHataTuru.YetkiYok)
    const std = new SatisSepeti()
    std.musteri = Ali
    const fs = new SepetFiyatlayici(sunucu(() => ['9.00', undefined]))
    expect(m((await fs.ekle(std, urun(1, '10.00'), p(1))).kalem?.fiyat)).toBe('9')
  })

  it('yeniden fiyatla: onaydan vazgeçilirse sepet aynen kalır, boş sepette doğrudan seçer', async () => {
    const f = new SepetFiyatlayici(sunucu(() => ['6.00', undefined]))
    const bos = new SatisSepeti()
    expect(fiyatBasarili(await f.yenidenFiyatla(bos, 't1', 'Toptan'))).toBe(true)
    expect(bos.fiyatListesiUid).toBe('t1')
    const s = new SatisSepeti()
    const a = s.urunEkle(urun(1, '10.00'), p(2))
    let yeniToplam: Para | null = null
    const r = await f.yenidenFiyatla(s, 't1', 'Toptan', async (t) => {
      yeniToplam = s.teklifToplami(t)
      return false
    })
    expect(r.tur).toBe(FiyatHataTuru.Vazgecildi)
    expect(m(yeniToplam)).toBe('12')
    expect(m(a.fiyat)).toBe('10')
    expect(s.standartKip).toBe(true)
    expect(fiyatBasarili(await f.yenidenFiyatla(s, 't1', 'Toptan', async () => true))).toBe(true)
    expect([m(a.fiyat), s.fiyatListesiUid]).toEqual(['6', 't1'])
    expect(f.mesgulSepet).toBeNull()
  })

  it('iade sepetinde liste değişimi kapalıdır', async () => {
    const s = new SatisSepeti()
    s.iade = true
    s.urunEkle(urun(1, '10'))
    expect((await new SepetFiyatlayici(bosSorgu).yenidenFiyatla(s, 't1', 'x')).tur).toBe(FiyatHataTuru.IadeKapali)
  })
})

describe('liste iskontosu (G10)', () => {
  it('tel önerisinin yokluğu sıfır değildir; %0 ve %100 öneri yok sayılır', () => {
    const y = create(PriceResolverPosBasketResolveResponseSchema, {
      basketKey: 'b',
      applicable: true,
      lines: [tsatir('a', 'u1', '100', '5', 'R1'), tsatir('b', 'u2', '100'), tsatir('c', 'u3', '100', '0'), tsatir('d', 'u4', '100', '100')],
    })
    const t = fiyatTeklifiOku(y)
    const o = (k: string) => t.satirlar.find((s) => s.anahtar === k)?.oneri
    expect(o('a')).toEqual({ oran: p(5), listeUid: 'L1', satirUid: 'R1' })
    expect(o('b')).toBeNull()
    expect(o('c')).toBeNull()
    expect(o('d')).toBeNull()
  })

  it('Standart eklemede öneri ilk iskonto kaydı olur; aynı ürün aynı satıra birleşir', () => {
    const s = new SatisSepeti()
    const k = s.urunEkle(urun(1, '100', '5', 'L1', 'R1'))
    expect([k.indirimTip, m(k.indirimDeger), k.indirimKaynak, k.satir().listeIskontoListeUid, k.satir().listeIskontoSatirUid]).toEqual([
      IndirimTip.Yuzde,
      '5',
      IndirimKaynak.FiyatListesi,
      'L1',
      'R1',
    ])
    expect(m(s.toplam)).toBe('95')
    expect(s.urunEkle(urun(1, '100', '5', 'L1', 'R1'))).toBe(k)
    expect(m(s.toplam)).toBe('190')
    expect(s.urunEkle(urun(2, '50')).indirimTip).toBe(IndirimTip.Yok)
  })

  it('çevrimiçi öneri kayda dönüşür, kademe değişince yenilenir, öneri kalkınca kayıt kalkar', async () => {
    const s = new SatisSepeti()
    s.fiyatSeciminiYaz('t1', 'Toptan')
    const f = new SepetFiyatlayici(sunucu((_, mk) => ['100', mk.buyukEsit(p(20)) ? undefined : mk.buyukEsit(p(12)) ? '8' : '5']))
    const k = (await f.ekle(s, urun(1, '90'), p(1))).kalem!
    expect([m(k.fiyat), k.indirimKaynak, m(k.indirimDeger), k.satir().listeIskontoSatirUid]).toEqual(['100', IndirimKaynak.FiyatListesi, '5', 'R1'])
    const mf = await f.miktarFiyati(s, k.kimlik, p(12))
    expect(s.fiyatliMiktarYaz(k.kimlik, p(12), mf.fiyat!, mf.revizyon)).toBe(true)
    expect([k.indirimKaynak, m(k.indirimDeger)]).toEqual([IndirimKaynak.FiyatListesi, '8'])
    expect(m(s.toplam)).toBe('1104')
    const k2 = (await f.ekle(s, urun(1, '90'), p(8))).kalem!
    expect([m(k2.miktar), k2.indirimTip, k2.indirimKaynak, k2.satir().listeIskontoListeUid]).toEqual(['20', IndirimTip.Yok, IndirimKaynak.Manuel, undefined])
  })

  it('kasiyer silerse öneri bir daha konmaz, değiştirirse elle indirime döner', async () => {
    const s = new SatisSepeti()
    s.fiyatSeciminiYaz('t1', 'Toptan')
    const f = new SepetFiyatlayici(sunucu(() => ['100', '5']))
    const a = (await f.ekle(s, urun(1, '90'), p(1))).kalem!
    const b = (await f.ekle(s, urun(2, '90'), p(1))).kalem!
    const c = (await f.ekle(s, urun(3, '90'), p(1))).kalem!
    s.kalemIndirimi(a.kimlik, IndirimTip.Yok, Para.SIFIR)
    s.kalemIndirimi(b.kimlik, IndirimTip.Yuzde, p(7))
    s.kalemIndirimi(c.kimlik, IndirimTip.Yuzde, p(5))
    expect([a.indirimTip, a.listeIskontosuReddedildi]).toEqual([IndirimTip.Yok, true])
    expect([b.indirimKaynak, m(b.indirimDeger), b.satir().listeIskontoListeUid, b.listeIskontosuReddedildi]).toEqual([IndirimKaynak.Manuel, '7', undefined, true])
    expect([c.indirimKaynak, c.listeIskontosuReddedildi]).toEqual([IndirimKaynak.FiyatListesi, false])
    expect(fiyatBasarili(await f.yenidenFiyatla(s, 't1', 'Toptan'))).toBe(true)
    expect([a.indirimTip, a.indirimKaynak]).toEqual([IndirimTip.Yok, IndirimKaynak.Manuel])
    expect([b.indirimKaynak, m(b.indirimDeger)]).toEqual([IndirimKaynak.Manuel, '7'])
    expect([c.indirimKaynak, m(c.indirimDeger)]).toEqual([IndirimKaynak.FiyatListesi, '5'])
    const g = satisFaturasiKur(s.goruntu(), [], seceneklerKur({ musteriUid: 'm1' }), 'uid-1')
    expect(g.lines[0].allowanceCharges).toHaveLength(0)
    expect([g.lines[1].allowanceCharges[0].percent, g.lines[1].allowanceCharges[0].priceListUid]).toEqual(['7', ''])
    expect([g.lines[2].allowanceCharges[0].priceListUid, g.lines[2].allowanceCharges[0].priceListRowUid]).toEqual(['L1', 'R3'])
  })

  it('açık liste değişimi öneriyi bütün sepette tek işlemde yeniler ya da hiç dokunmaz', async () => {
    const s = new SatisSepeti()
    const a = s.urunEkle(urun(1, '100', '5', 'S1'))
    const b = s.urunEkle(urun(2, '50'))
    const elle = s.urunEkle(urun(3, '80', '5', 'S1'))
    s.kalemIndirimi(elle.kimlik, IndirimTip.Tutar, p(10))
    let olay = 0
    s.degisti.dinle(() => olay++)
    const f = new SepetFiyatlayici(sunucu((u) => (u === 'u1' ? ['110', '10'] : u === 'u2' ? ['60', '3'] : ['90', '10'])))
    expect(fiyatBasarili(await f.yenidenFiyatla(s, 't2', 'Bayi'))).toBe(true)
    expect(olay).toBe(1)
    expect([m(a.fiyat), m(a.indirimDeger), a.satir().listeIskontoSatirUid]).toEqual(['110', '10', 'R1'])
    expect([b.indirimKaynak, m(b.indirimDeger)]).toEqual([IndirimKaynak.FiyatListesi, '3'])
    expect([elle.indirimKaynak, elle.indirimTip, m(elle.indirimDeger)]).toEqual([IndirimKaynak.Manuel, IndirimTip.Tutar, '10'])
    const hatali = new SepetFiyatlayici(async (istek) =>
      create(PriceResolverPosBasketResolveResponseSchema, {
        basketKey: istek.basketKey,
        revision: istek.revision,
        priceListUid: istek.priceListUid,
        applicable: false,
        reason: SATIR_HATALARI,
        lines: (istek.lines ?? []).map((l) =>
          l.productUid === 'u2' ? create(PriceResolverPosBasketResultSchema, { key: l.key, productUid: 'u2', reason: 'FORMULA_ERROR' }) : tsatir(l.key ?? '', l.productUid ?? '', '1', '50'),
        ),
      }),
    )
    expect((await hatali.yenidenFiyatla(s, 't3', 'Hatalı')).tur).toBe(FiyatHataTuru.SatirCozulemedi)
    expect([m(a.fiyat), m(a.indirimDeger), m(b.indirimDeger)]).toEqual(['110', '10', '3'])
    expect(s.fiyatListesiUid).toBe('t2')
  })

  it('teklif toplamı onay yüzeyinde öneriyi hesaba katar, sepete yazmaz', () => {
    const s = new SatisSepeti()
    const a = s.urunEkle(urun(1, '100'))
    const t: FiyatTeklifi = { ...teklif(s, 't1', 'Toptan', {}), satirlar: [{ anahtar: a.kimlik, urunUid: 'u1', fiyat: p(200), kaynak: 'liste', neden: '', mesaj: '', oneri: oneri(10) }] }
    expect(m(s.teklifToplami(t))).toBe('180')
    expect(a.indirimTip).toBe(IndirimTip.Yok)
  })

  it('liste kaydı oranlı satır kaydıdır; fiş indirimi başlıkta liste alanı olmadan gider', () => {
    const s = new SatisSepeti()
    const k = s.urunEkle(urun(1, '100', '5', 'L1', 'R1'))
    s.fisIndirimi(IndirimTip.Tutar, p(5))
    const g = satisFaturasiKur(s.goruntu(), [{ yontem: 0, tutar: p(90), hesapUid: 'h5', aciklama: '', dovizKodu: 1, dovizTutari: Para.SIFIR, kur: p(1) }], seceneklerKur({ musteriUid: 'm1' }), 'uid-2')
    expect(g.lines[0].allowanceCharges).toHaveLength(1)
    const kayit = g.lines[0].allowanceCharges[0]
    expect([kayit.isCharge, kayit.entryMode, kayit.percent, kayit.amount, kayit.priceListUid, kayit.priceListRowUid, kayit.promotionUid]).toEqual([false, 1, '5', '', 'L1', 'R1', ''])
    expect(g.allowanceCharges).toHaveLength(1)
    expect([g.allowanceCharges[0].priceListUid, g.allowanceCharges[0].priceListRowUid, g.allowanceCharges[0].entryMode]).toEqual(['', '', 2])
    expect(m(p(g.payableAmount))).toBe('90')
    expect(k.indirimKaynak).toBe(IndirimKaynak.FiyatListesi)
  })

  it('dahil kırılım: 100 TL %5 liste iskontosu 95 dahil, KDV indirimli matrahtan', () => {
    const s = new SatisSepeti()
    s.urunEkle(urun(1, '100', '5', 'L1'))
    const k = kirilimCoz(s.goruntu())
    const r = k.satirlar[0]
    expect([m(r.brut), m(r.kdvDahil), m(r.matrah), m(r.kdv)]).toEqual(['100', '95', '79.17', '15.83'])
    expect([m(k.brutMatrah), m(k.iskontoHaric)]).toEqual(['83.33', '4.16'])
    const l = satisFaturasiKur(s.goruntu(), [], seceneklerKur({ musteriUid: 'm1' }), 'uid-3').lines[0]
    expect([l.amount, l.discountAmount, l.taxExclAmount, l.taxAmount, l.taxInclAmount].map((x) => m(p(x)))).toEqual(['83.33', '4.16', '79.17', '15.83', '95'])
  })

  it('askı ve kurtarma liste kaydını ve reddi taşır', () => {
    const s = new SatisSepeti()
    s.urunEkle(urun(1, '100', '5', 'L1', 'R1'))
    const b = s.urunEkle(urun(2, '100', '5', 'L1'))
    s.kalemIndirimi(b.kimlik, IndirimTip.Yok, Para.SIFIR)
    for (const geri of [webSepetOku(jsonOku(jsonYaz(webSepetDegeri(s.goruntu(), null))))!, sepetJsonOku(sepetJsonYaz(s.goruntu()))!]) {
      expect([geri.satirlar[0].indirimKaynak, geri.satirlar[0].listeIskontoListeUid, geri.satirlar[0].listeIskontoSatirUid]).toEqual([IndirimKaynak.FiyatListesi, 'L1', 'R1'])
      expect(geri.satirlar[1].listeIskontosuReddedildi).toBe(true)
      expect(geri.satirlar[1].indirimKaynak).toBe(IndirimKaynak.Manuel)
    }
  })

  it('askı JSON’u liste iskontosu alanını mobille aynı şekilde yazar ve okur', () => {
    const s = new SatisSepeti()
    s.urunEkle(urun(1, '100', '5', 'L1', 'R1'))
    const b = s.urunEkle(urun(2, '100', '5', 'L1'))
    s.urunEkle(urun(3, '100'))
    s.kalemIndirimi(b.kimlik, IndirimTip.Yok, Para.SIFIR)
    const items = jsonOku(jsonYaz(webSepetDegeri(s.goruntu(), null))) as { items: Record<string, unknown>[] }
    expect(jsonYaz(items.items[0].listeIskontosu)).toBe('{"oran":"5","listeUid":"L1","satirUid":"R1"}')
    expect([(items.items[0].indirimTip as JsonSayi).ham, (items.items[0].indirimKaynak as JsonSayi).ham]).toEqual(['0', '0'])
    expect('listeIskontosu' in items.items[1] && items.items[1].listeIskontosu === null).toBe(true)
    expect('listeIskontosu' in items.items[2]).toBe(false)
    const mobil = `{"items":[
      {"id":"a","uid":"u1","ad":"A","fiyat":100,"miktar":1,"kdvOrani":20,"indirimTip":0,"indirimDeger":0,"indirimKaynak":0,"listeIskontosu":{"oran":"5","listeUid":"L1","satirUid":""}},
      {"id":"b","uid":"u2","ad":"B","fiyat":100,"miktar":1,"kdvOrani":20,"indirimTip":1,"indirimDeger":10,"indirimKaynak":0,"listeIskontosu":{"oran":"5","listeUid":"L1","satirUid":""}},
      {"id":"c","uid":"u3","ad":"C","fiyat":100,"miktar":1,"kdvOrani":20,"indirimTip":0,"indirimDeger":0,"indirimKaynak":0,"listeIskontosu":{"oran":"7","listeUid":"","satirUid":""}},
      {"id":"d","uid":"u4","ad":"D","fiyat":100,"miktar":1,"kdvOrani":20,"indirimTip":0,"indirimDeger":0,"indirimKaynak":0,"listeIskontosu":null}]}`
    const g = webSepetOku(jsonOku(mobil))!
    expect([g.satirlar[0].indirimKaynak, m(g.satirlar[0].indirimDeger), g.satirlar[0].listeIskontoListeUid]).toEqual([IndirimKaynak.FiyatListesi, '5', 'L1'])
    expect([g.satirlar[1].indirimTip, m(g.satirlar[1].indirimDeger), g.satirlar[1].indirimKaynak, g.satirlar[1].listeIskontosuReddedildi]).toEqual([
      IndirimTip.Tutar,
      '14.5',
      IndirimKaynak.Manuel,
      true,
    ])
    expect(m(satirTutar(g.satirlar[1]))).toBe('85.5')
    expect([g.satirlar[2].indirimTip, m(g.satirlar[2].indirimDeger), g.satirlar[2].indirimKaynak, g.satirlar[2].listeIskontosuReddedildi]).toEqual([
      IndirimTip.Yuzde,
      '7',
      IndirimKaynak.Manuel,
      true,
    ])
    expect([g.satirlar[3].indirimTip, g.satirlar[3].listeIskontosuReddedildi]).toEqual([IndirimTip.Yok, true])
  })

  it('kampanya liste iskontolu satırı aday saymaz ve ezmez', () => {
    const s = new SatisSepeti()
    const a = s.urunEkle(urun(1, '100', '5', 'L1'))
    const b = s.urunEkle(urun(2, '100'))
    expect(kampanyaAdayi(a.satir())).toBe(false)
    expect(kampanyaAdayi(b.satir())).toBe(true)
    s.kampanyaUygula(new Map([[a.kimlik, p(10)], [b.kimlik, p(10)]]), { uid: 'p1', ad: 'Kampanya', indirim: p(20) })
    expect([a.indirimKaynak, m(a.indirimDeger)]).toEqual([IndirimKaynak.FiyatListesi, '5'])
    expect(b.indirimKaynak).toBe(IndirimKaynak.Kampanya)
  })

  it('yetkisiz oturumda öneri hiç konmaz, yetkiyle konur', async () => {
    let yetki = false
    const f = new SepetFiyatlayici(sunucu((_, mk) => ['100', mk.buyukEsit(p(12)) ? '8' : '5']))
    const s = new SatisSepeti({ indirimYetkisi: () => yetki })
    const anlik = s.urunEkle(urun(1, '100', '5', 'L1', 'R1'))
    expect([anlik.indirimTip, anlik.indirimKaynak, anlik.listeIskontosuReddedildi]).toEqual([IndirimTip.Yok, IndirimKaynak.Manuel, false])
    expect(m(s.toplam)).toBe('100')
    expect(fiyatBasarili(await f.yenidenFiyatla(s, 't1', 'Toptan'))).toBe(true)
    expect(anlik.indirimTip).toBe(IndirimTip.Yok)
    const k = (await f.ekle(s, urun(2, '90'), p(1))).kalem!
    expect(k.indirimTip).toBe(IndirimTip.Yok)
    const mf = await f.miktarFiyati(s, k.kimlik, p(12))
    expect(s.fiyatliMiktarYaz(k.kimlik, p(12), mf.fiyat!, mf.revizyon)).toBe(true)
    expect(k.indirimTip).toBe(IndirimTip.Yok)
    const t: FiyatTeklifi = {
      ...teklif(s, 't1', 'Toptan', {}),
      satirlar: [
        { anahtar: anlik.kimlik, urunUid: 'u1', fiyat: p(200), kaynak: 'liste', neden: '', mesaj: '', oneri: oneri(10) },
        { anahtar: k.kimlik, urunUid: 'u2', fiyat: p(100), kaynak: 'liste', neden: '', mesaj: '', oneri: oneri(10) },
      ],
    }
    expect(m(s.teklifToplami(t))).toBe('1400')
    expect(satisFaturasiKur(s.goruntu(), [], seceneklerKur({ musteriUid: 'm1' }), 'uid-y').lines.flatMap((l) => l.allowanceCharges)).toHaveLength(0)
    yetki = true
    expect(fiyatBasarili(await f.yenidenFiyatla(s, 't1', 'Toptan'))).toBe(true)
    expect([anlik.indirimKaynak, m(anlik.indirimDeger)]).toEqual([IndirimKaynak.FiyatListesi, '5'])
    expect([k.indirimKaynak, m(k.indirimDeger)]).toEqual([IndirimKaynak.FiyatListesi, '8'])
  })

  it('kaydı silmek yetki istemez; yetkisi kalkan oturumda yeniden fiyatlama kaydı kaldırır', async () => {
    let yetki = true
    const s = new SatisSepeti({ indirimYetkisi: () => yetki })
    const a = s.urunEkle(urun(1, '100', '5', 'L1', 'R1'))
    const b = s.urunEkle(urun(2, '100', '5', 'L1', 'R2'))
    expect(a.indirimKaynak).toBe(IndirimKaynak.FiyatListesi)
    yetki = false
    s.kalemIndirimi(a.kimlik, IndirimTip.Yok, Para.SIFIR)
    expect([a.indirimTip, a.listeIskontosuReddedildi]).toEqual([IndirimTip.Yok, true])
    const f = new SepetFiyatlayici(sunucu(() => ['100', '5']))
    expect(fiyatBasarili(await f.yenidenFiyatla(s, 't1', 'Toptan'))).toBe(true)
    expect([b.indirimTip, b.indirimKaynak, b.satir().listeIskontoListeUid]).toEqual([IndirimTip.Yok, IndirimKaynak.Manuel, undefined])
    expect(m(s.toplam)).toBe('200')
  })

  it('askıdan gelen liste kaydı yetkisizde düşer ve satır reddedilir; yeni tahsilat anahtarı alınır', () => {
    const mobil = `{"items":[
      {"id":"a","uid":"u1","ad":"A","fiyat":100,"miktar":2,"kdvOrani":20,"indirimTip":0,"indirimDeger":0,"indirimKaynak":0,"listeIskontosu":{"oran":"5","listeUid":"L1","satirUid":"R1"}},
      {"id":"b","uid":"u2","ad":"B","fiyat":50,"miktar":1,"kdvOrani":20,"indirimTip":1,"indirimDeger":10,"indirimKaynak":0}]}`
    const kayit = { ...webSepetOku(jsonOku(mobil))!, tahsilatAnahtari: 'eski-anahtar' }
    expect(kayit.satirlar[0].indirimKaynak).toBe(IndirimKaynak.FiyatListesi)
    const yetkisiz = new SatisSepeti({ indirimYetkisi: () => false })
    expect(yetkisiz.yukle(kayit)).toBe(1)
    const a = yetkisiz.kalemler[0]
    expect([m(a.fiyat), a.indirimTip, a.indirimKaynak, a.satir().listeIskontoListeUid, a.listeIskontosuReddedildi]).toEqual(['100', IndirimTip.Yok, IndirimKaynak.Manuel, undefined, true])
    expect([yetkisiz.kalemler[1].indirimTip, m(yetkisiz.kalemler[1].indirimDeger)]).toEqual([IndirimTip.Yuzde, '10'])
    expect(m(yetkisiz.toplam)).toBe('245')
    expect(yetkisiz.tahsilatAnahtari).not.toBe('eski-anahtar')
    const yetkili = new SatisSepeti({ indirimYetkisi: () => true })
    expect(yetkili.yukle(kayit)).toBe(0)
    expect(yetkili.kalemler[0].satir().listeIskontoSatirUid).toBe('R1')
    expect(yetkili.tahsilatAnahtari).toBe('eski-anahtar')
    const kume = new SepetKumesi({ indirimYetkisi: () => false })
    expect(kume.sepetler[1].urunEkle(urun(1, '100', '5', 'L1')).indirimTip).toBe(IndirimTip.Yok)
  })
})

describe('kur tanımı ve değişimi (G3, G59/10)', () => {
  it('tanımsız kur 1, TL daima 1; satış ve alış ayrı', () => {
    const k = new KurTanimi([
      { kod: 'TL', kurKodu: 1, alis: '5', satis: '5', secili: true },
      { kod: 'USD', kurKodu: 2, alis: '41.20', satis: '41.62', secili: true },
      { kod: 'EUR', kurKodu: 3, alis: '', satis: '', secili: true },
      { kod: 'GBP', kurKodu: 6, alis: '0', satis: '-3', secili: true },
    ])
    expect([m(k.satisKuru('TL')), m(k.satisKuru('TRY')), m(k.satisKuru(null))]).toEqual(['1', '1', '1'])
    expect([m(k.satisKuru('usd')), m(k.alisKuru('USD'))]).toEqual(['41.62', '41.2'])
    expect([m(k.satisKuru('EUR')), m(k.alisKuru('EUR'))]).toEqual(['1', '1'])
    expect(m(k.satisKuru('GBP'))).toBe('1')
    expect(m(k.satisKuru('CHF'))).toBe('1')
    expect(m(KurTanimi.Bos.satisKuru('USD'))).toBe('1')
    expect([k.kurKodu('USD'), k.kurKodu('CHF')]).toEqual([2, 7])
  })

  it('değişim yalnız satış kuruyla algılanır', () => {
    const once = kurlar('41.62')
    expect(KurTanimi.satisKurlariDegisti(once, kurlar('41.62'))).toBe(false)
    expect(KurTanimi.satisKurlariDegisti(once, kurlar('41.62', '39'))).toBe(false)
    expect(KurTanimi.satisKurlariDegisti(once, kurlar('42'))).toBe(true)
    expect(KurTanimi.satisKurlariDegisti(KurTanimi.Bos, once)).toBe(true)
  })

  it('imza biçimi: seçili tanımsız döviz 1, TL daima, seçilmemiş tanımsız döviz girmez', () => {
    const k = new KurTanimi([
      { kod: 'TL', kurKodu: 1, alis: '', satis: '', secili: true },
      { kod: 'USD', kurKodu: 2, alis: '41.1', satis: '41.2345', secili: false },
      { kod: 'EUR', kurKodu: 3, alis: '', satis: '', secili: true },
      { kod: 'GBP', kurKodu: 6, alis: '', satis: '', secili: false },
    ])
    expect(k.satisImzasi()).toBe('EUR=1;TL=1;USD=41.2345')
    expect(KurTanimi.Bos.satisImzasi()).toBe('TL=1')
  })

  it('değişimde sepet bütünüyle yeniden fiyatlanır; dövizli muhtelif aynı yazımda yeni kurla çevrilir', async () => {
    const eski = kurlar('40')
    const s = new SatisSepeti()
    const su = s.urunEkle(urun(1, '400.00'))
    const mu = s.kalemEkle(muhtelif(10, 'USD', eski))
    const tl = s.kalemEkle({ ...muhtelif(5, 'TL', eski), ad: 'TL Muhtelif' })
    expect([m(mu.fiyat), m(mu.kur), mu.dovizKodu]).toEqual(['400', '40', 'USD'])
    const istekler: PosSepetIstegi[] = []
    const f = new SepetFiyatlayici(sunucu(() => ['420.00', undefined], istekler))
    let olay = 0
    s.degisti.dinle(() => olay++)
    const sonuc = await f.kurlaYenidenFiyatla(s, kurlar('42'))
    expect(fiyatBasarili(sonuc)).toBe(true)
    expect(olay).toBe(1)
    expect(istekler).toHaveLength(1)
    expect([istekler[0].priceListUid, istekler[0].partnerUid]).toEqual(['', ''])
    expect(m(su.fiyat)).toBe('420')
    expect([m(mu.fiyat), m(mu.kur), m(mu.dovizFiyati)]).toEqual(['420', '42', '10'])
    expect(m(tl.fiyat)).toBe('5')
    expect(m(s.toplam)).toBe('845')
  })

  it('tahsilat sürerken fiyatlanmaz; kilit açılınca bekleyen kur uygulanır', async () => {
    const s = new SatisSepeti()
    const mu = s.kalemEkle(muhtelif(10, 'USD', kurlar('40')))
    const f = new SepetFiyatlayici(bosSorgu)
    const iz = new KurYenilemesi()
    s.fiyatKilitle()
    iz.isaretle([s], kurlar('42').satisImzasi())
    const r = await iz.uygula([s], kurlar('42'), f)
    expect(r[0].sonuc.tur).toBe(FiyatHataTuru.Kilitli)
    expect(iz.bekliyorMu(s)).toBe(true)
    expect(m(mu.fiyat)).toBe('400')
    s.fiyatKilidiniAc()
    await iz.uygula([s], kurlar('42'), f)
    expect(m(mu.fiyat)).toBe('420')
    expect(iz.bekliyor).toBe(false)
    expect(s.kurImzasi).toBe(kurlar('42').satisImzasi())
  })

  it('ağ hatasında sepet aynen kalır ve işaret sürer', async () => {
    const { AgHatasi } = await import('@/tel/api/istemci')
    const s = new SatisSepeti()
    const su = s.urunEkle(urun(1, '400'))
    const iz = new KurYenilemesi()
    iz.isaretle([s], 'USD=42')
    const r = await iz.uygula([s], kurlar('42'), new SepetFiyatlayici(() => Promise.reject(new AgHatasi('yok'))))
    expect(r[0].sonuc.tur).toBe(FiyatHataTuru.AgHatasi)
    expect(iz.bekliyorMu(s)).toBe(true)
    expect(m(su.fiyat)).toBe('400')
  })

  it('yalnız muhtelif ve iade sepeti sunucusuz çevrilir; kalıcı ret işareti düşürür', async () => {
    const s = new SatisSepeti()
    const mu = s.kalemEkle(muhtelif(10, 'USD', kurlar('40')))
    const f = new SepetFiyatlayici(bosSorgu)
    expect(fiyatBasarili(await f.kurlaYenidenFiyatla(s, kurlar('42')))).toBe(true)
    expect(m(mu.fiyat)).toBe('420')
    expect(() => s.kalemIndirimi(mu.kimlik, IndirimTip.Tutar, p(410))).toThrow()
    const eski = new SatisSepeti()
    eski.yukle(sepetKur({ satirlar: [{ ...muhtelif(10, 'USD', kurlar('42')), indirimTip: IndirimTip.Tutar, indirimDeger: p(410) }] }))
    const iz = new KurYenilemesi()
    iz.isaretle([eski], 'USD=yeni')
    const r = await iz.uygula([eski], kurlar('40.5'), f)
    expect(r[0].sonuc.tur).toBe(FiyatHataTuru.IndirimAsimi)
    expect(m(eski.kalemler[0].fiyat)).toBe('420')
    expect(iz.bekliyor).toBe(false)
    const iade = new SatisSepeti()
    iade.iade = true
    const im = iade.kalemEkle(muhtelif(10, 'USD', kurlar('40')))
    expect(fiyatBasarili(await f.kurlaYenidenFiyatla(iade, kurlar('41')))).toBe(true)
    expect(m(im.fiyat)).toBe('410')
  })

  it('farklı imzalı askı yüklenince yeniden fiyatlanır; damgasız yükleme fiyatı korur', async () => {
    const k = kurlar('42')
    const imza = k.satisImzasi()
    const f = new SepetFiyatlayici(bosSorgu)
    const iz = new KurYenilemesi()
    const mobil = new SatisSepeti()
    mobil.yukle(sepetKur({ satirlar: [muhtelif(10, 'USD', kurlar('40.5'))], kurImzasi: 'TL=1;USD=40.5' }))
    const eski = new SatisSepeti()
    eski.yukle(sepetKur({ satirlar: [muhtelif(10, 'USD', kurlar('40.5'))] }))
    const bos = new SatisSepeti()
    iz.isaretle([mobil, eski, bos], imza, true)
    expect([eski.kurImzasi, bos.kurImzasi]).toEqual([imza, imza])
    await iz.uygula([mobil, eski, bos], k, f)
    expect([m(mobil.kalemler[0].fiyat), mobil.kurImzasi]).toEqual(['420', imza])
    expect(m(eski.kalemler[0].fiyat)).toBe('405')
    const damgasiz = new SatisSepeti()
    damgasiz.kalemEkle(muhtelif(10, 'USD', kurlar('40.5')))
    iz.isaretle([damgasiz], imza)
    expect(iz.bekliyorMu(damgasiz)).toBe(true)
  })
})
