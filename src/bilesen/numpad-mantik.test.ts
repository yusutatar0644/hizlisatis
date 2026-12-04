import { describe, expect, it } from 'vitest'
import { numpadUygula } from './numpad-mantik'

const d = (metin: string, bas = metin.length, son = bas) => ({ metin, secimBas: bas, secimSon: son })

describe('tuş takımı', () => {
  it('rakam imlece yazılır', () => {
    expect(numpadUygula(d('12'), '3')).toEqual({ metin: '123', imlec: 3 })
    expect(numpadUygula(d('12', 1), ',')).toEqual({ metin: '1,2', imlec: 2 })
  })
  it('seçimin yerine yazılır', () => {
    expect(numpadUygula(d('1234', 1, 3), '9')).toEqual({ metin: '194', imlec: 2 })
  })
  it('sil: seçim, yoksa soldaki karakter', () => {
    expect(numpadUygula(d('1234', 1, 3), 'sil')).toEqual({ metin: '14', imlec: 1 })
    expect(numpadUygula(d('1234'), 'sil')).toEqual({ metin: '123', imlec: 3 })
    expect(numpadUygula(d('1234', 0), 'sil')).toEqual({ metin: '1234', imlec: 0 })
  })
  it('temizle ve gir', () => {
    expect(numpadUygula(d('55'), 'temizle')).toEqual({ metin: '', imlec: 0 })
    expect(numpadUygula(d('55'), 'gir')).toEqual({ metin: '55', imlec: 2 })
  })
})
