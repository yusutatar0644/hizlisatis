import { Para } from '@/govde/ortak/para'
import { listeIskontosuOku, type ListeIskontosuOnerisi } from './fiyat-coz'
import { timestampDate } from '@bufbuild/protobuf/wkt'

import { isRpcBulunamadi, rpcIstemci } from './connect'
import { numarali, tumSayfalar } from './sayfalama'
import { ListeFiyatiServisi } from '../rpc/ticari/v1/satispolitikalari/liste_fiyati_pb'
import { FiyatCozucuServisi } from '../rpc/ticari/v1/satispolitikalari/fiyat_cozucu_pb'
import { TemelFiyatServisi } from '../rpc/ticari/v1/satispolitikalari/temel_fiyat_pb'
import { BarkodServisi } from '../rpc/ticari/v1/urun/barkod_pb'
import { GorselServisi } from '../rpc/ticari/v1/urun/gorsel_pb'
import { KatalogServisi } from '../rpc/ticari/v1/urun/katalog_pb'
import { SetServisi } from '../rpc/ticari/v1/urun/set_pb'
import { SipariseUretimServisi } from '../rpc/ticari/v1/urun/siparise_uretim_pb'
import { UrunServisi } from '../rpc/ticari/v1/urun/urun_pb'
import { VaryantServisi, type Variant, type VariantListItem } from '../rpc/ticari/v1/urun/varyant_pb'
import { ProductKind, type Product, type ProductListItem } from '../rpc/ticari/v1/urun/ortak_urun_pb'

/**
 * Ürün kartı ve katalog okuması — Connect teli. Kart yazımı ve tekil okuma
 * ticari.v1.urun.UrunServisi'ndedir (basit ürün ve varyant atası); bütün kart
 * türlerinde ortak okuma (listeleme, arama, barkodla bulma) yazmayan
 * ticari.v1.urun.KatalogServisi'ndedir. Kategori seçimi zorunludur; kategori
 * nitelik şablonu backend'de de doğrulanır.
 *
 * KART FİYATI GERÇEK KOLONLARDADIR (Tuğla 1): alış/satış sayısı ve ifadesi,
 * KDV rejimi, ana barkod ve medikal tipi tel'de kendi alanlarını taşır —
 * contents_json artık yalnız serbest niteliklerin yeridir.
 */

export interface UrunItem {
  uid: string
  /** Kart tipi: 0 Simple · 3 VaryantAta · 5 Set (G48) · 6 MTO (G49). */
  cardType: number
  code: string
  name: string
  categoryUid: string
  description: string
  /** Vitrin adresi ('' = yok → vitrin uid'e düşer). */
  handle: string
  /** Vitrin SEO meta'sı ('' = yok). */
  metaTitle: string
  metaDescription: string
  status: boolean
  unit: string
  curCode: number
  vatDepartmentUid: string
  vatRate: number
  /**
   * === Temel fiyat (Tuğla 1) === Her fiyat SAYI + İFADE'dir. Sayı HER ZAMAN
   * doludur ve parasaldır (opak `Para`, G5 — istemci aritmetik yapmaz, gösterir).
   * İfade doluysa sayı onun SUNUCUDA hesaplanmış değeridir: okuyan sayıyı
   * okur, formül çözmez (G2/G16). İfade '' = ifade yok, sayı sabittir.
   * Semboller: a=b alış · s satış · p=k atanın aynı fiyatı (yalnız varyantta).
   */
  alisFiyat: Para
  alisIfade: string
  satisFiyat: Para
  satisIfade: string
  /** Kartın KDV rejimi (K10): fiyat sayıları KDV dahil mi hariç mi. */
  kdvDahil: boolean
  /**
   * KASA FİYATI: POS kanalı bağlamında SUNUCUNUN çözdüğü, KDV DAHİL TL fiyat.
   *
   * `satisFiyat`tan farklıdır — kart KDV hariç işaretliyse ya da POS kanalının
   * kendi listesi/formülü varsa sayı değişir. Kasa bunu gösterir ve kendisi
   * dönüşüm YAPMAZ (G5): istemcide `fiyat * 1.20` yazmak, kayan noktada
   * ekrandaki sayıyı fişe giren sayıdan kuruş ayırırdı. null = çözülemedi;
   * o hâlde kart fiyatına düşülür.
   */
  posFiyat: Para | null
  /** `posFiyat` ile aynı POS bağlamının liste iskonto önerisi (G31 istisnası); null = yok. */
  posListeIskontosu?: ListeIskontosuOnerisi | null
  /** Kartın ANA barkodu ('' = barkodsuz); birim/yardımcı barkodlar ayrı uçtadır. */
  barkod: string
  /** Parti-lot üründe İTS/ÜTS ayrımı ('' = yok) — eski contents_json 'MedikalTip'. */
  medikal: string
  /** Takip tipi: 0 normal / 1 seri no'lu / 2 parti-lot. Seri ürünler sayımda checklist ile sayılır. */
  trackMethod: number
  /** Terazi ürünü — barkod üretiminde ayrı sayaç (scale_barcode_counter) sürer. */
  isScale: boolean
  /** Negatif stok bekçisinden ÜRÜN muafiyeti: stok yetmese de çıkış yazılabilir. */
  isGoNegative: boolean
  mfrCode: string
  productionLocation: string
  brandName: string
  modelName: string
  /** Ana kart görseli (vitrin listesi ve kanal aynası bunu okur). */
  mainImageUrl: string
  attributesJson: string
  /** Kategori parametre EZMELERİ — yalnız ezilen anahtarlar ('' = tümü miras); bkz. @/lib/kategori-parametreleri. */
  parametersJson: string
  /** Firma geneli grup değerleri ({key: değer}); şablon setting.data → urunGrupSablonu. */
  groupsJson: string
  contentsJson: string
  /** MTO (G49): termin (gün) — vitrin "X günde hazırlanır". Diğer tiplerde 0. */
  productionLeadDays: number
  /** Mağaza garantisi (ay); seri takipli ürün satılınca seri kaydının garanti bitişi türer. 0 = tanımsız. */
  warrantyMonths: number
  /** Kritik stok eşiği; '0' = eşik YOK ("sıfır olsun" değil). */
  minStock: string
  /** MTO (G49): sipariş satırı "fiyat onayı bekliyor" doğar. */
  priceApprovalRequired: boolean
  /**
   * Üye olunan koleksiyonlar. Backend update'i listeyi FARK yazar (çıkan silinir,
   * giren sona eklenir) ama GÖNDERİLMEYEN liste boş sayılır — form kaydında
   * mevcut üyelikleri kaybetmemek için hep gönderilmeli (mainImageUrl gibi).
   */
  collectionUids: string[]
  /** Kartın açıldığı an (ISO; '' = sunucu vermedi). */
  createdAt: string
  /** Son düzeltme anı (ISO; '' = hiç düzeltilmedi). */
  updatedAt: string
}

