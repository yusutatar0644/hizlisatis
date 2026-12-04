import { describe, expect, it } from 'vitest'
import { demetAc, demetHarmanla } from './demet'
import { teraziOrnegi, teraziSatirlariOku, teraziSatirlariYaz, teraziYerelKayitlari, teraziYerelOku, tamSayiCoz, yeniTeraziSatiri } from './terazi'

describe('terazi barkodu', () => {
  it('örnek barkod: bayrak + ürün + tam + ondalık + kontrol', () => {
    expect(teraziOrnegi(yeniTeraziSatiri())).toBe('28UUUUUKKgggC')
    expect(teraziOrnegi({ bayrak: '27', barkodHane: -1, tamHane: 1, ondalikHane: 0 })).toBe('27KC')
  })

  it('İngilizce ve eski Türkçe anahtarlı kayıtlar okunur, iki haneli olmayan bayrak atlanır', () => {
    const json = JSON.stringify({
      scaleBarcodeDefs: [
        { flag: '28', barcodeDigits: 6, integerDigits: 3, decimalDigits: 2 },
        { bayrak: '29', barkodHane: 4, tamHane: 1, ondalikHane: 4 },
        { flag: '5', barcodeDigits: 5 },
      ],
    })
    expect(teraziSatirlariOku(json)).toEqual([
      { bayrak: '28', barkodHane: 6, tamHane: 3, ondalikHane: 2 },
      { bayrak: '29', barkodHane: 4, tamHane: 1, ondalikHane: 4 },
    ])
    expect(teraziSatirlariOku('')).toEqual([])
  })

  it('yazım İngilizce anahtarlarla yapılır, demetin kalanı korunur', async () => {
    let yazilan = ''
    await demetHarmanla(
      async () => JSON.stringify({ diger: { x: 1 }, scaleBarcodeDefs: [{ bayrak: '99' }] }),
      async (j) => {
        yazilan = j
      },
      (kok) => teraziSatirlariYaz(kok, [{ bayrak: ' 28 ', barkodHane: 5, tamHane: 2, ondalikHane: 3 }]),
    )
    expect(JSON.parse(yazilan)).toEqual({ diger: { x: 1 }, scaleBarcodeDefs: [{ flag: '28', barcodeDigits: 5, integerDigits: 2, decimalDigits: 3 }] })
  })

  it('bayrak ve hane aralıkları denetlenir', () => {
    const kok = demetAc('{}')
    expect(() => teraziSatirlariYaz(kok, [{ bayrak: '2', barkodHane: 5, tamHane: 2, ondalikHane: 3 }])).toThrow('Bayrak 2 rakam olmalı')
    expect(() => teraziSatirlariYaz(kok, [{ bayrak: 'ab', barkodHane: 5, tamHane: 2, ondalikHane: 3 }])).toThrow('Bayrak 2 rakam olmalı')
    expect(() => teraziSatirlariYaz(kok, [{ bayrak: '28', barkodHane: 9, tamHane: 2, ondalikHane: 3 }])).toThrow('28: hane sayıları aralık dışında.')
    expect(() => teraziSatirlariYaz(kok, [{ bayrak: '28', barkodHane: 5, tamHane: 0, ondalikHane: 3 }])).toThrow('aralık dışında')
    expect(() => teraziSatirlariYaz(kok, [{ bayrak: '28', barkodHane: 5, tamHane: 2, ondalikHane: 5 }])).toThrow('aralık dışında')
    expect(kok).toEqual({})
  })

  it('tam sayı hücresi', () => {
    expect(tamSayiCoz(' 12 ')).toBe(12)
    expect(tamSayiCoz('1,5')).toBeNull()
    expect(tamSayiCoz('')).toBeNull()
    expect(tamSayiCoz('99999999999')).toBeNull()
  })

  it('yerel ayarlar: varsayılan kod arama açık, bayrak kapalı; Hızlı Satış yazımı', () => {
    expect(teraziYerelOku({})).toEqual({ kodArama: true, bayrakBarkod: false })
    expect(teraziYerelOku({ BarkodKodArama: 'False', TeraziBayrakBarkod: 'True' })).toEqual({ kodArama: false, bayrakBarkod: true })
    expect(teraziYerelKayitlari({ kodArama: false, bayrakBarkod: true })).toEqual({ BarkodKodArama: 'False', TeraziBayrakBarkod: 'True' })
  })
})
