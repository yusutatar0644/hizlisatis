// Simge: Hızlı Satış'ın kullandığı Material yol verisini 24×24 viewBox'ta çizer. Renk `currentColor`
// olduğu için simge yazı rengini izler (Avalonia MaterialIcon'un Foreground mirası gibi).

import type { CSSProperties, SVGProps } from 'react'
import { KasaSimgeleri } from './kasa-simgeleri'
import { TAKMA_ADLAR, type TakmaAd } from './takma-adlar'
import { YOLLAR, type MaterialAdi } from './yollar'

export type SimgeAdi = MaterialAdi | TakmaAd

const YEDEK: MaterialAdi = 'HelpCircleOutline'

/** Ad (Material adı ya da setin takma adı) → yol verisi; bilinmeyen ad soru işaretine düşer. */
export function simgeYolu(ad: string): string {
  if (ad in YOLLAR) return YOLLAR[ad as MaterialAdi]
  const takma = (TAKMA_ADLAR as Record<string, MaterialAdi>)[ad.toLowerCase()]
  return YOLLAR[takma ?? YEDEK]
}

/** Ad tanınıyor mu (yedeğe düşmeden çizilebilir mi)? */
export function simgeVarMi(ad: string): boolean {
  return ad in YOLLAR || ad.toLowerCase() in TAKMA_ADLAR
}

export interface SimgeOzellikleri extends Omit<SVGProps<SVGSVGElement>, 'ref'> {
  ad: SimgeAdi | (string & {})
  /** Genişlik = yükseklik (px); Avalonia `Width/Height`. Varsayılan 16. */
  boyut?: number
  /** Ekran okuyucu etiketi; verilmezse simge süs sayılır (aria-hidden). */
  etiket?: string
}

export function Simge({ ad, boyut = 16, etiket, style, ...kalan }: SimgeOzellikleri) {
  const stil: CSSProperties = { flex: 'none', display: 'block', ...style }
  return (
    <svg
      viewBox="0 0 24 24"
      width={boyut}
      height={boyut}
      fill="currentColor"
      focusable="false"
      role={etiket ? 'img' : undefined}
      aria-label={etiket}
      aria-hidden={etiket ? undefined : true}
      style={stil}
      {...kalan}
    >
      <path d={simgeYolu(ad)} />
    </svg>
  )
}

export { KasaSimgeleri }