/** Create/update girişi — ürün kartı formunun alanları. */
export interface UrunInput {
  categoryUid: string
  code: string
  name: string
  description?: string
  /**
   * Vitrin adresi; sunucu kanonikleştirir ve katalogda tekil tutar. Güncelleme
   * TAM ÜZERİNE YAZAR (gönderilmezse NULL) — form hep göndermeli.
   */
  handle?: string
  /** Vitrin SEO meta'sı; boş = NULL. Güncelleme tam üzerine yazar. */
  metaTitle?: string
  metaDescription?: string
  status: boolean
  unit?: string
  curCode: number
  vatDepartmentUid?: string
  vatRate?: number
  /**
   * Temel fiyat (Tuğla 1). Sayılar parasaldır → string (G5); gönderilmezse '0'
   * yazılır ("fiyatsız kart" diye bir kavram yoktur, satış 0 geçerlidir).
   * İfade dolu gönderilirse SAYIYI SUNUCU hesaplar (kullanıcı yazamaz); ifade
   * boş/gönderilmemiş ise fiyat sabittir.
   */
  alisFiyat?: string
  alisIfade?: string
  satisFiyat?: string
  satisIfade?: string
  kdvDahil?: boolean
  barkod?: string
  medikal?: string
  /** 0 normal / 1 seri / 2 parti-lot. GÖNDERİLMEZSE backend 0'a düşürür — form her zaman göndermeli. */
  trackMethod?: number
  isScale?: boolean
  /** Negatif stok bekçisinden ürün muafiyeti. GÖNDERİLMEZSE backend false yazar — form her zaman göndermeli. */
  isGoNegative?: boolean
  mfrCode?: string
  productionLocation?: string
  brandName?: string
  modelName?: string
  /**
   * Ana kart görseli. Backend update'i bu alanı her zaman YAZAR (gönderilmezse
   * NULL basar) — form kaydında mevcut değeri kaybetmemek için hep gönderilmeli.
   */
  mainImageUrl?: string
  attributesJson?: string
  /** Kategori parametre ezmeleri (parametreEzmeleriYaz çıktısı); '' = tümü miras. */
  parametersJson?: string
  /**
   * Firma geneli grup değerleri. Backend update'i bu alanı her zaman YAZAR
   * (gönderilmezse NULL basar) — form kaydında hep gönderilmeli (mainImageUrl gibi).
   */
  groupsJson?: string
  contentsJson?: string
  collectionUids?: string[]
  /** MTO alanları (G49) — yalnız MTO uçları yazar, diğer ailelerde yok sayılır. */
  productionLeadDays?: number
  warrantyMonths?: number
  /** Kritik stok eşiği; boş ya da '0' = eşik yok. */
  minStock?: string
  priceApprovalRequired?: boolean
}

/**
 * Katalog süzgecinin kart türü — görünüm adı. Tel karşılığı `ProductKind`
 * enumudur; eşleme yalnız bu katmanda yapılır (G34), sayfa enum görmez.
 */
export type UrunKartTuru = 'basit' | 'hizmet' | 'masraf' | 'varyantAtasi' | 'varyant' | 'set' | 'mto'

const KART_TURU_TEL: Record<UrunKartTuru, ProductKind> = {
  basit: ProductKind.SIMPLE,
  hizmet: ProductKind.SERVICE,
  masraf: ProductKind.EXPENSE,
  varyantAtasi: ProductKind.VARIANT_PARENT,
  varyant: ProductKind.VARIANT,
  set: ProductKind.BUNDLE,
  mto: ProductKind.MADE_TO_ORDER,
}

