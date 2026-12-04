import { RpcHatasi, rpcIstemci } from './connect'
import { MagazaServisi } from '../rpc/ticari/v1/yonetim/magaza_pb'
import type { Store as StorePb, StoreListItem } from '../rpc/ticari/v1/yonetim/magaza_pb'

/**
 * Mağaza (store) erişim katmanı — TicariCore (stores / storeCreate / storeUpdate /
 * storeDelete). Backend'de metin alanları nullable'dır; UI formları boş string beklediği
 * için burada '' ile normalize edilir.
 */

/** Bir mağaza kaydı (grid satırı + form modeli). */
export interface StoreItem {
  uid: string
  storeCode: string
  storeName: string
  authorityName: string
  taxNumber: string
  taxOffice: string
  tel1: string
  tel2: string
  gsm: string
  email: string
  address: string
  district: string
  city: string
  postalCode: string
  country: string
  paymentLocation: string
  adminPasswordGsm: string
  currencyUnit: number
  /**
   * MAĞAZA AĞACI (tek seviye): parentId = 0 → MAĞAZA (satış yapılan yer),
   * > 0 → o mağazanın DEPOSU (stok yeri, satış yapılmaz). Torun yoktur.
   * Açılıştan sonra DEĞİŞMEZ.
   */
  parentUid: string
  parentName: string
  /** 0 şube (kendi mağazamız) · 1 konsinye franchise (bayi carisi partnerId'de). */
  storeKind: number
  partnerUid: string
  /**
   * Mağazalar arası OKUMA paylaşımı (G71; Core docs/kilavuz/magaza-paylasimi.md).
   * Mobilde mağaza kartı yoktur; değer yalnız ön değer kararları için okunur
   * (ör. Drive'da kökte açılan klasörün kapsamı).
   */
  paylasim: MagazaPaylasimi
  /**
   * Ağaç anlamı: alt deposu yoksa doğru (depo her zaman doğru). Salt okunur.
   * Stok yeri seçimi bu alana BAKMAZ — her mağaza ve depo stok yeridir (G25).
   */
  isLeaf: boolean
}

/** Mağaza kartının on paylaşım kutusu (G71); her kutu yalnız bu mağazanın paylaşımını açar. */
export interface MagazaPaylasimi {
  musteri: boolean
  tedarikci: boolean
  bayi: boolean
  satisEvraki: boolean
  alisEvraki: boolean
  finansEvraki: boolean
  stokEvraki: boolean
  fiyatListesi: boolean
  stok: boolean
  drive: boolean
}

/**
 * Create/update girişi — türetilen alanlar (id/uid/parentName/isLeaf) hariç.
 * `paylasim` YOKSA gönderilmez: açılışta sunucu varsayılanı, güncellemede
 * mevcut değer korunur. Eski partner_isolated/stock_visible gönderilmez.
 */
export type StoreInput = Omit<StoreItem, 'uid' | 'parentName' | 'isLeaf' | 'paylasim'> & {
  paylasim?: MagazaPaylasimi
}

/**
 * Paylaşım daraltılırken çakışan bağın sabit neden kodu (G35: koddan okunur);
 * ör. mağaza listesi başka mağazanın kanalına bağlı. Mesaj sunucunundur.
 */
export const NEDEN_MAGAZA_PAYLASIM_CAKISMASI = 'MAGAZA_PAYLASIM_CAKISMASI'

/** Hata mağaza paylaşımı daraltma çakışması mı (G35: metin koklanmaz). */
export function magazaPaylasimCakismasiMi(e: unknown): boolean {
  return e instanceof RpcHatasi && e.neden === NEDEN_MAGAZA_PAYLASIM_CAKISMASI
}

// Sistem parametreleri (eksi stok izni, özel kod başlıkları vb.) mağazada DEĞİL,
// tenant geneli generalSettings ucundadır — bkz. @/lib/api/genel-ayar.
interface StoreGql {
  uid: string
  storeCode: string | null
  storeName: string | null
  authorityName: string | null
  taxNumber: string | null
  taxOffice: string | null
  tel1: string | null
  tel2: string | null
  gsm: string | null
  email: string | null
  address: string | null
  district: string | null
  city: string | null
  postalCode: string | null
  country: string | null
  paymentLocation: string | null
  adminPasswordGsm: string | null
  currencyUnit: number
  parentUid: string
  parentName: string | null
  storeKind: number
  partnerUid: string
  paylasim: MagazaPaylasimi
  isLeaf: boolean
}

