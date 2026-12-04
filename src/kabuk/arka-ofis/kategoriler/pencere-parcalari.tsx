// Kategoriler ve Fiyat Listeleri ailelerinin ortak küçük parçaları (yalnız bu iki aile kullanır):
// - `AciklamaliPencere`: ortak `ArkaOfisPenceresi`'nin Description (başlık altı açıklama) taşıyan
//   karşılığı — Hızlı Satış kartları `Description` gösterir; ortak pencerede bu özellik yoktur.
// - `AramaKutusu`: Müşteri Seç ölçüsünde kasaAlan arama (solda 20'lik Ara simgesi, 14,0,8,0).
// - `Ton`: ızgara hücresinin `CellFormat` tonu (Neutral/Primary/Success/Info/Warning/Danger, kalın, dolgu).
// - `useSorguBandi`: sorgu hatası banta, sorgu sürerken meşgul örtüsü.
// - `izgarayaGec`: aramadan ↓/Enter ile listeye geçiş (seçim yoksa ilk satır).
import { Diyalog, KasaAlan, KasaSimgeleri, MesgulKatmani, Simge, type DiyalogDugmeleri, type KasaAlanOzellikleri } from '@/bilesen'
import { ONEM_RENGI, ONEM_ZEMINI } from '@/bilesen'
import { t } from '@/metin'
import { MesajBandi, hataBandi, type ArkaOfisIsi } from '@/kabuk/arka-ofis/ortak'
import { useEffect, useMemo, type CSSProperties, type ReactNode } from 'react'

export interface AciklamaliPencereOzellikleri {
  baslik: string
  aciklama?: string
  kapat: () => void
  is: ArkaOfisIsi
  /** Ana pencereyi kaplar (çekmeceden açılan sayfa); verilince `genislik`/`yukseklik` yok sayılır. */
  kapla?: boolean
  genislik?: number
  yukseklik?: number
  enAzGenislik?: number
  enAzYukseklik?: number
  dugmeler?: DiyalogDugmeleri
  tamamMetni?: string
  tamamEtkin?: boolean
  kabul?: () => void
  altIcerik?: ReactNode
  altSerit?: boolean
  kaydir?: boolean
  children: ReactNode
}

/** Description'lı arka ofis penceresi; meşgulken kapanmaz (Esc, İptal, × yutulur). */
export function AciklamaliPencere({
  baslik,
  aciklama,
  kapat,
  is,
  kapla = false,
  genislik = 760,
  yukseklik = 520,
  enAzGenislik,
  enAzYukseklik,
  dugmeler = { iptal: true },
  tamamMetni,
  tamamEtkin,
  kabul,
  altIcerik,
  altSerit = true,
  kaydir = true,
  children,
}: AciklamaliPencereOzellikleri) {
  const guvenliKapat = () => {
    if (!is.mesgul) kapat()
  }
  return (
    <Diyalog
      acik
      cerceve="pencere"
      olcu={kapla ? 'kapla' : 'sabit'}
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
      altSerit={altSerit}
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

/** kasaAlan arama kutusu (Ara simgesi solda). */
export function AramaKutusu(p: Omit<KasaAlanOzellikleri, 'solIcerik'>) {
  return (
    <KasaAlan
      {...p}
      solIcerik={<Simge ad={KasaSimgeleri.Ara} boyut={20} style={{ margin: '0 8px 0 14px', color: 'var(--color-kasa-metin-ikincil)' }} />}
    />
  )
}

export type HucreTonu = 'soluk' | 'birincil' | 'basari' | 'bilgi' | 'uyari' | 'tehlike'

const TON_RENGI: Record<HucreTonu, string> = {
  soluk: 'var(--tb-text-secondary)',
  birincil: 'var(--tb-accent)',
  basari: ONEM_RENGI.basari,
  bilgi: ONEM_RENGI.bilgi,
  uyari: ONEM_RENGI.uyari,
  tehlike: ONEM_RENGI.hata,
}
const TON_ZEMINI: Record<HucreTonu, string> = {
  soluk: 'var(--tb-surface-sunken)',
  birincil: 'var(--tb-accent-subtle)',
  basari: ONEM_ZEMINI.basari,
  bilgi: ONEM_ZEMINI.bilgi,
  uyari: ONEM_ZEMINI.uyari,
  tehlike: ONEM_ZEMINI.hata,
}

/** Hücre biçimi (setin CellFormat'ı): ton, kalınlık, dolgu (FillBackground). */
export function Ton({ ton, kalin, dolgu, children, style }: { ton?: HucreTonu; kalin?: boolean; dolgu?: boolean; children: ReactNode; style?: CSSProperties }) {
  const s: CSSProperties = {
    color: ton ? TON_RENGI[ton] : undefined,
    fontWeight: kalin ? 600 : undefined,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    ...(dolgu && ton ? { background: TON_ZEMINI[ton], padding: '2px 8px', borderRadius: 6 } : {}),
    ...style,
  }
  return <span style={s}>{children}</span>
}

/**
 * Sorgunun hatasını banda yazar (`hataMetni` verilirse onun biçimiyle) ve sorgu sürerken pencerenin
 * meşgul örtüsünü açan iş nesnesini döner.
 */
export function useSorguBandi(is: ArkaOfisIsi, sorgu: { error: unknown; isFetching: boolean }, hataMetni?: (mesaj: string) => string): ArkaOfisIsi {
  const { bantGoster } = is
  useEffect(() => {
    if (!sorgu.error) return
    const h = hataBandi(sorgu.error)
    bantGoster(hataMetni ? hataMetni(h.mesaj) : h.mesaj, 'hata')
    // hataMetni her çizimde yeni fonksiyondur; yalnız hata değişince yazılır.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sorgu.error, bantGoster])
  return useMemo(() => (sorgu.isFetching && !is.mesgul ? { ...is, mesgul: true } : is), [is, sorgu.isFetching])
}

/** Aramadan listeye geçer: seçim yoksa ilk satır seçilir, odak ızgaraya gider. Liste boşsa false. */
export function izgarayaGec<T>(kap: HTMLElement | null, veri: readonly T[], seciliVar: boolean, ilkiSec: (s: T) => void): boolean {
  if (veri.length === 0) return false
  if (!seciliVar) ilkiSec(veri[0]!)
  const izgara = kap?.querySelector<HTMLElement>('[role="grid"]')
  izgara?.focus()
  return true
}
