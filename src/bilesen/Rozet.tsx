// TbBadge: hap (köşe 12, dolgu 8,2, 11 px yarı kalın). Nötr SurfaceSunken + Border + Text.Secondary;
// anlamlı rozet o anlamın açık zemini, kenarı ve yazı rengi. Simge 12 px, 4 px aralık.

import type { CSSProperties, ReactNode } from 'react'
import type { Onem } from './bildirim-deposu'
import { ONEM_RENGI, ONEM_ZEMINI } from './onem'
import { Simge, type SimgeAdi } from './simge'

export function Rozet({ onem, simge, children, style }: { onem?: Onem; simge?: SimgeAdi; children: ReactNode; style?: CSSProperties }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        alignSelf: 'center',
        padding: '2px 8px',
        borderRadius: 'var(--tb-radius-pill)',
        border: `1px solid ${onem ? ONEM_RENGI[onem] : 'var(--tb-border)'}`,
        background: onem ? ONEM_ZEMINI[onem] : 'var(--tb-surface-sunken)',
        color: onem ? ONEM_RENGI[onem] : 'var(--tb-text-secondary)',
        fontFamily: "'Inter', sans-serif",
        fontSize: 'var(--tb-font-size-s)',
        fontWeight: 600,
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {simge && <Simge ad={simge} boyut={12} />}
      {children}
    </span>
  )
}
