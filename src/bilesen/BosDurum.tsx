// TbEmptyState: ortada, 24 px dolgu; 40 px simge (Text.Secondary), başlık 13 yarı kalın, açıklama
// ikincil renk; en çok 420 px, 8 px aralık; eylem 4 px aşağıda.

import type { CSSProperties, ReactNode } from 'react'
import { Simge, type SimgeAdi } from './simge'

export interface BosDurumOzellikleri {
  simge?: SimgeAdi
  baslik?: string
  aciklama?: string
  eylem?: ReactNode
  style?: CSSProperties
}

export function BosDurum({ simge, baslik, aciklama, eylem, style }: BosDurumOzellikleri) {
  return (
    <div style={{ padding: 24, display: 'flex', justifyContent: 'center', alignItems: 'center', color: 'var(--tb-text-primary)', ...style }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, maxWidth: 420, textAlign: 'center' }}>
        {simge && (
          <span style={{ color: 'var(--tb-text-secondary)' }}>
            <Simge ad={simge} boyut={40} />
          </span>
        )}
        {baslik && <div style={{ fontSize: 'var(--tb-font-size-l)', fontWeight: 600 }}>{baslik}</div>}
        {aciklama && <div style={{ color: 'var(--tb-text-secondary)' }}>{aciklama}</div>}
        {eylem && <div style={{ marginTop: 4 }}>{eylem}</div>}
      </div>
    </div>
  )
}
