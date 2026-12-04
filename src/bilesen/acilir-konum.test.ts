import { describe, expect, it } from 'vitest'
import { acilirKonumu } from './acilir-konum'

const pencere = { genislik: 1000, yukseklik: 800 }

describe('açılır konum', () => {
  it('altta sola hizalı, ofsetli', () => {
    expect(acilirKonumu({ sol: 100, ust: 100, genislik: 200, yukseklik: 40 }, { genislik: 252, yukseklik: 300 }, pencere, 'altSol', 4)).toEqual({
      sol: 100,
      ust: 144,
      yukari: false,
    })
  })
  it('altta sağa hizalı', () => {
    expect(acilirKonumu({ sol: 400, ust: 100, genislik: 200, yukseklik: 40 }, { genislik: 252, yukseklik: 300 }, pencere, 'altSag', 4).sol).toBe(348)
  })
  it('aşağıda yer yoksa üste çevrilir', () => {
    const k = acilirKonumu({ sol: 100, ust: 700, genislik: 200, yukseklik: 40 }, { genislik: 200, yukseklik: 300 }, pencere, 'altSol', 4)
    expect(k).toEqual({ sol: 100, ust: 396, yukari: true })
  })
  it('yatayda pencereye sığdırılır', () => {
    expect(acilirKonumu({ sol: 900, ust: 0, genislik: 80, yukseklik: 40 }, { genislik: 200, yukseklik: 100 }, pencere, 'altSol').sol).toBe(800)
    expect(acilirKonumu({ sol: 10, ust: 0, genislik: 80, yukseklik: 40 }, { genislik: 200, yukseklik: 100 }, pencere, 'altSag').sol).toBe(0)
  })
})
