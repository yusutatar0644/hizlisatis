// CizgiEtiketi (Hızlı Satış Kabuk/Bilesenler/CizgiEtiketi.cs): kutunun adı ayrı satır açmadan kutunun
// üst çizgisine, sol üste oturur (11 px, satır 14, 4 px yan dolgu, Kasa.MetinIkincil, kırpılır).
// Etiketin üst yarısının (9 px şerit) zemini kutunun durduğu yüzeyin rengidir; varsayılan Kasa.Kart.

import type { CSSProperties, ReactNode } from 'react'

export interface CizgiEtiketiOzellikleri {
  etiket: ReactNode
  /** Etiket şeridinin zemini (kutunun durduğu yüzey); varsayılan Kasa.Kart. */
  zemin?: string
  children: ReactNode
  style?: CSSProperties
  className?: string
}

export function CizgiEtiketi({ etiket, zemin = 'var(--color-kasa-kart)', children, style, className }: CizgiEtiketiOzellikleri) {
  return (
    <div className={className} style={{ position: 'relative', ...style }}>
      {children}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          left: 8,
          right: 8,
          top: -7,
          pointerEvents: 'none',
          zIndex: 1,
          display: 'flex',
        }}
      >
        <div style={{ position: 'relative', maxWidth: '100%' }}>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 9, background: zemin }} />
          <div
            style={{
              position: 'relative',
              fontFamily: "'Inter', sans-serif",
              fontSize: 11,
              lineHeight: '14px',
              padding: '0 4px',
              color: 'var(--color-kasa-metin-ikincil)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {etiket}
          </div>
        </div>
      </div>
    </div>
  )
}