/** Görünüm türlerini katalog teline çevirir; boş liste = görünür bütün türler. */
export function kartTurleriTele(turler: readonly UrunKartTuru[]): ProductKind[] {
  return [...new Set(turler.map((t) => KART_TURU_TEL[t]))]
}

/** Proto Product → UrunItem (Connect teli; int64'ler bigint gelir → number). */
function fromRpc(p: Product | ProductListItem): UrunItem {
  const d = p as Partial<Product>
  return {
    uid: p.uid,
    cardType: p.cardType,
    code: p.code,
    name: p.name,
    categoryUid: p.category?.uid ?? '',
    description: d.description ?? '',
    handle: d.handle ?? '',
    metaTitle: d.metaTitle ?? '',
    metaDescription: d.metaDescription ?? '',
    status: p.status,
    unit: p.unit ?? '',
    curCode: p.curCode,
    vatDepartmentUid: p.vatDepartmentUid ?? '',
    vatRate: p.vatRate ?? 0,
    // Fiyat sayıları optional gelir ama sunucuda hep doludur; yokluk '0'dır.
    alisFiyat: Para.oku(p.purchasePrice),
    alisIfade: d.purchaseFormula ?? '',
    satisFiyat: Para.oku(p.salePrice),
    satisIfade: d.saleFormula ?? '',
    kdvDahil: p.priceVatIncluded,
    posFiyat: p.posPrice ? Para.oku(p.posPrice) : null,
    posListeIskontosu: p.posPrice ? listeIskontosuOku({ listDiscountPercent: p.listDiscountPercent, listDiscountListUid: p.listDiscountListUid, listDiscountRowUid: p.listDiscountRowUid }) : null,
    barkod: p.barcode ?? '',
    medikal: d.medical ?? '',
    trackMethod: p.trackMethod,
    isScale: p.isScale,
    isGoNegative: p.isGoNegative === 1,
    mfrCode: p.mfrCode ?? '',
    productionLocation: d.productionLocation ?? '',
    brandName: p.brandName ?? '',
    modelName: p.modelName ?? '',
    mainImageUrl: p.mainImageUrl ?? '',
    attributesJson: d.attributesJson ?? '',
    parametersJson: d.parametersJson ?? '',
    groupsJson: d.groupsJson ?? '',
    contentsJson: d.contentsJson ?? '',
    productionLeadDays: p.productionLeadDays,
    warrantyMonths: d.warrantyMonths ?? 0,
    minStock: p.minStock || '0',
    priceApprovalRequired: p.priceApprovalRequired,
    collectionUids: [...(d.collectionUids ?? [])],
    createdAt: d.createdAt ? timestampDate(d.createdAt).toISOString() : '',
    updatedAt: d.updatedAt ? timestampDate(d.updatedAt).toISOString() : '',
  }
}

// Gömülü ürün kartı taşıyan tel mesajları (ör. PosServisi hızlı tuşları) AYNI
// eşleyiciyi kullanır — iki kopya tutulursa alan kümesi zamanla ayrışır.
export const urunFromRpc = fromRpc

/**
 * Sayfalı + sunucu aramalı ürün kartı listesi (UrunServisi/Listele: basit ürün
 * ve varyant atası; yalın kutu araması). Bütün kart türleri ve alaka sırası
 * isteyen ekran listUrunAraSayfali kullanır.
 */
export async function listUrunlerSayfali(f: {
  arama: string
  durum: number
  sayfa: number
  sayfaBoyu: number
}): Promise<{ satirlar: UrunItem[]; toplam: number }> {
  const istek = { pageSize: f.sayfaBoyu, query: f.arama, status: f.durum }
  const yanit = await numarali(`urun-liste|${JSON.stringify(istek)}`, f.sayfa,
    (pageToken) => rpcIstemci(UrunServisi).listele({ ...istek, pageToken }), (r) => r.nextPageToken)
  return { satirlar: yanit.items.map(fromRpc), toplam: Number(yanit.totalCount) }
}

/**
 * Sayfalı sunucu araması — KatalogServisi/Ara: trigram + tam-metin, alaka
 * sıralı, kategori/nitelik/grup süzgeçli. durum: 0 yalnız aktif (tarihsel) ·
 * 2 pasif · 3 hepsi (Ara'nın sözleşmesi Listele'den farklıdır — proto yorumu).
 */
export async function listUrunAraSayfali(f: {
  arama: string
  durum?: number
  kategoriUid?: string
  gruplar?: string
  /** Doluysa aranacak kart türleri; boş = görünür bütün türler. */
  turler?: readonly UrunKartTuru[]
  sayfa: number
  sayfaBoyu: number
}): Promise<{ satirlar: UrunItem[]; toplam: number }> {
  const istek = {
    query: f.arama,
    categoryUid: f.kategoriUid ?? '',
    groups: f.gruplar ?? '',
    kinds: kartTurleriTele(f.turler ?? []),
    pageSize: f.sayfaBoyu, status: f.durum ?? 0,
  }
  const yanit = await numarali(`urun-ara|${JSON.stringify(istek)}`, f.sayfa,
    (pageToken) => rpcIstemci(KatalogServisi).ara({ ...istek, pageToken }), (r) => r.nextPageToken)
  return { satirlar: yanit.items.map(fromRpc), toplam: Number(yanit.totalCount) }
}

