import { describe, expect, it } from 'vitest'
import { ayracYuzdesi, solKartGenisligi, yuzdeSinirla } from './ayrac'

describe('ayraç', () => {
  it('yüzde %30–70 arasındadır', () => {
    expect(ayracYuzdesi(500, 1000)).toBe(50)
    expect(ayracYuzdesi(50, 1000)).toBe(30)
    expect(ayracYuzdesi(990, 1000)).toBe(70)
    expect(ayracYuzdesi(10, 0)).toBeNull()
    expect(yuzdeSinirla(12)).toBe(30)
  })
  it('sol kart en az 380 px', () => {
    expect(solKartGenisligi(1000, 30)).toBe(380)
    expect(solKartGenisligi(1600, 50)).toBe(800)
  })
})
