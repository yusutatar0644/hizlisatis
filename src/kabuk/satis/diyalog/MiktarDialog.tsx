// SATIR MİKTARI — seçili sepet satırının miktarını değiştirir (Hızlı Satış MiktarDialog).
// Sıfır ve eksi kabul edilmez: satırı silmek ayrı komuttur ve iz bırakır.
//
// Seçenek: `urunAdi` satırın adı (başlıkta kalın), `mevcut` şimdiki miktar (Para ya da tel metni).
// Sonuç: yeni miktar (`Para`, 3 hane, > 0); vazgeçte null.
import { useEffect, useRef, useState } from 'react'
import { Diyalog, KasaAlan } from '@/bilesen'
import { Para } from '@/govde/ortak/para'
import { t } from '@/metin'
import type { SatisDiyalogOzellikleri } from './diyalog-ac'
import { kutuParasi } from './ortak'

export interface MiktarDialogSecenek {
  urunAdi: string
  mevcut: Para | string
}
export type MiktarDialogSonuc = Para

const HANE = 3

export default function MiktarDialog({ secenek, bitir }: SatisDiyalogOzellikleri<MiktarDialogSecenek, MiktarDialogSonuc>) {
  const [deger, setDeger] = useState<string | null>(() => (typeof secenek.mevcut === 'string' ? secenek.mevcut : secenek.mevcut.metin()))
  const [uyari, setUyari] = useState(false)
  const kutu = useRef<HTMLInputElement>(null)

  useEffect(() => {
    kutu.current?.select()
  }, [])

  const kabul = () => {
    const v = kutuParasi(kutu.current, HANE, true)
    if (v === null || !Para.oku(v).pozitifMi()) {
      setUyari(true)
      return
    }
    bitir(Para.oku(v))
  }

  return (
    <Diyalog acik cerceve="pencere" baslik={t('Miktar.Baslik')} genislik={360} kabul={kabul} vazgec={() => bitir(null)}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{secenek.urunAdi}</div>
        <KasaAlan
          ref={kutu}
          olcu="form"
          aria-label={t('Satis.Sutun.Miktar')}
          para={{
            deger,
            hane: HANE,
            sifirlariAt: true,
            yalnizSayi: false,
            degerDegisti: (d) => {
              setDeger(d)
              setUyari(false)
            },
          }}
        />
        {uyari && (
          <div role="alert" style={{ color: 'var(--tb-danger)' }}>
            {t('Miktar.Pozitif')}
          </div>
        )}
      </div>
    </Diyalog>
  )
}