/**
 * Mobil POS kataloğunun ürün ailesi: basit ürün ve varyant. Varyant atası
 * satılamaz (G15), inmez; set ve siparişe üretim kendi uçlarından iner.
 * Hızlı Satış Programı'nın katalog eşitlemesiyle aynı küme (G59).
 */
export const POS_KATALOG_KART_TURLERI: readonly UrunKartTuru[] = ['basit', 'varyant']

/** Tüm satılabilir ürün kartları (mağazanın POS kanalı fiyatıyla). */
export async function listUrunler(): Promise<UrunItem[]> {
  return listUrunlerKanal('')
}

/**
 * Ürün kartları, kasa fiyatı (posFiyat) BU kanalın bağlamında çözülmüş —
 * mobil saha satışı kendi kanalını seçer; fiyatı yine sunucu çözer, istemci
 * yalnız hangi kanal olduğunu söyler. Boş kanal = mağazanın POS kanalı.
 * listUrunler'den AYRI addır: `queryFn: listUrunler` kalıbı bağlam nesnesini
 * parametre sanmasın.
 */
export async function listUrunlerKanal(kanalUid: string): Promise<UrunItem[]> {
  // Sayfa döngüsü: tek çağrı 1000 ürün kelepçesine takılıyordu (POS katalog
  // ve çevrimdışı önbellek 1000'de kesiliyordu — canlı hata).
  return tumSayfalar(async (belirtec, n) => {
    const yanit = await rpcIstemci(KatalogServisi).listele({ pageToken: belirtec, pageSize: n, channelUid: kanalUid, kinds: kartTurleriTele(POS_KATALOG_KART_TURLERI) })
    return { satirlar: yanit.items.map(fromRpc), sonrakiBelirtec: yanit.nextPageToken }
  })
}

/** Tek ürün — Connect teli (UrunServisi.Getir). Bulunamayan kayıt null döner. */
export async function getUrun(uid: string): Promise<UrunItem | null> {
  try {
    const yanit = await rpcIstemci(UrunServisi).getir({ uid })
    return yanit.product ? fromRpc(yanit.product) : null
  } catch (e) {
    if (isRpcBulunamadi(e)) return null
    throw e
  }
}

/** Barkodla bulunan ürün + eşleşen barkodun birim bilgisi. */
export interface BarkodSonucu {
  urun: UrunItem
  /** Eşleşme BİRİM barkodundaysa birim adı (Koli); ana/yardımcıda boş. */
  birim: string
  /** Taban birime çarpan — ana/yardımcı barkodda "1". Parasal değil ama string. */
  carpan: string
  /** "main" | "unit" | "aux" */
  eslesen: string
}

/**
 * Barkodla ürün çözer — Connect teli (KatalogServisi/BarkodlaBul). Ana, birim
 * ve yardımcı barkodlarda, yalnız satılabilir kartlarda arar: basit ürün,
 * varyant, set ve siparişe üretim. Varyant atası, hizmet ve masraf barkodla
 * bulunmaz.
 *
 * Bulunamazsa null döner (hata değil): okutulan barkodun kartı olmaması POS'ta
 * olağan durumdur, kullanıcıya mesajı çağıran verir.
 */
export async function urunBarkodlaBul(barkod: string): Promise<BarkodSonucu | null> {
  try {
    const yanit = await rpcIstemci(KatalogServisi).barkodlaBul({ barcode: barkod })
    if (!yanit.product) return null
    return {
      urun: fromRpc(yanit.product),
      birim: yanit.unit,
      carpan: yanit.multiply,
      eslesen: yanit.matched,
    }
  } catch (e) {
    if (isRpcBulunamadi(e)) return null
    throw e
  }
}

/** Form girdisini tel girdisine (ProductCardInput) çevirir. optional alanlarda
 *  undefined = yokluk; jsonb alanlarında BOŞ STRING = verilmedi (sunucu null'a
 *  indirger). id listeleri int64 → BigInt. */
