// OnayKutusu (setin CheckBox teması) ve Anahtar (ToggleSwitch; sette stili yok, Fluent ölçüsü).
// İkisi de gerçek <input type="checkbox"> taşır; klavye (Space) ve ekran okuyucu doğaldır.

import clsx from 'clsx'
import { useEffect, useRef, type ReactNode } from 'react'

export interface OnayKutusuOzellikleri {
  /** null = belirsiz (IsThreeState). */
  isaretli: boolean | null
  degisti: (isaretli: boolean) => void
  children?: ReactNode
  disabled?: boolean
  className?: string
  title?: string
}

export function OnayKutusu({ isaretli, degisti, children, disabled, className, title }: OnayKutusuOzellikleri) {
  const girdi = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (girdi.current) girdi.current.indeterminate = isaretli === null
  }, [isaretli])
  const durum = isaretli === null ? 'belirsiz' : isaretli ? 'acik' : 'kapali'
  return (
    <label className={clsx('tb-onay', className)} data-durum={durum} data-devre-disi={disabled ? 'true' : undefined} title={title}>
      <input ref={girdi} type="checkbox" checked={isaretli === true} disabled={disabled} onChange={e => degisti(e.target.checked)} />
      <span className="tb-onay-kutu" aria-hidden>
        {isaretli === true && (
          <svg width={16} height={16} viewBox="0 0 16 16" style={{ margin: -1 }}>
            <path d="M 3,8 L 6.5,11.5 L 13,4.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
        {isaretli === null && <span style={{ width: 8, height: 2, borderRadius: 1, background: 'currentColor' }} />}
      </span>
      {children != null && <span style={{ paddingLeft: 6 }}>{children}</span>}
    </label>
  )
}

export interface AnahtarOzellikleri {
  acik: boolean
  degisti: (acik: boolean) => void
  /** Anahtarın sağındaki metin (OnContent/OffContent ya da tek etiket). */
  children?: ReactNode
  acikMetni?: ReactNode
  kapaliMetni?: ReactNode
  disabled?: boolean
  className?: string
  title?: string
}

export function Anahtar({ acik, degisti, children, acikMetni, kapaliMetni, disabled, className, title }: AnahtarOzellikleri) {
  const metin = children ?? (acik ? acikMetni : kapaliMetni)
  return (
    <label className={clsx('tb-anahtar', className)} data-acik={acik ? 'true' : undefined} data-devre-disi={disabled ? 'true' : undefined} title={title}>
      <input type="checkbox" role="switch" checked={acik} aria-checked={acik} disabled={disabled} onChange={e => degisti(e.target.checked)} />
      <span className="tb-anahtar-iz" aria-hidden>
        <span className="tb-anahtar-topuz" />
      </span>
      {metin != null && <span>{metin}</span>}
    </label>
  )
}
