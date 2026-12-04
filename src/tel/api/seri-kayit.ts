/**
 * Seri kaydı durum sorgusu — Connect teli (ticari.v1.StokServisi/SeriListele).
 *
 * Belge formlarında seri okutulunca serinin bugünkü durumu sorulur
 * (seri-lot servis standardı): girişte stokta olan seri uyarı verir, daha
 * önce satılmış/çıkmış seri yeniden alış onayı ister, çıkışta stokta
 * olmayan seri uyarı verir. Sorgu YALNIZ uyarıdır; karar sunucunun kayıt
 * bekçisindedir. Okuma `stock.read` izni ister ve çağıranın mağazasıyla
 * sınırlıdır; maliyet alanı burada taşınmaz.
 */
import { rpcIstemci } from './connect'
import { SeriServisi } from '../rpc/ticari/v1/stok/seri_pb'

/** Seri kaydı durumu — sunucunun seri durum kataloğuyla birebir. */
export const SERI_DURUM = {
  stokta: 1,
  satildi: 2,
  rezerve: 3,
  serviste: 4,
  hurda: 5,
  transferde: 6,
  kayip: 7,
  cikti: 8,
  arizali: 9,
} as const

/** Seri kaydının durum görünümü (G34). */
export interface SeriKaydiDurumu {
  seriNo: string
  durum: number
  durumAdi: string
  /** null = seri hiçbir stok yerine bağlı değil. */
  stokYeriUid: string | null
  stokYeriAdi: string
}

/**
 * Ürünün TAM eşleşen seri kaydı; null = bu mağazada kaydı yok. Sunucu
 * araması "içinde geçen"dir, tam eşleşme burada seçilir.
 */
export async function seriKaydiBul(urunUid: string, seriNo: string): Promise<SeriKaydiDurumu | null> {
  const kod = seriNo.trim()
  if (!urunUid || !kod) return null
  const y = await rpcIstemci(SeriServisi).listele({ productUid: urunUid, search: kod, pageSize: 50 })
  const r = y.records.find((x) => x.serialNo.trim() === kod)
  if (!r) return null
  return {
    seriNo: r.serialNo,
    durum: r.status,
    durumAdi: r.statusName,
    stokYeriUid: r.stockStoreUid || null,
    stokYeriAdi: r.stockStoreName,
  }
}
