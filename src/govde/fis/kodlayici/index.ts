import type { Raster } from '../raster'
import { escposKodla } from './escpos'
import type { KodlamaSecenekleri, YaziciDili } from './ortak'

export type { KodlamaSecenekleri, Ortam, YaziciDili } from './ortak'
export { birlestir } from './ortak'

/**
 * Görüntüyü yazıcının diline kodlar (kodlama sözleşmesi — istemcilerde bayt
 * bayt aynı). HizliPOS'ta etiket yoktur (Y10); görüntü dili yalnız ESC/POS'tur.
 */
export function kodla(dil: YaziciDili, r: Raster, s: KodlamaSecenekleri): Uint8Array {
  switch (dil) {
    case 'escpos':
      return escposKodla(r, s)
  }
}
