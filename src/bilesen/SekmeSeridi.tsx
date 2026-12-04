// SekmeSeridi (Hızlı Satış ArkaOfis/SekmeSeridi.cs): 48 px kenarlı şerit (köşe 10, dolgu 3, Surface
// zemin, sola yaslı); sekme 20,0 / 15 yarı kalın / köşe 8; seçili mavi→çivit degrade + beyaz, ötekiler
// Text.Secondary. İçerik şeridin 12 px altında.

import type { CSSProperties, ReactNode } from 'react'
import { useDegrade } from './degrade-kanca'
import { SetDugme } from './SetDugme'

export interface Sekme {
  baslik: string
  icerik: ReactNode
}

export interface SekmeSeridiOzellikleri {
  sekmeler: readonly Sekme[]
  secili: number
  degisti: (sira: number) => void
  className?: string
  style?: CSSProperties
}

export function SekmeSeridi({ sekmeler, secili, degisti, className, style }: SekmeSeridiOzellikleri) {
  return (
    <div className={className} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, ...style }}>
      <div
        role="tablist"
        style={{
          alignSelf: 'flex-start',
          display: 'flex',
          gap: 2,
          height: 48,
          padding: 3,
          boxSizing: 'border-box',
          borderRadius: 10,
          border: '1px solid var(--tb-control-border)',
          background: 'var(--tb-surface)',
        }}
      >
        {sekmeler.map((s, i) => (
          <SekmeDugmesi key={i} secili={i === secili} sec={() => degisti(i)}>
            {s.baslik}
          </SekmeDugmesi>
        ))}
      </div>
      <div role="tabpanel" style={{ marginTop: 12, flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        {sekmeler[secili]?.icerik}
      </div>
    </div>
  )
}

function SekmeDugmesi({ secili, sec, children }: { secili: boolean; sec: () => void; children: ReactNode }) {
  const degrade = useDegrade<HTMLButtonElement>(secili ? 'maviKoyu' : null)
  return (
    <SetDugme
      ref={degrade}
      role="tab"
      aria-selected={secili}
      tur={secili ? 'varsayilan' : 'sade'}
      onClick={sec}
      style={{
        height: '100%',
        padding: '0 20px',
        fontSize: 15,
        fontWeight: 600,
        borderRadius: 8,
        borderWidth: 0,
        minWidth: 0,
        color: secili ? 'var(--color-kasa-beyaz)' : 'var(--tb-text-secondary)',
      }}
    >
      {children}
    </SetDugme>
  )
}
