import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import {
  birlestirmeIndeksi,
  fisIndirim,
  kirilimCoz,
  listeIskontosuUygula,
  satirBrut,
  satirIndirim,
  satirTutar,
  siralariTamamla,
  toplam,
  yuvarla,
} from './sepet-hesap'
import { IndirimKaynak, IndirimTip, satirKur, sepetKur, type SepetSatiri } from './tipler'

const p = (v: string | number) => Para.oku(String(v))
const satir = (fiyat: string | number, miktar: string | number, kdv: number, tip: IndirimTip = IndirimTip.Yok, deger: string | number = 0): SepetSatiri =>
  satirKur({ urunUid: 'u1', ad: 'ürün', fiyat: p(fiyat), miktar: p(miktar), kdvOrani: kdv, indirimTip: tip, indirimDeger: p(deger) })

describe('kırılım değişmezleri', () => {
  it('tartılı ve indirimli sepetlerde satır toplamı fiş toplamına eşittir, indirim ve tutar eksiye düşmez', () => {
    const fiyatlar = ['0.01', '0.33', '1.99', '10.04', '12.50', '99.99']
    const miktarlar = ['0.35', '0.346', '1', '3', '7']
    const fisler: [IndirimTip, string][] = [[IndirimTip.Yuzde, '10'], [IndirimTip.Yuzde, '33'], [IndirimTip.Tutar, '0.07'], [IndirimTip.Tutar, '1']]
    let sayac = 0
    for (const f1 of fiyatlar)
      for (const f2 of fiyatlar)
        for (const m1 of miktarlar)
          for (const m2 of miktarlar.slice(0, 3))
            for (const [tip, deger] of fisler) {
              const s = sepetKur({
                satirlar: [
                  satirKur({ urunUid: 'u1', ad: 'A', fiyat: p(f1), miktar: p(m1), kdvOrani: 20 }),
                  satirKur({ urunUid: 'u2', ad: 'B', fiyat: p(f2), miktar: p(m2), kdvOrani: 1, indirimTip: IndirimTip.Yuzde, indirimDeger: p(5) }),
                ],
                indirimTip: tip,
                indirimDeger: p(deger),
              })
              const k = kirilimCoz(s)
              expect(Para.topla(k.satirlar.map((x) => x.kdvDahil)).metin()).toBe(yuvarla(toplam(s)).metin())
              for (const x of k.satirlar) {
                expect(x.indirim.negatifMi() || x.kdvDahil.negatifMi()).toBe(false)
              }
              sayac++
            }
    expect(sayac).toBeGreaterThan(2000)
  }, 60_000)

  it.each([
    ['100', '1', 20],
    ['19.99', '3', 20],
    ['7.35', '7', 10],
    ['0.01', '1', 20],
    ['1234.56', '99', 20],
    ['50', '2', 0],
  ])('matrah + KDV = brüt (%s × %s, %%%d)', (fiyat, miktar, kdv) => {
    const k = kirilimCoz(sepetKur({ satirlar: [satir(fiyat, miktar, kdv)] }))
    expect(k.toplamKdvDahil.esit(k.toplamMatrah.topla(k.toplamKdv))).toBe(true)
  })

  it('çok satırlı, farklı oranlı, indirimli fişte değişmez korunur; satır KDV toplamı en çok bir kuruş sapar', () => {
    const k = kirilimCoz(
      sepetKur({
        satirlar: [satir('19.99', 3, 20), satir('7.35', 7, 10, IndirimTip.Yuzde, 15), satir('129.90', 1, 20, IndirimTip.Tutar, '9.90'), satir('0.99', 11, 1)],
        indirimTip: IndirimTip.Yuzde,
        indirimDeger: p(7),
      }),
    )
    expect(k.toplamKdvDahil.esit(k.toplamMatrah.topla(k.toplamKdv))).toBe(true)
    expect(Para.topla(k.satirlar.map((r) => r.kdv)).cikar(k.toplamKdv).mutlak().kucukEsit(p('0.01'))).toBe(true)
  })

  it('küçük tutarlı satırlarda da değişmez korunur', () => {
    const k = kirilimCoz(sepetKur({ satirlar: [satir('0.07', 1, 20), satir('0.07', 1, 20), satir('0.07', 1, 20)] }))
    expect(k.toplamKdvDahil.esit(k.toplamMatrah.topla(k.toplamKdv))).toBe(true)
  })
})

