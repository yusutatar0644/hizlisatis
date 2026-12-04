import { describe, expect, it } from 'vitest'
import { demetAc, demetHarmanla } from './demet'
import {
  barkodSayaciCoz,
  belgeAlaniGorunur,
  ekOranlariCoz,
  ekOranlariOku,
  genelDemetiniDogrula,
  genelDemetiniYaz,
  genelDemetiOku,
  kdvDepartmanEtiketi,
  kdvSecenekleri,
  type GenelAyarDemeti,
} from './genel-ayar'
import { AyarHatasi } from './hata'

const demet = (o: Partial<GenelAyarDemeti> = {}): GenelAyarDemeti => ({
  personelGoster: true,
  personelBaslik: '',
  ekKdvOranlari: '',
  varsayilanKdvDepartmanUid: '',
  ...o,
})

describe('ek KDV oranları', () => {
  it('hazır ve yinelenen oranları ayıklar, sıralar', () => {
    expect(ekOranlariCoz('16, 5; %16 20 0')).toEqual({ oranlar: [5, 16], hata: null })
    expect(ekOranlariCoz('')).toEqual({ oranlar: [], hata: null })
  })

  it('geçersiz parçada hata verir', () => {
    expect(ekOranlariCoz('16, x').hata).toBe('"x" geçerli bir oran değil (0-99 arası tam sayı).')
    expect(ekOranlariCoz('100').hata).not.toBeNull()
    expect(ekOranlariCoz('7.5').hata).not.toBeNull()
    expect(ekOranlariCoz('0x10').hata).not.toBeNull()
  })

  it('demetten yalnız 0-99 tam sayı sayıları okur', () => {
    expect(ekOranlariOku({ extraVatRates: [16, '7', 100, 5.5, -1, 8] })).toEqual([16, 8])
    expect(ekOranlariOku({})).toEqual([])
  })
})

describe('genel ayar demeti — Y4 harmanlama', () => {
  it('yalnız kendi anahtarlarını değiştirir, kalanı aynen geri yazar', async () => {
    const ilk = {
      baska: { icerik: [1, 2, 3] },
      fisTasarimi: 'x',
      Magaza: { Baska: 'korunur', VarsayilanKdvDepartmani: 'eski' },
      belgeEtiketGoster: { diger: false },
    }
    let yazilan = ''
    await demetHarmanla(
      async () => JSON.stringify(ilk),
      async (json, onceki) => {
        yazilan = json
        expect(onceki).toBe(JSON.stringify(ilk))
      },
      (kok) => genelDemetiniYaz(kok, demet({ personelGoster: false, personelBaslik: ' Satıcı ', ekKdvOranlari: '16', varsayilanKdvDepartmanUid: 'kdv-1' })),
    )
    const sonuc = JSON.parse(yazilan)
    expect(sonuc.baska).toEqual({ icerik: [1, 2, 3] })
    expect(sonuc.fisTasarimi).toBe('x')
    expect(sonuc.Magaza).toEqual({ Baska: 'korunur', VarsayilanKdvDepartmani: 'kdv-1' })
    expect(sonuc.belgeEtiketGoster).toEqual({ diger: false, satici: false })
    expect(sonuc.belgeAlanBasliklari).toEqual({ satici: 'Satıcı' })
    expect(sonuc.extraVatRates).toEqual([16])
  })

  it('camelCase magaza bölümü PascalCase\'e taşınır, iki gerçek olmaz', () => {
    const kok = demetAc('{"magaza":{"x":1}}')
    genelDemetiniYaz(kok, demet({ varsayilanKdvDepartmanUid: 'a' }))
    expect(kok).toMatchObject({ Magaza: { x: 1, VarsayilanKdvDepartmani: 'a' } })
    expect('magaza' in kok).toBe(false)
  })

  it('geçersiz oranda kök değişmez ve AyarHatasi atar', () => {
    const kok = demetAc('{"a":1}')
    expect(() => genelDemetiniYaz(kok, demet({ ekKdvOranlari: 'abc' }))).toThrow(AyarHatasi)
    expect(kok).toEqual({ a: 1 })
    expect(() => genelDemetiniDogrula(demet({ ekKdvOranlari: '16' }))).not.toThrow()
  })

  it('yazılan demet okununca aynı değerleri verir', () => {
    const kok = demetAc('{}')
    genelDemetiniYaz(kok, demet({ personelGoster: false, personelBaslik: 'Satıcı', ekKdvOranlari: '16, 5', varsayilanKdvDepartmanUid: 'k' }))
    expect(genelDemetiOku(kok)).toEqual({ personelGoster: false, personelBaslik: 'Satıcı', ekKdvOranlari: '5, 16', varsayilanKdvDepartmanUid: 'k' })
    expect(belgeAlaniGorunur({}, 'satici')).toBe(true)
  })
})

describe('yardımcılar', () => {
  it('KDV departman etiketi ve seçenekleri', () => {
    expect(kdvDepartmanEtiketi({ ad: ' Tekel ', oran: 0 })).toBe('Tekel %0')
    expect(kdvDepartmanEtiketi({ ad: '', oran: 20 })).toBe('%20')
    const s = kdvSecenekleri([{ uid: 'a', etiket: '%1' }], 'yok-olan', 'Seçilmedi')
    expect(s.map((x) => x.uid)).toEqual(['', 'a', 'yok-olan'])
    expect(s[2]!.etiket).toBe('#yok-olan')
  })

  it('barkod sayacı 1–12 hane rakam olmalı', () => {
    expect(barkodSayaciCoz(' 0012 ')).toBe(12)
    expect(barkodSayaciCoz('')).toBeNull()
    expect(barkodSayaciCoz('1234567890123')).toBeNull()
    expect(barkodSayaciCoz('12a')).toBeNull()
    expect(barkodSayaciCoz('-1')).toBeNull()
  })
})
