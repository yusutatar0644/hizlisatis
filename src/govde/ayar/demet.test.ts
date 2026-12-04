import { describe, expect, it } from 'vitest'
import { bayrak, bolum, demetAc, demetHarmanla, demetYaz, koy, liste, metin, sayiMetni } from './demet'

describe('demet', () => {
  it('bozuk ya da nesne olmayan içerik boş nesne olur', () => {
    expect(demetAc('')).toEqual({})
    expect(demetAc('{bozuk')).toEqual({})
    expect(demetAc('[1,2]')).toEqual({})
    expect(demetAc('{"a":1}')).toEqual({ a: 1 })
  })

  it('bölüm camelCase kaydı PascalCase\'e taşır', () => {
    const kok = demetAc('{"magaza":{"x":1}}')
    const b = bolum(kok, 'Magaza')
    expect(b).toEqual({ x: 1 })
    expect(kok).toEqual({ Magaza: { x: 1 } })
  })

  it('okuyucular iki yazımı da bulur ve varsayılana düşer', () => {
    const o = { adSoyad: 'Ali', Aktif: 'true', sayi: 5, dizi: ['a', '', 'b'] }
    expect(metin(o, 'AdSoyad')).toBe('Ali')
    expect(bayrak(o, 'Aktif')).toBe(true)
    expect(bayrak(o, 'yok', true)).toBe(true)
    expect(sayiMetni(o, 'Sayi')).toBe('5')
    expect(sayiMetni({ s: '1,5' }, 's')).toBe('1.5')
    expect(liste(o, 'dizi')).toEqual(['a', 'b'])
  })

  it('koy öteki yazımı siler', () => {
    const o: Record<string, unknown> = { ad: 1 }
    koy(o, 'Ad', 2)
    expect(o).toEqual({ Ad: 2 })
  })

  it('harmanla: taze okur, yalnız kendi anahtarını değiştirir, kalanı aynen geri yazar (Y4)', async () => {
    const sunucuda = { digerEkran: { fis: [1, 2, 3] }, posBarkodKarakterleri: { carpim: { karakter: '*', aktif: true }, fisCagir: { karakter: '#', aktif: false } }, bilinmeyen: 'korunur' }
    let yazilan = ''
    let yazilanOnceki = ''
    await demetHarmanla(
      async () => demetYaz(sunucuda),
      async (json, onceki) => {
        yazilan = json
        yazilanOnceki = onceki
      },
      (kok) => {
        const k = bolum(kok, 'posBarkodKarakterleri')
        koy(k, 'carpim', { karakter: 'x', aktif: false })
      },
    )
    const sonuc = JSON.parse(yazilan) as Record<string, unknown>
    expect(sonuc.digerEkran).toEqual({ fis: [1, 2, 3] })
    expect(sonuc.bilinmeyen).toBe('korunur')
    expect((sonuc.posBarkodKarakterleri as Record<string, unknown>).fisCagir).toEqual({ karakter: '#', aktif: false })
    expect((sonuc.posBarkodKarakterleri as Record<string, unknown>).carpim).toEqual({ karakter: 'x', aktif: false })
    expect(JSON.parse(yazilanOnceki)).toEqual(sunucuda)
  })

  it('uygula hata verirse hiçbir şey yazılmaz', async () => {
    let yazildi = false
    await expect(
      demetHarmanla(
        async () => '{}',
        async () => {
          yazildi = true
        },
        () => {
          throw new Error('geçersiz')
        },
      ),
    ).rejects.toThrow('geçersiz')
    expect(yazildi).toBe(false)
  })
})
