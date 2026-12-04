// Fatura ailesinin küçük ortak parçaları: çok satırlı metin kutusu (TextBox AcceptsReturn), kart başlığı
// ve rozet. Bileşen setinde karşılığı olmayanlar burada (src/bilesen değiştirilmez).
import type { CSSProperties, ReactNode, TextareaHTMLAttributes } from 'react'

/** Çok satırlı kutu (C# `TextBox { AcceptsReturn = true }`): form kutusunun çerçevesiyle. */
export function CokSatirliKutu({ style, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...p}
      style={{
        minHeight: 72,
        resize: 'none',
        padding: '8px 12px',
        borderRadius: 8,
        fontSize: 15,
        border: '1px solid var(--tb-control-border)',
        background: 'var(--tb-input)',
        color: 'inherit',
        font: 'inherit',
        ...style,
      }}
    />
  )
}

/** Kart (C# `Border { CornerRadius = 14, BorderThickness = 1, Padding = 14,10 }`). */
export function Kart({ baslik, sag, children, style }: { baslik?: ReactNode; sag?: ReactNode; children: ReactNode; style?: CSSProperties }) {
  return (
    <div
      style={{
        border: '1px solid var(--tb-border)',
        borderRadius: 14,
        padding: '10px 14px',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        background: 'var(--tb-surface)',
        ...style,
      }}
    >
      {(baslik != null || sag != null) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: 1, opacity: 0.65, flex: '1 1 auto' }}>{baslik}</span>
          {sag}
        </div>
      )}
      {children}
    </div>
  )
}

export type RozetTonu = 'yesil' | 'mavi' | 'sari' | 'kirmizi' | 'gri'

const ROZET: Record<RozetTonu, { zemin: string; yazi: string }> = {
  yesil: { zemin: 'rgba(5,150,105,0.12)', yazi: '#047857' },
  mavi: { zemin: 'rgba(2,132,199,0.12)', yazi: '#0369A1' },
  sari: { zemin: 'rgba(217,119,6,0.15)', yazi: '#B45309' },
  kirmizi: { zemin: 'rgba(220,38,38,0.12)', yazi: '#B91C1C' },
  gri: { zemin: 'var(--tb-surface-sunken)', yazi: 'var(--tb-text-secondary)' },
}

/** Durum rozeti (C# e-Fatura `Rozet`): yarı saydam zemin + koyu yazı, köşe 999. */
export function DurumRozeti({ ton, children, title }: { ton: RozetTonu; children: ReactNode; title?: string }) {
  const r = ROZET[ton]
  return (
    <span
      title={title}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '3px 10px',
        borderRadius: 999,
        background: r.zemin,
        color: r.yazi,
        fontSize: 13,
        fontWeight: 600,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  )
}
