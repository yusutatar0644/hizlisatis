import { describe, expect, it } from 'vitest'
import { genislikSinirla, gezinmeTusuMu, secimiSinirla, sonrakiSatir } from './izgara-gezinme'

describe('sonrakiSatir', () => {
  it('ok tuşları sınırda durur', () => {
    expect(sonrakiSatir(0, 5, 'ArrowUp')).toBe(0)
    expect(sonrakiSatir(4, 5, 'ArrowDown')).toBe(4)
    expect(sonrakiSatir(2, 5, 'ArrowDown')).toBe(3)
    expect(sonrakiSatir(2, 5, 'ArrowUp')).toBe(1)
  })
  it('sayfa ve uç tuşları', () => {
    expect(sonrakiSatir(2, 50, 'PageDown', 10)).toBe(12)
    expect(sonrakiSatir(45, 50, 'PageDown', 10)).toBe(49)
    expect(sonrakiSatir(5, 50, 'PageUp', 10)).toBe(0)
    expect(sonrakiSatir(7, 50, 'Home')).toBe(0)
    expect(sonrakiSatir(7, 50, 'End')).toBe(49)
  })
  it('seçim yokken ilk tuş bir satıra iner', () => {
    expect(sonrakiSatir(-1, 5, 'ArrowDown')).toBe(0)
    expect(sonrakiSatir(-1, 5, 'ArrowUp')).toBe(4)
    expect(sonrakiSatir(-1, 5, 'End')).toBe(4)
  })
  it('boş listede seçim yoktur', () => {
    expect(sonrakiSatir(0, 0, 'ArrowDown')).toBe(-1)
  })
})

describe('yardımcılar', () => {
  it('seçim veri değişince sınırlanır', () => {
    expect(secimiSinirla(9, 3)).toBe(2)
    expect(secimiSinirla(1, 0)).toBe(-1)
    expect(secimiSinirla(-1, 3)).toBe(-1)
  })
  it('tuş tanıma', () => {
    expect(gezinmeTusuMu('ArrowDown')).toBe(true)
    expect(gezinmeTusuMu('Enter')).toBe(false)
  })
  it('sütun genişliği sınırı', () => {
    expect(genislikSinirla(10)).toBe(40)
    expect(genislikSinirla(120.6)).toBe(121)
  })
})
