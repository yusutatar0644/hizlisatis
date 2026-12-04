// Sunucu ayar demetleri — yonetim.GenelAyarServisi (Demet* firma, Magaza* mağaza).
// Yazımlar harmanlayarak yapılır: demet taze okunur, yalnız çağıranın anahtarları
// değişir (Y4). Bağlayıcı kural `@/govde/ayar/demet`'tedir.
import { rpcIstemci } from '../connect'
import { GenelAyarServisi } from '../../rpc/ticari/v1/yonetim/genel_ayar_pb'
import { demetHarmanla, type DemetKok } from '@/govde/ayar/demet'

/** Firma demetinin ham JSON'u. */
export async function firmaDemetiOku(): Promise<string> {
  return (await rpcIstemci(GenelAyarServisi).demetGetir({})).dataJson
}

/** Firma demetini yazar; `onceki` taze okunan görüntüdür. */
export async function firmaDemetiYaz(json: string, onceki: string): Promise<void> {
  await rpcIstemci(GenelAyarServisi).demetGuncelle({ dataJson: json, expectedDataJson: onceki })
}

/** Mağaza demetinin ham JSON'u. */
export async function magazaDemetiOku(): Promise<string> {
  return (await rpcIstemci(GenelAyarServisi).magazaGetir({})).dataJson
}

export async function magazaDemetiYaz(json: string): Promise<void> {
  await rpcIstemci(GenelAyarServisi).magazaGuncelle({ dataJson: json })
}

/** Firma demetini harmanlayarak günceller. */
export function firmaDemetiGuncelle(uygula: (kok: DemetKok) => void): Promise<void> {
  return demetHarmanla(firmaDemetiOku, firmaDemetiYaz, uygula)
}

/** Mağaza demetini harmanlayarak günceller. */
export function magazaDemetiGuncelle(uygula: (kok: DemetKok) => void): Promise<void> {
  return demetHarmanla(magazaDemetiOku, (json) => magazaDemetiYaz(json), uygula)
}
