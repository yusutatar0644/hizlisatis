// KDV %0 İSTİSNA KODU — Hızlı Satış `KdvIstisnaPaneli` (600 genişlik, Tamam/İptal). KDV %0 satırın kodu
// sunucu kataloğundan açıkça seçilir; hiçbir kod varsayılmaz. Tahsilattan önce sorulur ve sepetin panelidir.
// Seçenek: satır adı ve katalog. Sonuç: seçilen kod; vazgeçte null.
import { useState } from 'react'
import { Diyalog, KasaSecim } from '@/bilesen'
import { kdvIstisnaMetni, type KdvIstisnaSecenegi } from '@/govde/satis'
import { t } from '@/metin'
import type { SatisDiyalogOzellikleri } from '../diyalog/diyalog-ac'

export interface KdvIstisnaPaneliSecenek {
  satirAdi: string
  kodlar: readonly KdvIstisnaSecenegi[]
}

export default function KdvIstisnaPaneli({ secenek, bitir }: SatisDiyalogOzellikleri<KdvIstisnaPaneliSecenek, string>) {
  const [kod, setKod] = useState<string | null>(null)
  const [uyari, setUyari] = useState(false)
  const kabul = () => {
    if (!kod) {
      setUyari(true)
      return
    }
    bitir(kod)
  }
  return (
    <Diyalog acik baslik={t('KdvIstisna.Baslik')} genislik={600} kabul={kabul} vazgec={() => bitir(null)} tamamMetni={t('tb.Common.OK')} iptalMetni={t('tb.Common.Cancel')}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontWeight: 600 }}>{secenek.satirAdi}</div>
        <div style={{ whiteSpace: 'normal' }}>{t('KdvIstisna.Aciklama')}</div>
        <KasaSecim
          olcu="form"
          secenekler={secenek.kodlar.map((k) => ({ deger: k.kod, etiket: kdvIstisnaMetni(k), metin: kdvIstisnaMetni(k) }))}
          deger={kod}
          degisti={(k) => {
            setKod(k)
            setUyari(false)
          }}
        />
        {uyari && <div style={{ color: 'var(--color-tb-danger)' }}>{t('KdvIstisna.Secin')}</div>}
      </div>
    </Diyalog>
  )
}
