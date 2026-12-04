// TbToast / TbToastHost: sağ altta, 16 px boşlukla, 8 px aralıklı yığın (en yenisi altta, en çok 5).
// Kökte bir kez `<TostKatmani />` yerleşir; çağıran `tostGoster()` kullanır.

import { useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { tostDeposu, type AcikTost } from './bildirim-deposu'
import { ONEM_RENGI, ONEM_SIMGESI, ONEM_ZEMINI } from './onem'
import { SetDugme } from './SetDugme'
import { Simge } from './simge'

export { tostGoster, tostDeposu, type TostIstegi } from './bildirim-deposu'

function TostKarti({ t }: { t: AcikTost }) {
  return (
    <div
      role={t.onem === 'hata' ? 'alert' : 'status'}
      style={{
        width: 340,
        boxSizing: 'border-box',
        padding: '10px 12px',
        borderRadius: 'var(--tb-radius-l)',
        border: `1px solid ${ONEM_RENGI[t.onem]}`,
        background: ONEM_ZEMINI[t.onem],
        boxShadow: 'var(--tb-shadow-popup)',
        color: 'var(--tb-text-primary)',
        fontFamily: "'Inter', sans-serif",
        fontSize: 'var(--tb-font-size-m)',
        display: 'grid',
        gridTemplateColumns: 'auto 1fr auto',
        pointerEvents: 'auto',
        animation: 'tb-tost-giris 160ms ease-out',
      }}
    >
      <span style={{ color: ONEM_RENGI[t.onem], margin: '1px 10px 0 0', alignSelf: 'start' }}>
        <Simge ad={ONEM_SIMGESI[t.onem]} boyut={18} />
      </span>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, alignSelf: 'center', minWidth: 0, overflowWrap: 'anywhere' }}>
        {t.baslik && <div style={{ fontWeight: 600 }}>{t.baslik}</div>}
        <div>{t.mesaj}</div>
        {t.eylem && (
          <SetDugme
            style={{ alignSelf: 'flex-start', marginTop: 6 }}
            onClick={() => {
              t.eylem!.calistir()
              tostDeposu.kapat(t.kimlik)
            }}
          >
            {t.eylem.metin}
          </SetDugme>
        )}
      </div>
      {t.kapatilabilir && (
        <SetDugme
          tur="sade"
          aria-label="Kapat"
          style={{ width: 22, height: 22, minWidth: 22, minHeight: 22, padding: 0, marginLeft: 8, alignSelf: 'start' }}
          onClick={() => tostDeposu.kapat(t.kimlik)}
        >
          <Simge ad="close" boyut={14} />
        </SetDugme>
      )}
    </div>
  )
}

export function TostKatmani() {
  const tostlar = useSyncExternalStore(tostDeposu.dinle, tostDeposu.oku)
  if (tostlar.length === 0) return null
  return createPortal(
    <div
      aria-live="polite"
      style={{
        position: 'fixed',
        right: 16,
        bottom: 16,
        zIndex: 1100,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        pointerEvents: 'none',
      }}
    >
      {tostlar.map(t => (
        <TostKarti key={t.kimlik} t={t} />
      ))}
    </div>,
    document.body,
  )
}
