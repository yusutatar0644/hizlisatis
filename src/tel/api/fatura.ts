import { Para } from '@/govde/ortak/para'
import { izTahsisToVars, type IzTahsis } from './iz'
import type { AdresSatiri } from './adres'
import { isRpcBulunamadi, rpcIstemci } from './connect'
import { TUM_KART_TIPLERI } from './cari'
import { CariServisi } from '../rpc/ticari/v1/cari/cari_pb'
import { PartnerKind, type Partner } from '../rpc/ticari/v1/cari/ortak_cari_pb'
import { FaturaServisi } from '../rpc/ticari/v1/evrak/fatura_pb'
import { MakbuzServisi } from '../rpc/ticari/v1/evrak/makbuz_pb'
import type { Invoice, InvoiceCalculation, InvoiceListItem } from '../rpc/ticari/v1/evrak/ortak_fatura_pb'
import type { DocumentCalculation } from '../rpc/ticari/v1/evrak/ortak_siparis_pb'
import { faturaIstemcisi, iadeIstemcisi, makbuzTuruMu } from './evrak-servisleri'
import { timestampFromDate } from '@bufbuild/protobuf/wkt'
import { numarali } from './sayfalama'
import { belgeListeToplamlari, type BelgeListeToplamlari } from './belge-liste-toplami'
import { etiketleriOku, etiketleriYaz, type BelgeEtiketi, type EtiketGirdisi } from './belge-etiketi'
import { satirAnahtariOku } from './satir-anahtari'

/**
 * Fatura katmanı — TAMAMI Connect telinde (ticari.v1.evrak.*): liste, tek
 * belge okuma ve YAZMA. Fatura sayfaları eski istemci imzalarıyla yazıldığı için
 * bu modül aynı yüzeyi (invoiceClient / ...) korur — sayfalarda hiçbir şey
 * değişmez.
 *
 * Parasal değerler opak Para olarak taşınır ve telde ondalık metne çevrilir.
 * Hesap sözleşmesinin beyanları tutardan ayrıdır; hesabı sunucu doğrular.
 */

// ---- yanıt şekilleri (sayfaların kullandığı alanlar) ----

export interface InvoicePaymentWire {
  uid?: string
  documentRevision?: bigint
  method: number
  payAccountUid: string
  amount: Para
  curCode: number
  exchRate: number
  amountLocal: Para
  description: string
  exchRateText?: string
  /** Kapıda ödemede (yöntem 4) kargo carisi; diğer yöntemlerde boş. */
  carrierPartnerUid?: string
  /** Kapıda ödemenin damgalı kargo carisi adı. */
  carrierPartnerName?: string
}

export interface InvoiceLineWire {
  allocationSequence?: number
  /** Sunucunun dondurduğu kaynak payı; ayrı kur komutunda düzenlenemez. */
  kaynakli?: boolean
  exchRateText?: string
  kurKaynagi?: number
  hesap?: SatirHesapBeyani
  chargeAmount?: Para
  payableAmount?: Para
  uid: string
  /**
   * Kapatılan sipariş satırı (Anayasa İlke 10). Doluysa eşleşme motoru FIFO
   * TAHMİNİ yapmaz, doğrudan bu satıra bağlanır — aynı üründen farklı fiyatlı
   * birden çok satır varsa doğru satırın kapanmasının tek güvencesi budur.
   */
  orderLineUid?: string
  /**
   * Kapatılan irsaliye satırı. Doluysa mal ZATEN ÇIKMIŞTIR: stok yeniden
   * düşmez, maliyet damgası irsaliyeden devralınır. Düşürülürse mal İKİNCİ KEZ
   * stoktan düşer ve bu hata sessizdir.
   */
  despatchLineUid?: string
  /** İadenin tükettiği kaynak fatura satırı; kendi uid'sinden ayrıdır. */
  srcInvoiceLineUid?: string
  productUid: string
  barcode: string
  productName: string
  brandName: string
  modelName: string
  mfrCode: string
  /** Kartın güncel kodu — satırda saklanmaz, yanıttan okunur; tele gönderilmez. */
  productCode?: string
  quantity: number
  unit: string
  multiply: number
  price: Para
  vatIncPrice: Para
  curCode: number
  exchRate: number
  amount: Para
  discountAmount: Para
  taxExclAmount: Para
  taxAmount: Para
  taxInclAmount: Para
  lineNote: string
  /**
   * Set grubu damgası (G48): aynı bundleUid'li satırlar tek set patlamasından
   * doğmuştur — form/liste bunları grup olarak gösterir. Düzelt akışı damgayı
   * AYNEN geri gönderir (düşerse belge set gruplarını kaybeder). Boş = sıradan satır.
   */
  bundleUid?: string
  bundleProductUid?: string
  /** Çözücünün cevabı (damga) — düzenleme formu fiyat kutusuna BUNU koyar. */
  priceBase?: Para
  /** Taban miktar (türeyen): quantity × multiply × ∏(parametre etki=1). */
  baseQuantity?: number
  /** Taban miktarın kesin ondalık metni (iade kalanı bundan hesaplanır; G5). */
  tabanMiktarMetni?: string
  /** Etkin iadelerle geri alınan TABAN miktar (ondalık metin; boş = yok). */
  iadeEdilenTaban?: string
  /** Satırın parametre damgaları (etiket/katsayı o günkü hâliyle). */
  params?: SatirParametreDamgasi[]
  /** Parametre damgalarının okunur özeti ("2850 mm") — yazdırmada satır adına " — " ile eklenir; sunucu üretir. */
  paramSummary?: string
}

/** Satırın parametre damgası — invoice_line_param aynası. */
export interface SatirParametreDamgasi {
  paramKey: string
  paramLabel: string
  effect: number
  unit: string
  numValue: number
  coefficient: number
  contribution: Para
}

export interface BaslikVergisi {
  tur: number
  kod: string
  oran: string
  matrah: Para
  tutar: Para
  istisnaKodu: string
}

export interface InvoiceWire {
  vergiOzeti?: BaslikVergisi[]
  calcVersion?: number
  payableAmount?: Para
  chargeAmount?: Para
  belgeKayitlari?: IskontoArtirimBeyani[]
  documentRevision?: bigint
  uid: string
  docNum: string
  issueDate: string
  issueTime: string
  dueDate: string
  transType: number
  partnerUid: string
  partnerName: string
  /** Liste Kod kolonu — sunucu damgalar (istemci katalog çekmez). */
  partnerCode: string
  compName: string
  taxNumber: string
  taxOffice: string
  phone: string
  email: string
  invoiceAddress: string
  invoiceDistrict: string
  invoiceCity: string
  invoiceCountry: string
  invoicePostalCode: string
  despatchAddress: string
  despatchDistrict: string
  despatchCity: string
  despatchCountry: string
  despatchPostalCode: string
  despatchName: string
  curCode: number
  exchRateText?: string
  exchRate: number
  vatIncluded: boolean
  /** Belgeyi fiyatlayan ödeme koşulu damgası (0 = koşulsuz). */
  paymentTermUid?: string
  /** Koşulun belge anındaki adı (tarihsel snapshot). */
  paymentTermName?: string
  /**
   * Kaynak sipariş bağı. Doluysa fatura siparişin rezervasyonunu tüketir ve
   * kapanış eksenlerini ilerletir; boşsa fatura siparişten BAĞIMSIZ kalır ve
   * sipariş sonsuza kadar açık görünür.
   */
  orderingUid?: string
  /** Kanal damgası; '' = damgasız eski kayıt. */
  salesChannelUid?: string
  /** Kanal adı — sunucuda katalogdan çözülür, belgede saklanmaz. */
  salesChannelName?: string
  /** POS vardiya damgası; boş/0 = vardiyasız belge. */
  posSessionUid?: string
  docNote: string
  shipperCompName: string
  trackingCode: string
  shippingNote: string
  /** Satışçı/plasiyer damgası (personel kartı UID'si; boş = damgasız). */
  personnelUid?: string
  /** Etiket boyutu atamaları (G65): dolu boyutlar, slot sırasıyla. */
  etiketler?: BelgeEtiketi[]
  taxExcTotalAmount: Para
  taxIncTotalAmount: Para
  discountAmount: Para
  taxExcAmount: Para
  taxAmount: Para
  taxIncAmount: Para
  docAmount: Para
  lines: InvoiceLineWire[]
  exchRates: { curCode: number; exchRate: number; exchRateText?: string }[]
  notes: { title: string; note: string }[]
  payments: InvoicePaymentWire[]
}


