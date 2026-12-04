// ÜRÜNLER ailesinin küçük ortak parçaları:
// - `Pencere`: Description (başlık altı açıklama) taşıyan arka ofis penceresi; ortak `ArkaOfisPenceresi`
//   bu özelliği taşımadığı için burada. Meşgulken kapanmaz (Esc, İptal, × yutulur).
// - `Kutu`: kenarlıklı yükseltilmiş kutu (köşe 10, 14,12 dolgu, iç aralık 10).
// - `AramaKutusu`: kasaAlan arama (solda 20'lik Ara simgesi).
// - `Ton`: ızgara hücresinin CellFormat tonu.
// - `useSorguBandi`: sorgu hatası banda, sorgu sürerken meşgul örtüsü.
import { useEffect, useMemo, type CSSProperties, type ReactNode } from 'react'
import { Diyalog, KasaAlan, KasaSimgeleri, MesgulKatmani, ONEM_RENGI, ONEM_ZEMINI, Simge, type DiyalogDugmeleri, type KasaAlanOzellikleri } from '@/bilesen'
import { t } from '@/metin'
import { MesajBandi, hataBandi, type ArkaOfisIsi } from '@/kabuk/arka-ofis/ortak'

export interface PencereOzellikleri {
  baslik: string
  aciklama?: string
  kapat: () => void
  is: ArkaOfisIsi
  genislik: number
  yukseklik: number
  enAzGenislik?: number
  enAzYukseklik?: number
  dugmeler?: DiyalogDugmeleri
  tamamMetni?: string
  tamamEtkin?: boolean
  kabul?: () => void
  /** Alt şeridin solu (anahtarlar). */
  altIcerik?: ReactNode
  kaydir?: boolean
  children: ReactNode
}

export function Pencere({
  baslik,
  aciklama,
  kapat,
  is,
  genislik,
  yukseklik,
  enAzGenislik,
  enAzYukseklik,
  dugmeler = { iptal: true },
  tamamMetni,
  tamamEtkin,
  kabul,
  altIcerik,
  kaydir = true,
  children,
}: PencereOzellikleri) {
  const guvenliKapat = () => {
    if (!is.mesgul) kapat()
  }
  return (
    <Diyalog
      acik
      cerceve="pencere"
      baslik={baslik}
      aciklama={aciklama}
      genislik={genislik}
      yukseklik={yukseklik}
      enAzGenislik={enAzGenislik}
      enAzYukseklik={enAzYukseklik}
      dugmeler={dugmeler}
      tamamMetni={tamamMetni ?? t('tb.Common.OK')}
      iptalMetni={dugmeler.tamam ? t('tb.Common.Cancel') : t('tb.Common.Close')}
      tamamEtkin={tamamEtkin !== false && !is.mesgul}
      kabul={kabul}
      vazgec={guvenliKapat}
      altIcerik={altIcerik}
      kaydir={kaydir}
    >
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}>
        <MesajBandi bant={is.bant} kapat={is.bantKapat} style={{ marginBottom: 8 }} />
        <div style={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}>{children}</div>
        <MesgulKatmani gorunur={is.mesgul} />
      </div>
    </Diyalog>
  )
}

export function Kutu({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div
      style={{
        borderRadius: 10,
        border: '1px solid var(--tb-border)',
        padding: '12px 14px',
        background: 'var(--tb-surface-raised)',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        ...style,
      }}
    >
      {children}
    </div>
  )
}

export function AramaKutusu(p: Omit<KasaAlanOzellikleri, 'solIcerik'>) {
  return <KasaAlan {...p} solIcerik={<Simge ad={KasaSimgeleri.Ara} boyut={20} style={{ margin: '0 8px 0 14px', color: 'var(--color-kasa-metin-ikincil)' }} />} />
}

export type HucreTonu = 'soluk' | 'birincil' | 'basari' | 'uyari' | 'tehlike'

const TON_RENGI: Record<HucreTonu, string> = {
  soluk: 'var(--tb-text-secondary)',
  birincil: 'var(--tb-accent)',
  basari: ONEM_RENGI.basari,
  uyari: ONEM_RENGI.uyari,
  tehlike: ONEM_RENGI.hata,
}
const TON_ZEMINI: Record<HucreTonu, string> = {
  soluk: 'var(--tb-surface-sunken)',
  birincil: 'var(--tb-accent-subtle)',
  basari: ONEM_ZEMINI.basari,
  uyari: ONEM_ZEMINI.uyari,
  tehlike: ONEM_ZEMINI.hata,
}

export function Ton({ ton, kalin, dolgu, mono, children }: { ton?: HucreTonu; kalin?: boolean; dolgu?: boolean; mono?: boolean; children: ReactNode }) {
  const s: CSSProperties = {
    color: ton ? TON_RENGI[ton] : undefined,
    fontWeight: kalin ? 600 : undefined,
    fontFamily: mono ? MONO : undefined,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    ...(dolgu && ton ? { background: TON_ZEMINI[ton], padding: '2px 8px', borderRadius: 6 } : {}),
  }
  return <span style={s}>{children}</span>
}

export const MONO = 'Consolas, Menlo, monospace'

/** Sorgunun hatasını banda yazar; sorgu sürerken meşgul örtüsünü açan iş nesnesini döner. */
export function useSorguBandi(is: ArkaOfisIsi, sorgu: { error: unknown; isFetching: boolean }): ArkaOfisIsi {
  const { bantGoster } = is
  useEffect(() => {
    if (!sorgu.error) return
    const h = hataBandi(sorgu.error)
    bantGoster(h.mesaj, h.onem)
  }, [sorgu.error, bantGoster])
  return useMemo(() => (sorgu.isFetching && !is.mesgul ? { ...is, mesgul: true } : is), [is, sorgu.isFetching])
}
