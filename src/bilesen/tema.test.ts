import { describe, expect, it } from 'vitest'
import { KASA_DEGRADELERI, degradeCss, degradeVarsayilanCss } from './degrade'
import { paletCss } from './gorunum'
import { aciklik, oklchCoz, oklchHex } from './oklch'
import { PALETLER, paletBul, vurguBelirtecleri } from './paletler'

describe('oklch', () => {
  it('beyaz ve siyah', () => {
    expect(oklchHex('oklch(1 0 0)')).toBe('#FFFFFF')
    expect(oklchHex('oklch(0 0 0)')).toBe('#000000')
  })
  it('açıklık kaydırma 0..1 içinde kalır', () => {
    expect(aciklik(oklchCoz('oklch(0.98 0 0)'), 0.05).L).toBe(1)
  })
})

describe('paletler', () => {
  it('fabrika paleti emerald, iki görünümde Hızlı Satış değerleri', () => {
    const p = paletBul('Emerald')!
    expect(vurguBelirtecleri(p.aydinlik)).toEqual({
      accent: '#009956',
      accentHover: '#24A965',
      accentPressed: '#008442',
      accentSubtle: '#DAF7E3',
      accentText: '#FAFAFA',
      textLink: '#009956',
    })
    expect(vurguBelirtecleri(p.karanlik)).toMatchObject({
      accent: '#4EBE7D',
      accentHover: '#5FCE8C',
      accentPressed: '#33A868',
      accentSubtle: '#173523',
      accentText: '#0A140E',
    })
  })
  it('yedi palet, bilinmeyen kod yoktur', () => {
    expect(PALETLER.map(p => p.kod)).toEqual(['violet', 'blue', 'teal', 'emerald', 'amber', 'rose', 'neutral'])
    expect(paletBul('yok')).toBeUndefined()
  })
  it('palet CSS metni iki görünümü yazar, bilinmeyen kod fabrikaya düşer', () => {
    const css = paletCss('yok')
    expect(css).toContain(':root{--tb-accent:#009956;')
    expect(css).toContain("[data-gorunum='gece']{--tb-accent:#4EBE7D;")
  })
})

describe('degrade', () => {
  it('kare kutuda köşe degradesi 135°, duraklar 0–100', () => {
    expect(degradeCss(KASA_DEGRADELERI.yesil, 100, 100)).toBe('linear-gradient(135deg, #10B981 0%, #059669 100%)')
  })
  it('geniş kutuda açı köşegen yönündedir (eş renk çizgileri köşegene dik)', () => {
    // 150×48: yön vektörü (150, 48) → açı 90 + atan(48/150) = 107.745°; köşeler 0 ve 100 %.
    expect(degradeCss(KASA_DEGRADELERI.maviKoyu, 150, 48)).toBe('linear-gradient(107.745deg, #2563EB 0%, #6366F1 100%)')
  })
  it('köşe dışı uç noktalarda duraklar içeri kayar', () => {
    const css = degradeCss(KASA_DEGRADELERI.cekmece, 300, 600)
    const [a, b] = [...css.matchAll(/ ([\d.]+)%/g)].map(m => Number(m[1]))
    expect(a).toBeGreaterThan(0)
    expect(b).toBeLessThan(100)
    expect(a! + b!).toBeCloseTo(100, 2)
  })
  it('ölçüsüz kutuda varsayılan yazım', () => {
    expect(degradeCss(KASA_DEGRADELERI.kirmizi, 0, 10)).toBe(degradeVarsayilanCss(KASA_DEGRADELERI.kirmizi))
  })
})