/**
 * Fatura yazma girdisi — çağıranların (POS satışı, mobil satış, belge formları)
 * ürettiği düz şekil. Parasal alanlar Para'dır; tel'e çıkarken kayıpsız
 * ondalık metne çevrilir (G5).
 *
 * Alanların çoğu opsiyoneldir çünkü her çağıran hepsini üretmez: POS satışı
 * adres/etiket alanlarını, belge formu ise pos_session/client_uid'i göndermez.
 * Gönderilmeyen alan proto3 varsayılanında kalır ve sunucudaki karşılığı
 * "verilmedi"dir.
 */
export interface FaturaGirdisi {
  documentUid?: string
  /**
   * Belgenin mağazası ("başka mağaza adına evrak", G21). Boş = kullanıcının
   * mağazası; başkası yalnız izinliye açıktır, sunucu izni denetler. POS
   * evrakında gönderilmez. Düzeltmede belgenin kendi mağazası geçerlidir.
   */
  magazaUid?: string
  calcVersion?: number
  chargeAmount?: Para
  payableAmount?: Para
  belgeKayitlari?: IskontoArtirimBeyani[]
  documentRevision?: bigint
  docNum?: string
  /** POS çevrimdışı kuyruğunun idempotency anahtarı — replay'de AYNI değer. */
  clientUid?: string
  issueDate?: string
  issueTime?: string
  dueDate?: string
  transType: number
  partnerUid?: string
  partnerName?: string
  compName?: string
  taxNumber?: string
  taxOffice?: string
  phone?: string
  email?: string
  invoiceAddress?: string
  invoiceDistrict?: string
  invoiceCity?: string
  invoiceCountry?: string
  invoicePostalCode?: string
  despatchAddress?: string
  despatchDistrict?: string
  despatchCity?: string
  despatchCountry?: string
  despatchPostalCode?: string
  despatchName?: string
  curCode?: number
  exchRateText?: string
  exchRate?: number
  vatIncluded?: boolean
  /**
   * Alış belgesi kartın alış fiyatını güncellesin mi (A10).
   *
   * YOKLUK ≠ KAPALI: alan gönderilmezse TENANT VARSAYILANI geçerlidir. İkisi
   * aynı sayılsaydı, varsayılanı açık olan tenant'ta eski istemci özelliği
   * sessizce kapatırdı.
   */
  updateCardPurchasePrice?: boolean
  /**
   * Uygulanan sepet kampanyasının DAMGASI. Sunucu kampanyayı YENİDEN ÇÖZMEZ
   * ve tavan denetlemez: indirim satırlarda zaten dağıtılmıştır ve çevrimdışı
   * kuyruk günler sonra gelebilir. Bulunamayan uid hata değildir.
   */
  promotionUid?: string
  couponCode?: string
  /**
   * Kasada AÇIKÇA seçilmiş fiyat listesinin damgası (G3); Standart satışta
   * gönderilmez. Sunucu yeniden çözmez, geleni yazar.
   */
  priceListUid?: string
  priceListName?: string
  paymentTermUid?: string
  /** YOKLUK ≠ SIFIR: verilmezse satışçı atanmaz. */
  personnelUid?: string
  salesChannelUid?: string
  posSessionUid?: string
  /** Kaynak sipariş UID'si; güncellemede boş = mevcut bağ korunur. */
  orderingUid?: string
  /** Güncellemede kaynak sipariş bağını kaldırır (`orderingUid` boşken). */
  siparisBaginiKaldir?: boolean
  /** Yalnız sipariş: karşı tarafın kendi sipariş numarası; Düzelt aynen geri gönderir. */
  customerRef?: string
  refInvoiceUid?: string
  docNote?: string
  shipperCompName?: string
  shippingFee?: Para
  trackingCode?: string
  shippingNote?: string
  /** Etiket boyutu atamaları (G65): gönderilmeyen boyut yeni kayıtta sunucu varsayılanını alır, güncellemede korunur. */
  etiketler?: EtiketGirdisi[]
  taxExcTotalAmount?: Para
  taxIncTotalAmount?: Para
  discountAmount?: Para
  taxExcAmount?: Para
  taxAmount?: Para
  taxIncAmount?: Para
  docAmount?: Para
  lines: FaturaSatirGirdisi[]
  exchRates?: { curCode: number; exchRate: number; exchRateText?: string }[]
  notes?: { title: string; note: string }[]
  payments?: FaturaOdemeGirdisi[]
  /**
   * POS sepetinde kesinleşmeden ÖNCE silinen/azaltılan satırlar. Belgeye
   * girmez; sunucu audit_log'a yazar (kasiyer suistimal izi). Yalnız POS doldurur.
   */
  posVoids?: { productName: string; kind: 'removed' | 'reduced'; quantity: number; amount: Para; occurredAt: string }[]
}

export interface FaturaSatirGirdisi {
  allocationSequence?: number
  /** Satır personeli (prim atfı, P-K11/P-K12); yokluk sıfır değildir — yoksa alan hiç gönderilmez. */
  personnelUid?: string
  kurKaynagi?: number
  hesap?: SatirHesapBeyani
  chargeAmount?: Para
  payableAmount?: Para
  satirUid?: string
  productUid?: string
  barcode?: string
  productName?: string
  brandName?: string
  modelName?: string
  mfrCode?: string
  quantity: number
  unit?: string
  multiply?: number
  price?: Para
  vatIncPrice?: Para
  curCode?: number
  exchRateText?: string
  exchRate?: number
  amount?: Para
  discountAmount?: Para
  taxExclAmount?: Para
  taxAmount?: Para
  taxInclAmount?: Para
  lineNote?: string
  /** Yalnız sipariş: MTO satır termini (YYYY-AA-GG); boş = kartın termininden (G49). */
  promisedDate?: string
  /**
   * Seri takipli üründe hareket eden seriler — adet satırın taban miktarına
   * eşit olmalıdır (seri yoksa sunucu satırı reddeder). Ticari evrak satırı
   * stok yeri taşımaz: stok belgenin mağazasının kendisinden düşer (G25).
   */
  serialNos?: string[]
  /**
   * İz (lot/parti) dağılımı. Girişte lot kodu zorunlu, parti künye no'su
   * isteğe bağlıdır; çıkışta boş bırakılırsa sunucu çıkış sırasıyla seçer.
   */
  izTahsisleri?: IzTahsis[]
  orderLineUid?: string
  orderLinks?: { orderLineUid: string; quantity?: number }[]
  /** Doluysa stok YENİDEN DÜŞMEZ — etki ve maliyet irsaliyeden devralınır. */
  despatchLineUid?: string
  /** İade miktar/tutar havuzunun kaynak satırı. */
  srcInvoiceLineUid?: string
  /** Set grubu damgası — yeni satışta boş (sunucu patlatır); Düzelt geri gönderir. */
  bundleUid?: string
  bundleProductUid?: string
  /**
   * Satır parametreleri — yalnız anahtar + ham değer; etiket/katsayı sunucuda
   * kategori şablonundan damgalanır. price alanı parametreli satırda PRICE_BASE'tir
   * (bileşik fiyatı sunucu türetir).
   */
  params?: { paramKey: string; numValue: number }[]
}

export interface IskontoArtirimBeyani {
  promotionUid?: string
  /**
   * Fiyat listesi kaynağı (kaynak 5; G10/G61): yalnız oranlı satır iskontosu
   * taşır, promosyonla birlikte olmaz. Boş = elle girilmiş kayıt (kaynak 1).
   */
  fiyatListesiUid?: string
  /** Liste satırı; boş = oran listenin genelinden. */
  fiyatListesiSatirUid?: string
  oranli: boolean
  deger: string
  artirim?: boolean
  gerekce?: string
}

export interface SatirHesapBeyani {
  kdvOrani: string
  istisnaKodu?: string
  tevkifatKodu?: string
  kayitlar: IskontoArtirimBeyani[]
  vergiler?: { kod: string; bicim: 1 | 2 | 3; deger: string; miktar?: string; istisnaKodu?: string }[]
}

/** Okunan kaydın kaynağı: 1 satır kaydı (elle) · 4 promosyon · 5 fiyat listesi. */
export const KAYIT_KAYNAGI_FIYAT_LISTESI = 5

