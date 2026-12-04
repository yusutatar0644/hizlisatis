import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { jsonOku, jsonYaz, JsonSayi } from './json-sayi'
import { satisFaturasiKur } from './satis-faturasi'
import { SatisSepeti } from './satis-sepeti'
import { modernPosHesapla } from './modern-pos-hesap'
import {
  acikSepetleriOku,
  acikSepetleriSil,
  acikSepetleriYaz,
  kurtarmaAnahtari,
  kurtarmaKarari,
  sepetJsonOku,
  sepetJsonYaz,
  type KurtarmaDeposu,
} from './sepet-json'
import { webSepetDegeri, webSepetOku } from './web-sepet-json'
import {
  IndirimKaynak,
  IndirimTip,
  odemeKur,
  OdemeYontemi,
  PosIptalTuru,
  satirKur,
  seceneklerKur,
  sepetKur,
  type Sepet,
  type SepetSatiri,
} from './tipler'

const p = (v: string | number) => Para.oku(String(v))
const satir = (id: number, sira = 0): SepetSatiri =>
  satirKur({ urunUid: 'u' + id, kimlik: `30000000-0000-0000-0000-${String(id).padStart(12, '0')}`, ad: 'Kalem', fiyat: p(1), miktar: p(1), kdvOrani: 20, dagitimSirasi: sira })
const modernGirdi = (s: Sepet) => ({ satirlar: [...s.satirlar], indirimTip: s.indirimTip, indirimDeger: s.indirimDeger })
const webTur = (s: Sepet) => webSepetOku(jsonOku(jsonYaz(webSepetDegeri(s, null))))!

function doluSepet(): Sepet {
  return sepetKur({
    baslik: 'Sepet 3',
    satirlar: [
      satirKur({
        urunUid: 'u1',
        kod: 'K1',
        barkod: '8691',
        ad: 'Çay',
        fiyat: p('12.35'),
        miktar: p('1.250'),
        kdvOrani: 10,
        kdvDepartmani: 'd1',
        birim: 'Kg',
        indirimTip: IndirimTip.Yuzde,
        indirimDeger: p(5),
        lotNo: 'L1',
        skt: '2027-01-31',
        personelUid: 'p1',
        personelAd: 'Ayşe',
        dagitimSirasi: 1,
      }),
      satirKur({ urunUid: 'u2', ad: 'Simit', fiyat: p(10), miktar: p(1), kdvOrani: 1, kaynakSatirUid: 'k9', kaynakCariUid: 'c3', seriNolar: ['S1'], dagitimSirasi: 2 }),
    ],
    indirimTip: IndirimTip.Tutar,
    indirimDeger: p('2.5'),
    iade: true,
    askiUid: 'aski-1',
    kuponKod: 'K-1',
    promosyon: { uid: 'pr', ad: 'Kampanya', indirim: p(3) },
    fiyatListesiUid: 'L1',
    fiyatListesiAdi: 'Toptan',
    fiyatRevizyonu: 7,
    kurImzasi: 'EUR=1;TL=1;USD=41.2345',
    posIptalleri: [{ ad: 'Su', tur: PosIptalTuru.Silindi, miktar: p(1), tutar: p('7.5'), an: '2026-09-01T10:00:00.000Z', clientUid: 'iz-1' }],
  })
}

