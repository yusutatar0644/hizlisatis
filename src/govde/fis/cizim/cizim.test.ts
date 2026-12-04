import { describe, expect, it } from 'vitest'

import { sahteOlcer, sahteTuval } from '../test-araclari'
import { barkodModulleri, cubuklar, modulGenisligi } from './barkod'
import { cizimiRasterla } from './cizim'
import { fisDilimCizimi, fisOlcusu, fisRasteri, fisYerlestir, fisYuksekligi } from './fis'
import { koyuMu, metniSar, mmKutusu, mmdenNokta, ptdenNokta, tabanCizgisi } from './olcu'

describe('ölçü çevirileri (203 dpi)', () => {
  it('mm ve punto noktaya çevrilir', () => {
    expect(mmdenNokta(25.4, 203)).toBe(203)
    expect(mmdenNokta(72, 203)).toBe(575)
    expect(ptdenNokta(72, 203)).toBe(203)
  })

  it('mm kutusu kenarları ayrı yuvarlar (kayma birikmez)', () => {
    const a = mmKutusu({ x: 2, y: 1.5, w: 66, h: 7 }, 203)
    expect(a).toEqual({ x: 16, y: 12, w: 527, h: 56 })
    const b = mmKutusu({ x: 68, y: 8.5, w: 2, h: 1 }, 203)
    expect(b.x).toBe(a.x + a.w) // komşu kutular boşluksuz birleşir
  })

  it('taban çizgisi CSS satır kutusundan türer', () => {
    // 1.15 satır yüksekliği, 20 px yazı: (23 − 22.34) / 2 + 18.1
    expect(tabanCizgisi(0, 23, 20)).toBeCloseTo(18.43, 2)
  })
})

describe('renk → mürekkep', () => {
  it('beyaza yakın tonlar basılmaz, gri ve renkli yazılar basılır', () => {
    expect(koyuMu('#0f172a')).toBe(true)
    expect(koyuMu('#94a3b8')).toBe(true)
    expect(koyuMu('#16a34a')).toBe(true)
    expect(koyuMu('#fff')).toBe(false)
    expect(koyuMu('#f1f5f9')).toBe(false)
    expect(koyuMu('')).toBe(false)
    expect(koyuMu('rgb(0, 0, 0)')).toBe(true)
    expect(koyuMu('tanımsız')).toBe(true)
  })
})

describe('metin sarma (HTML div kuralı)', () => {
  it('kelimeler boşlukta sarılır, uzun kelime bölünmez', () => {
    // sahte ölçer: karakter başına 5 nokta (10px font)
    expect(metniSar('Portakal Suyu 1L', 60, sahteOlcer, '10px a')).toEqual(['Portakal', 'Suyu 1L'])
    expect(metniSar('Çokuzunkelimetekbaşına', 30, sahteOlcer, '10px a')).toEqual(['Çokuzunkelimetekbaşına'])
  })
})

describe('barkod modülleri', () => {
  it('EAN-13 95 modüldür, siyahla başlar ve biter', () => {
    const m = barkodModulleri('EAN13', '8690123456789')!
    expect(m).toMatch(/^1[01]*1$/)
    expect(m.length).toBe(95)
  })

  it('modül genişliği tam noktadır; kutudan dar barkod en az 1 noktalık modülle basılır', () => {
    expect(modulGenisligi(250, 95)).toBe(2)
    expect(modulGenisligi(50, 95)).toBe(1)
    expect(modulGenisligi(1000, 95, 3)).toBe(3)
  })

  it('çubuklar ardışık siyah modülleri birleştirir', () => {
    expect(cubuklar('1101', 5, 0, 2, 10)).toEqual([
      { tur: 'dolgu', siyah: true, x: 5, y: 0, w: 4, h: 10 },
      { tur: 'dolgu', siyah: true, x: 11, y: 0, w: 2, h: 10 },
    ])
  })
})