describe('indirim kuralları', () => {
  it('fiş indirimi satırlara oransal dağıtılır', () => {
    const k = kirilimCoz(sepetKur({ satirlar: [satir(100, 1, 20), satir(300, 1, 20)], indirimTip: IndirimTip.Tutar, indirimDeger: p(40) }))
    expect(k.satirlar[0].indirim.metin()).toBe('10')
    expect(k.satirlar[1].indirim.metin()).toBe('30')
    expect(k.toplamKdvDahil.metin()).toBe('360')
  })

  it('tutar indiriminin üst sınırı brüttür', () => {
    const s = satir(50, 2, 20, IndirimTip.Tutar, 500)
    expect(satirIndirim(s).metin()).toBe('100')
    expect(satirTutar(s).sifirMi()).toBe(true)
  })

  it('bedava tüm brütü indirir', () => {
    const s = satir('33.33', 3, 20, IndirimTip.Bedava)
    expect(satirIndirim(s).esit(satirBrut(s))).toBe(true)
    expect(satirTutar(s).sifirMi()).toBe(true)
  })

  it('fiş indirimi ara toplamı aşamaz', () => {
    const s = sepetKur({ satirlar: [satir(10, 1, 20)], indirimTip: IndirimTip.Tutar, indirimDeger: p(999) })
    expect(fisIndirim(s).metin()).toBe('10')
    expect(toplam(s).sifirMi()).toBe(true)
  })
})

describe('yuvarlama', () => {
  it('yarımda sıfırdan uzağa yuvarlar', () => {
    expect(yuvarla(p('1.005')).metin()).toBe('1.01')
    expect(yuvarla(p('2.675')).metin()).toBe('2.68')
    expect(yuvarla(p('-1.005')).metin()).toBe('-1.01')
  })

  it('işaretli sıfır üretmez', () => {
    for (const v of ['-0.001', '-0.004', '-0.0000001', '0', '-0']) expect(yuvarla(p(v)).metin()).not.toContain('-')
  })

  it('bedava satır ve fiş indirimi bir arada eksiye düşmez', () => {
    const k = kirilimCoz(sepetKur({ satirlar: [satir('1967.669', 11, 0, IndirimTip.Bedava)], indirimTip: IndirimTip.Tutar, indirimDeger: p('217.57') }))
    expect(k.toplamKdvDahil.sifirMi()).toBe(true)
    expect(k.toplamMatrah.sifirMi()).toBe(true)
    expect(k.toplamKdv.sifirMi()).toBe(true)
    expect(k.toplamKdvDahil.metin()).not.toContain('-')
    expect(k.satirlar[0].indirim.esit(k.satirlar[0].brut)).toBe(true)
  })

  it('hiçbir satır negatif tutar üretmez', () => {
    for (const fiyat of ['1967.669', '0.005', '33.333', '9.999']) {
      const k = kirilimCoz(sepetKur({ satirlar: [satir(fiyat, 7, 20, IndirimTip.Bedava)], indirimTip: IndirimTip.Yuzde, indirimDeger: p(13) }))
      expect(k.toplamKdvDahil.negatifMi()).toBe(false)
      expect(k.satirlar[0].matrah.negatifMi()).toBe(false)
      expect(k.toplamKdvDahil.esit(k.toplamMatrah.topla(k.toplamKdv))).toBe(true)
    }
  })

  it('boş sepet sıfır verir', () => {
    const k = kirilimCoz(sepetKur({ indirimTip: IndirimTip.Yuzde, indirimDeger: p(10) }))
    expect(k.satirlar).toHaveLength(0)
    expect(k.toplamKdvDahil.sifirMi()).toBe(true)
  })
})

