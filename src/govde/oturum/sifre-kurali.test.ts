import { describe, expect, it } from 'vitest'
import { sifreDenetle } from './sifre-kurali'

describe('şifre kuralı', () => {
  it('sırayla denetler', () => {
    expect(sifreDenetle('', 'abcdefgh', 'abcdefgh')).toBe('Mevcut ve yeni şifre zorunlu.')
    expect(sifreDenetle('eski', '', '')).toBe('Mevcut ve yeni şifre zorunlu.')
    expect(sifreDenetle('eski', 'kisa', 'kisa')).toBe('Yeni şifre en az 8 karakter olmalı.')
    expect(sifreDenetle('eski', 'abcdefgh', 'abcdefgX')).toBe('Yeni şifreler uyuşmuyor.')
    expect(sifreDenetle('abcdefgh', 'abcdefgh', 'abcdefgh')).toBe('Yeni şifre mevcut şifreyle aynı olamaz.')
    expect(sifreDenetle('eskisifre', 'abcdefgh', 'abcdefgh')).toBeNull()
  })
})
