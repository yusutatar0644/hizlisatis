// Vurgu paletleri — Hızlı Satış'ın Uygulama/Tema/Paletler.cs listesinin aynısı (7 palet × 2 görünüm
// × 5 jeton). Değerler OKLCH yazımında durur ve `oklch.ts` ile Hızlı Satış'ın çevrimiyle hex'e
// çevrilir. Palet yalnız VURGU ailesini değiştirir (Tb.Color.Accent*, Text.Link); yüzey, metin ve
// durum renkleri setin kendisinindir. Ana ekranın Kasa.* renkleri paletten etkilenmez.

import { aciklik, oklchCoz, oklchHex } from './oklch'

export interface PaletJetonlari {
  birincil: string
  birincilUstu: string
  vurgu: string
  vurguUstu: string
  halka: string
}

export interface Palet {
  kod: string
  etiket: string
  ornek: string
  aydinlik: PaletJetonlari
  karanlik: PaletJetonlari
}

const j = (birincil: string, birincilUstu: string, vurgu: string, vurguUstu: string, halka: string): PaletJetonlari => ({
  birincil,
  birincilUstu,
  vurgu,
  vurguUstu,
  halka,
})

export const PALETLER: readonly Palet[] = [
  {
    kod: 'violet',
    etiket: 'Violet',
    ornek: 'oklch(0.55 0.22 295)',
    aydinlik: j('oklch(0.55 0.22 295)', 'oklch(0.985 0 0)', 'oklch(0.95 0.03 295)', 'oklch(0.42 0.14 295)', 'oklch(0.55 0.22 295)'),
    karanlik: j('oklch(0.7 0.17 295)', 'oklch(0.18 0.02 295)', 'oklch(0.3 0.04 295)', 'oklch(0.92 0.04 295)', 'oklch(0.7 0.17 295)'),
  },
  {
    kod: 'blue',
    etiket: 'Blue',
    ornek: 'oklch(0.55 0.2 255)',
    aydinlik: j('oklch(0.55 0.2 255)', 'oklch(0.985 0 0)', 'oklch(0.95 0.03 255)', 'oklch(0.42 0.13 255)', 'oklch(0.55 0.2 255)'),
    karanlik: j('oklch(0.7 0.16 255)', 'oklch(0.18 0.02 255)', 'oklch(0.3 0.04 255)', 'oklch(0.92 0.04 255)', 'oklch(0.7 0.16 255)'),
  },
  {
    kod: 'teal',
    etiket: 'Teal',
    ornek: 'oklch(0.6 0.13 195)',
    aydinlik: j('oklch(0.6 0.13 195)', 'oklch(0.985 0 0)', 'oklch(0.95 0.03 195)', 'oklch(0.4 0.08 195)', 'oklch(0.6 0.13 195)'),
    karanlik: j('oklch(0.72 0.12 195)', 'oklch(0.18 0.02 195)', 'oklch(0.3 0.04 195)', 'oklch(0.92 0.04 195)', 'oklch(0.72 0.12 195)'),
  },
  {
    kod: 'emerald',
    etiket: 'Emerald',
    ornek: 'oklch(0.6 0.15 155)',
    aydinlik: j('oklch(0.6 0.15 155)', 'oklch(0.985 0 0)', 'oklch(0.95 0.04 155)', 'oklch(0.4 0.09 155)', 'oklch(0.6 0.15 155)'),
    karanlik: j('oklch(0.72 0.14 155)', 'oklch(0.18 0.02 155)', 'oklch(0.3 0.05 155)', 'oklch(0.92 0.05 155)', 'oklch(0.72 0.14 155)'),
  },
  {
    kod: 'amber',
    etiket: 'Amber',
    ornek: 'oklch(0.72 0.16 65)',
    aydinlik: j('oklch(0.72 0.16 65)', 'oklch(0.24 0.04 65)', 'oklch(0.95 0.05 65)', 'oklch(0.42 0.1 65)', 'oklch(0.72 0.16 65)'),
    karanlik: j('oklch(0.8 0.15 65)', 'oklch(0.2 0.03 65)', 'oklch(0.32 0.05 65)', 'oklch(0.92 0.06 65)', 'oklch(0.8 0.15 65)'),
  },
  {
    kod: 'rose',
    etiket: 'Rose',
    ornek: 'oklch(0.6 0.21 15)',
    aydinlik: j('oklch(0.6 0.21 15)', 'oklch(0.985 0 0)', 'oklch(0.95 0.03 15)', 'oklch(0.45 0.15 15)', 'oklch(0.6 0.21 15)'),
    karanlik: j('oklch(0.7 0.18 15)', 'oklch(0.18 0.02 15)', 'oklch(0.3 0.05 15)', 'oklch(0.92 0.05 15)', 'oklch(0.7 0.18 15)'),
  },
  {
    kod: 'neutral',
    etiket: 'Neutral',
    ornek: 'oklch(0.32 0.01 270)',
    aydinlik: j('oklch(0.32 0.01 270)', 'oklch(0.985 0 0)', 'oklch(0.95 0.005 270)', 'oklch(0.32 0.01 270)', 'oklch(0.32 0.01 270)'),
    karanlik: j('oklch(0.92 0.005 270)', 'oklch(0.2 0.01 270)', 'oklch(0.3 0.01 270)', 'oklch(0.92 0.005 270)', 'oklch(0.92 0.005 270)'),
  },
]

/** Fabrika paleti (Hızlı Satış TemaAyari.Varsayilan). */
export const VARSAYILAN_PALET = 'emerald'

/** Kod büyük/küçük harf duyarsız aranır; bulunamazsa undefined. */
export function paletBul(kod: string | null | undefined): Palet | undefined {
  if (!kod) return undefined
  const k = kod.toLowerCase()
  return PALETLER.find(p => p.kod === k)
}

/** Bir görünümün vurgu belirteçleri (TbTemaUygulayici.Varyant ile aynı türetme). */
export interface VurguBelirtecleri {
  accent: string
  accentHover: string
  accentPressed: string
  accentSubtle: string
  accentText: string
  textLink: string
}

export function vurguBelirtecleri(j: PaletJetonlari): VurguBelirtecleri {
  const birincil = oklchCoz(j.birincil)
  return {
    accent: oklchHex(birincil),
    accentHover: oklchHex(aciklik(birincil, +0.05)),
    accentPressed: oklchHex(aciklik(birincil, -0.07)),
    accentSubtle: oklchHex(j.vurgu),
    accentText: oklchHex(j.birincilUstu),
    textLink: oklchHex(birincil),
  }
}
