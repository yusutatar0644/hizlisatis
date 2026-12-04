// Hızlı tuşun yüzü (Hızlı Satış TusYuzu): ad · ikinci satır · fiyat, tuşun dokuz noktasından birine
// çivilenir; aynı noktadakiler sıraya göre alt alta dizilir. Önizleme (tuş düzeni penceresi ve
// ayar ekranı) bunu çizer. Yerleşim kuralları gövdededir (`tus-yerlesimi`); burada yalnız çizim vardır.
// HizliPOS'ta tuşta resim yoktur (Y10).
import type { CSSProperties } from 'react'
import { dikeyOrtalanir, noktadakiler, TUS_NOKTALARI, type TusKonumu, type TusOgesi, type TusYerlesimi } from '@/govde/ayar/tus-yerlesimi'

export interface TusYuzuGirdisi {
  etiket: string
  detay?: string
  fiyat?: string
  yaziRengi?: string
  detayRengi?: string
  yaziBoyu?: number
  detayBoyu?: number
  kalin?: boolean
  detayKalin?: boolean
}

/** Önizleme kutusunun en/boy oranı (kare tuş). */
export const TUS_ORANI = 1

const HIZA: Record<string, { yatay: 'flex-start' | 'center' | 'flex-end'; dikey: 'start' | 'center' | 'end'; yazi: 'left' | 'center' | 'right' }> = {
  'sol-ust': { yatay: 'flex-start', dikey: 'start', yazi: 'left' },
  ust: { yatay: 'center', dikey: 'start', yazi: 'center' },
  'sag-ust': { yatay: 'flex-end', dikey: 'start', yazi: 'right' },
  sol: { yatay: 'flex-start', dikey: 'center', yazi: 'left' },
  orta: { yatay: 'center', dikey: 'center', yazi: 'center' },
  sag: { yatay: 'flex-end', dikey: 'center', yazi: 'right' },
  'sol-alt': { yatay: 'flex-start', dikey: 'end', yazi: 'left' },
  alt: { yatay: 'center', dikey: 'end', yazi: 'center' },
  'sag-alt': { yatay: 'flex-end', dikey: 'end', yazi: 'right' },
}

export function TusYuzu({ girdi, yerlesim }: { girdi: TusYuzuGirdisi; yerlesim: TusYerlesimi }) {
  const detayVar = !!girdi.detay && girdi.detay.length > 0
  const fiyatVar = !!girdi.fiyat && girdi.fiyat.length > 0
  const ortala = dikeyOrtalanir(yerlesim, false, detayVar, fiyatVar)

  const oge = (o: TusOgesi, k: TusKonumu): CSSProperties | null => {
    if (o === 'resim') return null
    const bosluk = yerlesim[o].bosluk
    const taban: CSSProperties = { margin: bosluk, textAlign: HIZA[k].yazi, overflowWrap: 'anywhere', lineHeight: 1.15 }
    if (o === 'ad') return { ...taban, fontSize: girdi.yaziBoyu || 14, fontWeight: girdi.kalin ? 700 : 600 }
    if (o === 'detay') return { ...taban, fontSize: girdi.detayBoyu || 12, fontWeight: girdi.detayKalin ? 700 : 400, color: girdi.detayRengi || undefined, opacity: girdi.detayRengi ? 1 : 0.85 }
    return { ...taban, fontSize: 13, fontWeight: 600 }
  }
  const metin = (o: TusOgesi): string => (o === 'ad' ? girdi.etiket : o === 'detay' ? (girdi.detay ?? '') : (girdi.fiyat ?? ''))

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'auto 1fr auto',
        gridTemplateRows: ortala ? 'auto auto auto' : 'auto 1fr auto',
        alignContent: ortala ? 'center' : undefined,
        width: '100%',
        height: '100%',
        color: girdi.yaziRengi || '#FFFFFF',
      }}
    >
      {TUS_NOKTALARI.map((k, i) => {
        const oyle = noktadakiler(yerlesim, k).filter((o) => o === 'ad' || (o === 'detay' && detayVar) || (o === 'fiyat' && fiyatVar))
        const h = HIZA[k]
        return (
          <div key={k} data-nokta={k} style={{ gridColumn: (i % 3) + 1, gridRow: Math.floor(i / 3) + 1, display: 'flex', flexDirection: 'column', alignItems: h.yatay, justifyContent: h.dikey === 'start' ? 'flex-start' : h.dikey === 'end' ? 'flex-end' : 'center', minWidth: 0 }}>
            {oyle.map((o) => {
              const s = oge(o, k)
              return s ? (
                <span key={o} data-oge={o} style={s}>
                  {metin(o)}
                </span>
              ) : null
            })}
          </div>
        )
      })}
    </div>
  )
}
