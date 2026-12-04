// Kaydedilmemiş tasarım sorusu (Hızlı Satış `SablonKutuphanesiIstemi.KaydedilmemisIseSorAsync`):
// merkezden alınan tasarım açılmadan önce "Kaydet / Kaydetmeden devam / Vazgeç". Kaydet seçilip
// kayıt başarısız olursa açılış durur.
import { Diyalog, SetDugme } from '@/bilesen'
import { t } from '@/metin'
import { useCallback, useRef, useState, type ReactNode } from 'react'

export type KaydedilmemisSecim = 'kaydet' | 'devam' | 'vazgec'

export function useKaydedilmemisSorusu(): { cizim: ReactNode; sor: () => Promise<KaydedilmemisSecim> } {
  const [acik, setAcik] = useState(false)
  const coz = useRef<((s: KaydedilmemisSecim) => void) | null>(null)
  const bitir = useCallback((s: KaydedilmemisSecim) => {
    setAcik(false)
    coz.current?.(s)
    coz.current = null
  }, [])
  const sor = useCallback(
    () =>
      new Promise<KaydedilmemisSecim>((c) => {
        coz.current = c
        setAcik(true)
      }),
    [],
  )
  const cizim = acik ? (
    <Diyalog acik baslik={t('MerkezSablon.KaydedilmemisBaslik')} genislik={460} vazgec={() => bitir('vazgec')} altSerit={false}>
      <div style={{ fontSize: 13, lineHeight: 1.4 }}>{t('MerkezSablon.KaydedilmemisSoru')}</div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        <SetDugme onClick={() => bitir('vazgec')}>{t('MerkezSablon.Vazgec')}</SetDugme>
        <SetDugme onClick={() => bitir('devam')}>{t('MerkezSablon.KaydetmedenDevam')}</SetDugme>
        <SetDugme tur="vurgu" data-ilk-odak onClick={() => bitir('kaydet')}>
          {t('MerkezSablon.Kaydet')}
        </SetDugme>
      </div>
    </Diyalog>
  ) : null
  return { cizim, sor }
}

/** Kaydedilmemişse sorar: devam edilebilir mi (Kaydet seçildiyse kaydın sonucu). */
export async function kaydedilmemisIseSor(kaydedilmemis: boolean, sor: () => Promise<KaydedilmemisSecim>, kaydet: () => Promise<boolean>): Promise<boolean> {
  if (!kaydedilmemis) return true
  const s = await sor()
  if (s === 'vazgec') return false
  if (s === 'kaydet') return kaydet()
  return true
}
