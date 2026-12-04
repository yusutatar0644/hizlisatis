// Evrak kurları (Hızlı Satış `EvrakKurlariDialog`, 520×420): yeni faturanın KENDİ kurları. Firma kur
// tablosuna yazmaz; TL her zaman 1'dir; kur sekiz hanedir (G5). Tek kur kipinde (virman) her döviz tek
// kutu taşır. Kural `@/govde/arka-ofis/fatura/evrak-kurlari`.
import { useRef, useState } from 'react'
import { Diyalog, KasaAlan } from '@/bilesen'
import { t } from '@/metin'
import { evrakKurlariSonucu, evrakKuruSatirlari, type EvrakKuruSatiri } from '@/govde/arka-ofis/fatura/evrak-kurlari'
import type { EvrakKuru } from '@/tel/api/arka-ofis/ortak-modeller'

export interface EvrakKurlariOzellikleri {
  /** Döviz kodu → kur. */
  kurlar: Readonly<Record<string, EvrakKuru>>
  /** Gösterilecek dövizler (kodlar, sırasıyla). */
  dovizler: readonly string[]
  /** Tek kur sütunu (dekont): alış/satış ayrımı yok. */
  tekKur?: boolean
  /** Onaylanırsa yeni kurlar, vazgeçilirse null. */
  kapat: (sonuc: Record<string, EvrakKuru> | null) => void
}

export default function EvrakKurlariPenceresi({ kurlar, dovizler, tekKur = false, kapat }: EvrakKurlariOzellikleri) {
  const [satirlar, setSatirlar] = useState<EvrakKuruSatiri[]>(() => evrakKuruSatirlari(kurlar, dovizler, tekKur))
  // Enter kutuda değeri okur ve aynı anda pencereyi onaylar: onay en son okunan değeri görmeli.
  const guncel = useRef(satirlar)
  const sutunlar = tekKur ? '80px 1fr' : '80px 1fr 1fr'
  const degistir = (kod: string, alan: 'alis' | 'satis', deger: string | null) => {
    guncel.current = guncel.current.map(x => (x.kod === kod ? { ...x, [alan]: deger } : x))
    setSatirlar(guncel.current)
  }

  return (
    <Diyalog
      acik
      cerceve="pencere"
      baslik={t('BelgeFormu.EvrakKurlari')}
      aciklama={t(tekKur ? 'BelgeFormu.EvrakKurlariTekAciklama' : 'BelgeFormu.EvrakKurlariAciklama')}
      genislik={520}
      yukseklik={420}
      tamamMetni={t('BelgeFormu.Uygula')}
      iptalMetni={t('tb.Common.Cancel')}
      kabul={() => kapat(evrakKurlariSonucu(guncel.current, tekKur))}
      vazgec={() => kapat(null)}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'grid', gridTemplateColumns: sutunlar, columnGap: 12, opacity: 0.7 }}>
          <span>{t('BelgeFormu.Sutun.Doviz')}</span>
          <span>{t(tekKur ? 'BelgeFormu.KurTek' : 'BelgeFormu.KurAlis')}</span>
          {!tekKur && <span>{t('BelgeFormu.KurSatis')}</span>}
        </div>
        {satirlar.map((s, i) => (
          <div key={s.kod} style={{ display: 'grid', gridTemplateColumns: sutunlar, columnGap: 12, alignItems: 'center' }}>
            <span style={{ fontWeight: 600 }}>{s.kod}</span>
            <KasaAlan
              olcu="form"
              aria-label={`${s.kod} ${t(tekKur ? 'BelgeFormu.KurTek' : 'BelgeFormu.KurAlis')}`}
              data-ilk-odak={i === 0 ? true : undefined}
              para={{ deger: s.alis, degerDegisti: d => degistir(s.kod, 'alis', d), hane: 8 }}
            />
            {!tekKur && (
              <KasaAlan
                olcu="form"
                aria-label={`${s.kod} ${t('BelgeFormu.KurSatis')}`}
                para={{ deger: s.satis, degerDegisti: d => degistir(s.kod, 'satis', d), hane: 8 }}
              />
            )}
          </div>
        ))}
        {satirlar.length === 0 && <span style={{ opacity: 0.7 }}>{t('BelgeFormu.DovizYok')}</span>}
      </div>
    </Diyalog>
  )
}
