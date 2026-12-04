// Border.kasaKart ve Border.kasaAyrac.

import clsx from 'clsx'
import { useState, type HTMLAttributes, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'
import { ayracYuzdesi } from './ayrac'

/** Kart: Kasa.Kart zemin, Kasa.Kenar 1 px kenar, köşe 14, içerik kırpılır, gölge `0 1 3 · 0 1 2 -1`. */
export function KasaKart({ className, style, ...kalan }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={clsx('kasa-kart', className)}
      style={{
        background: 'var(--color-kasa-kart)',
        border: '1px solid var(--color-kasa-kenar)',
        borderRadius: 14,
        overflow: 'hidden',
        boxShadow: 'var(--shadow-kasa-kart)',
        ...style,
      }}
      {...kalan}
    />
  )
}

export interface KasaAyracOzellikleri {
  /** Yüzdenin ölçüldüğü gövde (SatisGorunumu.Govde). */
  govde: RefObject<HTMLElement | null>
  /** Sürükledikçe sol kartın yeni yüzdesi (%30–70). */
  yuzdeDegisti: (yuzde: number) => void
  className?: string
  /** Ekran okuyucu etiketi. */
  etiket?: string
}

/**
 * Sürüklenir ayraç: 6 px, yatay 4 px boşluk, köşe 3; üzerine gelince Kasa.KenarKoyu. İşaretçi
 * yakalanır, bırakılınca serbest kalır.
 */
export function KasaAyrac({ govde, yuzdeDegisti, className, etiket = 'Bölme çizgisi' }: KasaAyracOzellikleri) {
  const [suruklenen, setSuruklenen] = useState(false)

  const bildir = (clientX: number) => {
    const g = govde.current
    if (!g) return
    const r = g.getBoundingClientRect()
    const y = ayracYuzdesi(clientX - r.left, r.width)
    if (y == null) return
    yuzdeDegisti(y)
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={etiket}
      tabIndex={-1}
      className={clsx('kasa-ayrac', className)}
      data-suruklenen={suruklenen ? 'true' : undefined}
      style={{ width: 6, margin: '0 4px', borderRadius: 3, flex: 'none', alignSelf: 'stretch' }}
      onPointerDown={(e: ReactPointerEvent<HTMLDivElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        setSuruklenen(true)
        e.preventDefault()
      }}
      onPointerMove={e => {
        if (suruklenen) bildir(e.clientX)
      }}
      onPointerUp={e => {
        e.currentTarget.releasePointerCapture(e.pointerId)
        setSuruklenen(false)
      }}
      onPointerCancel={() => setSuruklenen(false)}
    />
  )
}
