import { belgeKayitlariTel, hesapBeyaniTel, hesapYanitiCoz, iskontoArtirimOku, KAYIT_KAYNAGI_FIYAT_LISTESI, type IskontoArtirimBeyani, type SatirHesapBeyani, type FaturaGirdisi } from './fatura'
import type { BaslikVergisi } from './fatura'
import { Para } from '@/govde/ortak/para'
import { odemeTeyidiOku, type OdemeTeyidi } from '@/govde/belge/odeme-teyidi'
import { izTahsisToVars, type IzTahsis } from './iz'
import type { BelgeListeSonucu, BelgeListeSuzgeci } from './fatura'
import type { SatirParametreDamgasi } from './fatura'
import { isRpcBulunamadi, rpcIstemci } from './connect'
import { SiparisServisi } from '../rpc/ticari/v1/evrak/siparis_pb'
import { AlinanSiparisServisi } from '../rpc/ticari/v1/evrak/alinan_siparis_pb'
import type { Order, OrderLine, OrderListItem } from '../rpc/ticari/v1/evrak/ortak_siparis_pb'
import { siparisIstemcisi } from './evrak-servisleri'
import { numarali } from './sayfalama'
import { belgeListeToplamlari } from './belge-liste-toplami'
import { etiketleriHamdanYaz, etiketleriOku, type BelgeEtiketi } from './belge-etiketi'

/**
 * Sipariş katmanı — Connect teli (orders / order / orderCreate|Update|Delete +
 * orderConfirm|orderCancel). Sayfalar eski ConnectRPC istemci imzalarıyla yazıldığı
 * için bu modül aynı yüzeyi (orderClient) korur — yalnız tel değişti (anayasa md. 6).
 *
 * Sipariş SAF BELGE değildir artık (Faz 3): onay stok REZERVE eder, iptal serbest
 * bırakır, siparişten kesilen fatura rezervasyonu tüketip delvInved sayaçlarını
 * ilerletir. Durumlar: orderState 0 Taslak / 1 Onaylı / 2 Tamamlandı / 3 İptal;
 * fulfillmentState 0 Bekliyor / 1 Kısmi / 2 Tamam.
 */

export interface OrderLineWire {
  allocationSequence?: number
  /** İz TAAHHÜDÜ — stok kımıldatmaz, rezervasyonu o lota/partiye bağlar. */
  izTahsisleri?: IzTahsis[]
  /**
   * Asgari raf ömrü şartı (gün). YOKLUK ≠ SIFIR: undefined "şart yok",
   * 0 "bugün dolmamış olsun" demektir (L3).
   */
  minShelfLifeDays?: number
  uid: string
  productUid: string
  stockStoreUid: string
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
  exchRateText?: string
  amount: Para
  discountAmount: Para
  taxExclAmount: Para
  taxAmount: Para
  taxInclAmount: Para
  lineNote: string
  /** Sevk/faturalanan miktar sayacı (kısmi karşılama). */
  delvInved: number
  /**
   * Set grubu damgası (G48): aynı bundleUid'li satırlar tek set patlamasından
   * doğmuştur; Düzelt akışı damgayı AYNEN geri gönderir. Boş = sıradan satır.
   */
  bundleUid?: string
  bundleProductUid?: string
  /** MTO satır damgaları (G49): termin (YYYY-AA-GG) + fiyat onayı bekleme. */
  promisedDate?: string
  priceApprovalPending?: boolean
  /** Çözücünün cevabı (damga) — düzenleme formu fiyat kutusuna BUNU koyar. */
  priceBase?: Para
  /** Taban miktar (türeyen): quantity × multiply × ∏(parametre etki=1). */
  baseQuantity?: number
  /** Satırın parametre damgaları (etiket/katsayı o günkü hâliyle). */
  params?: SatirParametreDamgasi[]
  /** Parametre damgalarının okunur özeti ("2850 mm") — yazdırmada satır adına " — " ile eklenir; sunucu üretir. */
  paramSummary?: string
  /**
   * Satır hesap beyanı (KDV oranı, istisna/tevkifat kodu, iskonto kayıtları,
   * ek vergiler) — Düzelt formu satırı bundan kurar. undefined = eski hesap
   * sürümü (beyan yok); null = beyan tanınmayan biçim taşıyor, okunamadı.
   */
  hesap?: SatirHesapBeyani | null
}

