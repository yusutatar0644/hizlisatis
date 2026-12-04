// Avalonia Popup karşılığı: belge gövdesine çizilen, çapaya göre konumlanan katman. Dışarı tıklama
// kapatır (IsLightDismissEnabled); Esc kapatır ve odağı çapaya döndürür.

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { acilirKonumu, type AcilirYerlesimi } from './acilir-konum'

export interface AcilirOzellikleri {
  acik: boolean
  kapat: () => void
  capa: RefObject<HTMLElement | null>
  yerlesim?: AcilirYerlesimi
  /** VerticalOffset */
  ofset?: number
  /** Çapanın genişliğini en az genişlik olarak kullan (ComboBox). */
  capaGenisligi?: boolean
  stil?: CSSProperties
  children: ReactNode
}

export function Acilir({ acik, kapat, capa, yerlesim = 'altSol', ofset = 0, capaGenisligi, stil, children }: AcilirOzellikleri) {
  const kap = useRef<HTMLDivElement>(null)
  const [konum, setKonum] = useState<{ sol: number; ust: number; genislik: number } | null>(null)
  const kapatRef = useRef(kapat)
  kapatRef.current = kapat

  useLayoutEffect(() => {
    if (!acik) {
      setKonum(null)
      return
    }
    const yerlestir = () => {
      const c = capa.current
      const k = kap.current
      if (!c || !k) return
      const r = c.getBoundingClientRect()
      const k2 = acilirKonumu(
        { sol: r.left, ust: r.top, genislik: r.width, yukseklik: r.height },
        { genislik: k.offsetWidth, yukseklik: k.offsetHeight },
        { genislik: window.innerWidth, yukseklik: window.innerHeight },
        yerlesim,
        ofset,
      )
      setKonum(o => (o && o.sol === k2.sol && o.ust === k2.ust && o.genislik === r.width ? o : { sol: k2.sol, ust: k2.ust, genislik: r.width }))
    }
    yerlestir()
    const disari = (e: PointerEvent) => {
      const h = e.target as Node
      if (kap.current?.contains(h) || capa.current?.contains(h)) return
      kapatRef.current()
    }
    window.addEventListener('resize', yerlestir)
    window.addEventListener('scroll', yerlestir, true)
    document.addEventListener('pointerdown', disari, true)
    const gozlemci = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(yerlestir)
    if (kap.current) gozlemci?.observe(kap.current)
    return () => {
      gozlemci?.disconnect()
      window.removeEventListener('resize', yerlestir)
      window.removeEventListener('scroll', yerlestir, true)
      document.removeEventListener('pointerdown', disari, true)
    }
  }, [acik, capa, yerlesim, ofset])

  if (!acik) return null
  return createPortal(
    <div
      ref={kap}
      data-acilir=""
      onKeyDown={e => {
        if (e.key !== 'Escape') return
        e.stopPropagation()
        kapat()
        // Odak çapaya döner; çapa bir kutuysa içindeki metin alanına.
        const c = capa.current
        ;(c?.querySelector<HTMLElement>('input') ?? c)?.focus()
      }}
      style={{
        position: 'fixed',
        left: konum?.sol ?? 0,
        top: konum?.ust ?? 0,
        minWidth: capaGenisligi && konum ? konum.genislik : undefined,
        visibility: konum ? 'visible' : 'hidden',
        zIndex: 1000,
        ...stil,
      }}
    >
      {children}
    </div>,
    document.body,
  )
}
