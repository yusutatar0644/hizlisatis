import { describe, expect, it } from 'vitest'
import { sayiBicimle, sayiCoz, sayiDuzenleMetni } from './sayi'

/**
 * sayiCoz'un dört kuralı dosyanın kendi yorumunda YAZILI. Test onları
 * yazıldığı gibi sınar — çünkü bu kurallar keyfi değil, her biri sahada
 * görülmüş bir bozulmanın karşılığı.
 */
describe('sayiCoz — ayracın anlamı konumdan çözülür', () => {
  it('KURAL 1: iki ayraç varsa SONUNCUSU ondalıktır', () => {
    expect(sayiCoz('1.234,56')).toBe(1234.56) // TR
    expect(sayiCoz('1,234.56')).toBe(1234.56) // EN
    expect(sayiCoz('1.234.567,89')).toBe(1234567.89)
    expect(sayiCoz('1,234,567.89')).toBe(1234567.89)
  })

  it('KURAL 2: tek tür ayraç ÇOK KEZ geçiyorsa binliktir', () => {
    expect(sayiCoz('1.234.567')).toBe(1234567)
    expect(sayiCoz('1,234,567')).toBe(1234567)
  })

  it('KURAL 3: tek tür ayraç BİR KEZ geçiyorsa ONDALIKTIR', () => {
    // Bilinçli: tek noktayı binlik saymak sessizce 1000 kat hata üretirdi.
    expect(sayiCoz('83,33')).toBe(83.33)
    expect(sayiCoz('83.33')).toBe(83.33)
  })

  it('KURAL 3 tek haneli ondalıkta da geçerlidir — 1.5 asla 15 olmaz', () => {
    expect(sayiCoz('1.5')).toBe(1.5)
    expect(sayiCoz('1,5')).toBe(1.5)
  })

  it('üç haneli grup ondalık gibi görünse de tek geçişte ondalıktır', () => {
    // "1.234" belirsizdir. Kural onu ondalık sayar: en kötü ihtimalle gözle
    // görülür bir fark bırakır, sessiz veri bozulması değil.
    expect(sayiCoz('1.234')).toBe(1.234)
  })

  it('boşlukları atar, boş girdiyi 0 sayar', () => {
    expect(sayiCoz(' 1 234,56 ')).toBe(1234.56)
    expect(sayiCoz('')).toBe(0)
    expect(sayiCoz('   ')).toBe(0)
    expect(sayiCoz(null)).toBe(0)
    expect(sayiCoz(undefined)).toBe(0)
  })

  it('ÇÖZÜLEMEYEN metin 0 verir — NaN sızdırmaz', () => {
    expect(sayiCoz('abc')).toBe(0)
    expect(sayiCoz('-')).toBe(0)
    expect(sayiCoz(',')).toBe(0)
  })

  it('negatifi korur', () => {
    expect(sayiCoz('-1.234,56')).toBe(-1234.56)
    expect(sayiCoz('-83,33')).toBe(-83.33)
  })
})

describe('sayiDuzenleMetni ↔ sayiCoz gidiş-dönüşü', () => {
  /**
   * BU TESTİN SEBEBİ BİR HATADIR: kutuya String(83.3333333) yazılıyordu,
   * çıkışta noktalar binlik sanılıp siliniyor ve değer 833333333 oluyordu.
   * İki fonksiyon aynı dili konuşmak ZORUNDA.
   */
  const ornekler = [0, 1, 1.5, 83.3333333, 1234.56, 1234567.89, -42.5, 0.001]

  for (const n of ornekler) {
    it(`${n} → metin → sayı aynı kalır`, () => {
      expect(sayiCoz(sayiDuzenleMetni(n))).toBe(n)
    })
  }

  it('düzenleme metni BİNLİK AYRACI KOYMAZ', () => {
    // Koysaydı gidiş-dönüş yukarıdaki hatayı yeniden üretirdi.
    expect(sayiDuzenleMetni(1234567.89)).toBe('1234567,89')
  })

  it('yokluk boş metindir', () => {
    expect(sayiDuzenleMetni(NaN)).toBe('')
    expect(sayiDuzenleMetni(null as unknown as number)).toBe('')
  })
})

describe('sayiBicimle — gösterim', () => {
  it('varsayılan iki ondalık, Türkçe ayraç', () => {
    expect(sayiBicimle(1234.5)).toBe('1.234,50')
    expect(sayiBicimle(0)).toBe('0,00')
  })

  it('dec=3 üç ondalık verir (miktar alanları)', () => {
    expect(sayiBicimle(1.5, 3)).toBe('1,500')
  })

  it('NaN ve null sıfır gösterir — "NaN ₺" ekrana çıkmaz', () => {
    expect(sayiBicimle(NaN)).toBe('0,00')
    expect(sayiBicimle(NaN, 3)).toBe('0,000')
    expect(sayiBicimle(null as unknown as number)).toBe('0,00')
  })

  it('yuvarlama gösterimdedir, değeri değiştirmez', () => {
    expect(sayiBicimle(0.005)).toBe('0,01')
    expect(sayiBicimle(2.345)).toBe('2,35')
  })
})