export interface OrderWire {
  vergiOzeti?: BaslikVergisi[]
  uid: string
  docNum: string
  issueDate: string
  issueTime: string
  dueDate: string
  transType: number
  partnerUid: string
  /** Cari kodu — sunucu damgalar (liste ekranının Kod kolonu). */
  partnerCode: string
  partnerName: string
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
  exchRate: number
  exchRateText?: string
  vatIncluded: boolean
  /** Belgeyi fiyatlayan ödeme koşulu damgası (0 = koşulsuz). */
  paymentTermUid?: string
  /** Koşulun belge anındaki adı (tarihsel snapshot). */
  paymentTermName?: string
  /** Kanal damgası (Anayasa İlke 1); '' = damgasız eski kayıt. */
  salesChannelUid: string
  /** Kanal adı — sunucuda katalogdan çözülür, belgede saklanmaz. Silinmişse boş. */
  salesChannelName: string
  /**
   * Siparişin MAĞAZASI. Sipariş mağazasız doğmaz (T5): doğuşta işleyenin
   * mağazası → kanalın mağazası → Merkez zinciriyle damgalanır. SALT OKUNUR —
   * değişimi "Mağazama al" ucundan yapılır, hedef token'dan gelir (G8).
   */
  storeUid: string
  /** Mağaza adı — sunucuda katalogdan çözülür, belgede saklanmaz. */
  storeName: string
  /**
   * Müşterinin/pazaryerinin KENDİ sipariş numarası. Evrak no bizim içsel
   * numaramızdır (sayaçtan üretilir); bu alan karşı tarafın referansıdır.
   */
  customerRef: string
  /** 0 Taslak · 1 Onaylı (rezerve) · 2 Tamamlandı · 3 İptal. */
  orderState: number
  /** 0 Bekliyor · 1 Kısmi · 2 Ödendi · 3 İade (motor Faz 6'da). */
  paymentState: number
  /** 0 Bekliyor · 1 Kısmi · 2 Tamam (delvInved'den türetilir). */
  fulfillmentState: number
  /**
   * FATURA ekseni durumu (İlke 10): 0 Bekliyor · 1 Kısmi · 2 Faturalandı.
   * Teslimden BAĞIMSIZDIR — "sevk edildi ama faturalanmadı" alacak takibinin en
   * kritik penceresidir ve ancak bu alanla görülür.
   */
  billingState: number
  /**
   * Ödeme teyidi (G9): bekliyor/reddedildi iken sevk ve fatura kesimi
   * sunucuda kapalıdır. Teyit/ret entegratörün işidir; ekran yalnız gösterir.
   */
  odemeTeyidi: OdemeTeyidi
  docNote: string
  shipperCompName: string
  trackingCode: string
  shippingNote: string
  /** Satışçı/plasiyer damgası (personel kartı id; 0/boş = damgasız). */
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
  lines: OrderLineWire[]
  exchRates: { curCode: number; exchRate: number; exchRateText?: string }[]
  notes: { title: string; note: string }[]
  /** Belgenin hesap sürümü (0 = eski hesap). */
  calcVersion?: number
  /**
   * Pazaryeri/entegrasyon izi taşıyor mu (paket, ödeme, pazaryeri referansı ya
   * da entegrasyon kaynağı). Bu alanları sipariş girdisi teli taşımaz; böyle
   * bir sipariş mobil Düzelt ile baştan yazılırsa iz silinirdi.
   */
  disKaynakli?: boolean
  /** Belge altı iskonto/artırım kaydı sayısı — tam belgede dolar, listede 0. */
  belgeKayitSayisi?: number
  /** Belge altı (alt iskonto) kayıtları, sırayla — yalnız tam belgede dolar (G61 §3). */
  belgeKayitlari?: IskontoArtirimBeyani[]
}