export function iskontoArtirimOku(k: { entryMode: number; percentEntered: string; amountEntered: string; isCharge: boolean; reason: string; source?: number; sourceRecordUid?: string; priceListUid?: string; priceListRowUid?: string }): IskontoArtirimBeyani {
  if (k.entryMode !== 1 && k.entryMode !== 2) throw new Error('Faturanın iskonto/artırım beyan biçimi tanınmıyor.')
  // Kaynak 5 kaydı düzeltmede aynen geri gönderilir; liste/satır sonradan
  // silindiyse sunucu UID'leri boş verir ve kayıt elle girilmiş kayda döner.
  const liste = k.source === KAYIT_KAYNAGI_FIYAT_LISTESI && k.priceListUid ? k.priceListUid : undefined
  return { oranli: k.entryMode === 1, deger: k.entryMode === 1 ? k.percentEntered : k.amountEntered,
    artirim: k.isCharge, gerekce: k.reason, promotionUid: k.source === 4 ? k.sourceRecordUid : undefined,
    ...(liste ? { fiyatListesiUid: liste, fiyatListesiSatirUid: k.priceListRowUid || undefined } : {}) }
}

/** Fiyat listesi kaynağının tel alanları; kaynaksız kayıtta alan gönderilmez. */
function fiyatListesiTel(k: IskontoArtirimBeyani): { priceListUid?: string; priceListRowUid?: string } {
  if (!k.fiyatListesiUid) return {}
  return { priceListUid: k.fiyatListesiUid, ...(k.fiyatListesiSatirUid ? { priceListRowUid: k.fiyatListesiSatirUid } : {}) }
}

/** Belge düzeyi (alt iskonto) beyanları → tel `AllowanceChargeInput` (fatura ve sipariş girdisinde aynı). */
export function belgeKayitlariTel(k: readonly IskontoArtirimBeyani[] | undefined) {
  return (k ?? []).map(iskontoArtirimTel)
}

function iskontoArtirimTel(k: IskontoArtirimBeyani) {
  return { isCharge: k.artirim ?? false, entryMode: k.oranli ? 1 : 2,
    percent: k.oranli ? k.deger : '', amount: k.oranli ? '' : k.deger, reason: k.gerekce ?? '', promotionUid: k.promotionUid ?? '',
    ...fiyatListesiTel(k) }
}

export interface FaturaOdemeGirdisi {
  uid?: string
  documentRevision?: bigint
  method: number
  payAccountUid: string
  amount: Para
  curCode?: number
  exchRate?: number
  amountLocal?: Para
  description?: string
  exchRateText?: string
  /** Kapıda ödemede (yöntem 4) zorunlu kargo carisi; `payAccountUid` o zaman boştur. */
  carrierPartnerUid?: string
}

/** Boş UID tele gönderilmez: yokluk boş metin değil, alanın hiç olmamasıdır (G32). */
function uidVeyaYok(v: string | undefined): string | undefined {
  return v ? v : undefined
}

/** Sayı → tel ondalık metni (miktar, çarpan, kur: sözleşmede string). */
function sayiStr(n: number | undefined, varsayilan: number): string {
  return String(n ?? varsayilan)
}

/** Kur: ondalık metin varsa o (kayıpsız), yoksa sayı. */
function kurStr(metin: string | undefined, sayi: number | undefined, varsayilan: number): string {
  return metin ? metin : sayiStr(sayi, varsayilan)
}

/**
 * Para → tel metni (kanonik ondalık); burada hesap veya yuvarlama yapılmaz.
 * Yokluk sıfır yazılır: bu alanlar proto'da optional değildir.
 */
function paraStr(n: Para | undefined): string {
  return n === undefined ? '0' : n.metin()
}

/** FaturaSatirGirdisi → proto InvoiceLineInput init şekli. */
function satirRpc(l: FaturaSatirGirdisi) {
  return {
    allocationSequence: l.allocationSequence ?? 0,
    personnelUid: uidVeyaYok(l.personnelUid),
    lineUid: l.satirUid ?? '',
    vatRate: l.hesap?.kdvOrani ?? '',
    exemptionCode: l.hesap?.istisnaKodu ?? '',
    withholdingCode: l.hesap?.tevkifatKodu ?? '',
    allowanceCharges: (l.hesap?.kayitlar ?? []).map(iskontoArtirimTel),
    taxes: (l.hesap?.vergiler ?? []).map((v) => ({ code: v.kod, entryMode: v.bicim,
      percent: v.bicim === 1 ? v.deger : '', amount: v.bicim === 2 ? v.deger : '',
      perUnitAmount: v.bicim === 3 ? v.deger : '', taxQuantity: v.miktar ?? '', exemptionCode: v.istisnaKodu ?? '' })),
    chargeAmount: paraStr(l.chargeAmount),
    payableAmount: paraStr(l.payableAmount),
    productUid: l.productUid ?? '',
    barcode: l.barcode ?? '',
    productName: l.productName ?? '',
    // undefined = tele gönderilmez: yeni satırda sunucu karttan doldurur, kayıtlı
    // satırda değer korunur. Boş metin yalnız kullanıcı boşalttıysa gider (G32).
    brandName: l.brandName,
    modelName: l.modelName,
    mfrCode: l.mfrCode,
    quantity: sayiStr(l.quantity, 0),
    unit: l.unit ?? '',
    multiply: sayiStr(l.multiply, 1),
    price: paraStr(l.price),
    vatIncPrice: paraStr(l.vatIncPrice),
    curCode: l.curCode ?? 0,
    exchRate: kurStr(l.exchRateText, l.exchRate, 0),
    amount: paraStr(l.amount),
    discountAmount: paraStr(l.discountAmount),
    taxExclAmount: paraStr(l.taxExclAmount),
    taxAmount: paraStr(l.taxAmount),
    taxInclAmount: paraStr(l.taxInclAmount),
    lineNote: l.lineNote ?? '',
    serialNos: l.serialNos ?? [],
    trackAllocs: (l.izTahsisleri ?? []).map(izTahsisToVars),
    orderLineUid: l.orderLineUid ?? '',
    orderLinks: (l.orderLinks ?? []).map((b) => ({
      orderLineUid: b.orderLineUid,
      quantity: sayiStr(b.quantity, 0),
    })),
    despatchLineUid: l.despatchLineUid ?? '',
    srcInvoiceLineUid: l.srcInvoiceLineUid ?? '',
    bundleUid: l.bundleUid ?? '',
    bundleProductUid: l.bundleProductUid ?? '',
    params: (l.params ?? []).map((p) => ({ paramKey: p.paramKey, numValue: String(p.numValue) })),
  }
}

/**
 * FaturaGirdisi → proto InvoiceInput init şekli. ALAN ALAN AÇIK: eksik bırakılan
 * bir alan sessizce yazılmaz ve belge o bilgi olmadan kesilir — sözleşmeye alan
 * eklendiğinde proto, backend dönüşümü ve BURASI birlikte güncellenir.
 */