function toVars(input: UrunInput) {
  return {
    categoryUid: input.categoryUid,
    code: input.code.trim(),
    name: input.name.trim(),
    description: input.description?.trim() || undefined,
    handle: input.handle?.trim() || undefined,
    metaTitle: input.metaTitle?.trim() || undefined,
    metaDescription: input.metaDescription?.trim() || undefined,
    status: input.status,
    unit: input.unit || undefined,
    curCode: input.curCode,
    vatDepartmentUid: input.vatDepartmentUid || undefined,
    vatRate: input.vatRate,
    // Temel fiyat (Tuğla 1): alan GÖNDERİLMEZSE sunucu o fiyata DOKUNMAZ.
    // Bu yüzden yokluk '0'a çevrilmez — çevrilse, fiyata dokunmayan bir ekran
    // (ör. kasadaki salt-okunur kart formu) kaydettiğinde fiyat sıfırlanırdı.
    // Boş string ise "sıfırla" demektir ve öyle gider; undefined "dokunma"dır.
    purchasePrice: input.alisFiyat === undefined ? undefined : input.alisFiyat.trim(),
    purchaseFormula: input.alisIfade === undefined ? undefined : input.alisIfade.trim(),
    salePrice: input.satisFiyat === undefined ? undefined : input.satisFiyat.trim(),
    saleFormula: input.satisIfade === undefined ? undefined : input.satisIfade.trim(),
    priceVatIncluded: input.kdvDahil ?? true,
    barcode: input.barkod?.trim() || undefined,
    medical: input.medikal?.trim() || undefined,
    trackMethod: input.trackMethod ?? 0,
    isScale: input.isScale ?? false,
    isGoNegative: input.isGoNegative ? 1 : 0,
    mfrCode: input.mfrCode?.trim() || undefined,
    productionLocation: input.productionLocation?.trim() || undefined,
    brandName: input.brandName?.trim() || undefined,
    modelName: input.modelName?.trim() || undefined,
    // Backend her update'te bu alanı yazar (gönderilmezse NULL basar) —
    // mevcut görseli kaybetmemek için '' bile olsa HER ZAMAN gönderilir.
    mainImageUrl: input.mainImageUrl?.trim() ?? '',
    attributesJson: input.attributesJson || '',
    parametersJson: input.parametersJson || '',
    // groupsJson da mainImageUrl kuralına tabidir: update her zaman yazar.
    groupsJson: input.groupsJson || '',
    contentsJson: input.contentsJson || '',
    collectionUids: input.collectionUids ?? [],
    productionLeadDays: input.productionLeadDays ?? 0,
    warrantyMonths: input.warrantyMonths ?? 0,
    minStock: input.minStock ?? '0',
    priceApprovalRequired: input.priceApprovalRequired ?? false,
  }
}

/** Ürün kartı oluşturur — Connect teli (UrunServisi/Olustur). */
export async function createUrun(input: UrunInput): Promise<UrunItem> {
  const yanit = await rpcIstemci(UrunServisi).olustur({ input: toVars(input) })
  if (!yanit.product) throw new Error('Ürün oluşturulamadı.')
  return fromRpc(yanit.product)
}

/** Ürün kartını günceller — Connect teli (UrunServisi/Guncelle). */
export async function updateUrun(uid: string, input: UrunInput): Promise<UrunItem> {
  const yanit = await rpcIstemci(UrunServisi).guncelle({ uid, input: toVars(input) })
  if (!yanit.product) throw new Error('Ürün güncellenemedi.')
  return fromRpc(yanit.product)
}

/** Ürün kartını siler — Connect teli (UrunServisi/Sil). */
export async function deleteUrun(uid: string): Promise<void> {
  await rpcIstemci(UrunServisi).sil({ uid })
}

/**
 * Tenant barkod sayacından yeni barkod üretir (setting.barcode_counter;
 * terazi ürünlerinde scale_barcode_counter). Artış atomiktir ve kalıcıdır —
 * form iptal edilirse numara boşa gider (barkodda boşluk zararsızdır).
 */
/** Sıradaki barkodu üretir; sayaç AYRI tx'te artar (iptalde numara boşa gider). */
export async function barkodUret(scale: boolean): Promise<string> {
  const yanit = await rpcIstemci(BarkodServisi).uret({ scale })
  return yanit.barcode
}

// ---------------------------------------------------------------------------
// Galeri — product_image (Faz 2). Ana kart görseli (mainImageUrl) AYRIDIR:
// vitrin listesi onu okur; galeri, storefront detay sayfasının çoklu görselidir.
// İlk galeri görseli, ana görsel boşsa backend'de onu da doldurur.
// ---------------------------------------------------------------------------

export interface UrunGorsel {
  uid: string
  url: string
  /** /api/upload deposundaki anahtar ('' = elle yapıştırılan harici URL). */
  storageKey: string
  altText: string
  sortOrder: number
}

export async function listUrunGorselleri(productUid: string): Promise<UrunGorsel[]> {
  const yanit = await rpcIstemci(GorselServisi).listele({ productUid })
  return yanit.items.map((g) => ({
    uid: g.uid,
    url: g.url,
    storageKey: g.storageKey,
    altText: g.altText,
    sortOrder: g.sortOrder,
  }))
}

export async function urunGorselEkle(
  productUid: string,
  url: string,
  storageKey = '',
  altText = '',
): Promise<UrunGorsel> {
  const yanit = await rpcIstemci(GorselServisi).olustur({
    productUid,
    url,
    storageKey,
    altText,
  })
  if (!yanit.image) throw new Error('Görsel eklenemedi.')
  const g = yanit.image
  return {
    uid: g.uid,
    url: g.url,
    storageKey: g.storageKey,
    altText: g.altText,
    sortOrder: g.sortOrder,
  }
}

/** Görseli galeriden siler; /api/upload ile yüklendiyse backend depodan da kaldırır. */
export async function urunGorselSil(uid: string): Promise<void> {
  await rpcIstemci(GorselServisi).sil({ uid })
}

/** Verilen dizi 0-tabanlı MUTLAK sıradır — tam liste gönderin (kısmi liste çakışır). */
export async function urunGorselSirala(productUid: string, uids: string[]): Promise<void> {
  await rpcIstemci(GorselServisi).sirala({ productUid, uids })
}

