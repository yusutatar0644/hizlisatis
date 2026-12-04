// HapSecici (Hızlı Satış ArkaOfis/HapSecici.cs): kenarlı kap içinde bitişik seçenekler.
// Küçük: köşe 8, dolgu 2; düğme 10,3 / 12 px / köşe 6; seçili setin vurgu düğmesi, ötekiler sade.
// Büyük: 48 px, köşe 10, dolgu 3; düğme 18,0 / 14 yarı kalın / köşe 8 / en az 72; seçili mavi→çivit
// degrade ve beyaz yazı.

import clsx from 'clsx'
import type { CSSProperties, ReactNode } from 'react'
import { useDegrade } from './degrade-kanca'
import { SetDugme } from './SetDugme'

export interface HapSeciciOzellikleri {
  secenekler: readonly ReactNode[]
  secili: number
  degisti: (sira: number) => void
  buyuk?: boolean
  /** Seçenek başına ipucu (title). */
  ipuclari?: readonly (string | undefined)[]
  className?: string
  style?: CSSProperties
}

export function HapSecici({ secenekler, secili, degisti, buyuk, ipuclari, className, style }: HapSeciciOzellikleri) {
  return (
    <div
      role="radiogroup"
      className={clsx('hap-secici', className)}
      style={{
        display: 'inline-flex',
        gap: 2,
        alignSelf: 'center',
        border: '1px solid var(--tb-control-border)',
        borderRadius: buyuk ? 10 : 8,
        padding: buyuk ? 3 : 2,
        height: buyuk ? 48 : undefined,
        boxSizing: 'border-box',
        ...style,
      }}
    >
      {secenekler.map((s, i) =>
        buyuk ? (
          <BuyukHap key={i} secili={i === secili} ipucu={ipuclari?.[i]} sec={() => degisti(i)}>
            {s}
          </BuyukHap>
        ) : (
          <SetDugme
            key={i}
            role="radio"
            aria-checked={i === secili}
            title={ipuclari?.[i]}
            tur={i === secili ? 'vurgu' : 'sade'}
            onClick={() => degisti(i)}
            style={{ padding: '3px 10px', fontSize: 12, borderRadius: 6, minWidth: 0 }}
          >
            {s}
          </SetDugme>
        ),
      )}
    </div>
  )
}

function BuyukHap({ secili, ipucu, sec, children }: { secili: boolean; ipucu?: string; sec: () => void; children: ReactNode }) {
  const degrade = useDegrade<HTMLButtonElement>(secili ? 'maviKoyu' : null)
  return (
    <SetDugme
      ref={degrade}
      role="radio"
      aria-checked={secili}
      title={ipucu}
      tur={secili ? 'varsayilan' : 'sade'}
      onClick={sec}
      style={{
        height: '100%',
        padding: '0 18px',
        fontSize: 14,
        fontWeight: 600,
        borderRadius: 8,
        minWidth: 72,
        color: secili ? 'var(--color-kasa-beyaz)' : undefined,
      }}
    >
      {children}
    </SetDugme>
  )
}
