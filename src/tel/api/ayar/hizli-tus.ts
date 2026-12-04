// Hızlı tuş ayarı — hizlisatis.PaletServisi, HizliTusKategoriServisi ve HizliTusServisi. Palet
// kategori takımıdır (kahvaltı, akşam…); "Genel" paletsiz kategorilerin sanal paletidir (uid boş).
// HizliPOS çevrimiçidir: liste her seferinde sunucudan okunur, her yazım sunucuya gider (Y2).
// Görsel (resim) uçları kapsam dışıdır (Y10); kayıtlı görsel yolu yalnız taşınır.
import { rpcIstemci } from '../connect'
import { PaletServisi } from '../../rpc/ticari/v1/hizlisatis/palet_pb'
import { HizliTusKategoriServisi } from '../../rpc/ticari/v1/hizlisatis/hizli_tus_kategori_pb'
import { HizliTusServisi } from '../../rpc/ticari/v1/hizlisatis/hizli_tus_pb'
import type { KategoriGirdisi, TusGirdisi } from '@/govde/ayar/hizli-tus'

export const hizliTusQk = {
  kok: ['ayar', 'hizli-tus'] as const,
  paletler: () => [...hizliTusQk.kok, 'paletler'] as const,
  varsayilanPalet: () => [...hizliTusQk.kok, 'varsayilan-palet'] as const,
  kategoriler: () => [...hizliTusQk.kok, 'kategoriler'] as const,
  tuslar: () => [...hizliTusQk.kok, 'tuslar'] as const,
}

export interface HizliTusPaleti {
  uid: string
  ad: string
}

export interface HizliTusKategorisi {
  uid: string
  ad: string
  yaziRengi: string
  zeminRengi: string
  yaziBoyu: number
  kalin: boolean
  resim: string
  paletUid: string
  layoutJson: string
}

export interface HizliTusOzeti {
  uid: string
  kategoriUid: string
  urunUid: string
  ad: string
  yaziRengi: string
  zeminRengi: string
  yaziBoyu: number
  kalin: boolean
  resim: string
  detayMetin: string
  detayRengi: string
  detayBoyu: number
  detayKalin: boolean
  sira: number
  /** Bağlı ürün kartının adı; ürün silinmişse boş. */
  urunAdi: string
  /** Kasa kanalı bağlamında çözülmüş fiyat (tel metni); yoksa null. */
  fiyat: string | null
}

export async function hizliTusPaletleri(): Promise<HizliTusPaleti[]> {
  const y = await rpcIstemci(PaletServisi).listele({})
  return y.palettes.map((p) => ({ uid: p.uid, ad: p.name }))
}

export async function hizliTusVarsayilanPaletUid(): Promise<string> {
  return (await rpcIstemci(PaletServisi).varsayilanGetir({})).paletteUid
}

/** uid boş = yeni palet, dolu = yeniden adlandır. */
export async function hizliTusPaletKaydet(uid: string, ad: string): Promise<void> {
  if (uid) await rpcIstemci(PaletServisi).guncelle({ uid, name: ad })
  else await rpcIstemci(PaletServisi).olustur({ name: ad })
}

export async function hizliTusPaletSil(uid: string): Promise<void> {
  await rpcIstemci(PaletServisi).sil({ uid })
}

/** Satış ekranı paleti; boş uid = Genel. */
export async function hizliTusVarsayilanPaletYaz(paletUid: string): Promise<void> {
  await rpcIstemci(PaletServisi).varsayilanGuncelle({ paletteUid: paletUid })
}

export async function hizliTusKategorileri(): Promise<HizliTusKategorisi[]> {
  const y = await rpcIstemci(HizliTusKategoriServisi).listele({})
  return y.categories.map((k) => ({
    uid: k.uid,
    ad: k.name,
    yaziRengi: k.textColor,
    zeminRengi: k.bgColor,
    yaziBoyu: k.fontSize,
    kalin: k.isBold,
    resim: k.imagePath,
    paletUid: k.paletteUid,
    layoutJson: k.layoutJson,
  }))
}

export async function hizliTusKategoriKaydet(uid: string, girdi: KategoriGirdisi): Promise<void> {
  if (uid) await rpcIstemci(HizliTusKategoriServisi).guncelle({ uid, input: girdi })
  else await rpcIstemci(HizliTusKategoriServisi).olustur({ input: girdi })
}

export async function hizliTusKategoriSil(uid: string): Promise<void> {
  await rpcIstemci(HizliTusKategoriServisi).sil({ uid })
}

/** Bütün tuşlar sunucu sırasıyla; kategori süzgeci istemcidedir. */
export async function hizliTuslariOku(): Promise<HizliTusOzeti[]> {
  const y = await rpcIstemci(HizliTusServisi).listele({})
  const tuslar: HizliTusOzeti[] = []
  for (const oge of y.keys) {
    const t = oge.key
    if (!t) continue
    tuslar.push({
      uid: t.uid,
      kategoriUid: t.categoryUid,
      urunUid: t.productUid,
      ad: t.productName,
      yaziRengi: t.textColor,
      zeminRengi: t.bgColor,
      yaziBoyu: t.fontSize,
      kalin: t.isBold,
      resim: t.imagePath,
      detayMetin: t.detailText,
      detayRengi: t.detailColor,
      detayBoyu: t.detailSize,
      detayKalin: t.detailBold,
      sira: t.sortOrder,
      urunAdi: t.product?.name ?? '',
      fiyat: t.product?.posPrice ? t.product.posPrice : null,
    })
  }
  return tuslar
}

/** uid boş = kategoriye ürün ata, dolu = tuşun görünen ad ve stilini değiştir. */
export async function hizliTusKaydet(uid: string, girdi: TusGirdisi): Promise<void> {
  if (uid) await rpcIstemci(HizliTusServisi).guncelle({ uid, input: girdi })
  else await rpcIstemci(HizliTusServisi).olustur({ input: girdi })
}

export async function hizliTusSil(uid: string): Promise<void> {
  await rpcIstemci(HizliTusServisi).sil({ uid })
}

/** Kategorinin tuşlarını verilen UID sırasına göre tek işlemde yeniden sıralar. */
export async function hizliTusSirala(kategoriUid: string, uidler: readonly string[]): Promise<void> {
  await rpcIstemci(HizliTusServisi).sirala({ categoryUid: kategoriUid, uids: [...uidler] })
}
