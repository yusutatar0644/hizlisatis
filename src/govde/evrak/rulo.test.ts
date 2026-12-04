import { describe, expect, it } from 'vitest'

import { SablonSurumHatasi } from '@/govde/ortak/sablon-surumu'
import { ruloBelgeYaz, RuloBelgeHatasi, varsayilanRuloSablonu } from '@/govde/fis/cizim/rulo-belge'
import { basilacakRuloSablonu, EVRAK_RULO_TURU, evrakSablonuCoz, evrakSablonuRuloMu } from './rulo'
import { evrakTasarimCoz, RULO_SABLON_MESAJI, RuloSablonHatasi, varsayilanEvrakTasarim } from './tasarim'

/** A4 evrak çözücüsü ile rulo şablonunun ayrımı (etiket kılavuzu "Rulo belge" → şablon biçimi). */
describe('evrak şablonunun iki biçimi', () => {
  const rulo = ruloBelgeYaz(varsayilanRuloSablonu('TahsilatMakbuzu', 'rulo80'))

  it('A4 çözücüsü bant/tablosuz rulo düzenini bozuk saymaz, A4e çevirmez: RuloSablonHatasi (salt okunur)', () => {
    expect(() => evrakTasarimCoz('collection_receipt', rulo)).toThrow(RuloSablonHatasi)
    let e: unknown
    try {
      evrakTasarimCoz('invoice', JSON.stringify({ layout_version: 3, sayfaTipi: 'rulo58' }))
    } catch (h) {
      e = h
    }
    // Koruyucu kuralın alt türüdür: A4 tasarımcısı salt okunur açar, A4 yazdırması basmaz.
    expect(e).toBeInstanceOf(SablonSurumHatasi)
    expect((e as Error).message).toBe(RULO_SABLON_MESAJI)
  })

  it('yazdırma çözümü: şablonsuz A4 varsayılanı, rulo düzeni rulo okuması, A4 düzeni A4', () => {
    const bos = evrakSablonuCoz('invoice', null)
    expect(bos.tur === 'a4' && bos.tasarim.sayfaTipi).toBe('A4')
    const r = evrakSablonuCoz('collection_receipt', rulo)
    expect(r.tur).toBe('rulo')
    if (r.tur === 'rulo') expect(basilacakRuloSablonu(r.okuma).sayfaTipi).toBe('rulo80')
    expect(evrakSablonuCoz('invoice', JSON.stringify(varsayilanEvrakTasarim('invoice'))).tur).toBe('a4')
    expect(evrakSablonuRuloMu('{bozuk')).toBe(false)
    expect(evrakSablonuRuloMu(JSON.stringify({ sayfaTipi: 'Rulo80' }))).toBe(false) // harf duyarlı
  })

  it('geçersiz rulo düzeni basılmaz: hatalar konumuyla; daha yeni sürüm koruyucu mesajla', () => {
    const bozuk = evrakSablonuCoz('invoice', JSON.stringify({ layout_version: 4, sayfaTipi: 'rulo80', header: { satirlar: [{ tip: 'Logo' }] } }))
    expect(bozuk.tur).toBe('rulo')
    if (bozuk.tur === 'rulo') expect(() => basilacakRuloSablonu(bozuk.okuma)).toThrow(RuloBelgeHatasi)
    const yeni = evrakSablonuCoz('invoice', JSON.stringify({ layout_version: 5, sayfaTipi: 'rulo80' }))
    if (yeni.tur === 'rulo') expect(() => basilacakRuloSablonu(yeni.okuma)).toThrow(SablonSurumHatasi)
  })

  it('içerik kaynağı belge türünden: makbuzda ödeme satırı, evrakta kalem', () => {
    expect(EVRAK_RULO_TURU).toEqual({
      invoice: 'Fatura', despatch: 'Irsaliye', order: 'Siparis', offer: 'Teklif', collection_receipt: 'TahsilatMakbuzu', payment_receipt: 'OdemeMakbuzu',
    })
  })
})
