// Yazdırma hizmetinin varsayılan bağlaması: köprü + yerel depo + sunucu şablonları.
// Kabuk ve satış ekranı `yazdirma` ile bu dosyadan
// kullanır; testler `yazdirmaHizmeti(...)`'ni sahte köprüyle kurar.
import { listFisSablonlari } from '@/tel/api/evrak-sablon'
import { faturaFisiHazirla } from '../fis/fis-kaynagi'
import { depodanAyarKaynagi } from './ayarlar'
import { yazdirmaHizmeti, type YazdirmaHizmeti } from './hizmet'
import { sablonKaynagi } from './sablon'

export * from './ayarlar'
export * from './baski'
export * from './hizmet'
export * from './profil'
export * from './sablon'
export * from './test-ciktisi'
export { escposMetinKodla, cp857Kodla } from './escpos-metin'

let hizmet: YazdirmaHizmeti | null = null
let sablonlar: ReturnType<typeof sablonKaynagi> | null = null

/** Uygulamanın tek yazdırma hizmeti (köprü ilk kullanımda bağlanır). */
export function yazdirma(): YazdirmaHizmeti {
  sablonlar ??= sablonKaynagi((aile) => listFisSablonlari(aile))
  hizmet ??= yazdirmaHizmeti({
    yazici: window.hizlipos.yazici,
    seri: window.hizlipos.seri,
    ayarlar: depodanAyarKaynagi(window.hizlipos.depo),
    sablonlar,
  })
  return hizmet
}

/** Fiş şablonu kaydedilince satış baskısının şablon önbelleğini boşaltır. */
export function fisSablonlariniTazele(): void {
  sablonlar?.temizle()
}

/** Kayıtlı bir faturanın fişini yeniden basar ("fişi yeniden bas"); tür iade/satış faturadan türer. */
export async function fisiYenidenBas(uid: string, kasiyerAd: string, magazaUid?: string) {
  const h = await faturaFisiHazirla(uid, kasiyerAd, magazaUid)
  return yazdirma().fisCiktisiBas(h.satirlar, h.genislikMm, 'Fiş ' + h.belgeNo)
}

export * from './profil-form'
