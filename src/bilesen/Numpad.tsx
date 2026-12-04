// TbNumpad: 4×4 tuş takımı (7 8 9 ⌫ / 4 5 6 C / 1 2 3 Gir / 0 0 ,). SurfaceSunken zemin, Border kenar,
// köşe 6, dolgu 4, en az 200; tuş en az 44, 2 px aralık, 16 px yarı kalın; ⌫ ve C sade, Gir vurgu ve
// iki satır yüksek. Tuşlar odak almaz: odak yazdığı kutuda kalır. Hedef kutu verilirse tuş imlece
// yazar, Gir kutuya klavyedeki Enter'ı gönderir; verilmezse kendi değerini tutar.

import { useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { numpadUygula, type NumpadTusu } from './numpad-mantik'
import { SetDugme } from './SetDugme'
import { Simge } from './simge'

export type { NumpadTusu }

export interface NumpadOzellikleri {
  /** Yazılacak kutu. */
  hedef?: RefObject<HTMLInputElement | null>
  /** Hedef yokken kontrollü değer. */
  deger?: string
  degerDegisti?: (deger: string) => void
  /** Gir'e basıldı (güncel değerle). */
  girildi?: (deger: string) => void
  tusaBasildi?: (tus: NumpadTusu) => void
  /** Gir tuşunun metni; varsayılan "Gir". */
  girMetni?: string
  /** Ondalık ayırıcı tuşu görünür mü. */
  ondalik?: boolean
  style?: CSSProperties
}

/** React'ın denetlediği kutuya değeri yazıp `input` olayını tetikler. */
function kutuyaYaz(kutu: HTMLInputElement, deger: string, imlec: number) {
  const yazici = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  yazici?.call(kutu, deger)
  kutu.dispatchEvent(new Event('input', { bubbles: true }))
  try {
    kutu.setSelectionRange(imlec, imlec)
  } catch {
    // Seçim desteklemeyen kutu türü (number): imleç yerleştirilmez.
  }
}

export function Numpad({ hedef, deger, degerDegisti, girildi, tusaBasildi, girMetni, ondalik = true, style }: NumpadOzellikleri) {
  const [ic, setIc] = useState('')
  const deger_ = deger ?? ic

  const bas = (tus: NumpadTusu) => {
    const kutu = hedef?.current
    let yeni: string
    if (kutu) {
      const secimBas = kutu.selectionStart ?? kutu.value.length
      const secimSon = kutu.selectionEnd ?? secimBas
      const r = numpadUygula({ metin: kutu.value, secimBas, secimSon }, tus)
      if (r.metin !== kutu.value) kutuyaYaz(kutu, r.metin, r.imlec)
      else kutu.setSelectionRange?.(r.imlec, r.imlec)
      yeni = r.metin
    } else {
      yeni = numpadUygula({ metin: deger_, secimBas: deger_.length, secimSon: deger_.length }, tus).metin
      if (yeni !== deger_) {
        if (deger === undefined) setIc(yeni)
        degerDegisti?.(yeni)
      }
    }
    tusaBasildi?.(tus)
    if (tus === 'gir') {
      kutu?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }))
      girildi?.(yeni)
    }
  }

  const tus = (t: NumpadTusu, icerik: ReactNode, ek?: CSSProperties & { tur?: 'sade' | 'vurgu' }) => {
    const { tur, ...stil } = ek ?? {}
    return (
      <SetDugme
        key={t}
        tabIndex={-1}
        tur={tur}
        onMouseDown={e => e.preventDefault()}
        onClick={() => bas(t)}
        title={t === 'temizle' ? 'Temizle' : undefined}
        aria-label={t === 'sil' ? 'Sil' : t === 'temizle' ? 'Temizle' : undefined}
        style={{ minHeight: 44, minWidth: 44, margin: 2, padding: 4, fontSize: 'var(--tb-font-size-xl)', fontWeight: 600, ...stil }}
      >
        {icerik}
      </SetDugme>
    )
  }

  return (
    <div
      style={{
        background: 'var(--tb-surface-sunken)',
        border: '1px solid var(--tb-border)',
        borderRadius: 'var(--tb-radius-l)',
        padding: 4,
        minWidth: 200,
        boxSizing: 'border-box',
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gridTemplateRows: 'repeat(4, 1fr)',
        ...style,
      }}
    >
      {tus('7', '7')}
      {tus('8', '8')}
      {tus('9', '9')}
      {tus('sil', <Simge ad="BackspaceOutline" boyut={20} />, { tur: 'sade' })}
      {tus('4', '4')}
      {tus('5', '5')}
      {tus('6', '6')}
      {tus('temizle', 'C', { tur: 'sade' })}
      {tus('1', '1')}
      {tus('2', '2')}
      {tus('3', '3')}
      {tus(
        'gir',
        <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
          <Simge ad="KeyboardReturn" boyut={20} />
          <span style={{ fontSize: 'var(--tb-font-size-s)', fontWeight: 600 }}>{girMetni || 'Gir'}</span>
        </span>,
        { tur: 'vurgu', gridRow: '3 / span 2', gridColumn: 4 },
      )}
      {tus('0', '0', { gridColumn: '1 / span 2' })}
      {ondalik && tus(',', ',')}
    </div>
  )
}