function errMsg(e: unknown) {
  return e instanceof Error ? e.message : String(e)
}

// ---- orderClient (eski imzalarla) ----

/**
 * Proto OrderListItem → OrderWire başlığı. Liste teli satır/kur/not taşımaz
 * (GraphQL teli de çekmiyordu) — boş dizi konur. Parasal alanlar opak `Para` okunur (G5).
 */
function siparisBasligi(p: OrderListItem): OrderWire {
  return {
    uid: p.uid,
    docNum: p.docNum,
    issueDate: p.issueDate,
    issueTime: p.issueTime,
    dueDate: p.dueDate,
    transType: p.transType,
    partnerUid: p.partnerUid,
    partnerCode: p.partnerCode,
    partnerName: p.partnerName,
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
    storeUid: p.storeUid,
    storeName: p.storeName,
    customerRef: p.customerRef,
    orderState: p.orderState,
    paymentState: p.paymentState,
    fulfillmentState: p.fulfillmentState,
    billingState: p.billingState,
    odemeTeyidi: odemeTeyidiOku(p.paymentConfirmation),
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
    calcVersion: p.calcVersion,
    disKaynakli: !!p.integrationSource || !!p.externalPackageRef || !!p.marketplaceCode || !!p.paymentMethodRef
      || !!p.paymentAccountRef || !!p.shipperTaxNumber || p.shippingPayer !== 0 || Para.oku(p.paidAmount || '0').pozitifMi(),
    belgeKayitSayisi: 0,
  }
}

/**
 * Sipariş satırının hesap beyanı — fatura okumasıyla aynı kural: elle (1),
 * promosyon (4) ve fiyat listesi (5) kayıtları sırasıyla, ek vergiler (tür 2).
 * Tanınmayan beyan biçimi detay ekranını düşürmez; null döner ve Düzelt kapanır.
 */
function siparisSatirHesabi(l: OrderLine, calcVersion: number): SatirHesapBeyani | null | undefined {
  if (!calcVersion) return undefined
  try {
    return {
      kdvOrani: l.vatRate,
      istisnaKodu: l.exemptionCode,
      tevkifatKodu: l.withholdingCode,
      kayitlar: [...l.allowanceCharges]
        .filter((k) => k.source === 1 || k.source === 4 || k.source === KAYIT_KAYNAGI_FIYAT_LISTESI)
        .sort((a, b) => a.sequence - b.sequence)
        .map(iskontoArtirimOku),
      vergiler: l.taxes.filter((v) => v.taxType === 2).map((v) => {
        if (v.entryMode !== 1 && v.entryMode !== 2 && v.entryMode !== 3) throw new Error('Siparişin vergi beyan biçimi tanınmıyor.')
        return { kod: v.code, bicim: v.entryMode, deger: v.entryMode === 1 ? v.percent : v.entryMode === 2 ? v.amount : v.perUnitAmount, miktar: v.taxQuantity, istisnaKodu: v.exemptionCode }
      }),
    }
  } catch {
    return null
  }
}

