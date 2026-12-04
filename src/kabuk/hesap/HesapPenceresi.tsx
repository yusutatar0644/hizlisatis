// Hesap pencerelerinin çerçevesi (Hızlı Satış `ArkaOfisDialog` + `Description` + `CancelText`):
// başlık çubuklu pencere, başlığın altında açıklama, üstte mesaj bandı (0,0,0,8), gövde sütunu
// (aralık 8), meşgul örtüsü. Arka ofis penceresinden farkı açıklama satırı ve iptal düğmesinin
// metnidir (Şifre, Profil, E-posta, Giriş kodu). İş sürerken pencere kapanmaz.
import { Diyalog, MesgulKatmani, type DiyalogDugmeleri } from '@/bilesen'
import { MesajBandi } from '@/kabuk/arka-ofis/ortak/MesajBandi'
import type { ArkaOfisIsi } from '@/kabuk/arka-ofis/ortak/is-durumu'
import { t } from '@/metin'
import type { ReactNode } from 'react'

export interface HesapPenceresiOzellikleri {
  baslik: string
  aciklama?: string
  /** İptal / Esc / ×. Meşgulken çağrılmaz. */
  kapat: () => void
  is: ArkaOfisIsi
  genislik: number
  yukseklik: number
  dugmeler: DiyalogDugmeleri
  tamamMetni: string
  /** Verilmezse "İptal". */
  iptalMetni?: string
  kabul: () => void
  /** Alt şeridin solu (FooterContent). */
  altIcerik?: ReactNode
  children: ReactNode
}

export function HesapPenceresi({ baslik, aciklama, kapat, is, genislik, yukseklik, dugmeler, tamamMetni, iptalMetni, kabul, altIcerik, children }: HesapPenceresiOzellikleri) {
  return (
    <Diyalog
      acik
      cerceve="pencere"
      baslik={baslik}
      aciklama={aciklama}
      genislik={genislik}
      yukseklik={yukseklik}
      dugmeler={dugmeler}
      tamamMetni={tamamMetni}
      iptalMetni={iptalMetni ?? t('tb.Common.Cancel')}
      tamamEtkin={!is.mesgul}
      kabul={kabul}
      vazgec={() => {
        if (!is.mesgul) kapat()
      }}
      altIcerik={altIcerik}
    >
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}>
        <MesajBandi bant={is.bant} kapat={is.bantKapat} style={{ marginBottom: 8 }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{children}</div>
        <MesgulKatmani gorunur={is.mesgul} />
      </div>
    </Diyalog>
  )
}
