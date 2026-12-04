// Koruyucu istemci kuralı: bu programın tanımadığı `layout_version` ya da
// sayfa tipi taşıyan şablon basılmaz ve A4'e / varsayılana indirgenmez.

import { describe, expect, it } from 'vitest'

import { evrakTasarimCoz, varsayilanEvrakTasarim } from '../evrak/tasarim'
import { DUZEN_SURUMU, SablonSurumHatasi, YENI_SURUM_MESAJI } from './sablon-surumu'

const makbuz = (ek: object) => JSON.stringify({ ...varsayilanEvrakTasarim('collection_receipt'), ...ek })

describe('şablon düzen sürümü', () => {
  it('mesaj ve bilinen sürüm', () => {
    expect(DUZEN_SURUMU).toBe(3)
    expect(YENI_SURUM_MESAJI).toBe('Bu şablon programın daha yeni bir sürümüyle tasarlanmış. Düzenlemek ve basmak için programı güncelleyin.')
    expect(new SablonSurumHatasi().message).toBe(YENI_SURUM_MESAJI)
  })

  it('evrak/makbuz: A4/A5 dışı sayfaTipi ya da büyük layout_version A4’e indirgenmez, basılmaz', () => {
    for (const ek of [{ sayfaTipi: 'rulo80' }, { sayfaTipi: 'rulo58' }, { sayfaTipi: 'Letter' }, { layout_version: 4 }]) {
      expect(() => evrakTasarimCoz('collection_receipt', makbuz(ek)), JSON.stringify(ek)).toThrow(SablonSurumHatasi)
      expect(() => evrakTasarimCoz('invoice', JSON.stringify({ ...varsayilanEvrakTasarim('invoice'), ...ek }))).toThrow(SablonSurumHatasi)
    }
    expect(evrakTasarimCoz('collection_receipt', makbuz({ sayfaTipi: 'A5', layout_version: 2 })).sayfaTipi).toBe('A5')
    expect(evrakTasarimCoz('collection_receipt', makbuz({ sayfaTipi: 'A5', layout_version: 3 })).sayfaTipi).toBe('A5')
    expect(evrakTasarimCoz('payment_receipt', makbuz({ sayfaTipi: 'A4' })).sayfaTipi).toBe('A4')
  })

})
