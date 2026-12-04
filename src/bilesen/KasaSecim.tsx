// ComboBox.kasaAlan / kasaFormAlan / kasaPalet karşılığı: klavyeyle çalışan açılır liste.
// Kutu kasaAlan görünümündedir (48 / 10 / 17 yarı kalın, odakta ve açıkken mavi halka); liste setin
// ComboBox açılırıdır (Tb.Popup zemin, 4 dolgu, 6 köşe, 6 px iç boşluk, öğe 8,4 / 12 px).

import clsx from 'clsx'
import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { Acilir } from './Acilir'
import { sonrakiSatir } from './izgara-gezinme'

export interface SecimSecenegi<T> {
  deger: T
  etiket: ReactNode
  /** Erişilebilirlik ve ipucu için düz metin (etiket metin değilse). */
  metin?: string
  devreDisi?: boolean
}

export interface KasaSecimOzellikleri<T> {
  secenekler: readonly SecimSecenegi<T>[]
  deger: T | null
  degisti: (deger: T) => void
  /** `alan` 48 px (varsayılan), `form` 40 px, `palet` kenarsız yalın (kasaPalet). */
  olcu?: 'alan' | 'form' | 'palet'
  /** PlaceholderText */
  ipucu?: string
  disabled?: boolean
  /** Açılır listedeki öğe yazı boyu; setin ComboBoxItem'ı 12 px'tir. */
  ogeYaziBoyu?: number
  /** MaxDropDownHeight */
  enCokYukseklik?: number
  className?: string
  style?: CSSProperties
  id?: string
  'aria-label'?: string
}

const OLCU: Record<'alan' | 'form' | 'palet', CSSProperties> = {
  // Kutu ölçüleri kabın genişliğini doldurur (setin ComboBox'ı yatayda gerilir); düğme kendiliğinden
  // içeriği kadar daralır ve seçili metni keserdi. Sabit genişlik isteyen çağıran `style` verir.
  alan: { width: '100%', boxSizing: 'border-box', height: 48, minHeight: 48, paddingLeft: 14, borderRadius: 10, fontSize: 17, fontWeight: 600 },
  form: { width: '100%', boxSizing: 'border-box', height: 40, minHeight: 40, paddingLeft: 12, borderRadius: 8, fontSize: 15, fontWeight: 400 },
  palet: { minHeight: 34, paddingRight: 4, fontSize: 13, fontWeight: 600, border: 0, background: 'transparent', boxShadow: 'none' },
}

