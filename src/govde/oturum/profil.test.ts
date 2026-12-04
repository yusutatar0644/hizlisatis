import { describe, expect, it } from 'vitest'
import { profilGirdisi, sonGirisMetni } from './profil'

describe('profil girdisi', () => {
  it('ad soyad zorunlu, boşluk kırpılır', () => {
    expect(() => profilGirdisi('  ', '1')).toThrow('Ad soyad boş olamaz.')
    expect(profilGirdisi(' Ayşe ', ' 0555 ')).toEqual({ adSoyad: 'Ayşe', cepTel: '0555' })
  })
  it('son giriş biçimi', () => {
    expect(sonGirisMetni(null)).toBe('—')
    expect(sonGirisMetni(new Date(2026, 11, 4, 9, 5))).toBe('04.12.2026 09:05')
  })
})
