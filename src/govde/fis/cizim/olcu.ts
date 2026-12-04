import type { Hiza, Kutu, MetinOlcer } from './cizim'

/** Bir milimetredeki nokta sayısı. */
export function mmNokta(dpi: number): number {
  return dpi / 25.4
}

/** mm → tam nokta (yuvarlanır). */
export function mmdenNokta(mm: number, dpi: number): number {
  return Math.round(mm * mmNokta(dpi))
}

/** Punto (1/72 inç) → nokta. */
export function ptdenNokta(pt: number, dpi: number): number {
  return (pt * dpi) / 72
}

/** CSS pikseli (1/96 inç) → nokta. */
export function pxdenNokta(px: number, dpi: number): number {
  return (px * dpi) / 96
}

/** mm konumlu kutuyu nokta kutusuna çevirir (kenarlar ayrı yuvarlanır, kayma birikmez). */
export function mmKutusu(k: { x: number; y: number; w: number; h: number }, dpi: number): Kutu {
  const x = mmdenNokta(k.x, dpi)
  const y = mmdenNokta(k.y, dpi)
  return { x, y, w: mmdenNokta(k.x + k.w, dpi) - x, h: mmdenNokta(k.y + k.h, dpi) - y }
}

export const SANS = 'Arial, Helvetica, sans-serif'
export const MONO = '"DejaVu Sans Mono", "Courier New", monospace'

/** Canvas font metni. */
export function fontMetni(px: number, kalin: boolean | number, italik = false, aile = SANS): string {
  const agirlik = typeof kalin === 'number' ? kalin : kalin ? 700 : 400
  return `${italik ? 'italic ' : ''}${agirlik} ${Math.max(1, Math.round(px * 100) / 100)}px ${aile}`
}

/** Arial yüzey ölçüleri (em oranı) — CSS satır kutusundan taban çizgisi bulmak için. */
export const ARIAL_UST = 0.905
export const ARIAL_ALT = 0.212

/**
 * CSS satır kutusunda taban çizgisi: `top + yarım aralık + üst pay`,
 * yarım aralık = (satır yüksekliği − (üst + alt)) / 2.
 */
export function tabanCizgisi(ust: number, satirYuksekligi: number, px: number): number {
  return ust + (satirYuksekligi - (ARIAL_UST + ARIAL_ALT) * px) / 2 + ARIAL_UST * px
}

/**
 * HTML `div` sarmasıyla aynı kural: kelimeler boşlukta sarılır, sığmayan tek
 * kelime bölünmez (taşar ve kutuda kırpılır).
 */
export function metniSar(metin: string, genislik: number, olc: MetinOlcer, font: string): string[] {
  const satirlar: string[] = []
  for (const paragraf of metin.split('\n')) {
    const kelimeler = paragraf.split(' ')
    let satir = ''
    for (const k of kelimeler) {
      const aday = satir ? `${satir} ${k}` : k
      if (!satir || olc(aday, font) <= genislik) satir = aday
      else {
        satirlar.push(satir)
        satir = k
      }
    }
    satirlar.push(satir)
  }
  return satirlar
}

/** Hizaya göre metnin çapa x'i. */
export function hizaX(k: Kutu, hiza: Hiza): number {
  return hiza === 'orta' ? k.x + k.w / 2 : hiza === 'sag' ? k.x + k.w : k.x
}

/**
 * Tasarım rengi mürekkep mi: termal kafa tek renktir. Beyaza yakın (açık
 * zemin tonları) beyaz, geri kalan her ton siyah basılır — açık gri bir
 * yazının kâğıtta kaybolmaması için eşik yüksektir. Çözülemeyen renk siyahtır.
 */
export function koyuMu(renk: string | undefined): boolean {
  const r = (renk ?? '').trim().toLowerCase()
  if (!r || r === 'transparent') return false
  if (r === 'white' || r === '#fff' || r === '#ffffff') return false
  let rgb: number[] | null = null
  const kisa = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(r)
  const uzun = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})?$/.exec(r)
  const fonk = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(r)
  if (kisa) rgb = kisa.slice(1, 4).map((h) => parseInt(h + h, 16))
  else if (uzun) rgb = uzun.slice(1, 4).map((h) => parseInt(h, 16))
  else if (fonk) rgb = fonk.slice(1, 4).map(Number)
  if (!rgb) return true
  const l = (rgb[0] * 299 + rgb[1] * 587 + rgb[2] * 114) / 1000
  return l < 220
}