function faturaRpc(f: FaturaGirdisi) {
  return {
    revision: f.documentRevision ?? 0n,
    calcVersion: f.calcVersion ?? 0,
    chargeAmount: paraStr(f.chargeAmount),
    payableAmount: paraStr(f.payableAmount),
    allowanceCharges: belgeKayitlariTel(f.belgeKayitlari),
    docNum: f.docNum ?? '',
    clientUid: f.clientUid ?? '',
    issueDate: f.issueDate ?? '',
    issueTime: f.issueTime ?? '',
    dueDate: f.dueDate ?? '',
    partnerUid: f.partnerUid ?? '',
    partnerName: f.partnerName ?? '',
    compName: f.compName ?? '',
    taxNumber: f.taxNumber ?? '',
    taxOffice: f.taxOffice ?? '',
    phone: f.phone ?? '',
    email: f.email ?? '',
    invoiceAddress: f.invoiceAddress ?? '',
    invoiceDistrict: f.invoiceDistrict ?? '',
    invoiceCity: f.invoiceCity ?? '',
    invoiceCountry: f.invoiceCountry ?? '',
    invoicePostalCode: f.invoicePostalCode ?? '',
    despatchAddress: f.despatchAddress ?? '',
    despatchDistrict: f.despatchDistrict ?? '',
    despatchCity: f.despatchCity ?? '',
    despatchCountry: f.despatchCountry ?? '',
    despatchPostalCode: f.despatchPostalCode ?? '',
    despatchName: f.despatchName ?? '',
    curCode: f.curCode ?? 0,
    exchRate: kurStr(f.exchRateText, f.exchRate, 1),
    vatIncluded: f.vatIncluded ?? false,
    updateCardPurchasePrice: f.updateCardPurchasePrice,
    promotionUid: f.promotionUid ?? '',
    couponCode: f.couponCode ?? '',
    priceListUid: f.priceListUid ?? '',
    priceListName: f.priceListName ?? '',
    paymentTermUid: f.paymentTermUid ?? '',
    storeUid: f.magazaUid ?? '',
    // YOKLUK ≠ BOŞ: boş personel "uid'siz personel" değil, alanın hiç
    // olmaması demektir — undefined bırakılır.
    personnelUid: uidVeyaYok(f.personnelUid),
    salesChannelUid: f.salesChannelUid ?? '',
    posSessionUid: f.posSessionUid ?? '',
    orderingUid: f.orderingUid ?? '',
    removeOrdering: f.siparisBaginiKaldir ?? false,
    refInvoiceUid: f.refInvoiceUid ?? '',
    docNote: f.docNote ?? '',
    shipperCompName: f.shipperCompName ?? '',
    shippingFee: paraStr(f.shippingFee),
    trackingCode: f.trackingCode ?? '',
    shippingNote: f.shippingNote ?? '',
    tags: etiketleriYaz(f.etiketler),
    taxExcTotalAmount: paraStr(f.taxExcTotalAmount),
    taxIncTotalAmount: paraStr(f.taxIncTotalAmount),
    discountAmount: paraStr(f.discountAmount),
    taxExcAmount: paraStr(f.taxExcAmount),
    taxAmount: paraStr(f.taxAmount),
    taxIncAmount: paraStr(f.taxIncAmount),
    docAmount: paraStr(f.docAmount),
    lines: f.lines.map(satirRpc),
    exchRates: (f.exchRates ?? []).map((k) => ({ curCode: k.curCode, exchRate: kurStr(k.exchRateText, k.exchRate, 1) })),
    notes: (f.notes ?? []).map((n) => ({ title: n.title, note: n.note })),
    posVoids: (f.posVoids ?? []).map((v) => ({
      productName: v.productName, kind: v.kind, quantity: sayiStr(v.quantity, 0),
      amount: v.amount.metin(), occurredAt: timestampFromDate(new Date(v.occurredAt)), // G5: para string
    })),
    payments: (f.payments ?? []).map((o) => ({
      uid: o.uid ?? '', revision: o.documentRevision ?? 0n,
      method: o.method,
      payAccountUid: o.payAccountUid,
      amount: paraStr(o.amount),
      curCode: o.curCode ?? 0,
      exchRate: kurStr(o.exchRateText, o.exchRate, 1),
      amountLocal: paraStr(o.amountLocal),
      description: o.description ?? '',
      carrierPartnerUid: o.carrierPartnerUid ?? '',
    })),
  }
}

function errMsg(e: unknown) {
  return e instanceof Error ? e.message : String(e)
}

// ---- invoiceClient (eski imzalarla) ----

/**
 * Proto InvoiceListItem → InvoiceWire başlığı. Liste teli satır/kur/not
 * TAŞIMAZ (GraphQL teli de çekmiyordu) — boş dizi konur ki tip dolu kalsın.
 * Parasal alanlar görünüm modelinde opak `Para`'dır (G5).
 */
function faturaBasligi(p: InvoiceListItem): InvoiceWire {
  return {
    calcVersion: p.calcVersion,
    payableAmount: p.payableAmount ? Para.oku(p.payableAmount) : undefined,
    chargeAmount: p.chargeAmount ? Para.oku(p.chargeAmount) : undefined,
    uid: p.uid,
    documentRevision: p.revision,
    docNum: p.docNum,
    issueDate: p.issueDate,
    issueTime: p.issueTime,
    dueDate: p.dueDate,
    transType: p.transType,
    partnerUid: p.partnerUid,
    partnerName: p.partnerName,
    partnerCode: p.partnerCode,
    compName: p.compName,
    taxNumber: p.taxNumber,
    taxOffice: p.taxOffice,
    phone: p.phone,
    email: p.email,
    invoiceAddress: p.invoiceAddress,
    invoiceDistrict: p.invoiceDistrict,
    invoiceCity: p.invoiceCity,
    invoiceCountry: p.invoiceCountry,
    invoicePostalCode: p.invoicePostalCode,
    despatchAddress: p.despatchAddress,
    despatchDistrict: p.despatchDistrict,
    despatchCity: p.despatchCity,
    despatchCountry: p.despatchCountry,
    despatchPostalCode: p.despatchPostalCode,
    despatchName: p.despatchName,
    curCode: p.curCode,
    exchRate: Number(p.exchRate),
    exchRateText: p.exchRate,
    vatIncluded: p.vatIncluded,
    paymentTermUid: p.paymentTermUid,
    paymentTermName: p.paymentTermName,
    salesChannelUid: p.salesChannelUid,
    salesChannelName: p.salesChannelName,
    orderingUid: p.orderingUid,
    posSessionUid: p.posSessionUid,
    docNote: p.docNote,
    shipperCompName: p.shipperCompName,
    trackingCode: p.trackingCode,
    shippingNote: p.shippingNote,
    personnelUid: p.personnelUid,
    etiketler: etiketleriOku(p.tags),
    taxExcTotalAmount: Para.oku(p.taxExcTotalAmount),
    taxIncTotalAmount: Para.oku(p.taxIncTotalAmount),
    discountAmount: Para.oku(p.discountAmount),
    taxExcAmount: Para.oku(p.taxExcAmount),
    taxAmount: Para.oku(p.taxAmount),
    taxIncAmount: Para.oku(p.taxIncAmount),
    docAmount: Para.oku(p.docAmount),
    lines: [],
    exchRates: [],
    notes: [],
    payments: p.payments.map((o) => ({
      uid: o.uid, documentRevision: o.revision,
      method: o.method,
      payAccountUid: o.payAccountUid,
      amount: Para.oku(o.amount),
      curCode: o.curCode,
      exchRate: Number(o.exchRate),
      exchRateText: o.exchRate,
      amountLocal: Para.oku(o.amountLocal),
      description: o.description,
      carrierPartnerUid: o.carrierPartnerUid,
      carrierPartnerName: o.carrierPartnerName,
    })),
  }
}

/** Proto Invoice (tam belge) → InvoiceWire: başlık + satırlar + kurlar + notlar. */
function faturaTam(p: Invoice): InvoiceWire {
  const bas = faturaBasligi(p.header!)
  return {
    ...bas,
    vergiOzeti: p.taxSummary.map((v) => ({ tur: v.taxType, kod: v.code, oran: v.percent, matrah: Para.oku(v.baseAmount), tutar: Para.oku(v.amount), istisnaKodu: v.exemptionCode })),
    belgeKayitlari: [...p.allowanceCharges].sort((a, b) => a.sequence - b.sequence).map(iskontoArtirimOku),
    lines: p.lines.map((l) => ({
      uid: l.uid,
      allocationSequence: l.allocationSequence,
      kaynakli: l.sourceSplit,
      exchRateText: l.exchRate,
      chargeAmount: Para.oku(l.chargeAmount || '0'),
      payableAmount: Para.oku(l.payableAmount || '0'),
      hesap: bas.calcVersion ? {
        kdvOrani: l.vatRate,
        istisnaKodu: l.exemptionCode,
        tevkifatKodu: l.withholdingCode,
        // Kaynak payı yeniden beyan edilmez; başlık payı satır iskontosu olmaz.
        kayitlar: l.sourceSplit || l.srcInvoiceLineUid ? [] : [...l.allowanceCharges]
          .filter((k) => k.source === 1 || k.source === 4 || k.source === KAYIT_KAYNAGI_FIYAT_LISTESI).sort((a, b) => a.sequence - b.sequence)
          .map(iskontoArtirimOku),
        vergiler: l.taxes.filter((v) => v.taxType === 2).map((v) => {
          if (v.entryMode !== 1 && v.entryMode !== 2 && v.entryMode !== 3) throw new Error('Faturanın vergi beyan biçimi tanınmıyor.')
          return { kod: v.code, bicim: v.entryMode,
          deger: v.entryMode === 1 ? v.percent : v.entryMode === 2 ? v.amount : v.perUnitAmount,
          miktar: v.taxQuantity, istisnaKodu: v.exemptionCode,
        }}),
      } : undefined,
      orderLineUid: l.orderLineUid,
      despatchLineUid: l.despatchLineUid,
      srcInvoiceLineUid: l.srcInvoiceLineUid || undefined,
      productUid: l.productUid,
      barcode: l.barcode,
      productName: l.productName,
      brandName: l.brandName,
      modelName: l.modelName,
      mfrCode: l.mfrCode,
      productCode: l.productCode,
      quantity: Number(l.quantity),
      unit: l.unit,
      multiply: Number(l.multiply),
      price: Para.oku(l.price),
      vatIncPrice: Para.oku(l.vatIncPrice),
      curCode: l.curCode,
      exchRate: Number(l.exchRate),
      amount: Para.oku(l.amount),
      discountAmount: Para.oku(l.discountAmount),
      taxExclAmount: Para.oku(l.taxExclAmount),
      taxAmount: Para.oku(l.taxAmount),
      taxInclAmount: Para.oku(l.taxInclAmount),
      lineNote: l.lineNote,
      bundleUid: l.bundleUid,
      bundleProductUid: l.bundleProductUid || undefined,
      priceBase: Para.oku(l.priceBase || l.price),
      baseQuantity: Number(l.baseQuantity || 0),
      tabanMiktarMetni: l.baseQuantity || undefined,
      iadeEdilenTaban: l.returnedQuantity || undefined,
      paramSummary: l.paramSummary || undefined,
      params: (l.params ?? []).map((p) => ({
        paramKey: p.paramKey,
        paramLabel: p.paramLabel,
        effect: p.effect,
        unit: p.unit,
        numValue: Number(p.numValue),
        coefficient: Number(p.coefficient),
        contribution: Para.oku(p.contribution),
      })),
    })),
    exchRates: p.exchRates.map((k) => ({ curCode: k.curCode, exchRate: Number(k.exchRate), exchRateText: k.exchRate })),
    notes: p.notes.map((n) => ({ title: n.title, note: n.note })),
  }
}

