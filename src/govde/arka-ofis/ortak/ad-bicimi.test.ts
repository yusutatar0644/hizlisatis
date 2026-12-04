import { describe, expect, it } from 'vitest'
import { AD_BICIMI_AYNEN, AD_BICIMI_BUYUK, AD_BICIMI_KELIME, adBicimiKipi, adBicimiUygula } from './ad-bicimi'

// Üç istemcinin ortak örnek tablosu (Hızlı Satış `UrunKartiKlavyeTesti`).
const ORNEKLER: Array<[string, string, string, string]> = [
  ['coca cola KUTU 330 ML', 'Coca Cola Kutu 330 ml', 'COCA COLA KUTU 330 ML', 'coca cola KUTU 330 ML'],
  ['istanbul ıspanak', 'İstanbul Ispanak', 'İSTANBUL ISPANAK', 'istanbul ıspanak'],
  ['ÇAY 1000gr', 'Çay 1000gr', 'ÇAY 1000GR', 'ÇAY 1000gr'],
  ['su 2x5 LT', 'Su 2x5 lt', 'SU 2X5 LT', 'su 2x5 LT'],
  ['(yeni) ürün', '(Yeni) Ürün', '(YENİ) ÜRÜN', '(yeni) ürün'],
  ['satır\nsonu', 'Satır Sonu', 'SATIR SONU', 'satır sonu'],
  ['  iki  boşluk ', '  İki  Boşluk ', '  İKİ  BOŞLUK ', '  iki  boşluk '],
  ['', '', '', ''],
]

describe('ad biçimi', () => {
  it.each(ORNEKLER)('%s', (girdi, kelime, buyuk, aynen) => {
    expect(adBicimiUygula(girdi, AD_BICIMI_KELIME)).toBe(kelime)
    expect(adBicimiUygula(girdi, AD_BICIMI_BUYUK)).toBe(buyuk)
    expect(adBicimiUygula(girdi, AD_BICIMI_AYNEN)).toBe(aynen)
  })

  it('yok ya da tanınmayan kip varsayılandır; satır sonu her kipte boşluktur', () => {
    expect(adBicimiKipi(null)).toBe(AD_BICIMI_KELIME)
    expect(adBicimiKipi('Kelime')).toBe(AD_BICIMI_KELIME)
    expect(adBicimiUygula('coca cola', 'bilinmeyen')).toBe('Coca Cola')
    expect(adBicimiUygula('a\r\nb\rc\td', AD_BICIMI_AYNEN)).toBe('a b c d')
  })
})