/** Proto Order (tam belge) → OrderWire: başlık + satırlar + kurlar + notlar. */
function siparisTam(p: Order): OrderWire {
  const bas = siparisBasligi(p.header!)
  return {
    ...bas,
    vergiOzeti: p.taxSummary.map((v) => ({ tur: v.taxType, kod: v.code, oran: v.percent, matrah: Para.oku(v.baseAmount), tutar: Para.oku(v.amount), istisnaKodu: v.exemptionCode })),
    belgeKayitSayisi: p.allowanceCharges.length,
    // Tanınmayan beyan biçimi okumayı düşürmez: kayıtlar okunamazsa alan boş kalır, Düzelt sayı uyuşmazlığıyla kapanır.
    belgeKayitlari: (() => { try { return [...p.allowanceCharges].sort((a, b) => a.sequence - b.sequence).map(iskontoArtirimOku) } catch { return undefined } })(),
    lines: p.lines.map((l) => ({
      hesap: siparisSatirHesabi(l, bas.calcVersion ?? 0),
      promisedDate: l.promisedDate || undefined,
      priceApprovalPending: l.priceApprovalPending,
      uid: l.uid,
      allocationSequence: l.allocationSequence,
      productUid: l.productUid,
      stockStoreUid: l.stockStoreUid,
      barcode: l.barcode,
      productName: l.productName,
      brandName: l.brandName,
      modelName: l.modelName,
      mfrCode: l.mfrCode,
      productCode: l.productCode,
      quantity: Number(l.quantity),
      unit: l.unit,
      multiply: l.multiply,
      price: Para.oku(l.price),
      vatIncPrice: Para.oku(l.vatIncPrice),
      curCode: l.curCode,
      exchRate: Number(l.exchRate),
      exchRateText: l.exchRate,
      amount: Para.oku(l.amount),
      discountAmount: Para.oku(l.discountAmount),
      taxExclAmount: Para.oku(l.taxExclAmount),
      taxAmount: Para.oku(l.taxAmount),
      taxInclAmount: Para.oku(l.taxInclAmount),
      lineNote: l.lineNote,
      delvInved: Number(l.delvInved),
      priceBase: Para.oku(l.priceBase || l.price),
      baseQuantity: Number(l.baseQuantity || 0),
      paramSummary: l.paramSummary || undefined,
      params: (l.params ?? []).map((p) => ({
        paramKey: p.paramKey,
        paramLabel: p.paramLabel,
        effect: p.effect,
        unit: p.unit,
        numValue: Number(p.numValue),
        coefficient: p.coefficient,
        contribution: Para.oku(p.contribution),
      })),
    })),
    exchRates: p.exchRates.map((k) => ({ curCode: k.curCode, exchRate: Number(k.exchRate), exchRateText: k.exchRate })),
    notes: p.notes.map((n) => ({ title: n.title, note: n.note })),
  }
}


// Sayfanın gevşek girdi nesnesini tel girdisine çevirir: int64 → BigInt,
// PARASAL alanlar → STRING (md. 4). Bilinmeyen/sunucuda yoksayılan alanlar
// (satırdaki issueDate/transType/partnerUid vb.) tel'e ÇIKMAZ.
type HamBelge = Record<string, unknown>
const hs = (v: unknown) => (typeof v === 'string' ? v : '')
// Marka/model/üretici kodu: sayfa vermediyse (undefined) tele de gönderilmez;
// sunucu karttan doldurur ya da kayıtlı değeri korur. "" = kullanıcı boşalttı (G32).
const hsAlan = (v: unknown) => (typeof v === 'string' ? v : undefined)
const hn = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const hb = (v: unknown) => v === true
// Parasal: opak Para (G5) ya da eski çağıranın sayısı → kanonik metin. Para'yı
// tanımayan eski hâli sayı olmayan her değeri 0'a indiriyordu: sayfalar Para
// göndermeye geçince fiyat ve tutarlar tele sessizce "0" gitti.
const hp = (v: unknown) =>
  v instanceof Para ? v.metin() : typeof v === 'string' && v.trim() !== '' ? v : String(hn(v))