/**
 * Okunmuş belgeyi GÜNCELLEME GİRDİSİNE çevirir (Düzelt turu).
 *
 * FaturaGuncelle tam belge girdisi ister: gönderilmeyen düzenlenebilir alan boşalır. Bu
 * yüzden dönüştürme alan alan ve AÇIKÇA yapılır — `...tam` yayılımı kullanmak
 * okuma-yanıtına özgü alanları (id, uid, salesChannelName, paymentTermName)
 * girdiye sızdırır.
 *
 * ⚠️ TURUN İKİ KÖR NOKTASI VAR — çağıran bunları bilerek karşılamalıdır:
 *  1. `serialNos` ve `izTahsisleri` okuma yanıtında YOKTUR; bu girdi onları
 *     boş bırakır. Sunucu seriyi girdiden yeniden sürer (seri takipli satır
 *     reddedilir) ve izi çıkış sırasıyla yeniden seçer (→ izlenebilirlik kopar).
 *  2. Stok yeri ticari evrak satırında yazılmaz; stok belgenin mağazasının
 *     kendisindedir (G25).
 *
 * Bu yüzden tur, izi olmayan belgeler için
 * güvenlidir — POS fişi böyledir ve sunucu izli fişi zaten kapatır
 * (RaporServisi.PosEvrakListele → traceability_locked). Genel bir fatura
 * düzenleyicisi bu fonksiyona İZ ALANLARINI DOLDURMADAN güvenmemelidir.
 */
export function faturaGirdisineCevir(tam: InvoiceWire): FaturaGirdisi {
  return {
    documentUid: tam.uid,
    documentRevision: tam.documentRevision,
    calcVersion: tam.calcVersion,
    chargeAmount: tam.chargeAmount,
    payableAmount: tam.payableAmount,
    belgeKayitlari: tam.belgeKayitlari,
    taxExcTotalAmount: tam.taxExcTotalAmount,
    taxIncTotalAmount: tam.taxIncTotalAmount,
    discountAmount: tam.discountAmount,
    taxExcAmount: tam.taxExcAmount,
    taxAmount: tam.taxAmount,
    taxIncAmount: tam.taxIncAmount,
    docAmount: tam.docAmount,
    docNum: tam.docNum,
    issueDate: tam.issueDate,
    issueTime: tam.issueTime,
    dueDate: tam.dueDate,
    transType: tam.transType,
    partnerUid: tam.partnerUid,
    partnerName: tam.partnerName,
    compName: tam.compName,
    taxNumber: tam.taxNumber,
    taxOffice: tam.taxOffice,
    phone: tam.phone,
    email: tam.email,
    invoiceAddress: tam.invoiceAddress,
    invoiceDistrict: tam.invoiceDistrict,
    invoiceCity: tam.invoiceCity,
    invoiceCountry: tam.invoiceCountry,
    invoicePostalCode: tam.invoicePostalCode,
    despatchAddress: tam.despatchAddress,
    despatchDistrict: tam.despatchDistrict,
    despatchCity: tam.despatchCity,
    despatchCountry: tam.despatchCountry,
    despatchPostalCode: tam.despatchPostalCode,
    despatchName: tam.despatchName,
    curCode: tam.curCode,
    exchRate: tam.exchRate,
    exchRateText: tam.exchRateText,
    vatIncluded: tam.vatIncluded,
    paymentTermUid: tam.paymentTermUid,
    personnelUid: tam.personnelUid,
    orderingUid: tam.orderingUid,
    // Damgalar KORUNUR: 0 gönderilirse sunucu kanalı bugünün POS kanalına
    // yazar / vardiyayı düşürür (invoice.go Update sentinel kuralları).
    salesChannelUid: tam.salesChannelUid,
    posSessionUid: tam.posSessionUid,
    docNote: tam.docNote,
    shipperCompName: tam.shipperCompName,
    trackingCode: tam.trackingCode,
    shippingNote: tam.shippingNote,
    etiketler: tam.etiketler,
    lines: tam.lines.map((l) => ({
      satirUid: l.uid,
      allocationSequence: l.allocationSequence,
      hesap: l.hesap,
      chargeAmount: l.chargeAmount,
      payableAmount: l.payableAmount,
      productUid: l.productUid,
      barcode: l.barcode,
      productName: l.productName,
      brandName: l.brandName,
      modelName: l.modelName,
      mfrCode: l.mfrCode,
      quantity: l.quantity,
      unit: l.unit,
      multiply: l.multiply,
      price: l.priceBase ?? l.price,
      vatIncPrice: l.vatIncPrice,
      curCode: l.curCode,
      exchRate: l.exchRate,
      exchRateText: l.exchRateText,
      amount: l.amount,
      discountAmount: l.discountAmount,
      taxExclAmount: l.taxExclAmount,
      taxAmount: l.taxAmount,
      taxInclAmount: l.taxInclAmount,
      lineNote: l.lineNote,
      orderLineUid: l.orderLineUid,
      despatchLineUid: l.despatchLineUid,
      srcInvoiceLineUid: l.srcInvoiceLineUid,
      bundleUid: l.bundleUid,
      bundleProductUid: l.bundleProductUid,
      params: (l.params ?? []).map((p) => ({ paramKey: p.paramKey, numValue: p.numValue })),
    })),
    exchRates: tam.exchRates,
    notes: tam.notes,
    payments: tam.payments.map((o) => ({
      uid: o.uid, documentRevision: o.documentRevision,
      method: o.method,
      payAccountUid: o.payAccountUid,
      amount: o.amount,
      curCode: o.curCode,
      exchRate: o.exchRate,
      exchRateText: o.exchRateText,
      amountLocal: o.amountLocal,
      description: o.description,
      carrierPartnerUid: o.carrierPartnerUid,
      carrierPartnerName: o.carrierPartnerName,
    })),
  }
}

/** Belge listelerinin ortak sayfalı sonucu — toplamlar SUNUCUDAN (G41). */
export interface BelgeListeSonucu<T> {
  satirlar: T[]
  toplam: number
  /** Süzgece uyan TÜM kayıtların para kırılımlı alt toplamları (sayfanın değil, G62 §4). */
  toplamlar: BelgeListeToplamlari
}

/** Belge liste süzgeci — dört aile aynı sözleşmeyi paylaşır. */
export interface BelgeListeSuzgeci {
  arama: string
  /** "YYYY-AA-GG"; boş = sınırsız. */
  baslangic?: string
  bitis?: string
  /** Doluysa yalnız bu evrak türleri (yön sekmesi bundan kurulur). */
  transTipleri?: number[]
  sayfa: number
  sayfaBoyu: number
}

