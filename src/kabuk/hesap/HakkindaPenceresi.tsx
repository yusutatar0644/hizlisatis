// HAKKINDA (Hızlı Satış `AnaEkran/HakkindaDialog`, 560 genişlik, yükseklik içeriğe göre): program
// adı (24 kalın), alt başlık, bilgi ızgarası (Sürüm, Sunucu) ve Kapat düğmesi.
//
// Hızlı Satış'tan farklar: güncelleme bölümü ve düğmeleri yoktur (Y8); marka sitesi satırı yoktur
// (markasız, Y9); çalışma ortamı satırı yoktur (köprüde işletim sistemi bilgisi verilmez).
import { Diyalog, EylemDugmesi } from '@/bilesen'
import { useSurum } from '@/kabuk/giris/surum-kanca'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import { t, type MetinAnahtari } from '@/metin'
import { useEffect, useState } from 'react'

export default function HakkindaPenceresi({ kapat }: PencereOzellikleri) {
  const surum = useSurum()
  const [sunucu, setSunucu] = useState('')
  useEffect(() => {
    let iptal = false
    void window.hizlipos.oturum
      .bilgi()
      .then((b) => {
        if (!iptal) setSunucu(b.origin ?? '')
      })
      .catch(() => {})
    return () => {
      iptal = true
    }
  }, [])

  const satirlar: Array<[MetinAnahtari, string]> = [
    ['Hakkinda.Surum', surum ? 'v' + surum : ''],
    ['Hakkinda.Sunucu', sunucu],
  ]

  return (
    <Diyalog acik cerceve="pencere" baslik={t('Hakkinda.Baslik')} genislik={560} dugmeler={{}} altSerit={false} vazgec={kapat}>
      <div data-hakkinda="">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginBottom: 16 }}>
          <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--tb-text-primary)' }}>{t('Uygulama.Ad')}</div>
          <div style={{ color: 'var(--tb-text-secondary)' }}>{t('Hakkinda.AltBaslik')}</div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', rowGap: 6, columnGap: 16 }}>
          {satirlar
            .filter(([, d]) => d.trim().length > 0)
            .map(([e, d]) => (
              <div key={e} style={{ display: 'contents' }}>
                <span style={{ color: 'var(--tb-text-secondary)' }}>{t(e)}</span>
                <span style={{ fontWeight: 600, overflowWrap: 'anywhere', userSelect: 'text' }} data-hakkinda-deger={e}>
                  {d}
                </span>
              </div>
            ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
          <EylemDugmesi metin={t('Hakkinda.Kapat')} simge="Close" onClick={kapat} />
        </div>
      </div>
    </Diyalog>
  )
}
