// AlanSecimliKutu (Hızlı Satış Kabuk/Bilesenler/AlanSecimliKutu.cs): solda hangi alanda
// arandığını seçen açılır (ad + aşağı ok), 1 px ayraç, sağda arama metni. Enter `okutuldu(metin)`;
// F4 ya da Alt+↓ listeyi açar; listede ↑↓ döner, Enter seçer, Esc kapatıp kutuya döner.

import clsx from 'clsx'
import { useEffect, useRef, useState, type CSSProperties, type InputHTMLAttributes, type Ref } from 'react'
import { Acilir } from './Acilir'
import { Simge } from './simge'

export interface AlanSecimliKutuOzellikleri extends Omit<InputHTMLAttributes<HTMLInputElement>, 'ref' | 'style' | 'className'> {
  secenekler: readonly string[]
  seciliSira: number
  seciliDegisti: (sira: number) => void
  /** Enter'da kutudaki metin. */
  okutuldu?: (metin: string) => void
  ipucu?: string
  className?: string
  style?: CSSProperties
  ref?: Ref<HTMLInputElement>
}

export function AlanSecimliKutu({
  secenekler,
  seciliSira,
  seciliDegisti,
  okutuldu,
  ipucu,
  className,
  style,
  ref,
  onKeyDown,
  ...kalan
}: AlanSecimliKutuOzellikleri) {
  const [acik, setAcik] = useState(false)
  const secici = useRef<HTMLButtonElement>(null)
  const girdi = useRef<HTMLInputElement | null>(null)

  const kutuyaDon = () => girdi.current?.focus()

  return (
    <div
      className={clsx('kasa-kutu', className)}
      data-acik={acik ? 'true' : undefined}
      style={{ display: 'grid', gridTemplateColumns: 'auto auto 1fr', alignItems: 'center', height: 40, borderRadius: 8, ...style }}
    >
      <button
        ref={secici}
        type="button"
        tabIndex={-1}
        aria-haspopup="listbox"
        aria-expanded={acik}
        onMouseDown={e => e.preventDefault()}
        onClick={() => setAcik(a => !a)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          height: '100%',
          padding: '0 8px 0 12px',
          border: 0,
          borderRadius: '8px 0 0 8px',
          background: 'transparent',
          color: 'var(--color-kasa-metin)',
          fontSize: 14,
          fontWeight: 600,
        }}
      >
        <span>{secenekler[seciliSira] ?? ''}</span>
        <span style={{ color: 'var(--color-kasa-metin-soluk)', display: 'flex' }}>
          <Simge ad="ChevronDown" boyut={16} />
        </span>
      </button>
      <span style={{ width: 1, height: 20, background: 'var(--color-kasa-kenar)' }} />
      <input
        ref={el => {
          girdi.current = el
          if (typeof ref === 'function') ref(el)
          else if (ref) (ref as { current: HTMLInputElement | null }).current = el
        }}
        placeholder={ipucu}
        spellCheck={false}
        autoComplete="off"
        style={{ height: '100%', padding: '0 10px', fontSize: 15 }}
        onKeyDown={e => {
          if (e.key === 'Enter') {
            e.preventDefault()
            e.stopPropagation()
            okutuldu?.(e.currentTarget.value)
          } else if (e.key === 'F4' || (e.key === 'ArrowDown' && e.altKey)) {
            e.preventDefault()
            setAcik(true)
          }
          onKeyDown?.(e)
        }}
        {...kalan}
      />
      <Acilir
        acik={acik}
        kapat={() => {
          setAcik(false)
        }}
        capa={secici}
        yerlesim="altSol"
        ofset={6}
      >
        <AlanListesi
          secenekler={secenekler}
          seciliSira={seciliSira}
          sec={i => {
            setAcik(false)
            seciliDegisti(i)
            kutuyaDon()
          }}
          vazgec={() => {
            setAcik(false)
            kutuyaDon()
          }}
        />
      </Acilir>
    </div>
  )
}

function AlanListesi({
  secenekler,
  seciliSira,
  sec,
  vazgec,
}: {
  secenekler: readonly string[]
  seciliSira: number
  sec: (i: number) => void
  vazgec: () => void
}) {
  const liste = useRef<HTMLDivElement>(null)
  const [imlec, setImlec] = useState(Math.max(0, seciliSira))
  useEffect(() => {
    liste.current?.querySelector<HTMLButtonElement>(`[data-sira="${imlec}"]`)?.focus()
  }, [imlec])
  return (
    <div
      ref={liste}
      role="listbox"
      className="kasa-acilir-yuzey"
      style={{ padding: 4, minWidth: 180, display: 'flex', flexDirection: 'column' }}
      onKeyDown={e => {
        const n = secenekler.length
        if (n === 0) return
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault()
          setImlec(i => (i + (e.key === 'ArrowDown' ? 1 : -1) + n) % n)
        } else if (e.key === 'Enter') {
          e.preventDefault()
          e.stopPropagation()
          sec(imlec)
        } else if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          vazgec()
        }
      }}
    >
      {secenekler.map((s, i) => {
        const secili = i === seciliSira
        return (
          <button
            key={i}
            type="button"
            role="option"
            aria-selected={secili}
            data-sira={i}
            data-isaretli={secili ? 'true' : undefined}
            className="kasa-acilir-dugme"
            onClick={() => sec(i)}
            onFocus={() => setImlec(i)}
            style={{
              height: 36,
              padding: '0 12px',
              borderRadius: 6,
              display: 'grid',
              gridTemplateColumns: '1fr auto',
              columnGap: 16,
              justifyItems: 'start',
              fontSize: 14,
              color: secili ? undefined : 'var(--color-kasa-metin)',
            }}
          >
            <span>{s}</span>
            <span style={{ visibility: secili ? 'visible' : 'hidden', display: 'flex' }}>
              <Simge ad="Check" boyut={18} />
            </span>
          </button>
        )
      })}
    </div>
  )
}
