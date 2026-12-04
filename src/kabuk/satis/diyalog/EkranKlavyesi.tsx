// SİSTEM EKRAN KLAVYESİ DÜĞMESİ — formların "Klavye" düğmesi (Manuel Ürün, Ürün Bul, Müşteri Seç,
// Tahsilat; Hızlı Satış EkranKlavyesi.Dugme). Dokunmatik kasada ürün adı/müşteri aramak için
// Windows'un ekran klavyesini açar. ODAK ALMAZ: basınca imleç yazdığı kutuda kalır ve klavyenin
// tuşları oraya gider; odak düğmeye geçseydi tuşlar boşa giderdi.
//
// Köprüde (`window.hizlipos.pencere.ekranKlavyesiAc`) bir açıcı varsa onu çağırır; köprü yoksa ya
// da Windows dışındaysa nedeni kasiyere söyler. Açıcı eklenmesi `electron/` tarafının işidir.
import { useState } from 'react'
import { EylemDugmesi } from '@/bilesen'
import { t } from '@/metin'

interface EkranKlavyesiKoprusu {
  ekranKlavyesiAc?: () => Promise<void>
}

/** Ekran klavyesini açar; açılamazsa kasiyere gösterilecek nedeni, açıldıysa null verir. */
export async function ekranKlavyesiAc(): Promise<string | null> {
  if (typeof navigator !== 'undefined' && !/win/i.test(navigator.platform ?? '')) return t('Satis.EkranKlavyesiYalnizWindows')
  const kopru = (globalThis as { hizlipos?: { pencere?: EkranKlavyesiKoprusu } }).hizlipos?.pencere
  if (!kopru?.ekranKlavyesiAc) return t('Satis.EkranKlavyesiAcilmadi', t('Satis.EkranKlavyesi'))
  try {
    await kopru.ekranKlavyesiAc()
    return null
  } catch (e) {
    return t('Satis.EkranKlavyesiAcilmadi', (e as Error).message)
  }
}

export interface EkranKlavyesiDugmesiOzellikleri {
  /** Açılamama nedeni buraya yazılır; verilmezse düğmenin ipucuna yazılır. */
  uyar?: (neden: string) => void
}

export function EkranKlavyesiDugmesi({ uyar }: EkranKlavyesiDugmesiOzellikleri) {
  const [ipucu, setIpucu] = useState(t('Satis.EkranKlavyesiIpucu'))
  return (
    <EylemDugmesi
      simge="KeyboardOutline"
      metin={t('Satis.EkranKlavyesi')}
      style={{ minWidth: 120 }}
      tabIndex={-1}
      title={ipucu}
      aria-label={t('Satis.EkranKlavyesi')}
      onMouseDown={(e) => e.preventDefault()}
      onClick={async () => {
        const neden = await ekranKlavyesiAc()
        if (neden === null) return
        if (uyar) uyar(neden)
        else setIpucu(neden)
      }}
    />
  )
}

export default EkranKlavyesiDugmesi
