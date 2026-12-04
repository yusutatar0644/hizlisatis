// EVRAK ÖNİZLEME (Hızlı Satış `EvrakOnizlemeDialog`, 1000×860) — A4/A5 makbuzun ve ekstrenin sayfaları.
// Sayfa, basılan ve PDF'e yazılan HTML'in kendisidir. Yazdır sistem yazıcısına basar, PDF Kaydet dosyaya
// yazar. İpucu: yazıcı ayarında ölçek %100 olmalı.
import { useState } from 'react'
import { KasaSimgeleri } from '@/bilesen'
import { t } from '@/metin'
import { yazdirma } from '@/govde/yazdirma'
import { ArkaOfisPenceresi } from '../ortak/ArkaOfisPenceresi'
import { useArkaOfisIsi } from '../ortak/is-durumu'
import { SimgeliDugme } from '../ortak/ListePenceresi'

export interface EvrakOnizlemeOzellikleri {
  baslik: string
  html: string
  /** PDF Kaydet'in önerdiği dosya adı. */
  dosyaAdi: string
  kapat: () => void
}

export default function EvrakOnizlemePenceresi({ baslik, html, dosyaAdi, kapat }: EvrakOnizlemeOzellikleri) {
  const is = useArkaOfisIsi()
  const [yazdiriliyor, setYazdiriliyor] = useState(false)

  const yazdir = async () => {
    setYazdiriliyor(true)
    await is.calistir(async () => {
      const s = await yazdirma().a4Bas(html)
      if (!s.tamam) throw new Error(s.hata ?? '')
    })
    setYazdiriliyor(false)
  }
  const pdf = () => is.calistir(() => yazdirma().pdfKaydet(dosyaAdi, html))

  return (
    <ArkaOfisPenceresi
      baslik={baslik}
      kapat={kapat}
      is={is}
      genislik={1000}
      yukseklik={860}
      kaydir={false}
      altIcerik={
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <SimgeliDugme simge={KasaSimgeleri.Yazici} metin={t('BelgeFormu.Yazdir')} tik={yazdir} disabled={yazdiriliyor} />
          {/* EKSİK-METİN: EvrakOnizleme.PdfKaydet */}
          <SimgeliDugme simge="FilePdfBox" metin={t('GunlukKasa.PdfKaydet')} tik={pdf} />
          <span style={{ fontSize: 12, color: 'var(--tb-text-secondary)' }}>{t('EvrakTasarim.OnizlemeIpucu')}</span>
        </div>
      }
    >
      <iframe title={baslik} srcDoc={html} sandbox="allow-same-origin" style={{ flex: '1 1 auto', width: '100%', minHeight: 0, border: '1px solid var(--tb-border)', borderRadius: 8 }} />
    </ArkaOfisPenceresi>
  )
}