/** Sayfalı + süzgeçli fatura listesi (FaturaServisi.Listele; makbuz türleri MakbuzServisi.Listele). */
export async function listInvoiceSayfali(f: BelgeListeSuzgeci): Promise<BelgeListeSonucu<InvoiceWire>> {
  const istek = {
    pageSize: f.sayfaBoyu, query: f.arama,
    fromDate: f.baslangic ?? '', toDate: f.bitis ?? '',
    transTypes: f.transTipleri ?? [],
  }
  const makbuz = (f.transTipleri?.length ?? 0) > 0 && f.transTipleri!.every(makbuzTuruMu)
  const anahtar = `fatura|${makbuz ? 'm' : 'f'}|${JSON.stringify(istek)}`
  if (makbuz) {
    const y = await numarali(anahtar, f.sayfa, (pageToken) => rpcIstemci(MakbuzServisi).listele({ ...istek, pageToken }), (r) => r.nextPageToken)
    return { satirlar: y.receipts.map(faturaBasligi), toplam: Number(y.totalCount), toplamlar: belgeListeToplamlari(y) }
  }
  const y = await numarali(anahtar, f.sayfa, (pageToken) => rpcIstemci(FaturaServisi).listele({ ...istek, pageToken }), (r) => r.nextPageToken)
  return {
    satirlar: y.invoices.map(faturaBasligi),
    toplam: Number(y.totalCount),
    toplamlar: belgeListeToplamlari(y),
  }
}

// ---- hesap sözleşmesi önizlemesi ----

/** Sunucunun bir satır için hesabı — kayıtta doğrulanacak sayılar. */
export interface SatirHesabiWire {
  brut: Para
  iskonto: Para
  artirim: Para
  matrah: Para
  kdv: Para
  vergiDahil: Para
  odenecek: Para
  /** KDV tevkifatı (satırın tax_type 3 damgası). */
  tevkifat: Para
}

/**
 * Set bileşeni (G48) — sunucunun set patlatmasından doğan satırın kökü.
 * Sayılar sunucunundur; istemci dağıtımı kendisi kurmaz.
 */
export interface SetBileseniHesabi {
  bundleUid: string
  bundleProductUid: string
  productUid: string
  productName: string
  unit: string
  cardType: number
  quantity: string
  vatRate: string
  /** KDV hariç birim — 5 hane. */
  price: Para
  /** KDV dahil birim — 5 hane. */
  vatIncPrice: Para
}

/**
 * Yanıt satırının girdideki kökü. Dönüşümsüz yanıtta girdiSatiri satırın
 * kendi sırasıdır, diğer alanlar boştur.
 */
export interface HesapSatiriKoku {
  /** Satırın türediği 0 tabanlı girdi satırı. */
  girdiSatiri: number
  /** Doluysa satır bir set bileşenidir. */
  bilesen?: SetBileseniHesabi
  /** Parametreli satırın sunucu bileşimi: bileşik birim fiyat (G4). */
  bilesikFiyat?: Para
  /** Parametreli satırın sunucu bileşimi: taban miktar. */
  tabanMiktar?: string
}

/**
 * Önizlemenin görünüm modeli: satırlar YANIT sırasıyla + belge toplamları.
 * donustu false iken satırlar girdiyle birebir hizalıdır; true iken set
 * bileşenleri/parametre bileşimi taşır ve girdiye `kok.girdiSatiri` ile
 * eşlenir (girdiSatirHesaplari).
 */
export interface FaturaHesabi {
  paraKodu?: number
  vergiOzeti?: { tur: number; kod: string; oran: string; tutar: Para }[]
  /** Sunucu satırları girdiden türetti (InvoiceCalculation.transformed). */
  donustu?: boolean
  /** Belge düzeyi (alt iskonto) kayıtlarının SUNUCU tutarları, beyan sırasıyla (G61 §3). */
  belgeKayitTutarlari?: Para[]
  satirlar: (SatirHesabiWire & { kok?: HesapSatiriKoku })[]
  toplam: SatirHesabiWire
}

/** Bir GİRDİ satırının hesabı: set satırında bileşenlerin sunucu sayılarının toplamı. */
export interface GirdiSatirHesabi extends SatirHesabiWire {
  /** Set satırının bileşenleri (sunucu sırasıyla); sıradan satırda boş. */
  bilesenler: SetBileseniHesabi[]
  bilesikFiyat?: Para
  tabanMiktar?: string
}

function satirHesabi(l: (InvoiceCalculation | DocumentCalculation)['lines'][number]): SatirHesabiWire {
  return {
    brut: Para.oku(l.amount),
    iskonto: Para.oku(l.discountAmount),
    artirim: Para.oku(l.chargeAmount),
    matrah: Para.oku(l.taxExclAmount),
    kdv: Para.oku(l.taxAmount),
    vergiDahil: Para.oku(l.taxInclAmount),
    odenecek: Para.oku(l.payableAmount),
    tevkifat: l.taxes.filter((v) => v.taxType === 3).reduce((a, v) => a.topla(Para.oku(v.amount)), Para.SIFIR),
  }
}

function satirKoku(l: (InvoiceCalculation | DocumentCalculation)['lines'][number], sira: number, donustu: boolean): HesapSatiriKoku {
  if (!donustu) return { girdiSatiri: sira }
  const b = l.bundle
  return {
    girdiSatiri: l.inputLine,
    bilesen: b ? {
      bundleUid: b.bundleUid, bundleProductUid: b.bundleProductUid, productUid: b.productUid,
      productName: b.productName, unit: b.unit, cardType: b.cardType, quantity: b.quantity, vatRate: b.vatRate,
      price: Para.oku(b.price), vatIncPrice: Para.oku(b.vatIncPrice),
    } : undefined,
    // Boş metin = bileşim yok (G32); sıfıra çevrilmez.
    bilesikFiyat: l.compositePrice ? Para.oku(l.compositePrice) : undefined,
    tabanMiktar: l.baseQuantity || undefined,
  }
}

/** Önizleme yanıtı (dört aile aynı InvoiceCalcResponse'u döner) → görünüm modeli. */
export function hesapYanitiCoz(y: InvoiceCalculation | DocumentCalculation): FaturaHesabi {
  const t = y.totals
  if (!t) throw new Error('Sunucu hesap önizlemesinde başlık toplamları eksik.')
  const donustu = y.transformed
  const satirlar = y.lines.map((l, i) => ({ ...satirHesabi(l), kok: satirKoku(l, i, donustu) }))
  return {
    satirlar,
    donustu,
    belgeKayitTutarlari: [...y.allowanceCharges].sort((a, b) => a.sequence - b.sequence).map((k) => Para.oku(k.amount || '0')),
    paraKodu: y.curCode,
    vergiOzeti: y.taxSummary.map((v) => ({ tur: v.taxType, kod: v.code, oran: v.percent, tutar: Para.oku(v.amount) })),
    toplam: {
      brut: Para.oku(t?.taxExcTotalAmount ?? '0'),
      iskonto: Para.oku(t?.discountAmount ?? '0'),
      artirim: Para.oku(t?.chargeAmount ?? '0'),
      matrah: Para.oku(t?.taxExcAmount ?? '0'),
      kdv: Para.oku(t?.taxAmount ?? '0'),
      vergiDahil: Para.oku(t?.taxIncAmount ?? '0'),
      odenecek: Para.oku(t?.payableAmount ?? '0'),
      tevkifat: y.taxSummary.filter((v) => v.taxType === 3).reduce((a, v) => a.topla(Para.oku(v.amount)), Para.SIFIR),
    },
  }
}

/**
 * Önizleme satırlarını GİRDİ satırlarına eşler. Dönüşümsüz yanıtta satır
 * sayısı tutmalıdır. Dönüştürülmüş yanıtta her satır `girdiSatiri` ile
 * gruplanır: set satırının tutarları bileşenlerin sunucu sayılarının
 * toplamıdır (yeniden hesap değil — G5/G7), parametreli satır sunucunun
 * bileşik fiyatını ve taban miktarını taşır. Kökü belgede olmayan satır ya
 * da karşılığı dönmeyen girdi satırı hatadır: yanlış satıra yazılmış bir
 * tutar sessiz bir zarar olurdu.
 */
