import { describe, expect, it } from 'vitest'
// @ts-ignore: .mjs dosyasının tip bildirimi yok
import { iceriyorMu } from '../../araclar/marka-bekcisi.mjs'
import tr from './tr.json'
import { metinVarMi, t } from './index'

describe('t()', () => {
  it('yer tutucuyu doldurur', () => {
    expect(t('Satis.UrunYok', '123')).toBe('Ürün bulunamadı: 123')
  })
  it('sayıyı tr-TR biçimler', () => {
    expect(t('Satis.UrunYok', 1234.5)).toBe('Ürün bulunamadı: 1.234,5')
  })
  it('eksik değerde hata verir', () => {
    expect(() => t('Satis.UrunYok')).toThrow(/değeri verilmedi/)
  })
  it('bilinmeyen anahtarda hata verir', () => {
    expect(() => t('Olmayan.Anahtar' as never)).toThrow(/Bilinmeyen/)
    expect(metinVarMi('Olmayan.Anahtar')).toBe(false)
    expect(metinVarMi('Uygulama.Ad')).toBe(true)
  })
  it('uygulama adı HizliPOS', () => {
    expect(t('Uygulama.Ad')).toBe('HizliPOS')
  })
})

describe('tr.json', () => {
  it('eski marka adı içermez (Y9)', () => {
    const markali = Object.entries(tr).filter(([k, v]) => iceriyorMu(k) || iceriyorMu(v)).map(([k]) => k)
    expect(markali).toEqual([])
  })
  it('çıkan özelliklerin anahtarı yoktur', () => {
    const yasak = /^(Okc|Drive|Etiket|Vardiya|Sayim|Aktar|UrunResmi|Kuyruk|Lisans|Cmd\.Okc|Cmd\.Senkron)(\.|$)/
    expect(Object.keys(tr).filter(k => yasak.test(k))).toEqual([])
  })
  it('firma adresi metni kısa ad tamamlamaz', () => {
    expect(tr['Giris.Sunucu.TanimsizAciklama']).toContain('sunucu=https://')
  })
})
