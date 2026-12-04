// Tasarımcıların küçük denetimleri (setin TextBox / ComboBox / Button karşılıkları, 26 px). Bileşen
// setinde bu ölçüde kutu ve açılır liste olmadığı için burada; `src/bilesen/` değişmez.
import { Simge, type SimgeAdi } from '@/bilesen'
import type { CSSProperties, ReactNode } from 'react'

const KUTU: CSSProperties = {
  height: 26,
  boxSizing: 'border-box',
  borderRadius: 3,
  padding: '0 6px',
  fontSize: 12,
  fontFamily: 'inherit',
  outline: 'none',
  minWidth: 0,
}

export function Kutu({
  deger,
  degisti,
  yerTutucu,
  genislik,
  mono,
  disabled,
  title,
  odak,
  bitti,
  style,
  ...ozel
}: {
  deger: string
  degisti: (v: string) => void
  yerTutucu?: string
  genislik?: number | string
  mono?: boolean
  disabled?: boolean
  title?: string
  odak?: () => void
  bitti?: () => void
  style?: CSSProperties
  'aria-label'?: string
  'data-alan'?: string
}) {
  return (
    <input
      className="tb-kutu"
      value={deger}
      placeholder={yerTutucu}
      disabled={disabled}
      title={title}
      aria-label={ozel['aria-label'] ?? yerTutucu}
      data-alan={ozel['data-alan']}
      onChange={(e) => degisti(e.target.value)}
      onFocus={odak}
      onBlur={bitti}
      style={{ ...KUTU, width: genislik ?? '100%', fontFamily: mono ? 'Consolas, Menlo, monospace' : 'inherit', ...style }}
    />
  )
}

export interface Secenek<T extends string = string> {
  deger: T
  metin: string
}

/** Açılır liste; `deger` null iken yer tutucu görünür. */
export function Secim<T extends string>({
  deger,
  secenekler,
  degisti,
  yerTutucu,
  genislik,
  disabled,
  title,
  ...ozel
}: {
  deger: T | null
  secenekler: readonly Secenek<T>[]
  degisti: (v: T) => void
  yerTutucu?: string
  genislik?: number | string
  disabled?: boolean
  title?: string
  'aria-label'?: string
}) {
  const bos = deger === null || !secenekler.some((s) => s.deger === deger)
  return (
    <select
      className="tb-kutu"
      value={bos ? '' : deger}
      disabled={disabled}
      title={title}
      aria-label={ozel['aria-label'] ?? yerTutucu}
      onChange={(e) => {
        const s = secenekler.find((x) => x.deger === e.target.value)
        if (s) degisti(s.deger)
      }}
      style={{ ...KUTU, width: genislik ?? '100%', padding: '0 4px', color: bos ? 'var(--tb-text-placeholder)' : undefined }}
    >
      {bos && (
        <option value="" disabled>
          {yerTutucu ?? ''}
        </option>
      )}
      {secenekler.map((s) => (
        <option key={s.deger} value={s.deger} style={{ color: 'var(--tb-text-primary)' }}>
          {s.metin}
        </option>
      ))}
    </select>
  )
}

/** Simgeli düğme: metin isteğe bağlı (yalnız simgeli düğmede ipucu ve erişilebilir ad `ipucu`dur). */
export function Dugme({
  simge,
  metin,
  tik,
  tur,
  ipucu,
  disabled,
  style,
  boyut = 16,
}: {
  simge?: SimgeAdi | (string & {})
  metin?: string
  tik: () => void
  tur?: 'vurgu' | 'sade' | 'tehlike'
  ipucu?: string
  disabled?: boolean
  style?: CSSProperties
  boyut?: number
}) {
  return (
    <button
      type="button"
      className="tb-dugme"
      data-tur={tur}
      disabled={disabled}
      title={ipucu}
      aria-label={metin ?? ipucu}
      onClick={tik}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flex: 'none', ...style }}
    >
      {simge && <Simge ad={simge} boyut={boyut} />}
      {metin && <span>{metin}</span>}
    </button>
  )
}

/** Araç kutusu düğmesi: tam genişlik, sola yaslı, 16'lık simge + 12 punto metin (setin "subtle" düğmesi). */
export function AracDugmesi({ simge, metin, tik, disabled }: { simge: SimgeAdi | (string & {}); metin: string; tik: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      className="tb-dugme"
      data-tur="sade"
      disabled={disabled}
      aria-label={metin}
      onClick={tik}
      style={{ display: 'flex', width: '100%', justifyContent: 'flex-start', gap: 8, fontSize: 12 }}
    >
      <Simge ad={simge} boyut={16} />
      <span>{metin}</span>
    </button>
  )
}

/** Dikey ayraç (1×24, 0 4 boşluk). */
export function Ayrac() {
  return <div aria-hidden style={{ width: 1, height: 24, margin: '0 4px', background: 'var(--tb-border)', flex: 'none' }} />
}

/** Bilgi kutucuğu (8 köşe, 1 px kenar). */
export function Kutucuk({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div style={{ border: '1px solid var(--tb-border)', borderRadius: 8, padding: 10, ...style }}>{children}</div>
}

/** Bölüm başlığı: 10 punto kalın, %70 opaklık (metni çağıran büyük harfe çevirir). */
export function BolumBasligi({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div style={{ fontSize: 10, fontWeight: 700, opacity: 0.7, ...style }}>{children}</div>
}