function fromGql(s: StoreGql): StoreItem {
  return {
    uid: s.uid,
    storeCode: s.storeCode ?? '',
    storeName: s.storeName ?? '',
    authorityName: s.authorityName ?? '',
    taxNumber: s.taxNumber ?? '',
    taxOffice: s.taxOffice ?? '',
    tel1: s.tel1 ?? '',
    tel2: s.tel2 ?? '',
    gsm: s.gsm ?? '',
    email: s.email ?? '',
    address: s.address ?? '',
    district: s.district ?? '',
    city: s.city ?? '',
    postalCode: s.postalCode ?? '',
    country: s.country ?? '',
    paymentLocation: s.paymentLocation ?? '',
    adminPasswordGsm: s.adminPasswordGsm ?? '',
    currencyUnit: s.currencyUnit,
    parentUid: s.parentUid,
    parentName: s.parentName ?? '',
    storeKind: s.storeKind,
    partnerUid: s.partnerUid,
    paylasim: { ...s.paylasim },
    isLeaf: s.isLeaf,
  }
}

// Create/update aynı girdi kümesini taşır; "" = NULL yazılır (tam kayıt gider).
function toWire(input: StoreInput) {
  return {
    storeCode: input.storeCode,
    storeName: input.storeName,
    authorityName: input.authorityName ?? '',
    taxNumber: input.taxNumber ?? '',
    taxOffice: input.taxOffice ?? '',
    tel1: input.tel1 ?? '',
    tel2: input.tel2 ?? '',
    gsm: input.gsm ?? '',
    email: input.email ?? '',
    address: input.address ?? '',
    district: input.district ?? '',
    city: input.city ?? '',
    postalCode: input.postalCode ?? '',
    country: input.country ?? '',
    paymentLocation: input.paymentLocation ?? '',
    adminPasswordGsm: input.adminPasswordGsm ?? '',
    currencyUnit: input.currencyUnit ?? 0, // 0 → sunucu 1 (TL) varsayar
    // parentId yalnız AÇILIŞTA anlamlıdır; güncellemede sunucu yok sayar (Y8).
    parentUid: input.parentUid ?? '',
    storeKind: input.storeKind ?? 0,
    partnerUid: input.partnerUid ?? '',
    ...(input.paylasim
      ? {
          shareCustomers: input.paylasim.musteri,
          shareSuppliers: input.paylasim.tedarikci,
          shareDealers: input.paylasim.bayi,
          shareSalesDocs: input.paylasim.satisEvraki,
          sharePurchaseDocs: input.paylasim.alisEvraki,
          shareFinanceDocs: input.paylasim.finansEvraki,
          shareStockDocs: input.paylasim.stokEvraki,
          sharePriceLists: input.paylasim.fiyatListesi,
          shareStock: input.paylasim.stok,
          shareDrive: input.paylasim.drive,
        }
      : {}),
  }
}

function telGorunumu(s: StorePb | StoreListItem): StoreItem {
  return fromGql({
    uid: s.uid,
    storeCode: s.storeCode ?? null,
    storeName: s.storeName ?? null,
    authorityName: s.authorityName ?? null,
    taxNumber: s.taxNumber ?? null,
    taxOffice: s.taxOffice ?? null,
    tel1: s.tel1 ?? null,
    tel2: s.tel2 ?? null,
    gsm: s.gsm ?? null,
    email: s.email ?? null,
    address: s.address ?? null,
    district: s.district ?? null,
    city: s.city ?? null,
    postalCode: s.postalCode ?? null,
    country: s.country ?? null,
    paymentLocation: s.paymentLocation ?? null,
    adminPasswordGsm: s.adminPasswordGsm ?? null,
    currencyUnit: s.currencyUnit,
    parentUid: s.parentUid,
    parentName: s.parentName ?? null,
    storeKind: s.storeKind,
    partnerUid: s.partnerUid,
    paylasim: {
      musteri: s.shareCustomers,
      tedarikci: s.shareSuppliers,
      bayi: s.shareDealers,
      satisEvraki: s.shareSalesDocs,
      alisEvraki: s.sharePurchaseDocs,
      finansEvraki: s.shareFinanceDocs,
      stokEvraki: s.shareStockDocs,
      fiyatListesi: s.sharePriceLists,
      stok: s.shareStock,
      drive: s.shareDrive,
    },
    isLeaf: s.isLeaf,
  })
}

