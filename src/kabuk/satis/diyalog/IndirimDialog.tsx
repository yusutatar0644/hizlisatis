// İNDİRİM — yüzde/tutar seçimi + değer; "Kaldır" indirimi Yok'a çeker (Hızlı Satış IndirimDialog).
// Yüzde %100'ü aşamaz (G61 §2): %150 yazılırsa kutu 100'e çekilir ve diyalog açık kalır.
//
// Seçenek: `altYazi` başlık altı açıklama (boşsa gösterilmez), `mevcutTip` şimdiki indirim türü
// (Yüzde/Tutar dışında değer yüklenmez), `mevcutDeger` şimdiki değer (Para ya da tel metni).
// Sonuç: `{ tip, deger, kaldirildi }`; Kaldır'da `tip` Yok, `deger` sıfır, `kaldirildi` true.
import { useEffect, useRef, useState } from 'react'
import { Diyalog, KasaAlan, SetDugme } from '@/bilesen'
import { Para } from '@/govde/ortak/para'
import { IndirimTip } from '@/govde/satis'
import { t } from '@/metin'
import type { SatisDiyalogOzellikleri } from './diyalog-ac'
import { kutuParasi } from './ortak'

export interface IndirimDialogSecenek {
  altYazi: string
  mevcutTip: IndirimTip
  mevcutDeger: Para | string
}
export interface IndirimDialogSonuc {
  tip: IndirimTip
  deger: Para
  kaldirildi: boolean
}

const YUZ = Para.oku('100')

export default function IndirimDialog({ secenek, bitir }: SatisDiyalogOzellikleri<IndirimDialogSecenek, IndirimDialogSonuc>) {
  const yuklenir = secenek.mevcutTip === IndirimTip.Yuzde || secenek.mevcutTip === IndirimTip.Tutar
  const [tutarMi, setTutarMi] = useState(secenek.mevcutTip === IndirimTip.Tutar)
  const [deger, setDeger] = useState<string | null>(() => {
    if (!yuklenir) return null
    return typeof secenek.mevcutDeger === 'string' ? secenek.mevcutDeger : secenek.mevcutDeger.metin()
  })
  const kutu = useRef<HTMLInputElement>(null)

  useEffect(() => {
    kutu.current?.select()
  }, [])

  const kabul = () => {
    const metin = kutuParasi(kutu.current, 2)
    const v = metin === null ? Para.SIFIR : Para.oku(metin)
    const tip = tutarMi ? IndirimTip.Tutar : IndirimTip.Yuzde
    if (!v.pozitifMi() || (tip === IndirimTip.Yuzde && v.buyuk(YUZ))) {
      if (v.buyuk(YUZ)) setDeger('100')
      kutu.current?.focus()
      return
    }
    bitir({ tip, deger: v, kaldirildi: false })
  }

  return (
    <Diyalog acik cerceve="pencere" baslik={t('Indirim.Baslik')} genislik={380} kabul={kabul} vazgec={() => bitir(null)}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {secenek.altYazi.length > 0 && <div style={{ color: 'var(--tb-text-secondary)', overflowWrap: 'anywhere' }}>{secenek.altYazi}</div>}
        <div role="radiogroup" style={{ display: 'flex', gap: 12 }}>
          {[
            { tutar: false, ad: t('Indirim.Yuzde') },
            { tutar: true, ad: t('Indirim.Tutar') },
          ].map((s) => (
            <label key={s.ad} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input type="radio" name="indirim-tip" checked={tutarMi === s.tutar} onChange={() => setTutarMi(s.tutar)} style={{ accentColor: 'var(--tb-accent)' }} />
              {s.ad}
            </label>
          ))}
        </div>
        <KasaAlan ref={kutu} olcu="form" aria-label={tutarMi ? t('Indirim.Tutar') : t('Indirim.Yuzde')} para={{ deger, hane: 2, degerDegisti: setDeger }} />
        <div>
          <SetDugme onClick={() => bitir({ tip: IndirimTip.Yok, deger: Para.SIFIR, kaldirildi: true })}>{t('Indirim.Kaldir')}</SetDugme>
        </div>
      </div>
    </Diyalog>
  )
}
