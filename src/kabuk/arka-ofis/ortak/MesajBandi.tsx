// Mesaj bandı: setin TbMessageBar karşılığı (BilesenSeti MessageBar/TbMessageBar.axaml). Önem
// zemini ve 1 px alt kenar, 10,6 dolgu, solda 16'lık önem simgesi (kenar renginde), metin sarar,
// sağda isteğe bağlı bağlantı ve 22×22 kapat düğmesi. Arka ofis pencerelerinin üstündeki bant.
import { Simge, type Onem } from '@/bilesen'
import type { ReactNode } from 'react'

export interface BantDurumu {
  mesaj: string
  onem: Onem
  /** Bağlantı metni (LinkText); verilirse `baglanti` ile basılır. */
  baglantiMetni?: string
  baglanti?: () => void
}

const ZEMIN: Record<Onem, string> = {
  bilgi: 'var(--tb-info-subtle)',
  basari: 'var(--tb-success-subtle)',
  uyari: 'var(--tb-warning-subtle)',
  hata: 'var(--tb-danger-subtle)',
}
const KENAR: Record<Onem, string> = {
  bilgi: 'var(--tb-info)',
  basari: 'var(--tb-success)',
  uyari: 'var(--tb-warning)',
  hata: 'var(--tb-danger)',
}
const SIMGE: Record<Onem, string> = { bilgi: 'info', basari: 'success', uyari: 'warning', hata: 'error' }

export interface MesajBandiOzellikleri {
  bant: BantDurumu | null
  /** Kapatılabilir mi (IsClosable); kapat verilmezse düğme çizilmez. */
  kapat?: () => void
  /** Ek içerik (bağlantının sağında). */
  ek?: ReactNode
  style?: React.CSSProperties
}

export function MesajBandi({ bant, kapat, ek, style }: MesajBandiOzellikleri) {
  if (!bant) return null
  return (
    <div
      role={bant.onem === 'hata' || bant.onem === 'uyari' ? 'alert' : 'status'}
      data-bant-onem={bant.onem}
      style={{
        display: 'grid',
        gridTemplateColumns: 'auto 1fr auto auto auto',
        alignItems: 'center',
        background: ZEMIN[bant.onem],
        borderBottom: `1px solid ${KENAR[bant.onem]}`,
        color: 'var(--tb-text-primary)',
        padding: '6px 10px',
        fontSize: 'var(--tb-font-size-m)',
        flex: 'none',
        ...style,
      }}
    >
      <Simge ad={SIMGE[bant.onem]} boyut={16} style={{ marginRight: 8, color: KENAR[bant.onem] }} />
      <div style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{bant.mesaj}</div>
      {bant.baglantiMetni ? (
        <button type="button" className="tb-dugme" data-tur="baglanti" style={{ marginLeft: 8 }} title={bant.baglantiMetni} onClick={bant.baglanti}>
          {bant.baglantiMetni}
        </button>
      ) : (
        <span />
      )}
      {ek ? <div style={{ marginLeft: 8 }}>{ek}</div> : <span />}
      {kapat ? (
        <button
          type="button"
          className="tb-dugme"
          data-tur="sade"
          aria-label="Kapat"
          onClick={kapat}
          style={{ width: 22, height: 22, minWidth: 22, minHeight: 22, padding: 0, marginLeft: 6, display: 'grid', placeItems: 'center' }}
        >
          <Simge ad="close" boyut={14} />
        </button>
      ) : (
        <span />
      )}
    </div>
  )
}
