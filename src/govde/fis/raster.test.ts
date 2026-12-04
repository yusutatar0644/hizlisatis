import { describe, expect, it } from 'vitest'

import { bosRaster, goruntudenRaster, sekizinKati, siyahMi, siyahYak } from './raster'

function rgba(w: number, h: number, siyahlar: [number, number][], renk = [0, 0, 0, 255]) {
  const data = new Uint8ClampedArray(w * h * 4).fill(255)
  for (const [x, y] of siyahlar) data.set(renk, (y * w + x) * 4)
  return { width: w, height: h, data }
}

describe('raster paketleme', () => {
  it('genişlik 8’in katına beyazla tamamlanır', () => {
    expect([0, 1, 8, 9, 575.4, 576].map(sekizinKati)).toEqual([0, 8, 8, 16, 576, 576])
    const r = bosRaster(10, 3)
    expect(r.genislik).toBe(16)
    expect(r.satirBayt).toBe(2)
    expect(r.veri.length).toBe(6)
    expect(Array.from(r.veri)).toEqual([0, 0, 0, 0, 0, 0])
  })

  it('MSB solda, 1 = siyah', () => {
    const r = bosRaster(16, 1)
    siyahYak(r, 0, 0)
    siyahYak(r, 7, 0)
    siyahYak(r, 9, 0)
    expect(Array.from(r.veri)).toEqual([0x81, 0x40])
    expect(siyahMi(r, 9, 0)).toBe(true)
    expect(siyahMi(r, 8, 0)).toBe(false)
    siyahYak(r, 99, 0) // dışarı: yok sayılır
    expect(Array.from(r.veri)).toEqual([0x81, 0x40])
  })

  it('ImageData eşikle dönüşür; saydam ve açık renk beyazdır, dolgu beyaz kalır', () => {
    const g = rgba(10, 2, [[0, 0], [9, 0], [3, 1]])
    // açık gri piksel (eşik üstü) ve saydam siyah piksel
    g.data.set([220, 220, 220, 255], (1 * 10 + 5) * 4)
    g.data.set([0, 0, 0, 0], (1 * 10 + 6) * 4)
    const r = goruntudenRaster(g)
    expect(r.genislik).toBe(16)
    expect(Array.from(r.veri)).toEqual([0x80, 0x40, 0x10, 0x00])
  })
})
