import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { MusteriEkraniYayini, karsilamaMi } from './musteri-ekrani'
import { SatisSepeti } from './satis-sepeti'
import { SepetKumesi, SonlandirmaAsamasi, SonlandirmaTuru } from './sepet-kumesi'
import { satirKur, sepetKur, type UrunOzeti } from './tipler'

const p = (v: string | number) => Para.oku(String(v))
const urun = (id: number, ad = 'Su', fiyat = '10.00'): UrunOzeti => ({
  uid: 'u' + id,
  kod: 'K' + id,
  ad,
  barkod: '869' + id,
  posFiyat: fiyat,
  kdvOrani: 20,
  kdvDepartmanUid: 'd1',
  birim: 'Adet',
  tartili: false,
  listeIskontosu: null,
  takipYontemi: 0,
})

/** İlk n satış sekmesine birer ürün ekler; ilk sekme etkin kalır. */
function doluKume(n: number): SepetKumesi {
  const k = new SepetKumesi()
  for (let i = 0; i < n; i++) k.sepetler[i].urunEkle(urun(i + 1))
  return k
}

describe('sonlandırma işlemi', () => {
  it('işlem tektir; ikinci başlatma nedeniyle reddedilir; bitince küme serbest kalır', () => {
    const kume = doluKume(2)
    const [s1, s2] = kume.sepetler
    let bildirim = 0
    kume.islemDegisti.dinle(() => bildirim++)
    const islem = kume.baslat(s1, SonlandirmaTuru.Tahsilat, SonlandirmaAsamasi.Odeme)
    expect(islem).not.toBeNull()
    expect(kume.islem).toBe(islem)
    expect([kume.korunuyor(s1), kume.korunuyor(s2)]).toEqual([true, false])
    expect(kume.baslat(s2, SonlandirmaTuru.Askiya, SonlandirmaAsamasi.Askiya)).toBeNull()
    expect(kume.engel()).toEqual({ neden: 'suruyor', sepet: s1 })
    expect(kume.baslat(s1, SonlandirmaTuru.Tahsilat, SonlandirmaAsamasi.Odeme)).toBeNull()
    islem!.asamaYaz(SonlandirmaAsamasi.Tamamlama, 'Kaydediliyor…')
    islem!.asamaYaz(SonlandirmaAsamasi.Tamamlama, 'Kaydediliyor…')
    expect([kume.islem!.asama, kume.islem!.mesaj]).toEqual([SonlandirmaAsamasi.Tamamlama, 'Kaydediliyor…'])
    islem!.bitir()
    islem!.bitir()
    expect(kume.islem).toBeNull()
    expect(kume.korunuyor(s1)).toBe(false)
    expect(kume.engel()).toBeNull()
    expect(bildirim).toBe(3)
    expect(islem!.korur(s1)).toBe(false)
    expect(kume.baslat(new SatisSepeti(), SonlandirmaTuru.Tahsilat, SonlandirmaAsamasi.Odeme)).toBeNull()
  })

  it('açılışta üç sabit sekme: Kasa 1, Kasa 2, İade; ilk sekme etkin', () => {
    const kume = new SepetKumesi()
    expect(kume.sepetler.map((s) => [s.baslik, s.iade])).toEqual([
      ['Kasa 1', false],
      ['Kasa 2', false],
      ['İade', true],
    ])
    expect(kume.etkinSira).toBe(0)
  })

  it('iade sekmesine geçiş; satış biten sekme boşalır, yerinde kalır', () => {
    const kume = doluKume(1)
    const iade = kume.iadeSepeti()
    expect([kume.etkinSira, iade.iade]).toEqual([2, true])
    kume.sec(0)
    kume.etkin.temizle()
    expect(kume.sepetler).toHaveLength(3)
    expect(kume.etkin.baslik).toBe('Kasa 1')
  })

  it('askı için sekme: etkin boş satış sekmesi, yoksa ilk boş satış sekmesi, hepsi doluysa yok', () => {
    const kume = new SepetKumesi()
    expect(kume.askiIcinSepet()).toBe(kume.sepetler[0])
    kume.sepetler[0].urunEkle(urun(1))
    expect(kume.askiIcinSepet()).toBe(kume.sepetler[1])
    expect(kume.etkinSira).toBe(1)
    kume.iadeSepeti()
    kume.sepetler[1].urunEkle(urun(2))
    expect(kume.askiIcinSepet()).toBeNull()
    expect(kume.etkinSira).toBe(2)
  })

  it('askı için sekme: sonlandırması süren boş sekmeye yüklenmez', () => {
    const kume = new SepetKumesi()
    const islem = kume.baslat(kume.sepetler[0], SonlandirmaTuru.Tahsilat, SonlandirmaAsamasi.Odeme)!
    expect(kume.askiIcinSepet()).toBe(kume.sepetler[1])
    islem.bitir()
  })

  it('kurtarma kayıtları aynı adlı ya da aynı türün boş sekmesine yazılır; sığmayan döner', () => {
    const kume = new SepetKumesi()
    const kayit = (ad: string, iade = false) =>
      sepetKur({ baslik: ad, iade, satirlar: [satirKur({ urunUid: 'u1', ad, fiyat: p(10), miktar: p(1), kdvOrani: 20 })] })
    const sigmayan = kume.kurtar([kayit('Kasa 2'), kayit('Eski Sepet'), kayit('Eski İade', true), kayit('Fazla')])
    expect(kume.sepetler.map((s) => [s.baslik, s.kalemler[0]?.ad])).toEqual([
      ['Kasa 1', 'Eski Sepet'],
      ['Kasa 2', 'Kasa 2'],
      ['İade', 'Eski İade'],
    ])
    expect(sigmayan.map((s) => s.baslik)).toEqual(['Fazla'])
    expect(kume.etkinSira).toBe(0)
  })
})

