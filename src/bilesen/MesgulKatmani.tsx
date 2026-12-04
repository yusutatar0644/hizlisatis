// TbBusyOverlay: Tb.Scrim örtü; ortada Popup zeminli kutu (1 px Border, köşe 6, 24,20 dolgu, en az
// 260, Shadow.Popup); içinde ilerleme çubuğu (4 px, köşe 2, Accent / SurfaceSunken; ilerleme yoksa
// belirsiz), ileti ve isteğe bağlı İptal. Örtü bulunduğu kabı kaplar (kabın `position: relative` olması gerekir).

import type { CSSProperties } from 'react'
import { SetDugme } from './SetDugme'

export interface MesgulKatmaniOzellikleri {
  gorunur: boolean
  ileti?: string
  /** 0..1; verilmezse belirsiz ilerleme. */
  ilerleme?: number | null
  /** Verilirse İptal düğmesi görünür. */
  iptal?: () => void
  /** Bütün pencereyi kaplar (fixed). */
  pencere?: boolean
  style?: CSSProperties
}

export function MesgulKatmani({ gorunur, ileti, ilerleme, iptal, pencere, style }: MesgulKatmaniOzellikleri) {
  if (!gorunur) return null
  const belirsiz = ilerleme == null
  return (
    <div
      role="status"
      aria-busy="true"
      style={{
        position: pencere ? 'fixed' : 'absolute',
        inset: 0,
        zIndex: 800,
        background: 'var(--tb-scrim)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...style,
      }}
    >
      <div
        style={{
          background: 'var(--tb-popup)',
          border: '1px solid var(--tb-border)',
          borderRadius: 'var(--tb-radius-l)',
          padding: '20px 24px',
          minWidth: 260,
          boxSizing: 'border-box',
          boxShadow: 'var(--tb-shadow-popup)',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          color: 'var(--tb-text-primary)',
          fontFamily: "'Inter', sans-serif",
          fontSize: 'var(--tb-font-size-m)',
        }}
      >
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={1}
          aria-valuenow={belirsiz ? undefined : ilerleme}
          style={{ height: 4, minWidth: 80, borderRadius: 2, background: 'var(--tb-surface-sunken)', overflow: 'hidden', position: 'relative' }}
        >
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 0,
              borderRadius: 2,
              background: 'var(--tb-accent)',
              width: belirsiz ? '40%' : `${Math.min(1, Math.max(0, ilerleme)) * 100}%`,
              animation: belirsiz ? 'tb-belirsiz 1.2s linear infinite' : undefined,
            }}
          />
        </div>
        {ileti && <div style={{ textAlign: 'center', overflowWrap: 'anywhere' }}>{ileti}</div>}
        {iptal && (
          <SetDugme style={{ alignSelf: 'center' }} onClick={iptal}>
            İptal
          </SetDugme>
        )}
      </div>
    </div>
  )
}
