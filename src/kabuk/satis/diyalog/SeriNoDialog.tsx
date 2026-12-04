// SERİ NUMARALARI — seri takipli satırın seri numaraları (Hızlı Satış SeriNoDialog / SeriNoPaneli).
// Gevşek mod yoktur: adet satır miktarına eşit olmadan onaylanmaz; neden formda yazar. Kasiyer her
// birimi okutur ya da yazar (her satıra bir seri); karekodun (21) alanı seri olarak alınır. Kural ve
// ayrıştırma gövdededir (`serileriAyristir`, `seriDenetle`).
//
// Form İKİ YERDE açılır: ürün eklerken (pencere — `SeriNoDialog`) ve tahsilattan önceki seri
// bekçisinde (sepetin paneli — `SeriNoPaneli`). İçerik ve doğrulama tektir, kabuk farklıdır.
//
// Seçenek: `urun` ad, `miktar` satır miktarı (tam adet), `mevcut` önceden girilmiş seriler.
// Sonuç: seri numaraları (`string[]`); vazgeçte null.
import { useEffect, useRef, useState } from 'react'
import { Diyalog } from '@/bilesen'
import { Para } from '@/govde/ortak/para'
import { miktarGoster, seriDenetle, serileriAyristir } from '@/govde/satis'
import { t } from '@/metin'
import type { SatisDiyalogOzellikleri } from './diyalog-ac'

export interface SeriNoDialogSecenek {
  urun: string
  miktar: Para | string
  mevcut: readonly string[]
}
export type SeriNoDialogSonuc = string[]
export type SeriNoPaneliSecenek = SeriNoDialogSecenek
export type SeriNoPaneliSonuc = SeriNoDialogSonuc

function SeriNoFormu({ secenek, bitir, cerceve }: SatisDiyalogOzellikleri<SeriNoDialogSecenek, SeriNoDialogSonuc> & { cerceve: 'pencere' | 'panel' }) {
  const miktar = typeof secenek.miktar === 'string' ? Para.oku(secenek.miktar) : secenek.miktar
  const [metin, setMetin] = useState(secenek.mevcut.join('\n'))
  const [uyari, setUyari] = useState<string | null>(null)
  const kutu = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    kutu.current?.focus()
  }, [])

  /** Onay öncesi: adet miktara eşit değilse onay reddedilir ve neden formda yazar. */
  const kabul = () => {
    const liste = serileriAyristir(kutu.current?.value ?? metin)
    const hata = seriDenetle(liste, miktar)
    if (hata) {
      setUyari(hata)
      return
    }
    bitir(liste)
  }

  return (
    <Diyalog acik cerceve={cerceve} baslik={t('SeriNo.Baslik')} genislik={600} kabul={kabul} vazgec={() => bitir(null)}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{secenek.urun}</div>
        <div>{t('SeriNo.Aciklama', miktarGoster(miktar))}</div>
        <textarea
          ref={kutu}
          className="tb-kutu"
          aria-label={t('SeriNo.Baslik')}
          value={metin}
          onChange={(e) => setMetin(e.target.value)}
          style={{ minHeight: 120, padding: '6px 8px', borderRadius: 3, resize: 'vertical', font: 'inherit', width: '100%', boxSizing: 'border-box' }}
        />
        {uyari && <div style={{ color: 'var(--tb-danger)', overflowWrap: 'anywhere' }}>{uyari}</div>}
      </div>
    </Diyalog>
  )
}

/** Ürün eklerken sorulan seri numaraları (pencere). */
export default function SeriNoDialog(ozellik: SatisDiyalogOzellikleri<SeriNoDialogSecenek, SeriNoDialogSonuc>) {
  return <SeriNoFormu {...ozellik} cerceve="pencere" />
}

/** Tahsilattan önceki seri bekçisinin sorusu — sepetin paneli: kasiyer başka sepete geçse de soru yerinde kalır. */
export function SeriNoPaneli(ozellik: SatisDiyalogOzellikleri<SeriNoPaneliSecenek, SeriNoPaneliSonuc>) {
  return <SeriNoFormu {...ozellik} cerceve="panel" />
}
