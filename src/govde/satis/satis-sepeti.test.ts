import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { SatisSepeti } from './satis-sepeti'
import { kirilimCoz, toplam } from './sepet-hesap'
import { SepetKumesi } from './sepet-kumesi'
import { IndirimKaynak, IndirimTip, PosIptalTuru, satirKur, sepetKur, type UrunOzeti } from './tipler'

const p = (v: string | number) => Para.oku(String(v))
const urun = (uid: string, id: number, ad: string, fiyat: string, kdv = 20, g: Partial<UrunOzeti> = {}): UrunOzeti => ({
  uid,
  kod: 'K' + id,
  ad,
  barkod: '869' + id,
  posFiyat: fiyat,
  kdvOrani: kdv,
  kdvDepartmanUid: '',
  birim: 'Adet',
  tartili: false,
  listeIskontosu: null,
  takipYontemi: 0,
  ...g,
})

describe('SatisSepeti', () => {
  it('istisna kodu satıra damgalanır ve kilitliyken değişmez', () => {
    const s = new SatisSepeti()
    const k = s.urunEkle(urun('istisna', 1, 'Ürün', '5', 0))
    s.istisnaKodunuYaz(k.kimlik, ' 351 ')
    expect(k.kdvIstisnaKodu).toBe('351')
    expect(k.satir().kdvIstisnaKodu).toBe('351')
    s.fiyatKilitle()
    expect(() => s.istisnaKodunuYaz(k.kimlik, '301')).toThrow()
    expect(k.kdvIstisnaKodu).toBe('351')
  })

  it('KDV %0 olmayan satıra istisna kodu yazılmaz', () => {
    const s = new SatisSepeti()
    const k = s.urunEkle(urun('a', 1, 'Ürün', '5', 20))
    expect(() => s.istisnaKodunuYaz(k.kimlik, '351')).toThrow()
  })

  it('kurtarma askı bağını korur', () => {
    const k = new SepetKumesi()
    k.kurtar([sepetKur({ satirlar: [satirKur({ urunUid: 'u1', ad: 'Su', fiyat: p(10), miktar: p(1), kdvOrani: 1 })], askiUid: 'aski-5' })])
    expect(k.etkin.askiUid).toBe('aski-5')
  })

  it('aynı ürün birleşir, farklı ürün ayrı satırdır', () => {
    const s = new SatisSepeti()
    let degisti = 0
    s.degisti.dinle(() => degisti++)
    s.urunEkle(urun('a', 1, 'Su', '7.50'))
    s.urunEkle(urun('a', 1, 'Su', '7.50'), p(2))
    s.urunEkle(urun('b', 2, 'Ekmek', '12.00'))
    expect(s.kalemler).toHaveLength(2)
    expect(s.kalemler[0].miktar.metin()).toBe('3')
    expect(s.toplam.metin()).toBe('34.5')
    expect(s.adetSayisi.metin()).toBe('4')
    expect(s.bos).toBe(false)
    expect(degisti).toBeGreaterThanOrEqual(3)
  })

  it('fiyatı çözülmemiş ya da sıfır ürün satılmaz', () => {
    const s = new SatisSepeti()
    expect(() => s.urunEkle(urun('a', 1, 'Su', ''))).toThrow(/çözülemedi/)
    expect(() => s.urunEkle(urun('a', 1, 'Su', '0'))).toThrow(/sıfır/)
  })

  it('miktar azaltma ve silme iz bırakır, temizleme izi siler', () => {
    const an = new Date(Date.UTC(2026, 8, 15, 12))
    const s = new SatisSepeti({ saat: () => an })
    const k = s.urunEkle(urun('a', 1, 'Su', '7.50'), p(3))
    s.miktarYaz(k.kimlik, p(2))
    const e = s.urunEkle(urun('b', 2, 'Ekmek', '12.00'))
    s.kalemSil(e.kimlik)
    expect(s.posIptalleri).toHaveLength(2)
    expect(s.posIptalleri[0].tur).toBe(PosIptalTuru.Azaltildi)
    expect(s.posIptalleri[0].miktar.metin()).toBe('1')
    expect(s.posIptalleri[0].tutar.metin()).toBe('7.5')
    expect(s.posIptalleri[1].tur).toBe(PosIptalTuru.Silindi)
    expect(s.posIptalleri[1].tutar.metin()).toBe('12')
    expect(s.posIptalleri[1].an).toBe(an.toISOString())
    expect(s.kalemler).toHaveLength(1)
    s.miktarYaz(k.kimlik, p(5))
    expect(s.posIptalleri).toHaveLength(2)
    s.miktarYaz(k.kimlik, p(0))
    expect(s.kalemler).toHaveLength(0)
    expect(s.posIptalleri).toHaveLength(3)
    s.temizle()
    expect(s.posIptalleri).toHaveLength(0)
    expect(s.bos).toBe(true)
  })

  it('indirimler ve görüntü aynı hesabı tutar; elle indirimli satıra aynı ürün yeni satır açar', () => {
    const s = new SatisSepeti()
    const a = s.urunEkle(urun('a', 1, 'A', '100.00'))
    s.urunEkle(urun('b', 2, 'B', '50.00'))
    s.kalemIndirimi(a.kimlik, IndirimTip.Yuzde, p(50))
    s.fisIndirimi(IndirimTip.Yuzde, p(10))
    expect(s.araToplam.metin()).toBe('100')
    expect(s.fisIndirimTutari.metin()).toBe('10')
    expect(s.toplam.metin()).toBe('90')
    expect(s.toplamIndirim.metin()).toBe('60')
    expect(a.indirimVar).toBe(true)
    expect(a.indirimKaynak).toBe(IndirimKaynak.Manuel)
    const g = s.goruntu()
    expect(toplam(g).metin()).toBe('90')
    expect(kirilimCoz(g).toplamKdvDahil.metin()).toBe('90')
    s.urunEkle(urun('a', 1, 'A', '100.00'))
    expect(s.kalemler).toHaveLength(3)
  })

  it('yükle askıdan geleni birebir kurar; son kalemi tekrarla miktarı artırır', () => {
    const kaynak = sepetKur({
      satirlar: [satirKur({ urunUid: 'u1', ad: 'A', fiyat: p(10), miktar: p(2), kdvOrani: 20, lotNo: 'L1' })],
      indirimTip: IndirimTip.Tutar,
      indirimDeger: p(3),
      iade: true,
      askiUid: 'aski-7',
      kuponKod: 'K',
      posIptalleri: [{ ad: 'x', tur: PosIptalTuru.Silindi, miktar: p(1), tutar: p(1), an: new Date(0).toISOString(), clientUid: '' }],
    })
    const s = new SatisSepeti()
    s.yukle(kaynak)
    expect(s.toplam.metin()).toBe('17')
    expect(s.iade).toBe(true)
    expect(s.askiUid).toBe('aski-7')
    expect(s.kalemler[0].lotNo).toBe('L1')
    expect(s.posIptalleri).toHaveLength(1)
    const g = s.goruntu()
    expect(g.indirimTip).toBe(kaynak.indirimTip)
    expect(g.indirimDeger.esit(kaynak.indirimDeger)).toBe(true)
    expect(g.kuponKod).toBe('K')
    expect(g.satirlar[0]).toEqual({ ...kaynak.satirlar[0], kimlik: g.satirlar[0].kimlik, dagitimSirasi: 1 })
    expect(g.posIptalleri[0]).toEqual(kaynak.posIptalleri[0])
    s.sonKalemiTekrarla()
    expect(s.kalemler[0].miktar.metin()).toBe('3')
    expect(new SatisSepeti().sonKalemiTekrarla()).toBeNull()
  })

  it('tahsilat damgası sepeti kilitler ve anahtarı sabitler; vazgeçme damgayı kaldırır, kayıtlı fatura kaldırmaz', () => {
    const s = new SatisSepeti()
    s.urunEkle(urun('a', 1, 'A', '10'))
    const a1 = s.tahsilatAnahtari
    expect(s.tahsilatAnahtari).toBe(a1)
    s.urunEkle(urun('a', 1, 'A', '10'))
    expect(s.tahsilatAnahtari).not.toBe(a1)
    const damga = { anahtar: 'anahtar-1', faturali: false, odemeler: [], secenekler: {} as never }
    s.tahsilatiDamgala(damga)
    expect(s.tahsilatKilitli).toBe(true)
    expect(s.tahsilatAnahtari).toBe('anahtar-1')
    expect(() => s.urunEkle(urun('a', 1, 'A', '10'))).toThrow()
    s.tahsilatDamgasiniKaldir()
    expect(s.tahsilatKilitli).toBe(false)
    s.tahsilatiDamgala({ ...damga, fatura: { uid: 'f1', belgeNo: 'M-1' } })
    s.tahsilatDamgasiniKaldir()
    expect(s.tahsilatKilitli).toBe(true)
    expect(s.geriAlinanFaturaninDamgasiniKaldir('f1')).toBe(true)
    expect(s.tahsilatKilitli).toBe(false)
  })

  it('liste seçimi yalnız boş, kilitsiz ve satış sepetinde doğrudan yazılır', () => {
    const s = new SatisSepeti()
    expect(s.fiyatSeciminiYaz('L1', 'Toptan')).toBe(true)
    expect(s.standartKip).toBe(false)
    s.urunEkle(urun('a', 1, 'A', '10'))
    expect(s.fiyatSeciminiYaz('L2', 'Diğer')).toBe(false)
    const iade = new SatisSepeti()
    iade.iade = true
    expect(iade.fiyatSeciminiYaz('L1', 'x')).toBe(false)
  })

  it('kampanya payı KDV dahil tutar indirimi olarak yazılır; elle indirimli satıra dokunulmaz; promosyon kalkınca geri alınır', () => {
    const s = new SatisSepeti()
    const a = s.urunEkle(urun('a', 1, 'A', '120', 20))
    const b = s.urunEkle(urun('b', 2, 'B', '50', 20))
    s.kalemIndirimi(b.kimlik, IndirimTip.Yuzde, p(10))
    const promosyon = { uid: 'P1', ad: 'Kampanya', indirim: p(12) }
    s.kampanyaUygula(new Map([[a.kimlik, p(10)], [b.kimlik, p(5)]]), promosyon)
    expect(a.indirimKaynak).toBe(IndirimKaynak.Kampanya)
    expect(a.indirimTip).toBe(IndirimTip.Tutar)
    expect(a.indirimDeger.metin()).toBe('12')
    expect(b.indirimKaynak).toBe(IndirimKaynak.Manuel)
    expect(s.promosyon?.uid).toBe('P1')
    s.kampanyaUygula(new Map(), null)
    expect(a.indirimTip).toBe(IndirimTip.Yok)
    expect(s.promosyon).toBeUndefined()
  })
})
