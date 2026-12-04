import { describe, expect, it } from 'vitest'

import { baytlardanRaster, bosRaster, siyahYak } from '../raster'
import { kodla } from './index'

/**
 * Kodlama sözleşmesi — ortak test örneği istemcilerde birebir aynı çıktıyı
 * üretmelidir; beklenen değerler sözleşmeden harfi harfine kopyalanmıştır ve
 * elle "düzeltilmez". HizliPOS'ta yalnız ESC/POS vardır (Y10).
 */
const ORNEK = baytlardanRaster([
  [0xff, 0x00],
  [0x00, 0x00],
])

const hexler = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).toUpperCase().padStart(2, '0')).join(' ')

describe('ortak test örneği (W=16, H=2, n=1)', () => {
  it('ESC/POS', () => {
    expect(hexler(kodla('escpos', ORNEK, { ortam: 'fis' }))).toBe(
      '1B 40 1D 76 30 00 02 00 02 00 FF 00 00 00 1B 64 04 1D 56 42 00',
    )
  })
})

describe('sürekli kâğıt ortak örneği (aynı görüntü, etiket ortamı)', () => {
  const S = { ortam: 'etiket', surekli: true, genislikMm: 50, yukseklikMm: 30 } as const

  it('ESC/POS etkisiz (etiket ortamı: kesme yok)', () => {
    expect(hexler(kodla('escpos', ORNEK, S))).toBe('1B 40 1D 76 30 00 02 00 02 00 FF 00 00 00 1B 64 04')
  })

  it('fiş ortamında bayrak anlamsızdır: bayt değişmez', () => {
    expect(Array.from(kodla('escpos', ORNEK, { ortam: 'fis', surekli: true }))).toEqual(Array.from(kodla('escpos', ORNEK, { ortam: 'fis' })))
  })
})

describe('ESC/POS bantlama', () => {
  it('büyük görüntü en çok 255 satırlık bantlara bölünür', () => {
    const r = bosRaster(16, 600)
    siyahYak(r, 0, 599)
    const b = kodla('escpos', r, { ortam: 'fis' })
    // 2 + 3 × 8 başlık + 600 × 2 veri + 3 besle + 4 kes
    expect(b.length).toBe(2 + 3 * 8 + 1200 + 3 + 4)
    const bantlar: number[] = []
    for (let i = 2; i < b.length - 7; ) {
      expect(Array.from(b.subarray(i, i + 4))).toEqual([0x1d, 0x76, 0x30, 0x00])
      const h = b[i + 6] + b[i + 7] * 256
      bantlar.push(h)
      i += 8 + h * 2
    }
    expect(bantlar).toEqual([255, 255, 90])
    // Son satır (80 00) besle + kes'in (7 bayt) hemen önündedir.
    expect(Array.from(b.subarray(b.length - 9, b.length - 7))).toEqual([0x80, 0x00])
  })

  it('etikette kesme yok; n kopya bütün dizinin yinelenmesidir', () => {
    const tek = kodla('escpos', ORNEK, { ortam: 'etiket' })
    expect(hexler(tek)).toBe('1B 40 1D 76 30 00 02 00 02 00 FF 00 00 00 1B 64 04')
    const iki = kodla('escpos', ORNEK, { ortam: 'fis', kopya: 2 })
    const fis = kodla('escpos', ORNEK, { ortam: 'fis' })
    expect(Array.from(iki)).toEqual([...fis, ...fis])
  })

  it('geniş satırda R iki bayta yazılır', () => {
    const r = bosRaster(8 * 300, 1)
    const b = kodla('escpos', r, { ortam: 'fis' })
    expect(Array.from(b.subarray(6, 10))).toEqual([300 % 256, 1, 1, 0])
  })
})

