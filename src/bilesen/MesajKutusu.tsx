// TbMessageBox karşılığı: 440 px pencere diyaloğu, solda 28 px önem simgesi, sağda sarılan metin.
// Kökte bir kez `<MesajKutusuKatmani />` yerleşir; çağıran `sor()` / `mesajGoster()` kullanır.

import { useSyncExternalStore } from 'react'
import { kapanisSonucu, mesajDeposu, type AcikMesaj } from './bildirim-deposu'
import { Diyalog } from './Diyalog'
import { ONEM_RENGI, ONEM_SIMGESI } from './onem'
import { SetDugme } from './SetDugme'
import { Simge } from './simge'

export { mesajGoster, sor, type MesajDugmeleri, type MesajIstegi, type MesajSonucu, type Onem } from './bildirim-deposu'

function MesajPenceresi({ m }: { m: AcikMesaj }) {
  const evetHayir = m.dugmeler === 'evetHayir' || m.dugmeler === 'evetHayirIptal'
  return (
    <Diyalog
      acik
      cerceve="pencere"
      baslik={m.baslik}
      genislik={440}
      dugmeler={{ tamam: true, iptal: m.dugmeler !== 'tamam' }}
      tamamMetni={evetHayir ? 'Evet' : 'Tamam'}
      iptalMetni={m.dugmeler === 'evetHayir' ? 'Hayır' : 'İptal'}
      altIcerik={
        m.dugmeler === 'evetHayirIptal' ? (
          <SetDugme style={{ minWidth: 84 }} onClick={() => m.bitir('hayir')}>
            Hayır
          </SetDugme>
        ) : undefined
      }
      kabul={() => m.bitir(evetHayir ? 'evet' : 'tamam')}
      vazgec={() => m.bitir(kapanisSonucu(m.dugmeler))}
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', margin: '8px 4px' }}>
        <span style={{ color: ONEM_RENGI[m.onem], margin: '2px 14px 0 0', alignSelf: 'start' }}>
          <Simge ad={ONEM_SIMGESI[m.onem]} boyut={28} />
        </span>
        <div style={{ alignSelf: 'center', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{m.mesaj}</div>
      </div>
    </Diyalog>
  )
}

/** Açık mesaj kutularını çizer (sırayla üst üste). Uygulama kökünde bir kez yerleşir. */
export function MesajKutusuKatmani() {
  const mesajlar = useSyncExternalStore(mesajDeposu.dinle, mesajDeposu.oku)
  return (
    <>
      {mesajlar.map(m => (
        <MesajPenceresi key={m.kimlik} m={m} />
      ))}
    </>
  )
}
