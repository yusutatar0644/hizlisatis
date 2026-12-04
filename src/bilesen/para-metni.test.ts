import { describe, expect, it } from 'vitest'
import { ondalikYuvarla, paraBicimle, paraCoz, paraKutusuCoz, yalnizSayi } from './para-metni'

describe('paraCoz', () => {
  it.each([
    ['12,50', '12.50'],
    ['12.5', '12.5'],
    ['1.234,56', '1234.56'],
    ['1,234.56', '1234.56'],
    ['1.234.567', '1234567'],
    ['1,234,567', '1234567'],
    ['₺ 1.234,50', '1234.50'],
    ['100 TL', '100'],
    ['%18', '18'],
    ['-12,50', '-12.50'],
    ['12,50-', '-12.50'],
    ['0012', '12'],
    [',5', '0.5'],
    ['-0', '0'],
    ['1 234,5', '1234.5'],
  ])('%s → %s', (girdi, beklenen) => {
    expect(paraCoz(girdi)).toBe(beklenen)
  })

  it.each(['', '   ', 'abc', '1.23.4', '1,2,3', '1.234,5,6', '12,34.567.8', '--5', 'TL'])('%s okunmaz', girdi => {
    expect(paraCoz(girdi)).toBeNull()
  })

  it('null ve undefined boştur', () => {
    expect(paraCoz(null)).toBeNull()
    expect(paraCoz(undefined)).toBeNull()
  })
})

describe('ondalikYuvarla', () => {
  it('yarım birimde sıfırdan uzağa yuvarlar', () => {
    expect(ondalikYuvarla('2.345', 2)).toBe('2.35')
    expect(ondalikYuvarla('-2.345', 2)).toBe('-2.35')
    expect(ondalikYuvarla('2.344', 2)).toBe('2.34')
    expect(ondalikYuvarla('9.995', 2)).toBe('10.00')
    expect(ondalikYuvarla('999.5', 0)).toBe('1000')
  })
  it('eksik basamağı doldurur, negatif sıfır üretmez', () => {
    expect(ondalikYuvarla('12', 2)).toBe('12.00')
    expect(ondalikYuvarla('-0.001', 2)).toBe('0.00')
  })
  it('number hassasiyetini aşan değerde kayıp yoktur', () => {
    expect(ondalikYuvarla('12345678901234567890.125', 2)).toBe('12345678901234567890.13')
  })
  it('geçersiz metinde hata verir', () => {
    expect(() => ondalikYuvarla('1,5', 2)).toThrow()
  })
})

describe('paraBicimle', () => {
  it('tr-TR gruplama ve iki hane', () => {
    expect(paraBicimle('1234.5')).toBe('1.234,50')
    expect(paraBicimle('-1234567.125')).toBe('-1.234.567,13')
    expect(paraBicimle('0')).toBe('0,00')
    expect(paraBicimle('999')).toBe('999,00')
  })
  it('hane seçimi', () => {
    expect(paraBicimle('1.23456', { hane: 4 })).toBe('1,2346')
    expect(paraBicimle('10', { hane: 0 })).toBe('10')
  })
  it('miktar kipinde sıfırlar atılır, binlik yazılmaz', () => {
    expect(paraBicimle('1000.000', { hane: 3, sifirlariAt: true })).toBe('1000')
    expect(paraBicimle('1.500', { hane: 3, sifirlariAt: true })).toBe('1,5')
  })
  it('boş ve geçersiz değer boş metindir', () => {
    expect(paraBicimle(null)).toBe('')
    expect(paraBicimle('')).toBe('')
    expect(paraBicimle('abc')).toBe('')
  })
  it('biçimlenen metin geri okununca aynı değeri verir', () => {
    for (const d of ['0.50', '1234.50', '-98765.43', '1000000.00']) {
      expect(paraCoz(paraBicimle(d))).toBe(d)
    }
  })
})

describe('para kutusu', () => {
  it('boş metin değersizdir, hata değildir', () => {
    expect(paraKutusuCoz('  ')).toEqual({ deger: null, hata: false, metin: '' })
  })
  it('okunan tutar yuvarlanır ve biçimlenir', () => {
    expect(paraKutusuCoz('12,5')).toEqual({ deger: '12.50', hata: false, metin: '12,50' })
    expect(paraKutusuCoz('1234,567')).toEqual({ deger: '1234.57', hata: false, metin: '1.234,57' })
  })
  it('okunamayan metin ne sıfır ne eski değerdir', () => {
    expect(paraKutusuCoz('abc')).toEqual({ deger: null, hata: true, metin: 'abc' })
  })
  it('yalnız sayı süzgeci', () => {
    expect(yalnizSayi('₺ 1.234,5a-')).toBe('1.234,5')
  })
})