// Sayı → tel ondalık metni (miktar, kur: sözleşmede string).
const hsayi = (v: unknown) => String(hn(v))
// Kur: ondalık metin varsa kayıpsız o, yoksa sayı.
const hkur = (metin: unknown, sayi: unknown, varsayilan: number) => (typeof metin === 'string' && metin ? metin : String(hn(sayi) || varsayilan))
function telSatirlar(ham: unknown) {
  if (!Array.isArray(ham)) return []
  return ham.map((s) => {
    const l = s as HamBelge
    return {
      lineUid: hs(l.satirUid),
      allocationSequence: hn(l.allocationSequence),
      productUid: hs(l.productUid),
      barcode: hs(l.barcode),
      productName: hs(l.productName),
      brandName: hsAlan(l.brandName),
      modelName: hsAlan(l.modelName),
      mfrCode: hsAlan(l.mfrCode),
      quantity: hsayi(l.quantity),
      unit: hs(l.unit),
      multiply: hn(l.multiply),
      price: hp(l.price),
      vatIncPrice: hp(l.vatIncPrice),
      curCode: hn(l.curCode),
      exchRate: hkur(l.exchRateText, l.exchRate, 0),
      amount: hp(l.amount),
      discountAmount: hp(l.discountAmount),
      taxExclAmount: hp(l.taxExclAmount),
      taxAmount: hp(l.taxAmount),
      taxInclAmount: hp(l.taxInclAmount),
      lineNote: hs(l.lineNote),
      params: Array.isArray(l.params)
        ? (l.params as HamBelge[]).map((p) => ({ paramKey: hs(p.paramKey), numValue: hsayi(p.numValue) }))
        : [],
      // İz TAAHHÜDÜ — stok kımıldatmaz, rezervasyonu lota/partiye bağlar.
      trackAllocs: Array.isArray(l.izTahsisleri)
        ? (l.izTahsisleri as IzTahsis[]).map(izTahsisToVars)
        : [],
      // Yokluk ≠ sıfır (G32): undefined "şart yok", 0 "bugün dolmamış olsun".
      minShelfLifeDays: typeof l.minShelfLifeDays === 'number' ? l.minShelfLifeDays : undefined,
      // Set grubu damgası (G48) — yeni satışta boş; Düzelt geri gönderir.
      bundleUid: hs(l.bundleUid),
      bundleProductUid: hs(l.bundleProductUid),
      ...hesapBeyaniTel(l.hesap as SatirHesapBeyani | undefined),
      chargeAmount: hp(l.chargeAmount),
      payableAmount: hp(l.payableAmount),
      // MTO termini (G49): boş = kartın termininden hesaplanır.
      promisedDate: hs(l.promisedDate),
    }
  })
}

function telKurNot(o: HamBelge) {
  const kurlar = Array.isArray(o.exchRates)
    ? (o.exchRates as HamBelge[]).map((k) => ({ curCode: hn(k.curCode), exchRate: hkur(k.exchRateText, k.exchRate, 1) }))
    : []
  const notlar = Array.isArray(o.notes)
    ? (o.notes as HamBelge[]).map((n) => ({ title: hs(n.title), note: hs(n.note) }))
    : []
  return { kurlar, notlar }
}