// ---------------------------------------------------------------------------
// Fiyat dökümü — kartın fiyatı + ürünün girdiği TÜM fiyat listesi satırları.
// İki katman vardır: Kart ve Fiyat Listesi (mağaza/kanal katmanları kalktı).
// Çözücünün aksine seçim yapmaz; detay sayfasının Fiyatlar sekmesi için.
// ---------------------------------------------------------------------------

export interface UrunFiyatSatiri {
  /** 0 kart · 1 fiyat listesi. */
  scope: number
  scopeAd: string
  listeAd: string
  /** Satırın fiyat listesi (liste satırı ve liste mirası); kart satırında ''. */
  listeUid: string
  /** Kartın parası — satır parasızdır, fiyat kartın parasında yaşar. */
  curCode: number
  purchasePrice: Para
  salePrice: Para
  /** Üstü çizili fiyat; yalnız sabit liste satırında dolu (null = yok). */
  compareAtPrice: Para | null
  minQuantity: string
  formul: string
  validFrom: string
  validTo: string
}

export async function urunFiyatDokumu(uid: string): Promise<UrunFiyatSatiri[]> {
  const yanit = await rpcIstemci(FiyatCozucuServisi).katmanListele({ productUid: uid })
  return yanit.rows.map((r) => ({
    scope: r.scope,
    scopeAd: r.scopeName,
    listeAd: r.listName,
    listeUid: r.listUid,
    curCode: r.curCode,
    purchasePrice: Para.oku(r.purchasePrice),
    salePrice: Para.oku(r.salePrice),
    compareAtPrice: r.compareAtPrice ? Para.oku(r.compareAtPrice) : null,
    minQuantity: r.minQuantity,
    formul: r.formula,
    validFrom: r.validFromDate,
    validTo: r.validToDate,
  }))
}

/** Kart fiyatı yazımından sonra kartın güncel satış ekseni. */
export interface KartSatisFiyati {
  satisFiyat: Para
  /** Satış ifadesi ('' = sabit fiyat). */
  satisIfade: string
}

/**
 * Kartın SATIŞ fiyatını yazar — kartın temel fiyatının tek yazma adresi
 * TemelFiyatServisi/Guncelle'dir (G73). Alış fiyatına ve kartın öteki
 * alanlarına dokunulmaz. Satış ifadesi kaldırılır: sabit sayı yazımı ifadeden
 * ayrılmaktır (G16). Otomatik koleksiyon ve kanal yayını sunucuda aynı işlemde
 * tazelenir; fiyat izi "temel fiyat" kaynağıyla düşer (G52). `satisFiyat`
 * ondalık metindir (G5). Dönen değer yanıttaki güncel satırdır; yanıt satır
 * taşımazsa null (yazım yine de yapılmıştır — hata sayılmaz).
 */
export async function urunSatisFiyatiYaz(uid: string, satisFiyat: string): Promise<KartSatisFiyati | null> {
  const yanit = await rpcIstemci(TemelFiyatServisi).guncelle({ productUid: uid, salePrice: satisFiyat, saleFormula: '' })
  return yanit.item ? { satisFiyat: Para.oku(yanit.item.salePrice), satisIfade: yanit.item.saleFormula } : null
}

/**
 * Fiyat listesindeki satırı SABİT fiyata çevirir (ListeFiyatiServisi/
 * Guncelle). Satırın anahtarı ürün × liste × kademe × geçerlilik
 * penceresidir; dökümden gelen kademe ve tarihler aynen geri gönderilir ki
 * başka satır doğmasın. Üstü çizili fiyat gönderilmezse silindiği için o da
 * korunur. İskonto önerisi gönderilmez → sunucu dokunmaz. Listede kendi
 * satırı olmayan (miras) ürün için listeye yeni ana satır açılır.
 */
export async function fiyatListesiSatiriYaz(
  productUid: string,
  satir: UrunFiyatSatiri,
  satisFiyat: string,
): Promise<void> {
  const miras = satir.scope === 2
  await rpcIstemci(ListeFiyatiServisi).guncelle({
    listUid: satir.listeUid,
    productUid,
    kind: 'net',
    value: satisFiyat,
    minQuantity: miras ? '0' : satir.minQuantity || '0',
    validFromDate: miras ? '' : satir.validFrom,
    validToDate: miras ? '' : satir.validTo,
    compareAtPrice: !miras && satir.compareAtPrice ? satir.compareAtPrice.metin() : '',
  })
}

// ---------------------------------------------------------------------------
// Varyantlar — eksenler (product_option) + varyant çocuk kartları (parent_id).
// Ana ürün Simple kalır; "varyantlı" oluşu eksen kayıtlarının varlığından türer.
// ---------------------------------------------------------------------------

/** Varyant ekseni: Renk → [Kırmızı, Mavi]. */
export interface VaryantEksen {
  name: string
  values: string[]
}

/**
 * Varyant çocuk kartı. Fiyat ve barkod — ata kartta olduğu gibi — kendi
 * alanlarındadır (Tuğla 1); contentsJson yalnız serbest içerik taşır.
 *
 * Varyantta ifade `p` ("atayı izle") ATANIN aynı fiyatını canlı izler; sayı
 * yazmak = ayrılmak (ifade kalkar, kart kendi fiyatını taşır — G10).
 */
