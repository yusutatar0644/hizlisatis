// KATEGORİLER erişim katmanı — urun.KategoriServisi (Hızlı Satış `SunucuIslemleri` kategori uçları,
// web `lib/api/kategori.ts`). Sayfa görünüm modelini tüketir (G34); girdiyi gövde kurar (Y3).
// Kategori ağacı tektir ve ortak karttır (G13/G23): kapsam 0.
import { rpcIstemci } from '../../connect'
import { KategoriServisi, type Category, type CategoryListItem } from '../../../rpc/ticari/v1/urun/kategori_pb'
import { firmaDemetiOku } from '../../ayar/demet'
import { bul, demetAc, metin, type DemetKok } from '@/govde/ayar/demet'
import { adBicimiKipi, type AdBicimiKipi } from '@/govde/arka-ofis/ortak/ad-bicimi'
import type { KategoriGirdisi, KategoriOgesi } from '@/govde/arka-ofis/kategoriler/kategori'

/** G33: kategori sorgu anahtarları tek kökten; yazım sonrası köke invalidate edilir. */
export const qk = {
  kok: ['ao-kategoriler'] as const,
  liste: () => [...qk.kok, 'liste'] as const,
  adYazimi: () => [...qk.kok, 'ad-yazimi'] as const,
}

/** Tel → görünüm modeli (G34). Boş tam ad yalnız adla gösterilir. */
export function kategoriCoz(k: Category | CategoryListItem): KategoriOgesi {
  return {
    uid: k.uid,
    ustUid: k.parentUid ?? '',
    kapsam: k.scope,
    kod: k.code,
    ad: k.name,
    tamAd: k.fullName ?? '',
    durum: k.status,
    sira: k.sortOrder,
    ozellikSablonuJson: k.attributeTemplateJson,
    parametreSablonuJson: k.parameterTemplateJson,
    eksiStokMuaf: k.allowNegativeStock,
    vitrinAdresi: k.handle ?? '',
    vitrinAciklamasi: k.description ?? '',
    vitrinGorseli: k.imageUrl ?? '',
    metaBaslik: k.metaTitle ?? '',
    metaAciklama: k.metaDescription ?? '',
  }
}

/** Firma ağacının ürün kategorileri (kapsam 0). */
export async function kategoriler(): Promise<KategoriOgesi[]> {
  const y = await rpcIstemci(KategoriServisi).listele({ scope: 0 })
  return y.items.map(kategoriCoz)
}

/**
 * Uid boşsa açar, doluysa günceller (TAM ÜZERİNE YAZMA — girdi formda olmayan alanları mevcut
 * kayıttan taşır). Sunucunun kaydettiği kategoriyi döner.
 */
export async function kategoriKaydet(uid: string, girdi: KategoriGirdisi): Promise<KategoriOgesi> {
  const s = rpcIstemci(KategoriServisi)
  const y = uid ? await s.guncelle({ uid, input: girdi }) : await s.olustur({ input: girdi })
  if (!y.category) throw new Error(uid ? 'Kategori güncellenemedi.' : 'Kategori oluşturulamadı.')
  return kategoriCoz(y.category)
}

/** Alt kategorisi ya da bağlı ürünü olan kategoriyi sunucu reddeder (Türkçe nedenle). */
export async function kategoriSil(uid: string): Promise<void> {
  await rpcIstemci(KategoriServisi).sil({ uid })
}

/** Firma ayarı `urunFormVarsayilan.adBicimi`; okunamazsa "kelime". */
export function adYazimiCoz(demetJson: string): AdBicimiKipi {
  const b = bul(demetAc(demetJson), 'UrunFormVarsayilan')
  return b !== null && typeof b === 'object' && !Array.isArray(b) ? adBicimiKipi(metin(b as DemetKok, 'adBicimi', 'kelime')) : 'kelime'
}

export async function adYazimi(): Promise<AdBicimiKipi> {
  return adYazimiCoz(await firmaDemetiOku())
}