export function telSiparisGirdisi(ham: unknown) {
  const o = (ham ?? {}) as HamBelge
  const { kurlar, notlar } = telKurNot(o)
  return {
    // Elle/istemci siparişinin tekrar anahtarı (G59/2): aynı anahtar + aynı
    // içerik saklı sonucu döner, farklı içerik reddedilir. Pazaryeri
    // referansı (customerRef) bunun yerine kullanılmaz.
    clientUid: hs(o.clientUid),
    docNum: hs(o.docNum),
    issueDate: hs(o.issueDate),
    issueTime: hs(o.issueTime),
    dueDate: hs(o.dueDate),
    partnerUid: hs(o.partnerUid),
    partnerName: hs(o.partnerName),
    compName: hs(o.compName),
    taxNumber: hs(o.taxNumber),
    taxOffice: hs(o.taxOffice),
    phone: hs(o.phone),
    email: hs(o.email),
    invoiceAddress: hs(o.invoiceAddress),
    invoiceDistrict: hs(o.invoiceDistrict),
    invoiceCity: hs(o.invoiceCity),
    invoiceCountry: hs(o.invoiceCountry),
    invoicePostalCode: hs(o.invoicePostalCode),
    despatchAddress: hs(o.despatchAddress),
    despatchDistrict: hs(o.despatchDistrict),
    despatchCity: hs(o.despatchCity),
    despatchCountry: hs(o.despatchCountry),
    despatchPostalCode: hs(o.despatchPostalCode),
    despatchName: hs(o.despatchName),
    curCode: hn(o.curCode),
    exchRate: hkur(o.exchRateText, o.exchRate, 1),
    vatIncluded: hb(o.vatIncluded),
    paymentTermUid: hs(o.paymentTermUid),
    // Belgenin mağazası (G21): boş = kullanıcının mağazası; başkası izinle.
    storeUid: hs(o.magazaUid),
    // personnelUid YOKLUK ≠ BOŞ: boşsa tel'e hiç çıkmaz.
    personnelUid: hs(o.personnelUid) || undefined,
    docNote: hs(o.docNote),
    shipperCompName: hs(o.shipperCompName),
    shippingFee: hp(o.shippingFee),
    trackingCode: hs(o.trackingCode),
    shippingNote: hs(o.shippingNote),
    tags: etiketleriHamdanYaz(o.etiketler),
    taxExcTotalAmount: hp(o.taxExcTotalAmount),
    taxIncTotalAmount: hp(o.taxIncTotalAmount),
    discountAmount: hp(o.discountAmount),
    taxExcAmount: hp(o.taxExcAmount),
    taxAmount: hp(o.taxAmount),
    taxIncAmount: hp(o.taxIncAmount),
    docAmount: hp(o.docAmount),
    calcVersion: hn(o.calcVersion),
    chargeAmount: hp(o.chargeAmount),
    payableAmount: hp(o.payableAmount),
    // Alt iskonto (G61 §3): belge düzeyi beyanlar sırayla; tutarı sunucu çözer.
    allowanceCharges: belgeKayitlariTel(Array.isArray(o.belgeKayitlari) ? (o.belgeKayitlari as IskontoArtirimBeyani[]) : undefined),
    lines: telSatirlar(o.lines),
    exchRates: kurlar,
    notes: notlar,
    salesChannelUid: hs(o.salesChannelUid),
    customerRef: hs(o.customerRef),
    confirm: hb(o.confirm),
    dataJson: hs(o.data),
  }
}

/** Girdinin sipariş türü (servis seçimi için); eksik tür açık hatadır. */
function girdiTuru(ham: unknown): number {
  const t = hn(((ham ?? {}) as HamBelge).transType)
  if (!t) throw new Error('Sipariş türü belirtilmedi.')
  return t
}

/**
 * Sayfalı + süzgeçli sipariş listesi (SiparisServisi.Listele) — süzgeç/toplam
 * sözleşmesi fatura.ts'te. kapanis siparişe özgüdür: 0 hepsi · 1 açık · 2 kapalı
 * (iptal yalnız "hepsi"de görünür — sunucu kuralı).
 */
export async function listOrderSayfali(
  f: BelgeListeSuzgeci & { kapanis?: number },
): Promise<BelgeListeSonucu<OrderWire>> {
  const istek = {
    pageSize: f.sayfaBoyu, query: f.arama,
    fromDate: f.baslangic ?? '', toDate: f.bitis ?? '',
    transTypes: f.transTipleri ?? [],
    closure: f.kapanis ?? 0,
  }
  const y = await numarali(
    `siparis|${JSON.stringify(istek)}`, f.sayfa,
    (pageToken) => rpcIstemci(SiparisServisi).listele({ ...istek, pageToken }),
    (r) => r.nextPageToken,
  )
  return {
    satirlar: y.orders.map(siparisBasligi),
    toplam: Number(y.totalCount),
    toplamlar: belgeListeToplamlari(y),
  }
}