/**
 * Mağaza ağacı. Süzgeçsiz çağrı tüm satırları verir (mağazalar + depoları).
 * `onlyStores` yalnız MAĞAZALARI (kullanıcı/kasa/kanal/sayaç ve belge mağazası
 * seçicileri), `onlyLeaves` STOK YERLERİNİ döner: mağazanın kendisi de depoları
 * da stok yeridir, sunucu hiçbirini elemez.
 */
export async function listStores(
  suzgec: { onlyStores?: boolean; onlyLeaves?: boolean } = {},
): Promise<StoreItem[]> {
  const yanit = await rpcIstemci(MagazaServisi).listele({
    onlyStores: suzgec.onlyStores ?? false,
    onlyLeaves: suzgec.onlyLeaves ?? false,
  })
  return yanit.stores.map(telGorunumu)
}

/** Yalnız MAĞAZALAR (parentUid boş) — depoya kullanıcı/kasa/kanal bağlanamaz. */
export function listMagazalar(): Promise<StoreItem[]> {
  return listStores({ onlyStores: true })
}

/**
 * Varsayılan (ana) mağaza — id'si en küçük kayıt; "Mağaza Bilgileri" dialogu bunu düzenletir.
 * Hiç mağaza yoksa null döner (backend seed'i normalde Merkez'i garanti eder).
 */
export async function getDefaultStore(): Promise<StoreItem | null> {
  const stores = await listStores()
  if (stores.length === 0) return null
  // Sunucu sırası kurulum sırasıdır; varsayılan mağaza üst düzeydeki (parentUid boş) ilk kayıttır.
  return stores.find((s) => !s.parentUid) ?? stores[0]
}

export async function createStore(input: StoreInput): Promise<StoreItem> {
  const yanit = await rpcIstemci(MagazaServisi).olustur({ input: toWire(input) })
  if (!yanit.store) throw new Error('Mağaza oluşturulamadı.')
  return telGorunumu(yanit.store)
}

export async function updateStore(uid: string, input: StoreInput): Promise<StoreItem> {
  const yanit = await rpcIstemci(MagazaServisi).guncelle({ uid, input: toWire(input) })
  if (!yanit.store) throw new Error('Mağaza güncellenemedi.')
  return telGorunumu(yanit.store)
}

/** Siler; varsayılan mağaza (id=1) ve bağlı kaydı olan mağaza sunucuda reddedilir. */
export async function deleteStore(uid: string): Promise<void> {
  await rpcIstemci(MagazaServisi).sil({ uid })
}

// ── Stok yeri seçicisi ──────────────────────────────────────────────────────

/**
 * Stok evrakındaki (stok giriş/çıkış fişi, transfer, sayım, üretim) "Stok
 * yeri" seçicisinin görünüm modeli. Ticari evrak (fatura, irsaliye, sipariş,
 * teklif, POS) stok yeri seçmez: stoğu belgenin mağazasının kendisindedir
 * (G25). Depo ayrı bir kart DEĞİLDİR: mağazanın kendisi ve depoları mağaza
 * ağacının stok tutan satırlarıdır.
 */
export interface StokYeri {
  uid: string
  code: string
  name: string
  /** Stok yerinin bağlı olduğu MAĞAZA (mağazanın kendisinde kendisi). */
  magazaUid: string
  magazaAdi: string
  /** Mağazanın kendisi mi (depo değil). */
  magazaKendisi: boolean
}

/** Stok yerleri — sunucu sırasıyla: her mağaza, ardından depoları. */
export async function listStokYeriSecici(): Promise<StokYeri[]> {
  const liste = await listStores({ onlyLeaves: true })
  return liste.map((s) => ({
    uid: s.uid,
    code: s.storeCode,
    name: s.storeName,
    magazaUid: s.parentUid ? s.parentUid : s.uid,
    magazaAdi: s.parentUid ? s.parentName : s.storeName,
    magazaKendisi: !s.parentUid,
  }))
}