describe('açık sepet kurtarma JSON’u', () => {
  it('bütün alanlar gidip gelir', () => {
    const s = doluSepet()
    const geri = sepetJsonOku(sepetJsonYaz(s))!
    expect(geri.satirlar.map((x) => ({ ...x, fiyat: x.fiyat.metin(), miktar: x.miktar.metin(), indirimDeger: x.indirimDeger.metin() }))).toEqual(
      s.satirlar.map((x) => ({ ...x, fiyat: x.fiyat.metin(), miktar: x.miktar.metin(), indirimDeger: x.indirimDeger.metin() })),
    )
    expect([geri.baslik, geri.iade, geri.askiUid, geri.kuponKod, geri.fiyatListesiUid, geri.fiyatListesiAdi, geri.fiyatRevizyonu, geri.kurImzasi]).toEqual([
      'Sepet 3',
      true,
      'aski-1',
      'K-1',
      'L1',
      'Toptan',
      7,
      'EUR=1;TL=1;USD=41.2345',
    ])
    expect([geri.indirimTip, geri.indirimDeger.metin(), geri.promosyon?.indirim.metin()]).toEqual([IndirimTip.Tutar, '2.5', '3'])
    expect(geri.posIptalleri[0]).toEqual({ ...s.posIptalleri[0], miktar: geri.posIptalleri[0].miktar, tutar: geri.posIptalleri[0].tutar })
    expect(geri.posIptalleri[0].tutar.metin()).toBe('7.5')
  })

  it('tahsilat damgası korunur; kurtarma kararı tahsilatlı sepette sormaz', () => {
    const t = { ...sepetKur({ satirlar: [satir(1)] }), tahsilatAnahtari: 'a-1' }
    const damgali: Sepet = {
      ...t,
      tahsilat: { anahtar: 'a-1', odemeler: [odemeKur({ yontem: OdemeYontemi.Kart, tutar: p(1), hesapUid: 'h2' })], secenekler: seceneklerKur({ musteriUid: 'c1' }), fatura: { uid: 'f1', belgeNo: 'M-1' } },
    }
    const geri = sepetJsonOku(sepetJsonYaz(damgali))!
    expect(geri.tahsilatAnahtari).toBe('a-1')
    expect(geri.tahsilat?.fatura).toEqual({ uid: 'f1', belgeNo: 'M-1' })
    expect(geri.tahsilat?.odemeler[0].tutar.metin()).toBe('1')
    expect(geri.tahsilat?.secenekler.musteriUid).toBe('c1')
    expect(kurtarmaKarari([t, geri])).toEqual({ sormadanYukle: true, sepetSayisi: 2, satirSayisi: 2 })
    expect(kurtarmaKarari([t]).sormadanYukle).toBe(false)
  })

  it('bozuk ve boş kayıt okunmaz', () => {
    for (const ham of ['', '  ', null, '{', '[]', '"x"', '{"satirlar":{}}', '{"satirlar":[{"fiyat":"abc"}]}', '{"iade":"evet"}', '{"indirimTip":99}']) {
      expect(sepetJsonOku(ham)).toBeNull()
    }
    expect(sepetJsonOku('{}')?.satirlar).toEqual([])
  })

  it('kayıt kullanıcı başınadır; boş sepet yazılmaz, fazla eski kayıt silinir', async () => {
    const kayitlar = new Map<string, string>()
    const depo: KurtarmaDeposu = {
      sepetYaz: (sekme, govde) => void (govde === null ? kayitlar.delete(sekme) : kayitlar.set(sekme, govde)),
      sepetler: () => [...kayitlar].map(([sekme, govde]) => ({ sekme, govde })),
    }
    const dolu = sepetKur({ satirlar: [satir(1)] })
    await acikSepetleriYaz(depo, 'f1', 'ali', [dolu, sepetKur(), dolu, dolu])
    await acikSepetleriYaz(depo, 'f1', 'veli', [dolu])
    expect([...kayitlar.keys()].sort()).toEqual(['f1|ali|0', 'f1|ali|1', 'f1|ali|2', 'f1|veli|0'])
    kayitlar.set('f1|ali|x', '{}')
    kayitlar.set(kurtarmaAnahtari('f1', 'ali', 7), '{bozuk')
    await acikSepetleriYaz(depo, 'f1', 'ali', [dolu])
    expect([...kayitlar.keys()].sort()).toEqual(['f1|ali|0', 'f1|ali|x', 'f1|veli|0'])
    expect(await acikSepetleriOku(depo, 'f1', 'ali')).toHaveLength(1)
    expect(await acikSepetleriOku(depo, 'f2', 'ali')).toHaveLength(0)
    expect(await acikSepetleriOku(depo, 'f1', '')).toHaveLength(0)
    await acikSepetleriSil(depo, 'f1', 'ali')
    expect([...kayitlar.keys()].sort()).toEqual(['f1|ali|x', 'f1|veli|0'])
  })
})

describe('askı JSON’u (ortak biçim)', () => {
  it('para JSON sayısıdır; satır ve başlık alanları gidip gelir', () => {
    const s = doluSepet()
    const metin = jsonYaz(webSepetDegeri(s, 'aski-1'))
    expect(metin).toContain('"fiyat":12.35')
    expect(metin).toContain('"miktar":1.25')
    const o = jsonOku(metin) as Record<string, unknown>
    expect(o.isIade).toBe(true)
    const geri = webTur(s)
    expect(geri.satirlar.map((x) => [x.urunUid, x.fiyat.metin(), x.miktar.metin(), x.kdvOrani, x.birim, x.lotNo, x.skt, x.personelUid, x.dagitimSirasi])).toEqual([
      ['u1', '12.35', '1.25', 10, 'Kg', 'L1', '2027-01-31', 'p1', 1],
      ['u2', '10', '1', 1, 'Adet', undefined, undefined, undefined, 2],
    ])
    expect([geri.satirlar[1].kaynakSatirUid, geri.satirlar[1].kaynakCariUid, geri.satirlar[1].seriNolar]).toEqual(['k9', 'c3', ['S1']])
    expect([geri.satirlar[0].indirimTip, geri.satirlar[0].indirimDeger.metin(), geri.satirlar[0].indirimKaynak]).toEqual([IndirimTip.Yuzde, '5', IndirimKaynak.Manuel])
    expect([geri.baslik, geri.iade, geri.indirimTip, geri.indirimDeger.metin(), geri.kuponKod, geri.promosyon?.uid]).toEqual([
      'Sepet 3',
      true,
      IndirimTip.Tutar,
      '2.5',
      'K-1',
      'pr',
    ])
    expect([geri.fiyatListesiUid, geri.fiyatListesiAdi, geri.fiyatRevizyonu, geri.kurImzasi]).toEqual(['L1', 'Toptan', 7, 'EUR=1;TL=1;USD=41.2345'])
    expect(geri.posIptalleri.map((v) => [v.ad, v.tur, v.miktar.metin(), v.tutar.metin(), v.clientUid])).toEqual([['Su', PosIptalTuru.Silindi, '1', '7.5', 'iz-1']])
  })

  it('nesne olmayan değer okunmaz; eksik alanlar varsayılandır', () => {
    expect(webSepetOku(null)).toBeNull()
    expect(webSepetOku([])).toBeNull()
    expect(webSepetOku(new JsonSayi('1'))).toBeNull()
    const bos = webSepetOku({})!
    expect([bos.satirlar.length, bos.baslik, bos.iade, bos.indirimTip, bos.kuponKod]).toEqual([0, 'Sepet', false, IndirimTip.Yok, ''])
  })
})