export const orderClient = {
  async hesapla(order: FaturaGirdisi) {
    const y = await siparisIstemcisi(girdiTuru(order)).hesapla({ input: telSiparisGirdisi(order) })
    if (!y.calculation) throw new Error('Sunucu hesap önizlemesi döndürmedi.')
    return hesapYanitiCoz(y.calculation)
  },
  /** Sipariş listesi — Connect teli (ticari.v1.evrak.SiparisServisi/Listele). */
  async listOrder(_args: { pageSize?: number }) {
    const yanit = await rpcIstemci(SiparisServisi).listele({ pageSize: _args.pageSize ?? 200 })
    return { data: yanit.orders.map(siparisBasligi) }
  },

  /** Tek sipariş (satırlarla) — Connect teli (SiparisServisi/Getir). */
  async getOrder(_args: { uid: string }) {
    try {
      const yanit = await rpcIstemci(SiparisServisi).getir({ uid: _args.uid })
      return { item: yanit.order ? siparisTam(yanit.order) : undefined }
    } catch (e) {
      if (isRpcBulunamadi(e)) return { item: undefined }
      throw e
    }
  },

  async createOrder(_args: { order: unknown }) {
    try {
      const yanit = await siparisIstemcisi(girdiTuru(_args.order)).olustur({
        input: telSiparisGirdisi(_args.order),
      })
      return {
        success: true as const,
        item: yanit.order ? siparisBasligi(yanit.order) : undefined,
        message: '',
      }
    } catch (e) {
      return { success: false as const, item: undefined, message: errMsg(e) }
    }
  },

  async updateOrder(_args: { uid: string; order: unknown; revision?: bigint }) {
    try {
      const yanit = await siparisIstemcisi(girdiTuru(_args.order)).guncelle({
        uid: _args.uid,
        revision: _args.revision ?? 0n,
        input: telSiparisGirdisi(_args.order),
      })
      return {
        success: true as const,
        item: yanit.order ? siparisBasligi(yanit.order) : undefined,
        message: '',
      }
    } catch (e) {
      return { success: false as const, item: undefined, message: errMsg(e) }
    }
  },

  async deleteOrder(_args: { uid: string; transType: number }) {
    try {
      await siparisIstemcisi(_args.transType).sil({ uid: _args.uid })
      return { success: true as const, message: '' }
    } catch (e) {
      return { success: false as const, message: errMsg(e) }
    }
  },

  /** Siparişi onaylar (Taslak → Onaylı) — stok rezerve edilir (Anayasa İlke 3). */
  async confirmOrder(_args: { uid: string; transType: number; revision?: bigint }) {
    try {
      const yanit = await siparisIstemcisi(_args.transType).onayla({ uid: _args.uid, revision: _args.revision ?? 0n })
      return {
        success: true as const,
        item: yanit.order ? siparisBasligi(yanit.order) : undefined,
        message: '',
      }
    } catch (e) {
      return { success: false as const, item: undefined, message: errMsg(e) }
    }
  },

  /** Siparişi iptal eder (Taslak|Onaylı → İptal) — rezervasyon serbest bırakılır. */
  async cancelOrder(_args: { uid: string; transType: number }) {
    try {
      const yanit = await siparisIstemcisi(_args.transType).iptal({ uid: _args.uid, reasonCode: '', reasonNote: '' })
      return {
        success: true as const,
        item: yanit.order ? siparisBasligi(yanit.order) : undefined,
        message: '',
      }
    } catch (e) {
      return { success: false as const, item: undefined, message: errMsg(e) }
    }
  },
}

/**
 * Fiyat onayı bekleyen MTO satırının kapısını açar (G49) — onaylanmadan
 * satıra üretim fişi bağlanamaz, satır sevk/fatura edilemez. Fiyat değişikliği
 * gerekiyorsa belge normal düzenlemeyle güncellenir; bu uç yalnız bayrağı kapatır.
 */