describe('birleşme ve sıra', () => {
  it('aynı ürün ve fiyat birleşir; elle indirimli, seri ya da farklı lot birleşmez', () => {
    const a = satir(10, 1, 20)
    expect(birlestirmeIndeksi([a], { ...satir(10, 1, 20), kimlik: 'x' })).toBe(0)
    expect(birlestirmeIndeksi([a], satir(11, 1, 20))).toBe(-1)
    expect(birlestirmeIndeksi([{ ...a, indirimTip: IndirimTip.Yuzde, indirimDeger: p(5) }], satir(10, 1, 20))).toBe(-1)
    expect(birlestirmeIndeksi([{ ...a, seriNolar: ['S1'] }], satir(10, 1, 20))).toBe(-1)
    expect(birlestirmeIndeksi([{ ...a, lotNo: 'L1' }], satir(10, 1, 20))).toBe(-1)
    expect(birlestirmeIndeksi([{ ...a, kaynakSatirUid: 'k1' }], satir(10, 1, 20))).toBe(-1)
  })

  it('muhtelif satır ad, KDV, birim ve döviz beyanıyla birleşir', () => {
    const m = satirKur({ ad: 'Muhtelif', fiyat: p(5), miktar: p(1), kdvOrani: 10 })
    expect(birlestirmeIndeksi([m], satirKur({ ad: 'Muhtelif', fiyat: p(5), miktar: p(1), kdvOrani: 10 }))).toBe(0)
    expect(birlestirmeIndeksi([m], satirKur({ ad: 'Muhtelif', fiyat: p(5), miktar: p(1), kdvOrani: 20 }))).toBe(-1)
    expect(birlestirmeIndeksi([m], satirKur({ ad: 'Muhtelif', fiyat: p(5), miktar: p(1), kdvOrani: 20 }), false)).toBe(0)
    expect(birlestirmeIndeksi([m], satirKur({ ad: 'Muhtelif', fiyat: p(5), miktar: p(1), kdvOrani: 10, dovizKodu: 'USD', dovizFiyati: p(1) }))).toBe(-1)
  })

  it('dağıtım sırası eksik satırları sona numaralar, negatif sıra hatadır', () => {
    const s = siralariTamamla([{ ...satir(1, 1, 0), dagitimSirasi: 3 }, satir(1, 1, 0), satir(1, 1, 0)])
    expect(s.map((x) => x.dagitimSirasi)).toEqual([3, 4, 5])
    expect(() => siralariTamamla([{ ...satir(1, 1, 0), dagitimSirasi: -1 }])).toThrow()
  })
})

describe('liste iskontosu kuralı', () => {
  const oneri = { oran: p(10), listeUid: 'L', satirUid: 'R' }

  it('öneri liste kaynaklı yüzde kayıt olarak yazılır, öneri kalkınca kayıt da kalkar', () => {
    const s = listeIskontosuUygula(satir(100, 1, 20), oneri)
    expect(s.indirimTip).toBe(IndirimTip.Yuzde)
    expect(s.indirimKaynak).toBe(IndirimKaynak.FiyatListesi)
    expect(s.listeIskontoListeUid).toBe('L')
    const kalkti = listeIskontosuUygula(s, null)
    expect(kalkti.indirimTip).toBe(IndirimTip.Yok)
    expect(kalkti.listeIskontoSatirUid).toBeUndefined()
  })

  it('elle indirim, reddedilmiş öneri ve kapsam dışı satır değişmez', () => {
    const elle = satir(100, 1, 20, IndirimTip.Tutar, 5)
    expect(listeIskontosuUygula(elle, oneri)).toBe(elle)
    const red = { ...satir(100, 1, 20), listeIskontosuReddedildi: true }
    expect(listeIskontosuUygula(red, oneri)).toBe(red)
    const iade = { ...satir(100, 1, 20), kaynakSatirUid: 'k' }
    expect(listeIskontosuUygula(iade, oneri)).toBe(iade)
  })
})
