// Özellik ızgarası satırlarının denetimleri (TbPropertyGrid düzenleyicileri): metin, sayı, evet/hayır,
// seçim ve renk. `ortak/AyarFormu`'nun `OzellikIzgarasi`'na `denetim` olarak verilir. Sayı kutusu yazılırken
// geçerli değeri bildirir, kutudan çıkınca (geçersizse) eski değere döner.
import { useEffect, useState, type CSSProperties } from 'react'
import { EylemDugmesi, KasaSimgeleri } from '@/bilesen'
import { t } from '@/metin'
import { OnayKutusu } from '../ortak/AyarFormu'
import { TbKutu, TbSecim } from '../../cihaz/CihazSayfasi'

export function MetinDenetimi({ deger, degisti, ad, esAralikli, maxLength }: { deger: string; degisti: (d: string) => void; ad: string; esAralikli?: boolean; maxLength?: number }) {
  return <TbKutu deger={deger} degisti={degisti} mono={esAralikli} maxLength={maxLength} aria-label={ad} />
}

/** Sayı kutusu: `coz` metni sayıya çevirir (geçersizse null → değer değişmez). */
export function SayiDenetimi({ deger, degisti, coz, ad }: { deger: number; degisti: (n: number) => void; coz: (m: string) => number | null; ad: string }) {
  const [metin, setMetin] = useState(String(deger))
  const [odakta, setOdakta] = useState(false)
  useEffect(() => {
    if (!odakta) setMetin(String(deger))
  }, [deger, odakta])
  return (
    // Kutudan çıkınca geçersiz yazı atılır, geçerli değer gösterilir.
    <div
      onFocus={() => setOdakta(true)}
      onBlur={() => {
        setOdakta(false)
        setMetin(String(deger))
      }}
    >
      <TbKutu
        deger={metin}
        aria-label={ad}
        inputMode="decimal"
        degisti={(m) => {
          setMetin(m)
          const n = coz(m)
          if (n !== null) degisti(n)
        }}
      />
    </div>
  )
}

export function EvetHayirDenetimi({ deger, degisti, ad }: { deger: boolean; degisti: (d: boolean) => void; ad: string }) {
  return (
    <OnayKutusu isaretli={deger} degisti={degisti} title={ad} aria-label={ad} />
  )
}

export function SecimDenetimi<T extends string | number>({ deger, degisti, secenekler }: { deger: T; degisti: (d: T) => void; secenekler: readonly { deger: T; etiket: string }[] }) {
  return <TbSecim deger={deger} degisti={degisti} secenekler={secenekler} />
}

/** Renk: #RRGGBB metin kutusu + renk seçici + temizle. Boş = kabuğun varsayılanı. */
export function RenkDenetimi({ deger, degisti, ad }: { deger: string; degisti: (d: string) => void; ad: string }) {
  const secici = /^#[0-9a-fA-F]{6}$/.test(deger) ? deger : /^#[0-9a-fA-F]{8}$/.test(deger) ? '#' + deger.slice(3) : '#000000'
  const kutu: CSSProperties = { width: 40, height: 40, padding: 2, border: '1px solid var(--tb-control-border)', borderRadius: 8, background: 'var(--tb-input)', flex: 'none' }
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', gap: 6, alignItems: 'center' }}>
      <TbKutu deger={deger} degisti={degisti} mono placeholder="#RRGGBB" aria-label={ad} />
      <input type="color" value={secici} onChange={(e) => degisti(e.target.value.toUpperCase())} aria-label={`${ad} (seçici)`} style={kutu} />
      <EylemDugmesi simge={KasaSimgeleri.Kapat} metin="" onClick={() => degisti('')} title={t('tb.Common.Clear')} style={{ height: 40, minWidth: 40 }} />
    </div>
  )
}