export interface VaryantItem {
  uid: string
  code: string
  name: string
  /** Kombinasyon etiketi: "Kırmızı / M". */
  subCode: string
  status: boolean
  mfrCode: string
  description: string
  mainImageUrl: string
  contentsJson: string
  /**
   * Temel fiyat — sayı opak `Para` (G5); ifade '' = sabit. Alış yalnız
   * product.cost izniyle gelir; `null` = maliyet gizli (gösterilmez,
   * güncellemede gönderilmez).
   */
  alisFiyat: Para | null
  alisIfade: string
  satisFiyat: Para
  satisIfade: string
  /** Çocuğun KENDİ barkodu ('' = barkodsuz). */
  barkod: string
  /** Eksen adı → değer. */
  optionValues: Record<string, string>
}

// Tel'deki alan YOKLUĞU "içerik hiç yazılmamış" demektir; boşa indirgenir.
function varyantTelGorunumu(v: Variant | VariantListItem): VaryantItem {
  let optionValues: Record<string, string> = {}
  if (v.optionValuesJson) {
    try {
      optionValues = JSON.parse(v.optionValuesJson) as Record<string, string>
    } catch {
      /* bozuk JSON — boş bırak */
    }
  }
  return {
    uid: v.uid,
    code: v.code,
    name: v.name,
    subCode: v.subCode,
    status: v.status,
    mfrCode: v.mfrCode ?? '',
    description: v.description ?? '',
    mainImageUrl: v.mainImageUrl ?? '',
    contentsJson: v.contentsJson ?? '',
    alisFiyat: v.purchasePrice === undefined ? null : Para.oku(v.purchasePrice),
    alisIfade: v.purchaseFormula ?? '',
    satisFiyat: Para.oku(v.salePrice),
    satisIfade: v.saleFormula ?? '',
    barkod: v.barcode ?? '',
    optionValues,
  }
}

export async function listVaryantEksenleri(uid: string): Promise<VaryantEksen[]> {
  const yanit = await rpcIstemci(VaryantServisi).eksenListele({ uid })
  return yanit.items.map((o) => ({ name: o.name, values: o.values }))
}

/** Eksenleri baştan yazar (mevcut varyant bağları backend'de korunur). */
export async function saveVaryantEksenleri(uid: string, eksenler: VaryantEksen[]): Promise<VaryantEksen[]> {
  const yanit = await rpcIstemci(VaryantServisi).eksenGuncelle({ uid, options: eksenler })
  return yanit.items.map((o) => ({ name: o.name, values: o.values }))
}

export async function listVaryantlar(uid: string): Promise<VaryantItem[]> {
  const yanit = await rpcIstemci(VaryantServisi).listele({ uid })
  return yanit.items.map(varyantTelGorunumu)
}

/** Eksik kombinasyonları üretir; mevcut varyantlara dokunmaz. Tam listeyi döner. */
export async function generateVaryantlar(uid: string): Promise<VaryantItem[]> {
  const yanit = await rpcIstemci(VaryantServisi).uret({ uid })
  return yanit.items.map(varyantTelGorunumu)
}

/**
 * Varyantı günceller. PATCH: undefined alanlar tel'e hiç çıkmaz (dokunulmaz).
 *
 * Fiyatta ikili sözleşme: `purchaseFormula: 'p'` çocuğu ataya bağlar (sayıyı
 * sunucu yazar), `purchaseFormula: ''` kuralı kaldırıp gönderilen sayıyı
 * sabitler. Aynısı satış için geçerlidir. Parasal alanlar string (G5).
 */
export async function updateVaryant(
  uid: string,
  degisiklik: {
    code?: string
    name?: string
    status?: boolean
    mfrCode?: string
    description?: string
    mainImageUrl?: string
    contentsJson?: string
    purchasePrice?: string
    purchaseFormula?: string
    salePrice?: string
    saleFormula?: string
    barcode?: string
  },
): Promise<VaryantItem> {
  const yanit = await rpcIstemci(VaryantServisi).guncelle({ uid, ...degisiklik })
  if (!yanit.variant) throw new Error('Varyant güncellenemedi.')
  return varyantTelGorunumu(yanit.variant)
}

export async function deleteVaryant(uid: string): Promise<void> {
  await rpcIstemci(VaryantServisi).sil({ uid })
}

// ---------------------------------------------------------------------------
// Set (G48) ve Siparişe Göre Üretim (G49) kart aileleri — tip UÇTAN damgalanır
// (G43 emsali): form tip seçimine göre doğru aileyi çağırır, girdide tip yoktur.
// ---------------------------------------------------------------------------

/** Set kartları (card_type=5). Setin stoğu yoktur; belge bileşenle kesilir. */
export async function listSetler(): Promise<UrunItem[]> {
  return listSetlerKanal('')
}

