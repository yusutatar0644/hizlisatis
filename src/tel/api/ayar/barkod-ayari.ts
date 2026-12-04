// Barkod biçimi ve sayacı — sayaçtan üretilen ürün barkodunun ayarı (urun.BarkodServisi/BicimGetir,
// BicimGuncelle). Biçim: 0 EAN-13 · 1 EAN-8 · 2 serbest; sıfır geçerli bir seçimdir (G32). Sayaç SIRADAKİ
// numaradır (kontrol rakamsız); sunucu sayacın biçime sığdığını denetler; sayacı yalnız sistem yöneticisi değiştirir.
import { rpcIstemci } from '../connect'
import { BarcodeFormat, BarkodServisi } from '../../rpc/ticari/v1/urun/barkod_pb'

export type BarkodBicimi = 0 | 1 | 2

export interface BarkodAyari {
  bicim: BarkodBicimi
  /** Sıradaki numara; 12 haneye kadar olduğu için `number` güvenlidir. */
  sayac: number
  /** Sıradaki numaranın üreteceği barkod; sayaç biçime sığmıyorsa boş. */
  siradakiBarkod: string
}

export const barkodAyariQk = { kok: ['ayar', 'barkod'] as const }

const TEL_BICIMI: Record<BarkodBicimi, BarcodeFormat> = {
  0: BarcodeFormat.EAN13,
  1: BarcodeFormat.EAN8,
  2: BarcodeFormat.FREE,
}

function esle(y: { format: BarcodeFormat; barcodeCounter: bigint; nextBarcode: string }): BarkodAyari {
  return {
    bicim: (y.format === BarcodeFormat.EAN8 ? 1 : y.format === BarcodeFormat.FREE ? 2 : 0) as BarkodBicimi,
    sayac: Number(y.barcodeCounter),
    siradakiBarkod: y.nextBarcode,
  }
}

export async function barkodAyariOku(): Promise<BarkodAyari> {
  return esle(await rpcIstemci(BarkodServisi).bicimGetir({}))
}

/** Biçimi ve verilmişse sıradaki numarayı birlikte yazar. */
export async function barkodAyariYaz(bicim: BarkodBicimi, sayac?: number): Promise<BarkodAyari> {
  return esle(
    await rpcIstemci(BarkodServisi).bicimGuncelle({
      format: TEL_BICIMI[bicim],
      barcodeCounter: sayac == null ? undefined : BigInt(sayac),
    }),
  )
}