export function girdiSatirHesaplari(h: FaturaHesabi, girdiSayisi: number): GirdiSatirHesabi[] {
  if (!h.donustu) {
    if (h.satirlar.length !== girdiSayisi) {
      throw new Error(`hesap önizlemesi ${h.satirlar.length} satır döndü, belgede ${girdiSayisi} satır var`)
    }
    return h.satirlar.map((s) => ({ ...s, bilesenler: [], bilesikFiyat: s.kok?.bilesikFiyat, tabanMiktar: s.kok?.tabanMiktar }))
  }
  const gruplar: (SatirHesabiWire & { kok?: HesapSatiriKoku })[][] = Array.from({ length: girdiSayisi }, () => [])
  for (const s of h.satirlar) {
    const i = s.kok?.girdiSatiri ?? -1
    if (!Number.isInteger(i) || i < 0 || i >= girdiSayisi) {
      throw new Error(`hesap önizlemesi belgede olmayan ${i + 1}. satıra hesap döndü`)
    }
    gruplar[i].push(s)
  }
  return gruplar.map((g, i) => {
    if (!g.length) throw new Error(`hesap önizlemesi ${i + 1}. satırın hesabını döndürmedi`)
    const bilesenler = g.flatMap((s) => (s.kok?.bilesen ? [s.kok.bilesen] : []))
    if (g.length > 1 && bilesenler.length !== g.length) {
      throw new Error(`hesap önizlemesi ${i + 1}. satıra set bileşeni olmayan birden çok satır döndü`)
    }
    const topla = (alan: keyof SatirHesabiWire) => Para.topla(g.map((s) => s[alan]))
    return {
      brut: topla('brut'), iskonto: topla('iskonto'), artirim: topla('artirim'), matrah: topla('matrah'),
      kdv: topla('kdv'), vergiDahil: topla('vergiDahil'), odenecek: topla('odenecek'), tevkifat: topla('tevkifat'),
      bilesenler,
      bilesikFiyat: g.length === 1 ? g[0].kok?.bilesikFiyat : undefined,
      tabanMiktar: g.length === 1 ? g[0].kok?.tabanMiktar : undefined,
    }
  })
}

/**
 * Önizlemenin sayılarını girdiye yazar ve belgeyi hesap sözleşmesine
 * (calcVersion = 1) geçirir. Toplamları istemci ÇÖZMEZ, sunucunun
 * sonucunu taşır. Girdi satırları korunur: set satırı SET olarak kalır ve
 * kayıtta sunucu yeniden açar (tutarları bileşen toplamıdır); parametreli
 * satırın fiyatı taban fiyat kalır, bileşimi sunucu kayıtta yeniden kurar.
 */
export function hesapSonucunuUygula<G extends { lines: readonly object[] }>(g: G, h: FaturaHesabi): G {
  const satirlar = girdiSatirHesaplari(h, g.lines.length)
  const t = h.toplam
  return {
    ...g,
    calcVersion: 1,
    taxExcTotalAmount: t.brut,
    discountAmount: t.iskonto,
    chargeAmount: t.artirim,
    taxExcAmount: t.matrah,
    taxAmount: t.kdv,
    taxIncAmount: t.vergiDahil,
    taxIncTotalAmount: t.vergiDahil,
    docAmount: t.vergiDahil,
    payableAmount: t.odenecek,
    lines: g.lines.map((l, i) => {
      const s = satirlar[i]
      return {
        ...l,
        amount: s.brut,
        discountAmount: s.iskonto,
        chargeAmount: s.artirim,
        taxExclAmount: s.matrah,
        taxAmount: s.kdv,
        taxInclAmount: s.vergiDahil,
        payableAmount: s.odenecek,
      }
    }),
  } as G
}

export function faturaHesapIstegi(invoice: FaturaGirdisi) {
  return { invoice: faturaRpc(invoice), documentUid: invoice.documentUid ?? '' }
}

export const invoiceClient = {
  /** Fatura listesi — Connect teli (ticari.v1.evrak.FaturaServisi/Listele). */
  async listInvoice(_args: { pageSize?: number }) {
    const yanit = await rpcIstemci(FaturaServisi).listele({ pageSize: _args.pageSize ?? 200 })
    return { data: yanit.invoices.map(faturaBasligi) }
  },

  /** Tek fatura (satırlarla) — Connect teli (FaturaServisi/Getir; makbuz türü MakbuzServisi/Getir). */
  async getInvoice(_args: { uid: string; makbuz?: boolean }) {
    try {
      const yanit = _args.makbuz
        ? await rpcIstemci(MakbuzServisi).getir({ uid: _args.uid })
        : await rpcIstemci(FaturaServisi).getir({ uid: _args.uid })
      return { item: yanit.invoice ? faturaTam(yanit.invoice) : undefined }
    } catch (e) {
      if (isRpcBulunamadi(e)) return { item: undefined }
      throw e
    }
  },

  /**
   * Belge numarasıyla fatura (POS iade akışı) — Connect teli
   * (FaturaServisi/BelgeNoIleBul; makbuz türü MakbuzServisi); bulunamazsa item undefined.
   */
  async getInvoiceByDocNum(_args: { docNum: string; makbuz?: boolean }) {
    try {
      const yanit = _args.makbuz
        ? await rpcIstemci(MakbuzServisi).belgeNoIleBul({ docNum: _args.docNum })
        : await rpcIstemci(FaturaServisi).belgeNoIleBul({ docNum: _args.docNum })
      const item = yanit.invoice ? faturaTam(yanit.invoice) : undefined
      return { success: item != null, item }
    } catch (e) {
      if (isRpcBulunamadi(e)) return { success: false, item: undefined }
      throw e
    }
  },

  /**
   * Fatura keser — Connect teli (tür servisi `Olustur`; tür girdideki
   * `transType` ile servis seçilerek belirtilir, bkz. evrak-servisleri.ts).
   *
   * `clientUid` doluysa uç İDEMPOTENTTİR: aynı anahtarla ikinci gönderim yeni
   * belge kesmez, mevcudu döner. POS outbox'ının replay'i buna dayanır —
   * hata mesajındaki "network" imzası da korunur (AgHatasi), çevrimdışı
   * algılama ona bakar.
   */
  async createInvoice(_args: { invoice: FaturaGirdisi }) {
    try {
      const yanit = await faturaIstemcisi(_args.invoice.transType).olustur({
        invoice: faturaRpc(_args.invoice),
      })
      return {
        success: true as const,
        item: yanit.invoice ? faturaBasligi(yanit.invoice) : undefined,
        message: '',
      }
    } catch (e) {
      return { success: false as const, item: undefined, message: errMsg(e) }
    }
  },

  async hesapla(invoice: FaturaGirdisi): Promise<FaturaHesabi> {
    const response = await faturaIstemcisi(invoice.transType).hesapla(faturaHesapIstegi(invoice))
    if (!response.calculation) throw new Error('Sunucu hesap önizlemesi döndürmedi.')
    return hesapYanitiCoz(response.calculation)
  },

  async updateInvoice(_args: { uid: string; invoice: FaturaGirdisi }) {
    try {
      const yanit = await faturaIstemcisi(_args.invoice.transType).guncelle({
        uid: _args.uid,
        invoice: faturaRpc(_args.invoice),
      })
      return {
        success: true as const,
        item: yanit.invoice ? faturaBasligi(yanit.invoice) : undefined,
        message: '',
      }
    } catch (e) {
      return { success: false as const, item: undefined, message: errMsg(e) }
    }
  },

  /** Kaynak revizyonu kilitli ayrı kur komutu; kur ondalık metin olarak taşınır. */
  async kurDegistir(girdi: { transType: number; uid: string; beklenenEvrakRevizyonu: bigint; kurlar: { paraKodu: number; kur: string }[]; satirKurlari?: { lineUid: string; exchRate: string }[]; gerekce: string }) {
    try {
      const yanit = await faturaIstemcisi(girdi.transType).kurDegistir({
        uid: girdi.uid,
        revision: girdi.beklenenEvrakRevizyonu,
        exchRates: girdi.kurlar.map((k) => ({ curCode: k.paraKodu, exchRate: k.kur })),
        lineExchRates: (girdi.satirKurlari ?? []).map((k) => ({ lineUid: k.lineUid, exchRate: k.exchRate })),
        reason: girdi.gerekce,
      })
      return { success: true as const, item: yanit.invoice ? faturaBasligi(yanit.invoice) : undefined, message: '' }
    } catch (e) {
      return { success: false as const, item: undefined, message: errMsg(e) }
    }
  },

  async deleteInvoice(_args: { transType: number; uid: string; documentRevision: bigint }) {
    try {
      await faturaIstemcisi(_args.transType).sil({ uid: _args.uid, revision: _args.documentRevision })
      return { success: true as const, message: '' }
    } catch (e) {
      return { success: false as const, message: errMsg(e) }
    }
  },
}

