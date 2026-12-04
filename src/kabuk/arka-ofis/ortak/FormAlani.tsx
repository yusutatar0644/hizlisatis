// Form alanı: setin TbFormField karşılığı (BilesenSeti FormField/TbFormField.axaml). Başlık (M punto,
// orta kalınlık, ikincil renk) + zorunluluk yıldızı (Danger), altında girdi, onun altında hata ya da
// ipucu (S punto) — ikisi birden değil. `etiketGenisligi` verilirse başlık solda o genişlikte bir
// sütundur (HasLabelWidth), girdiyle dikey ortalı. Hızlı Satış `ArkaOfisDialog.Alan(anahtar, …)`.
import type { CSSProperties, ReactNode } from 'react'

export interface FormAlaniOzellikleri {
  etiket?: ReactNode
  zorunlu?: boolean
  hata?: string | null
  ipucu?: string | null
  /** Etiket solda bu genişlikte (px). */
  etiketGenisligi?: number
  /** Alanın anahtarı (FieldName); tanıtım ve uyarı bağı için `data-alan`. */
  alan?: string
  style?: CSSProperties
  className?: string
  children: ReactNode
}

function Etiket({ etiket, zorunlu, genislik }: { etiket?: ReactNode; zorunlu?: boolean; genislik?: number }) {
  return (
    <div style={{ display: 'flex', gap: 'var(--tb-space-xxs)', alignItems: 'center', width: genislik, minWidth: 0, flex: 'none' }}>
      {etiket != null && etiket !== '' && (
        <span style={{ fontSize: 'var(--tb-font-size-m)', fontWeight: 500, color: 'var(--tb-text-secondary)', whiteSpace: genislik ? 'nowrap' : undefined, overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {etiket}
        </span>
      )}
      {zorunlu && <span style={{ fontSize: 'var(--tb-font-size-m)', color: 'var(--tb-danger)' }}>*</span>}
    </div>
  )
}

function Alt({ hata, ipucu }: { hata?: string | null; ipucu?: string | null }) {
  if (hata) return <div style={{ fontSize: 'var(--tb-font-size-s)', color: 'var(--tb-danger)', overflowWrap: 'anywhere' }}>{hata}</div>
  if (ipucu) return <div style={{ fontSize: 'var(--tb-font-size-s)', color: 'var(--tb-text-secondary)', overflowWrap: 'anywhere' }}>{ipucu}</div>
  return null
}

export function FormAlani({ etiket, zorunlu, hata, ipucu, etiketGenisligi, alan, style, className, children }: FormAlaniOzellikleri) {
  if (etiketGenisligi != null) {
    return (
      <div data-alan={alan} className={className} style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 'var(--tb-space-m)', alignItems: 'center', ...style }}>
        <Etiket etiket={etiket} zorunlu={zorunlu} genislik={etiketGenisligi} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--tb-space-xs)', minWidth: 0 }}>
          {children}
          <Alt hata={hata} ipucu={ipucu} />
        </div>
      </div>
    )
  }
  return (
    <div data-alan={alan} className={className} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--tb-space-xs)', minWidth: 0, ...style }}>
      <Etiket etiket={etiket} zorunlu={zorunlu} />
      {children}
      <Alt hata={hata} ipucu={ipucu} />
    </div>
  )
}
