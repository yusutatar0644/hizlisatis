// Arka ofis penceresi (Hızlı Satış `ArkaOfisDialog`): başlık çubuklu pencere, üstte mesaj bandı
// (0,0,0,8 boşluk), ortada gövde, üstünde meşgul örtüsü. Varsayılan ölçü 760×520, düğme kümesi
// yalnız Kapat; onay düğmesi olan pencerede aynı düğme "İptal"dir. İş sürerken pencere kapanmaz
// (Esc, İptal, × yutulur).
import { Diyalog, MesgulKatmani, type DiyalogDugmeleri } from '@/bilesen'
import { t } from '@/metin'
import type { ReactNode } from 'react'
import type { ArkaOfisIsi } from './is-durumu'
import { MesajBandi } from './MesajBandi'

export interface ArkaOfisPenceresiOzellikleri {
  baslik: string
  /** Başlık altı açıklama (Description). */
  aciklama?: string
  /** Kapat / İptal / Esc / ×. Meşgulken çağrılmaz. */
  kapat: () => void
  is: ArkaOfisIsi
  /** Ana pencereyi kaplar (çekmeceden açılan sayfa); verilince `genislik`/`yukseklik` yok sayılır. */
  kapla?: boolean
  genislik?: number
  yukseklik?: number
  enAzGenislik?: number
  enAzYukseklik?: number
  /** Varsayılan yalnız Kapat (`{ iptal: true }`); Kaydet'li kartta `TAMAM_IPTAL`. */
  dugmeler?: DiyalogDugmeleri
  tamamMetni?: string
  /** Kapat/İptal düğmesinin metni; verilmezse onaylı pencerede "İptal", değilse "Kapat". */
  iptalMetni?: string
  tamamEtkin?: boolean
  kabul?: () => void
  /** Alt şeridin solu (FooterContent). */
  altIcerik?: ReactNode
  /** Gövde dolgusu; varsayılan setin 14 16'sı. */
  dolgu?: string
  /** Gövde kayar mı; kendi satırlarını dolduran gövde (ızgara) kapatır. */
  kaydir?: boolean
  /** Meşgul örtüsünün iletisi. */
  mesgulIletisi?: string
  /** Alt şerit (kendi düğme şeridini çizen pencere kapatır). */
  altSerit?: boolean
  children: ReactNode
}

export function ArkaOfisPenceresi({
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
  iptalMetni,
  tamamEtkin,
  kabul,
  altIcerik,
  dolgu,
  kaydir = true,
  mesgulIletisi,
  altSerit = true,
  children,
}: ArkaOfisPenceresiOzellikleri) {
  const kapatMetni = iptalMetni ?? (dugmeler.tamam ? t('tb.Common.Cancel') : t('tb.Common.Close'))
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
      iptalMetni={kapatMetni}
      tamamEtkin={tamamEtkin !== false && !is.mesgul}
      kabul={kabul}
      vazgec={guvenliKapat}
      altIcerik={altIcerik}
      altSerit={altSerit}
      dolgu={dolgu}
      kaydir={kaydir}
    >
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}>
        <MesajBandi bant={is.bant} kapat={is.bantKapat} style={{ marginBottom: 8 }} />
        <div style={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}>{children}</div>
        <MesgulKatmani gorunur={is.mesgul} ileti={mesgulIletisi} />
      </div>
    </Diyalog>
  )
}