describe('fiş çizimi (ortak çizim kuralı, kasa FisRaster)', () => {
  it.each([
    [203, 58, 384, 12, 384, 24, 80],
    [203, 80, 576, 12, 576, 24, 80],
    [300, 58, 567, 17, 544, 34, 118],
    [300, 80, 850, 17, 816, 34, 118],
    [600, 58, 1134, 35, 1120, 70, 236],
    [600, 80, 1701, 35, 1680, 70, 236],
  ])('%i dpi %i mm: basılabilir %i, hücre %i, W %i, satır %i, barkod %i', (dpi, kagit, basilabilir, hucre, genislik, satir, barkod) => {
    const o = fisOlcusu(kagit, dpi)
    expect([o.basilabilirNokta, o.hucre, o.genislik, o.satirBoyu, o.barkodBoyu]).toEqual([basilabilir, hucre, genislik, satir, barkod])
    expect(o.genislik % 8).toBe(0)
    // Metin satırı S, büyük satır 2S, barkod satırı çubuk + S, boş satır S; pay yok. "Ğ" CODE128 kodlanmaz → metin satırı.
    const satirlar = [
      { metin: 'a', kalin: false, buyuk: false },
      { metin: 'B', kalin: true, buyuk: true },
      { metin: '12345', kalin: false, buyuk: false, barkod: true },
      { metin: '', kalin: false, buyuk: false },
      { metin: 'Ğ', kalin: false, buyuk: false, barkod: true },
    ]
    const beklenen = satir + 2 * satir + (barkod + satir) + satir + satir
    expect(fisYuksekligi(satirlar, kagit, dpi)).toBe(beklenen)
    const r = fisRasteri(satirlar, kagit, dpi, { tuval: sahteTuval })
    expect([r.genislik, r.yukseklik]).toEqual([genislik, beklenen])
  })

  it('her karakter kendi hücresinin ortasına; büyük satır çift en/boy', () => {
    const yer = fisYerlestir([{ metin: 'A B', kalin: false, buyuk: false }, { metin: 'Ç', kalin: true, buyuk: true }], fisOlcusu(80, 203))
    const c = fisDilimCizimi(yer, 0, yer.yukseklik)
    const m = c.ogeler.filter((o) => o.tur === 'metin') as Extract<(typeof c.ogeler)[number], { tur: 'metin' }>[]
    expect(m.map((o) => [o.metin, o.x])).toEqual([['A', 6], ['B', 30], ['Ç', 12]])
    expect(yer.yukseklik).toBe(24 + 48)
  })

  it('barkod satırı CODE128 çubukları ve altında ortalı verisi', () => {
    const yer = fisYerlestir([{ metin: '#000123', kalin: false, buyuk: false, barkod: true }], fisOlcusu(80, 203))
    expect(yer.yukseklik).toBe(80 + 24)
    const c = fisDilimCizimi(yer, 0, yer.yukseklik)
    expect(c.ogeler.some((o) => o.tur === 'dolgu' && o.h === 80)).toBe(true)
    expect(c.ogeler.filter((o) => o.tur === 'metin').map((o) => (o.tur === 'metin' ? o.metin : '')).join('')).toBe('#000123')
  })

  it('dilimli raster tek parça çizimle bit bit aynı (dilim sınırı satır ortasından geçer)', () => {
    // 300 dpi'de 34 noktalık satırlar 1024 sınırını satırın ortasından keser.
    const satirlar = Array.from({ length: 70 }, (_, i) => ({ metin: `Satır ${i} ĞÜŞİÖÇ ${'x'.repeat(i % 30)}`, kalin: i % 3 === 0, buyuk: i % 11 === 0 }))
    const dilimli = fisRasteri(satirlar, 80, 300, { tuval: sahteTuval })
    expect(dilimli.yukseklik).toBeGreaterThan(2 * 1024)
    const yer = fisYerlestir(satirlar, fisOlcusu(80, 300))
    const tam = cizimiRasterla(fisDilimCizimi(yer, 0, yer.yukseklik), sahteTuval)
    expect(Array.from(dilimli.veri)).toEqual(Array.from(tam.veri))
  }, 30_000)
})