// ---- cari/ürün compat istemcileri (fatura sayfalarının kullandığı alanlarla) ----

interface PartnerPick {
  uid: string
  code: string
  name: string
  taxNumber: string
  taxOffice: string
  address: string
  district: string
  city: string
  postalCode: string
  country: string
  gsm: string
  email: string
  /** Carinin varsayılan ödeme koşulu ('' = yok; sistem varsayılanı kullanılır). */
  paymentTermUid: string
  /** Carinin fiyat listesi ('' = yok) — cari değişiminde yeniden fiyatlama kararı buna bakar. */
  priceListUid: string
  /** Portföy/pazarlama yöneticisi (personel kartı UID'si; '' = yok) — belge açılırken satışçı önerisi. */
  responsiblePersonnelUid: string
  /** Cari adres defteri (adres planı) — sevk seçici tip-1 satırları listeler. */
  addresses: AdresSatiri[]
}

/** Tam cari kartını (CariServisi/Getir) belge formunun PartnerPick'ine indirger. */
function partnerPick(p: Partner): PartnerPick {
  return {
    uid: p.uid,
    code: p.code ?? '',
    name: p.name ?? '',
    taxNumber: p.taxNumber ?? '',
    taxOffice: p.taxOffice ?? '',
    address: p.address ?? '',
    district: p.district ?? '',
    city: p.city ?? '',
    postalCode: p.postalCode ?? '',
    country: p.country ?? '',
    gsm: p.gsm ?? '',
    email: p.email ?? '',
    paymentTermUid: p.paymentTermUid,
    // Fiyat ekseni: cari değişince liste farkı yeniden fiyatlama sorusunu doğurur.
    priceListUid: p.priceListUid,
    responsiblePersonnelUid: p.responsiblePersonnelUid,
    addresses: p.addresses.map((a) => ({
      uid: satirAnahtariOku(a.rowKey),
      addressType: a.addressType,
      isDefault: a.isDefault,
      name: a.name ?? null,
      title: a.title ?? null,
      address: a.address ?? null,
      district: a.district ?? null,
      city: a.city ?? null,
      country: a.country ?? null,
      postalCode: a.postalCode ?? null,
      note: a.note ?? null,
    })),
  }
}

/**
 * Belge formunun cari okuma girişi — TİP-ÜSTÜ.
 *
 * Belge editörleri artık "müşteri mi tedarikçi mi" diye dallanmaz: sekmenin
 * taşıdığı kind ile çağırır. Bulunamayan kart `undefined` döner; ÇAĞIRAN bunu
 * KULLANICIYA GÖSTERMEK ZORUNDADIR — eski yolda kart bulunamadığında tohumlama
 * effect'i sessizce erken dönüyor ve belge partnerUid=0 ile reddedilirken
 * ekranda hiçbir uyarı çıkmıyordu.
 */
export async function evrakCarisiGetir(
  uid: string,
  kinds: PartnerKind[] = TUM_KART_TIPLERI,
): Promise<PartnerPick | undefined> {
  try {
    const yanit = await rpcIstemci(CariServisi).getir({ uid, kinds })
    return yanit.partner ? partnerPick(yanit.partner) : undefined
  } catch (e) {
    if (isRpcBulunamadi(e)) return undefined
    throw e
  }
}

/** Mobil kayıt akışı hata kodunu korur; belirsiz ağ sonucunda aynı istek yinelenir. */
export async function faturaOlusturDogrula(invoice: FaturaGirdisi): Promise<InvoiceWire> {
  const yanit = await faturaIstemcisi(invoice.transType).olustur({ invoice: faturaRpc(invoice) })
  if (!yanit.invoice) throw new Error('Fatura sonucu doğrulanamadı.')
  return faturaBasligi(yanit.invoice)
}

/**
 * Mobil Düzelt kaydı (EvrakServisi/FaturaGuncelle): hata kodu korunur (G35).
 * Okunan revizyon girdide taşınır; sunucu eski revizyonu reddeder, böylece
 * aynı isteğin tekrarı ikinci kez uygulanmaz.
 */
export async function faturaGuncelleDogrula(uid: string, invoice: FaturaGirdisi): Promise<InvoiceWire> {
  const yanit = await faturaIstemcisi(invoice.transType).guncelle({ uid, invoice: faturaRpc(invoice) })
  if (!yanit.invoice) throw new Error('Fatura düzeltme sonucu doğrulanamadı.')
  return faturaBasligi(yanit.invoice)
}

/**
 * Faturayı iptal eder (EvrakServisi/FaturaIptal). Belge ve izi saklanır,
 * etkileri geri alınır; gerekçe zorunludur. Onay kodu isteyen kurulumda
 * istemci sarmalayıcısı onay kancasını çağırır (onay-kanca.ts).
 */
export async function faturaIptalEt(transType: number, uid: string, documentRevision: bigint, gerekce: string): Promise<InvoiceWire> {
  const neden = gerekce.trim()
  if (!neden) throw new Error('İptal gerekçesi yazın.')
  const yanit = await faturaIstemcisi(transType).iptal({ uid, revision: documentRevision, reason: neden, reasonCode: '' })
  if (!yanit.invoice) throw new Error('Fatura iptal sonucu doğrulanamadı.')
  return faturaBasligi(yanit.invoice)
}

/** Kaynaklı iade isteği (EvrakServisi/IadeFaturasiKes) — tel alanları İngilizce, görünüm Türkçe. */
export interface IadeIstegi {
  kaynakUid: string
  /** miktar satır birimindedir; "0" = satırın kalanının tamamı. */
  satirlar: { satirUid: string; miktar: string }[]
  tarih: string
  not: string
  /** Tekrar anahtarı: aynı anahtarla ikinci istek yeni iade kesmez. */
  clientUid: string
  /** Kaynak belgenin türü: iade servisi bundan seçilir. */
  kaynakTuru: number
  /**
   * Ödemenin de iadesi (refund_payment): kaynak kapıda ödeme taşıyorsa kapıda
   * ödemenin kalanı kadar kapıda ödeme iadesi yazılır, kargo carisi
   * kaynağınkidir; tutar ve kural sunucudadır.
   */
  odemeIadesi?: boolean
}

export function iadeIstegiTel(g: IadeIstegi) {
  return {
    sourceUid: g.kaynakUid,
    lines: g.satirlar.map((s) => ({ lineUid: s.satirUid, quantity: s.miktar })),
    issueDate: g.tarih,
    docNote: g.not,
    clientUid: g.clientUid,
    sendEinvoice: false,
    refundPayment: g.odemeIadesi ?? false,
  }
}

/**
 * Kaynak faturadan iade keser. Fiyat, kur, vergi ve kanal kaynağın damgasından
 * sunucuda bölünür (G61 §9); istemci yalnız satır ve miktar seçer.
 */
export async function iadeFaturasiKes(g: IadeIstegi): Promise<InvoiceWire> {
  const yanit = await iadeIstemcisi(g.kaynakTuru).kaynaktanKes(iadeIstegiTel(g))
  if (!yanit.invoice) throw new Error('İade faturası sonucu doğrulanamadı.')
  return faturaBasligi(yanit.invoice)
}

export function hesapBeyaniTel(h: SatirHesapBeyani | undefined) {
  return {
    vatRate: h?.kdvOrani ?? '',
    exemptionCode: h?.istisnaKodu ?? '',
    withholdingCode: h?.tevkifatKodu ?? '',
    taxes: (h?.vergiler ?? []).map((v) => ({
      code: v.kod,
      entryMode: v.bicim,
      percent: v.bicim === 1 ? v.deger : '',
      amount: v.bicim === 2 ? v.deger : '',
      perUnitAmount: v.bicim === 3 ? v.deger : '',
      taxQuantity: v.bicim === 3 ? (v.miktar ?? '') : '',
      exemptionCode: v.istisnaKodu ?? '',
    })),
    allowanceCharges: (h?.kayitlar ?? []).map((k) => ({
      isCharge: k.artirim ?? false,
      entryMode: k.oranli ? 1 : 2,
      percent: k.oranli ? k.deger : '',
      amount: k.oranli ? '' : k.deger,
      reason: k.gerekce ?? '',
      ...(k.promotionUid ? { promotionUid: k.promotionUid } : {}),
      ...fiyatListesiTel(k),
    })),
  }
}
