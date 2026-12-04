// Menülü düğme (Avalonia `Button.Flyout = MenuFlyout` karşılığı): basınca altında öğe listesi açılır.
// İşaretli öğe (ToggleType CheckBox) solunda ✓ taşır; başlık öğesi (IsEnabled=false) soluk yazılır;
// `ayrac` çizgi çizer. Seçimden sonra menü kapanır (`acikKalsin` öğesi hariç).
import { Acilir, Simge, type SimgeAdi } from '@/bilesen'
import type { AcilirYerlesimi } from '@/bilesen/acilir-konum'
import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import './arka-ofis.css'

export type MenuOgesi =
  | { tur?: 'oge'; metin: string; simge?: SimgeAdi | (string & {}); tik: () => void; isaretli?: boolean; disabled?: boolean; acikKalsin?: boolean }
  | { tur: 'baslik'; metin: string }
  | { tur: 'ayrac' }

export interface MenuDugmesiOzellikleri {
  icerik: ReactNode
  ogeler: readonly MenuOgesi[] | (() => readonly MenuOgesi[])
  yerlesim?: AcilirYerlesimi
  /** Düğme türü; varsayılan sade (subtle). */
  tur?: 'vurgu' | 'sade' | 'varsayilan'
  title?: string
  disabled?: boolean
  style?: CSSProperties
}

export function MenuDugmesi({ icerik, ogeler, yerlesim = 'altSag', tur = 'sade', title, disabled, style }: MenuDugmesiOzellikleri) {
  const [acik, setAcik] = useState(false)
  const capa = useRef<HTMLButtonElement>(null)
  const liste = typeof ogeler === 'function' ? ogeler() : ogeler
  return (
    <>
      <button
        ref={capa}
        type="button"
        className="tb-dugme"
        data-tur={tur === 'varsayilan' ? undefined : tur}
        aria-haspopup="menu"
        aria-expanded={acik}
        title={title}
        aria-label={title}
        disabled={disabled}
        onClick={() => setAcik(a => !a)}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, ...style }}
      >
        {icerik}
      </button>
      <Acilir acik={acik} kapat={() => setAcik(false)} capa={capa} yerlesim={yerlesim} ofset={2}>
        <div
          role="menu"
          style={{
            background: 'var(--tb-popup)',
            border: '1px solid var(--tb-border)',
            borderRadius: 6,
            boxShadow: 'var(--tb-shadow-popup)',
            padding: '4px 0',
            minWidth: 160,
            fontSize: 'var(--tb-font-size-m)',
            color: 'var(--tb-text-primary)',
          }}
        >
          {liste.map((o, i) => {
            if (o.tur === 'ayrac') return <div key={i} style={{ height: 1, background: 'var(--tb-divider)', margin: '4px 0' }} />
            if (o.tur === 'baslik')
              return (
                <div key={i} style={{ padding: '5px 12px', color: 'var(--tb-text-disabled)' }}>
                  {o.metin}
                </div>
              )
            return (
              <button
                key={i}
                type="button"
                role={o.isaretli === undefined ? 'menuitem' : 'menuitemcheckbox'}
                aria-checked={o.isaretli}
                disabled={o.disabled}
                className="tb-menu-oge"
                onClick={() => {
                  o.tik()
                  if (!o.acikKalsin) setAcik(false)
                }}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '16px 16px 1fr',
                  gap: 8,
                  alignItems: 'center',
                  width: '100%',
                  padding: '5px 12px',
                  border: 0,
                  background: 'transparent',
                  color: 'inherit',
                  textAlign: 'left',
                  font: 'inherit',
                  cursor: o.disabled ? 'default' : 'pointer',
                  opacity: o.disabled ? 0.45 : 1,
                }}
              >
                <span>{o.isaretli ? <Simge ad="Check" boyut={14} /> : null}</span>
                <span>{o.simge ? <Simge ad={o.simge} boyut={14} /> : null}</span>
                <span>{o.metin}</span>
              </button>
            )
          })}
        </div>
      </Acilir>
    </>
  )
}
