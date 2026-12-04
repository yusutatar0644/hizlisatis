/**
 * KASANIN SATILABİLİR SERİ LİSTESİ — tel katmanı (seri-lot servis standardı).
 *
 * `stok.SeriServisi/SatilabilirListele`: çağıranın mağazasının kendi stok
 * yerinde STOKTA olan seriler. Süzgeç ürün UID'si ya da TAM seri numarasıdır
 * (biri zorunlu); en çok 500 kayıt döner. Maliyet ve cari taşımaz; mağaza
 * doğrulanmış bağlamdan gelir (G21), istemci mağaza göndermez.
 *
 * SATIŞ YOLUNDADIR (G33 istisnası, M12): seri listesi sepete giren satırın
 * kendisidir, sorgu önbelleğine konmaz — stok her okutmada tazedir. Kayıt
 * bekçisi satışta seriyi yeniden denetler; bu liste yalnız seçimi kolaylaştırır.
 */
import { rpcIstemci } from './connect'
import { SeriServisi } from '../rpc/ticari/v1/stok/seri_pb'

/** Sunucunun en çok döndürdüğü kayıt (daha fazlası varsa arama/okutma gerekir). */
export const SATILABILIR_SERI_TAVANI = 500

/** Satılabilir seri — Türkçe görünüm modeli (G34). */
export interface SatilabilirSeri {
  seriNo: string
  urunUid: string
  urunKodu: string
  urunAdi: string
}

/**
 * Satılabilir serileri okur. `urunUid` ürünün bütün satılabilir serilerini,
 * `seriNo` tam eşleşen seriyi (birden çok üründe aynı seri olabilir) getirir.
 */
export async function satilabilirSeriler(suzgec: { urunUid?: string; seriNo?: string }): Promise<SatilabilirSeri[]> {
  const y = await rpcIstemci(SeriServisi).satilabilirListele({
    productUid: suzgec.urunUid ?? '',
    serialNo: (suzgec.seriNo ?? '').trim(),
  })
  return y.items.map((s) => ({ seriNo: s.serialNo, urunUid: s.productUid, urunKodu: s.productCode, urunAdi: s.productName }))
}
