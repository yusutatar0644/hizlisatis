// Fiş tasarım kaydının okunması (Hızlı Satış `FisTasarimJson`, `VarsayilanSablon.Uret`): bantlı
// düzen fiş şablonu okuyucusuna girer; bant taşımayan eski üç alanlı düzen
// (`genislikMm`/`ustYazi`/`altYazi`) türün varsayılan şablonunu bu değerlerden üretir; bu
// programın tanımadığı `layout_version` salt okunur açılır (`yeniSurum`). Okunamayan düzen
// `sablon: null, yeniSurum: false` döner — tasarımcı türün varsayılanını açar (baskıyla aynı kural).
import { alan, alanBul, fisSatiri, kagitMm, sablonCoz, ustYazi as satisUstYazi, VARSAYILAN_ALT_YAZI, varsayilanSablon, type FisSablon } from '../fis/cizim/fis-sablon'
import { DUZEN_SURUMU_ANAHTARI } from '../ortak/sablon-surumu'
import { varsayilanFisSablonu } from '../yazdirma/sablon'
import type { FisTasarimTuru } from './fis-yer-tutuculari'

/** Fiş şablonu ailesinin tanınan en yüksek düzen sürümü (alanı taşımayan düzen 1 sayılır). */
export const FIS_DUZEN_SURUMU = 1

const ESKI_ALANLAR = ['genislikmm', 'ustyazi', 'altyazi', DUZEN_SURUMU_ANAHTARI.toLowerCase()]
const BANTLAR = ['header', 'content', 'footer']

/** Türün üst yazısı (şablonun ilk satırı). */
export function fisUstYazi(tur: FisTasarimTuru): string {
  return tur === 'aski' ? 'ASKI FİŞİ' : satisUstYazi(tur)
}

/**
 * Türün varsayılan şablonu verilen üst/alt yazıyla (Hızlı Satış `VarsayilanSablon.Uret`). Askı
 * fişi üst/alt yazı kullanmaz; değişim fişinde boş üst yazı türün adına döner, boş alt yazı basılmaz.
 */
export function fisVarsayilani(tur: FisTasarimTuru, genislikMm: number, ust: string = fisUstYazi(tur), alt: string = VARSAYILAN_ALT_YAZI): FisSablon {
  const g = kagitMm(genislikMm)
  if (tur === 'satis' || tur === 'iade') return varsayilanSablon(tur, g, ust, alt)
  const s = varsayilanFisSablonu(tur, g)
  if (tur === 'aski') return s
  const ustSatir = { ...s.header.satirlar[0], sol: ust.trim() || 'DEĞİŞİM FİŞİ' }
  const altlar = s.footer.satirlar.slice(0, 3)
  if (alt.trim()) altlar.push(fisSatiri(alt.trim(), '', 'Orta'))
  altlar.push(...s.footer.satirlar.slice(4))
  return { ...s, header: { satirlar: [ustSatir, ...s.header.satirlar.slice(1)] }, footer: { satirlar: altlar } }
}

/** Yeni tasarımın başlangıcı: 80 mm, türün üst yazısı ve varsayılan alt yazı. */
export function fisYeniTasarim(tur: FisTasarimTuru): FisSablon {
  return fisVarsayilani(tur, 80)
}

export interface FisTasarimOkuma {
  sablon: FisSablon | null
  yeniSurum: boolean
}

export function fisTasarimOku(tur: FisTasarimTuru, design: string | null | undefined): FisTasarimOkuma {
  if (!design || !design.trim()) return { sablon: null, yeniSurum: false }
  let o: unknown
  try {
    o = JSON.parse(design)
  } catch {
    return { sablon: null, yeniSurum: false }
  }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { sablon: null, yeniSurum: false }
  const bantli = BANTLAR.some((b) => alanBul(o, b) !== undefined)
  if (!bantli && Object.keys(o).some((k) => !ESKI_ALANLAR.includes(k.toLowerCase()))) return { sablon: null, yeniSurum: false }
  const surum = alanBul(o, DUZEN_SURUMU_ANAHTARI)
  if (surum !== undefined) {
    const v = surum.deger
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > FIS_DUZEN_SURUMU) return { sablon: null, yeniSurum: true }
  }
  if (bantli) return { sablon: sablonCoz(design), yeniSurum: false }
  const g = alan(o, 'genislikMm')
  const ust = alan(o, 'ustYazi')
  const alt = alan(o, 'altYazi')
  return {
    sablon: fisVarsayilani(
      tur,
      typeof g === 'number' && Number.isInteger(g) ? g : 80,
      typeof ust === 'string' ? ust : fisUstYazi(tur),
      typeof alt === 'string' ? alt : VARSAYILAN_ALT_YAZI,
    ),
    yeniSurum: false,
  }
}
