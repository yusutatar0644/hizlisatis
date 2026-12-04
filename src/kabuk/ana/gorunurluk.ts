// Menü ve kısayol görünürlüğünün oturumdan türeyen girdisi (G67/G69): rol ve
// açık firma modülleri. Süzgeç görünürlüktür; kapı Core'dadır.
import { FIRMA_MODULU } from '@/govde/yetki/firma-modulu'
import type { OturumDurumu } from '@/kabuk/oturum/baglam'
import type { GorunurlukDurumu } from '@/kabuk/komutlar'

export function gorunurlukDurumu(o: Pick<OturumDurumu, 'kullanici' | 'modulAcik'> | null): GorunurlukDurumu {
  if (!o) return { rol: null, dovizAcik: false, promosyonAcik: false }
  return {
    rol: o.kullanici.rolTipi,
    dovizAcik: o.modulAcik(FIRMA_MODULU.Doviz),
    promosyonAcik: o.modulAcik(FIRMA_MODULU.Promosyon),
  }
}
