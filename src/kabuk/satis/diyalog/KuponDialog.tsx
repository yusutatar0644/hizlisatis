// KUPON (F10) — kasiyer kampanya kodunu girer (Hızlı Satış KuponDialog). Kod burada DOĞRULANMAZ:
// sepete yazılır ve kampanya sunucuda çözülür (G2). Boş kod kuponu kaldırır.
//
// Seçenek: `mevcutKod` sepette kayıtlı kod, `uygulananKampanya` uygulanan kampanyanın adı (boşsa
// açıklama metni görünür).
// Sonuç: kabul edilen kod (büyük harf, kırpılmış); boş metin = kupon kaldırıldı. Vazgeçte null.
import { useEffect, useRef, useState } from 'react'
import { Diyalog, KasaAlan } from '@/bilesen'
import { t } from '@/metin'
import type { SatisDiyalogOzellikleri } from './diyalog-ac'

export interface KuponDialogSecenek {
  mevcutKod: string
  uygulananKampanya: string
}
export type KuponDialogSonuc = string

/** Kod büyük harfe (invariant) çevrilir, kenar boşlukları atılır. */
export function kuponKodu(girilen: string): string {
  return girilen.trim().toUpperCase()
}

export default function KuponDialog({ secenek, bitir }: SatisDiyalogOzellikleri<KuponDialogSecenek, KuponDialogSonuc>) {
  const [kod, setKod] = useState(secenek.mevcutKod)
  const kutu = useRef<HTMLInputElement>(null)

  useEffect(() => {
    kutu.current?.select()
  }, [])

  return (
    <Diyalog
      acik
      cerceve="pencere"
      baslik={t('Kupon.Baslik')}
      genislik={400}
      tamamMetni={t('Kupon.Uygula')}
      kabul={() => bitir(kuponKodu(kod))}
      vazgec={() => bitir(null)}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ overflowWrap: 'anywhere' }}>
          {secenek.uygulananKampanya.length > 0 ? t('Kupon.Uygulanan', secenek.uygulananKampanya) : t('Kupon.Aciklama')}
        </div>
        <KasaAlan ref={kutu} olcu="form" ipucu="YILBASI25" value={kod} onChange={(e) => setKod(e.target.value)} aria-label={t('Kupon.Baslik')} />
      </div>
    </Diyalog>
  )
}