/** Set kartları, kasa fiyatı verilen kanalda çözülmüş (bkz. listUrunlerKanal). */
export async function listSetlerKanal(kanalUid: string): Promise<UrunItem[]> {
  // Sayfa döngüsü — 1000 kayıt kelepçesi (bkz. listUrunler).
  return tumSayfalar(async (belirtec, n) => {
    const yanit = await rpcIstemci(SetServisi).listele({ pageToken: belirtec, pageSize: n, channelUid: kanalUid })
    return { satirlar: yanit.items.map(fromRpc), sonrakiBelirtec: yanit.nextPageToken }
  })
}

export async function createSet(input: UrunInput): Promise<UrunItem> {
  const yanit = await rpcIstemci(SetServisi).olustur({ input: toVars(input) })
  if (!yanit.product) throw new Error('Set oluşturulamadı.')
  return fromRpc(yanit.product)
}

export async function updateSet(uid: string, input: UrunInput): Promise<UrunItem> {
  const yanit = await rpcIstemci(SetServisi).guncelle({ uid, input: toVars(input) })
  if (!yanit.product) throw new Error('Set güncellenemedi.')
  return fromRpc(yanit.product)
}

/** Tek set kartı — düzenleme formu getUrun yerine bunu çağırır (uç tip süzer). */
export async function getSet(uid: string): Promise<UrunItem | null> {
  try {
    const yanit = await rpcIstemci(SetServisi).getir({ uid })
    return yanit.product ? fromRpc(yanit.product) : null
  } catch (e) {
    if (isRpcBulunamadi(e)) return null
    throw e
  }
}

/** MTO kartları (card_type=6). Termin + fiyat onayı alanlarını bu aile yazar. */
export async function listMtoUrunler(): Promise<UrunItem[]> {
  return listMtoUrunlerKanal('')
}

/** MTO kartları, kasa fiyatı verilen kanalda çözülmüş (bkz. listUrunlerKanal). */
export async function listMtoUrunlerKanal(kanalUid: string): Promise<UrunItem[]> {
  // Sayfa döngüsü — 1000 kayıt kelepçesi (bkz. listUrunler).
  return tumSayfalar(async (belirtec, n) => {
    const yanit = await rpcIstemci(SipariseUretimServisi).listele({ pageToken: belirtec, pageSize: n, channelUid: kanalUid })
    return { satirlar: yanit.items.map(fromRpc), sonrakiBelirtec: yanit.nextPageToken }
  })
}

export async function createMto(input: UrunInput): Promise<UrunItem> {
  const yanit = await rpcIstemci(SipariseUretimServisi).olustur({ input: toVars(input) })
  if (!yanit.product) throw new Error('Üretim kartı oluşturulamadı.')
  return fromRpc(yanit.product)
}

export async function updateMto(uid: string, input: UrunInput): Promise<UrunItem> {
  const yanit = await rpcIstemci(SipariseUretimServisi).guncelle({ uid, input: toVars(input) })
  if (!yanit.product) throw new Error('Üretim kartı güncellenemedi.')
  return fromRpc(yanit.product)
}

/** Tek MTO kartı — düzenleme formu getUrun yerine bunu çağırır (uç tip süzer). */
export async function getMto(uid: string): Promise<UrunItem | null> {
  try {
    const yanit = await rpcIstemci(SipariseUretimServisi).getir({ uid })
    return yanit.product ? fromRpc(yanit.product) : null
  } catch (e) {
    if (isRpcBulunamadi(e)) return null
    throw e
  }
}

// ---------------------------------------------------------------------------
// Bileşen listesi (product_component) — TEK tablo İKİ anlam: set(5) kartında
// SATIŞ İÇERİĞİ (satışta zorunlu patlar), MTO(6)/Simple(0) kartında ÜRETİM
// REÇETESİ (üretim fişinde çağrılır, bağlayıcı değildir).
// ---------------------------------------------------------------------------

export interface BilesenItem {
  componentUid: string
  /** Sahibin 1 taban birimi için bileşenin TABAN birimindeki miktarı. */
  quantity: string
  sortOrder: number
  code: string
  name: string
  unit: string
  cardType: number
}

export async function listBilesenler(productUid: string): Promise<BilesenItem[]> {
  const yanit = await rpcIstemci(SetServisi).bilesenListele({ productUid })
  return yanit.items.map((b) => ({
    componentUid: b.componentUid,
    quantity: b.quantity,
    sortOrder: b.sortOrder,
    code: b.code,
    name: b.name,
    unit: b.unit,
    cardType: b.cardType,
  }))
}

/** Bileşen listesini TAM DEĞİŞTİRİR (boş liste = tümünü sil; set kartında boş liste reddedilir). */
export async function saveBilesenler(
  productUid: string,
  items: { componentUid: string; quantity: string; sortOrder?: number }[],
): Promise<BilesenItem[]> {
  const yanit = await rpcIstemci(SetServisi).bilesenGuncelle({
    productUid,
    items: items.map((b, i) => ({
      componentUid: b.componentUid,
      quantity: b.quantity,
      sortOrder: b.sortOrder ?? i + 1,
      code: '',
      name: '',
      unit: '',
      cardType: 0,
    })),
  })
  return yanit.items.map((b) => ({
    componentUid: b.componentUid,
    quantity: b.quantity,
    sortOrder: b.sortOrder,
    code: b.code,
    name: b.name,
    unit: b.unit,
    cardType: b.cardType,
  }))
}
