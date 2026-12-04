// Baskı hatasında üç seçenekli soru (Hızlı Satış `BaskiSecimiIstemi`): Yeniden dene /
// Sistem yazıcısıyla yazdır / Vazgeç. Kökte bir kez `<BaskiSecimiKatmani />` yerleşir;
// `baskiSecimiBagla()` yazdırma hizmetinin sorusunu bu katmana bağlar.
import { useSyncExternalStore } from 'react'
import { Diyalog, SetDugme } from '@/bilesen'
import { baskiSorusu, yazdirma, type BaskiSecimi, type BaskiSonucu } from '@/govde/yazdirma'

interface Bekleyen {
  sonuc: BaskiSonucu
  coz: (s: BaskiSecimi) => void
}

let sira: Bekleyen[] = []
const dinleyiciler = new Set<() => void>()
const yay = () => dinleyiciler.forEach((d) => d())

/** Soruyu sıraya koyar; kullanıcı seçince çözülür. Aynı anda tek soru görünür. */
export function baskiSecimiSor(sonuc: BaskiSonucu): Promise<BaskiSecimi> {
  return new Promise((coz) => {
    sira = [...sira, { sonuc, coz }]
    yay()
  })
}

/** Yazdırma hizmetinin sorusunu bu katmana bağlar (açılışta bir kez). */
export function baskiSecimiBagla(): void {
  yazdirma().soruAyarla(baskiSecimiSor)
}

function sec(s: BaskiSecimi): void {
  const [ilk, ...kalan] = sira
  if (!ilk) return
  sira = kalan
  yay()
  ilk.coz(s)
}

export function BaskiSecimiKatmani() {
  const bekleyen = useSyncExternalStore(
    (d) => (dinleyiciler.add(d), () => void dinleyiciler.delete(d)),
    () => sira[0] ?? null,
  )
  if (!bekleyen) return null
  const soru = baskiSorusu(bekleyen.sonuc)
  return (
    <Diyalog
      acik
      baslik={soru.baslik}
      dugmeler={{}}
      altSerit
      vazgec={() => sec('vazgec')}
      genislik={460}
      altIcerik={
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {soru.secenekler.map((s, i) => (
            <SetDugme key={s.kod} tur={s.kod === 'vazgec' ? 'varsayilan' : i === 0 ? 'vurgu' : 'varsayilan'} onClick={() => sec(s.kod)} data-ilk-odak={i === 0 ? '1' : undefined}>
              {s.metin}
            </SetDugme>
          ))}
        </div>
      }
    >
      <p style={{ fontSize: 14, overflowWrap: 'anywhere' }}>{soru.mesaj}</p>
    </Diyalog>
  )
}

/** Yalnız sınama: sırayı boşaltır. */
export function baskiSecimiSifirla(): void {
  sira.forEach((b) => b.coz('vazgec'))
  sira = []
  yay()
}
