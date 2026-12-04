// BAĞLAM FİYATI — açık fiyat listesi ya da müşteri bağlamında hızlı tuşların ve Ürün Ara/Fiyat Gör
// listesinin miktar=1 fiyatı (Hızlı Satış `KasaEtiketFiyati`, çevrimiçi kolu). Fiyatı sunucunun sepet
// fiyat çözücüsü verir (G2, G10); burada yalnız tek toplu istek kurulur ve yanıt ürün başına okunur.
// Standart fiyat + müşterisiz bağlamda kartın kasa fiyatı yeterlidir, bu yol çağrılmaz.
import type { Para } from '@/govde/ortak/para'
import { fiyatTeklifiOku, teklifSatiri, type FiyatSorgusu } from '@/govde/satis'

export interface FiyatBaglami {
  readonly listeUid: string
  readonly cariUid: string
}

/** Ürünlerin bağlamdaki birim fiyatı; çözülemeyen ürün null (liste yüzeyi fiyat göstermez — G10). */
export async function baglamFiyatlari(sorgu: FiyatSorgusu, baglam: FiyatBaglami, urunUidler: readonly string[]): Promise<ReadonlyMap<string, Para | null>> {
  const tekil = [...new Set(urunUidler.filter((u) => u.length > 0))]
  const sonuc = new Map<string, Para | null>()
  if (tekil.length === 0) return sonuc
  const y = await sorgu({
    basketKey: '',
    revision: 0n,
    priceListUid: baglam.listeUid,
    partnerUid: baglam.cariUid,
    lines: tekil.map((u) => ({ key: u, productUid: u, quantity: '1' })),
  })
  const teklif = fiyatTeklifiOku(y)
  for (const u of tekil) sonuc.set(u, teklifSatiri(teklif, u)?.fiyat ?? null)
  return sonuc
}