describe('kalıcı sepet sırası', () => {
  it('ekleme, birleşme, yeniden sıralama ve iki kurtarma biçimi sırayı korur', () => {
    const sepet = new SatisSepeti()
    const a = sepet.kalemEkle(satir(1))
    const b = sepet.kalemEkle(satir(2))
    expect([a.satir().dagitimSirasi, b.satir().dagitimSirasi]).toEqual([1, 2])
    sepet.kalemEkle(satir(1))
    expect([a.satir().dagitimSirasi, b.satir().dagitimSirasi]).toEqual([1, 2])
    const g = sepet.goruntu()
    const ters = { ...g, satirlar: [...g.satirlar].reverse() }
    for (const geri of [sepetJsonOku(sepetJsonYaz(ters))!, webTur(ters)]) {
      const yeni = new SatisSepeti()
      yeni.yukle(geri)
      expect(yeni.kalemler.map((k) => k.satir().dagitimSirasi)).toEqual([2, 1])
      expect(yeni.kalemEkle(satir(3)).satir().dagitimSirasi).toBe(3)
    }
  })

  it.each([false, true])('küçük fiş payında yeniden sıralama ekonomik satırdan pay koparmaz (aynı sıra: %s)', (ayniSira) => {
    const a = satir(2, ayniSira ? 10 : 20)
    const b = satir(1, 10)
    const sepet = sepetKur({ satirlar: [a, b], indirimTip: IndirimTip.Tutar, indirimDeger: p('0.01') })
    const ilk = modernPosHesapla(modernGirdi(sepet))
    const yeni = modernPosHesapla(modernGirdi({ ...sepet, satirlar: [b, a] }))
    expect(yeni.satirlar[1]).toEqual(ilk.satirlar[0])
    expect(yeni.satirlar[0]).toEqual(ilk.satirlar[1])
    const g = satisFaturasiKur(sepet, [], seceneklerKur({ musteriUid: 'm1' }), '40000000-0000-0000-0000-000000000001')
    expect(g.lines.map((l) => l.allocationSequence)).toEqual([a.dagitimSirasi, b.dagitimSirasi])
  })

  it('eski kurtarmanın eksik sırası bir kez tamamlanır; negatif ve taşma sepeti boşaltmaz', () => {
    const sepet = new SatisSepeti()
    sepet.yukle(sepetKur({ satirlar: [satir(1, 10), satir(2)] }))
    expect(sepet.kalemler.map((k) => k.satir().dagitimSirasi)).toEqual([10, 11])
    const kayit = sepet.goruntu()
    sepet.yukle({ ...kayit, satirlar: [...kayit.satirlar].reverse() })
    expect(sepet.kalemler.map((k) => k.satir().dagitimSirasi)).toEqual([11, 10])
    expect(() => sepet.yukle(sepetKur({ satirlar: [satir(3, -1)] }))).toThrow()
    expect(sepet.kalemler).toHaveLength(2)
    expect(() => sepet.yukle(sepetKur({ satirlar: [satir(3, 2147483647), satir(4)] }))).toThrow(RangeError)
    expect(sepet.kalemler).toHaveLength(2)
  })

  it('opak kurtarma kimliği kararlı sırayla telde sabit kalır', () => {
    const a = { ...satir(1, 10), kimlik: 'eski-opak-a' }
    const b = { ...satir(2, 20), kimlik: 'eski-opak-b' }
    const sepet = sepetKur({ satirlar: [a, b], indirimTip: IndirimTip.Tutar, indirimDeger: p('0.01') })
    const sec = seceneklerKur({ musteriUid: 'm1', kesimAni: new Date(Date.UTC(2026, 9, 3, 9)).toISOString() })
    const uid = '40000000-0000-0000-0000-000000000001'
    const ilk = satisFaturasiKur(sepet, [], sec, uid)
    const yeni = satisFaturasiKur({ ...sepet, satirlar: [b, a] }, [], sec, uid)
    expect(yeni.lines[1]).toEqual(ilk.lines[0])
    expect(yeni.lines[0]).toEqual(ilk.lines[1])
  })
})
