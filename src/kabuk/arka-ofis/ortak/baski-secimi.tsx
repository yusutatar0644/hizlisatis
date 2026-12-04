// Doğrudan baskı yazıcıya bayt göndermeden durduğunda kullanıcının seçimi (Hızlı Satış
// `BaskiSecimiIstemi`): "Yeniden dene" (yalnız bağlantı hatasında), "Sistem yazıcısıyla yazdır" ya da
// "Vazgeç". Kendiliğinden başka yola geçilmez. Hata önemli mesaj kutusu görünümündedir.
import { Diyalog, ONEM_RENGI, ONEM_SIMGESI, SetDugme, Simge } from '@/bilesen'
import { t } from '@/metin'
import { useCallback, useRef, useState, type ReactNode } from 'react'

export type BaskiSecimi = 'yenidenDene' | 'sistem' | 'vazgec'

export interface BaskiSorusu {
  mesaj: string
  /** Bağlantı hatası: "Yeniden dene" sunulur. */
  yenidenDenenebilir: boolean
  /** Başlık: barkod yazıcısı (varsayılan) ya da Fiş / Rulo yazıcısı. */
  baslikAnahtari?: 'Yazici.Secim.Baslik' | 'Yazici.Secim.BaslikRulo'
}

/** `sor(soru)` seçimi döndürür; `ogesi` pencerenin ağacına bir kez yerleştirilir. */
export function useBaskiSecimi(): { sor: (s: BaskiSorusu) => Promise<BaskiSecimi>; ogesi: ReactNode } {
  const [soru, setSoru] = useState<BaskiSorusu | null>(null)
  const coz = useRef<((s: BaskiSecimi) => void) | null>(null)
  const sor = useCallback(
    (s: BaskiSorusu) =>
      new Promise<BaskiSecimi>(r => {
        coz.current = r
        setSoru(s)
      }),
    [],
  )
  const bitir = (s: BaskiSecimi) => {
    setSoru(null)
    coz.current?.(s)
    coz.current = null
  }
  const ogesi = soru ? (
    <Diyalog
      acik
      cerceve="panel"
      baslik={t(soru.baslikAnahtari ?? 'Yazici.Secim.Baslik')}
      genislik={460}
      dugmeler={{}}
      altIcerik={null}
      vazgec={() => bitir('vazgec')}
    >
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <Simge ad={ONEM_SIMGESI.hata} boyut={24} style={{ color: ONEM_RENGI.hata }} />
        <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{soru.mesaj}</div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        {soru.yenidenDenenebilir && (
          <SetDugme tur="vurgu" data-ilk-odak onClick={() => bitir('yenidenDene')}>
            {t('Yazici.Secim.YenidenDene')}
          </SetDugme>
        )}
        <SetDugme tur={soru.yenidenDenenebilir ? 'varsayilan' : 'vurgu'} data-ilk-odak={soru.yenidenDenenebilir ? undefined : true} onClick={() => bitir('sistem')}>
          {t('Yazici.Secim.Sistem')}
        </SetDugme>
        <SetDugme onClick={() => bitir('vazgec')}>{t('Yazici.Secim.Vazgec')}</SetDugme>
      </div>
    </Diyalog>
  ) : null
  return { sor, ogesi }
}