describe('müşteri ekranı', () => {
  it('ödemede işlemin sepetine sabitlenir; seçimde etkini izler', () => {
    const kume = doluKume(2)
    const [s1, s2] = kume.sepetler
    const yayin = new MusteriEkraniYayini(kume)
    const islem = kume.baslat(s1, SonlandirmaTuru.MusteriyeSatis, SonlandirmaAsamasi.MusteriSecimi)!
    kume.sec(1)
    expect(yayin.durum.toplam.esit(s2.toplam)).toBe(true)
    islem.asamaYaz(SonlandirmaAsamasi.Odeme)
    expect(yayin.durum.toplam.esit(s1.toplam)).toBe(true)
    s2.urunEkle(urun(9, 'Çay', '33.00'))
    expect(yayin.durum.toplam.esit(s1.toplam)).toBe(true)
    islem.asamaYaz(SonlandirmaAsamasi.Tamamlama)
    expect(yayin.durum.toplam.esit(s1.toplam)).toBe(true)
    s1.temizle()
    yayin.satisTamamlandi('Teşekkür ederiz!')
    islem.bitir()
    expect(yayin.durum.mesaj).toBeNull()
    expect(yayin.durum.toplam.esit(s2.toplam)).toBe(true)
    yayin.kapat()
  })

  it('etkin sepet boşsa teşekkür kalır; yeni ürün mesajı kaldırır', () => {
    const kume = doluKume(1)
    const s1 = kume.etkin
    kume.sec(1)
    const yayin = new MusteriEkraniYayini(kume)
    const durumlar: (string | null)[] = []
    yayin.dinle((d) => durumlar.push(d.mesaj))
    const islem = kume.baslat(s1, SonlandirmaTuru.Tahsilat, SonlandirmaAsamasi.Odeme)!
    islem.asamaYaz(SonlandirmaAsamasi.Tamamlama)
    s1.temizle()
    yayin.satisTamamlandi('Teşekkür ederiz!')
    islem.bitir()
    expect(yayin.durum.mesaj).toBe('Teşekkür ederiz!')
    expect(karsilamaMi(yayin.durum)).toBe(false)
    kume.etkin.urunEkle(urun(4))
    expect(yayin.durum.mesaj).toBeNull()
    expect(yayin.durum.satirlar.map((s) => [s.ad, s.miktar.metin(), s.birim, s.tutar.metin()])).toEqual([['Su', '1', 'Adet', '10']])
    expect(durumlar.at(-1)).toBeNull()
  })

  it('tek sepet kaynağı; dolu sepette kapanış mesajı gösterilmez; boş mesaj karşılamadır', () => {
    const s = new SatisSepeti()
    const y = new MusteriEkraniYayini(s)
    expect(karsilamaMi(y.durum)).toBe(true)
    s.urunEkle(urun(1))
    y.satisTamamlandi('Teşekkürler')
    expect(y.durum.mesaj).toBeNull()
    s.temizle()
    y.satisTamamlandi('  ')
    expect(karsilamaMi(y.durum)).toBe(true)
    s.iade = true
    s.urunEkle(urun(1))
    expect(y.durum.iade).toBe(true)
  })
})
