import { describe, expect, it } from 'vitest'
import type { FisCiktiSatiri } from '../fis/cizim/fis-sablon'
import { aksansiz, cp857Kodla, escposMetinKodla } from './escpos-metin'

const s = (metin: string, o: Partial<FisCiktiSatiri> = {}): FisCiktiSatiri => ({ metin, kalin: false, buyuk: false, ...o })

describe('CP857', () => {
  it('Türkçe harfleri kod sayfasına çevirir', () => {
    expect(cp857Kodla('ĞÜŞİÖÇ ğüşıöç')).toEqual([0xa6, 0x9a, 0x9e, 0x98, 0x99, 0x80, 0x20, 0xa7, 0x81, 0x9f, 0x8d, 0x94, 0x87])
  })
  it('karşılığı olmayan karakter ? olur; ASCII korunur', () => {
    expect(cp857Kodla('A€')).toEqual([0x41, 0x3f])
    expect(aksansiz('Çağrı')).toBe('Cagri')
  })
})

describe('ESC/POS metin kodlayıcı', () => {
  it('başlat + kod sayfası + satır + kesme', () => {
    const b = escposMetinKodla({ kagitMm: 80, sutun: 48, ruloBelge: false, satirlar: [s('Çay')] })
    expect([...b]).toEqual([0x1b, 0x40, 0x1b, 0x74, 13, 0x80, 0x61, 0x79, 0x0a, 0x0a, 0x0a, 0x0a, 0x0a, 0x1d, 0x56, 66, 0])
  })
  it('kalın ve çift boy komutlarını açıp kapatır', () => {
    const b = [...escposMetinKodla([s('A', { kalin: true, buyuk: true })], false)]
    expect(b.slice(5)).toEqual([0x1b, 0x45, 1, 0x1d, 0x21, 0x11, 0x41, 0x0a, 0x1d, 0x21, 0, 0x1b, 0x45, 0])
  })
  it('barkod CODE128 komutuyla; basılamayan veri düz metin', () => {
    const b = [...escposMetinKodla([s('123', { barkod: true })], false)].slice(5)
    expect(b).toEqual([0x1d, 0x68, 80, 0x1d, 0x77, 2, 0x1d, 0x48, 2, 0x1b, 0x61, 1, 0x1d, 0x6b, 73, 3, 0x31, 0x32, 0x33, 0x1b, 0x61, 0, 0x0a])
    const d = [...escposMetinKodla([s('', { barkod: true })], false)].slice(5)
    expect(d).toEqual([0x0a])
  })
})
