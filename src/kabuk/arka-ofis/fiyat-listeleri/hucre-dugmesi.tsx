// Izgara hücresindeki simge düğmesi (✎ / 🗑 / ↺) — Hızlı Satış ızgarası hücreyi boyar, tıklanan
// sütuna göre iş seçer; burada düğme kendi işini yapar ve satır tıklamasına karışmaz.
import { Simge } from '@/bilesen'

export function HucreDugmesi({ simge, ipucu, tehlike, tik }: { simge: string; ipucu: string; tehlike?: boolean; tik: () => void }) {
  return (
    <button
      type="button"
      className="tb-dugme"
      data-tur="sade"
      data-hucre-dugmesi=""
      title={ipucu}
      aria-label={ipucu}
      onClick={e => {
        e.stopPropagation()
        tik()
      }}
      style={{ padding: 4, display: 'grid', placeItems: 'center', color: tehlike ? 'var(--tb-danger)' : undefined }}
    >
      <Simge ad={simge} boyut={16} />
    </button>
  )
}