/** Setin ok işareti: `M 1,1 L 5,5 L 9,1`, 10×6, 1,5 px yuvarlak uçlu çizgi. */
export function AcilirOk({ acik, devreDisi }: { acik?: boolean; devreDisi?: boolean }) {
  return (
    <svg width={10} height={6} viewBox="0 0 10 6" aria-hidden style={{ flex: 'none', overflow: 'visible' }}>
      <path
        d="M 1,1 L 5,5 L 9,1"
        fill="none"
        stroke={devreDisi ? 'var(--tb-text-disabled)' : acik ? 'var(--tb-accent)' : 'var(--tb-text-secondary)'}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function KasaSecim<T>({
  secenekler,
  deger,
  degisti,
  olcu = 'alan',
  ipucu,
  disabled,
  ogeYaziBoyu = 12,
  enCokYukseklik = 400,
  className,
  style,
  id,
  'aria-label': ariaEtiketi,
}: KasaSecimOzellikleri<T>) {
  const [acik, setAcik] = useState(false)
  const [vurgu, setVurgu] = useState(-1)
  const capa = useRef<HTMLButtonElement>(null)
  const liste = useRef<HTMLDivElement>(null)
  const listeKimligi = useId()
  const secili = secenekler.findIndex(s => Object.is(s.deger, deger))
  const seciliSecenek = secili >= 0 ? secenekler[secili] : undefined

  const ac = () => {
    if (disabled) return
    setVurgu(secili)
    setAcik(true)
  }
  const kapat = () => setAcik(false)
  const sec = (i: number) => {
    const s = secenekler[i]
    if (!s || s.devreDisi) return
    if (!Object.is(s.deger, deger)) degisti(s.deger)
    setAcik(false)
    capa.current?.focus()
  }
  const kaydir = (i: number) => {
    liste.current?.querySelector<HTMLElement>(`[data-sira="${i}"]`)?.scrollIntoView({ block: 'nearest' })
  }

  const tusa = (e: KeyboardEvent) => {
    if (disabled) return
    const k = e.key
    if (!acik) {
      if (k === 'F4' || (k === 'ArrowDown' && e.altKey) || k === 'Enter' || k === ' ') {
        e.preventDefault()
        e.stopPropagation()
        ac()
      } else if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Home' || k === 'End') {
        // Kapalıyken ↑↓ seçimi doğrudan değiştirir (Avalonia ComboBox).
        e.preventDefault()
        const y = sonrakiSatir(secili, secenekler.length, k)
        if (y !== secili && y >= 0) sec(y)
      }
      return
    }
    if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Home' || k === 'End' || k === 'PageDown' || k === 'PageUp') {
      e.preventDefault()
      if (k === 'ArrowUp' && e.altKey) {
        kapat()
        return
      }
      const y = sonrakiSatir(vurgu, secenekler.length, k, 10)
      setVurgu(y)
      kaydir(y)
    } else if (k === 'Enter' || k === ' ') {
      e.preventDefault()
      e.stopPropagation()
      sec(vurgu)
    } else if (k === 'Escape' || k === 'F4' || k === 'Tab') {
      if (k !== 'Tab') {
        e.preventDefault()
        e.stopPropagation()
      }
      kapat()
    }
  }

  return (
    <>
      <button
        ref={capa}
        id={id}
        type="button"
        role="combobox"
        aria-expanded={acik}
        aria-controls={acik ? listeKimligi : undefined}
        aria-haspopup="listbox"
        aria-label={ariaEtiketi}
        aria-activedescendant={acik && vurgu >= 0 ? `${listeKimligi}-${vurgu}` : undefined}
        disabled={disabled}
        data-acik={acik ? 'true' : undefined}
        data-devre-disi={disabled ? 'true' : undefined}
        className={clsx('kasa-kutu', className)}
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 24px',
          alignItems: 'center',
          textAlign: 'left',
          fontFamily: "'Inter', sans-serif",
          cursor: 'default',
          ...OLCU[olcu],
          ...style,
        }}
        onClick={e => {
          // Klavyeden doğan tıklama (detail 0) tuş işleyicisinde karşılandı.
          if (e.detail === 0) return
          if (acik) kapat()
          else ac()
        }}
        onKeyDown={tusa}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
          {seciliSecenek ? (
            seciliSecenek.etiket
          ) : (
            <span style={{ color: 'var(--tb-text-placeholder)', fontWeight: 400 }}>{ipucu}</span>
          )}
        </span>
        <span style={{ display: 'flex', justifyContent: 'center' }}>
          <AcilirOk acik={acik} devreDisi={disabled} />
        </span>
      </button>
      <Acilir acik={acik} kapat={kapat} capa={capa} yerlesim="altSol" capaGenisligi>
        <div style={{ padding: 6 }}>
          <div
            ref={liste}
            id={listeKimligi}
            role="listbox"
            onKeyDown={tusa}
            style={{
              background: 'var(--tb-popup)',
              border: '1px solid var(--tb-border)',
              borderRadius: 'var(--tb-radius-l)',
              boxShadow: 'var(--tb-shadow-popup)',
              padding: 4,
              maxHeight: enCokYukseklik - 12,
              overflowY: 'auto',
              color: 'var(--tb-text-primary)',
              fontFamily: "'Inter', sans-serif",
              fontSize: ogeYaziBoyu,
            }}
          >
            {secenekler.map((s, i) => (
              <div
                key={i}
                id={`${listeKimligi}-${i}`}
                data-sira={i}
                role="option"
                aria-selected={i === secili}
                aria-disabled={s.devreDisi || undefined}
                className="tb-secim-ogesi"
                data-vurgu={i === vurgu ? 'true' : undefined}
                data-secili={i === secili ? 'true' : undefined}
                onPointerEnter={() => setVurgu(i)}
                onClick={() => sec(i)}
              >
                {s.etiket}
              </div>
            ))}
          </div>
        </div>
      </Acilir>
    </>
  )
}