export async function siparisSatirFiyatOnayla(orderLineUid: string): Promise<void> {
  await rpcIstemci(AlinanSiparisServisi).satirFiyatOnayla({ lineUid: orderLineUid })
}

/**
 * Serbest kanal siparişini ÇAĞIRANIN mağazasına üstlenir (G24).
 *
 * Hedef mağaza GÖNDERİLMEZ: sunucu token'dan okur (G8). "Şu siparişi şu
 * mağazaya ata" diyebilen bir uç, mağaza izolasyonunu istemcinin eline
 * verirdi — kullanıcı yalnız "bunu ben yapacağım" diyebilir.
 *
 * Rezervasyon iki bacakla taşınır; fiziksel stok taşınmaz. Sevkiyatı başlamış
 * sipariş üstlenilemez. Hedefin satılabilir stoku yetmezse eksiye düşemeyen
 * üründe sunucu sabit kodla (`USTLENME_STOK_YETERSIZ`) reddeder; eksiye
 * düşebilen üründe üstlenme yapılır ve dönen uyarılar kullanıcıya gösterilir
 * (metin sunucudandır, istemci yeniden yazmaz — G35).
 */
export async function siparisMagazamaAl(uid: string): Promise<{ uyarilar: string[] }> {
  const y = await rpcIstemci(AlinanSiparisServisi).ustlen({ uid })
  return { uyarilar: [...y.warnings] }
}

/**
 * Siparişi ELLE kapatır (tür servisi `Kapat`): açık miktarlar iptal
 * sayılır, rezervasyon serbest kalır. Sevk/fatura kapanışından (G20) farkı,
 * kalan malın hiç gelmeyeceğine operatörün karar vermesidir — gerekçe
 * belgeye yazılır ve denetim izine düşer.
 */
export async function siparisKapat(uid: string, transType: number, reason = ''): Promise<void> {
  await siparisIstemcisi(transType).kapat({ uid, reason })
}

/** Siparişi onaylar; hata kodu korunur (G35). Onay stok rezerve eder. */
export async function siparisOnaylaDogrula(uid: string, transType: number, revision = 0n): Promise<OrderWire> {
  const y = await siparisIstemcisi(transType).onayla({ uid, revision })
  if (!y.order) throw new Error('Sipariş onay sonucu alınamadı.')
  return siparisBasligi(y.order)
}

/** Siparişi iptal eder; rezervasyon serbest kalır. Hata kodu korunur. */
export async function siparisIptalDogrula(uid: string, transType: number): Promise<OrderWire> {
  const y = await siparisIstemcisi(transType).iptal({ uid, reasonCode: '', reasonNote: '' })
  if (!y.order) throw new Error('Sipariş iptal sonucu alınamadı.')
  return siparisBasligi(y.order)
}

/**
 * Açık siparişi baştan yazar (tür servisi `Guncelle`). Hata kodu korunur
 * (G35): iptal/tamamlanmış ya da karşılanmış siparişin reddi sunucudadır.
 * `revision` okunan belgenin revizyonudur; eskiyse sunucu reddeder.
 */
export async function siparisGuncelleDogrula(uid: string, order: FaturaGirdisi, revision = 0n) {
  const y = await siparisIstemcisi(order.transType).guncelle({ uid, revision, input: telSiparisGirdisi(order) })
  if (!y.order) throw new Error('Sipariş düzeltme sonucu alınamadı.')
  return siparisBasligi(y.order)
}

/**
 * Siparişi kaydeder. Girdi `clientUid` taşır; sonucu belirsiz kayıt aynı
 * dondurulmuş girdiyle tekrar gönderilir ve ikinci sipariş doğmaz.
 */
export async function siparisOlusturDogrula(order: FaturaGirdisi) {
  const y = await siparisIstemcisi(order.transType).olustur({ input: telSiparisGirdisi(order) })
  if (!y.order) throw new Error('Sipariş kayıt sonucu alınamadı.')
  return siparisBasligi(y.order)
}
