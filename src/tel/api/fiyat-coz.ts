import { Para } from '@/govde/ortak/para'
import { rpcIstemci } from './connect'
import { FiyatCozucuServisi, type PriceResolveResult } from '../rpc/ticari/v1/satispolitikalari/fiyat_cozucu_pb'

/**
 * Fiyat çözücü uçları (Omnichannel Anayasası İlke 2 — TEK çözücü).
 * Connect teli: ticari.v1.satispolitikalari.FiyatCozucuServisi.
 *
 * "Bu ürün, bu bağlamda, kaça satılır?" sorusunun tek cevap yeri backend'dir:
 * zincir (kart → liste → kanal formülü → ödeme koşulu), kademeli
 * fiyat ve tarihli satırlar orada çözülür. İstemci hesap yapmaz, sorar.
 *
 * İKİ AYRI SORU, İKİ AYRI UÇ:
 *  - `fiyatCoz`/`fiyatCozToplu` HAM fiyatı verir: kartın parasında, kartın KDV
 *    rejiminde. Fiyat listesi ekranı gibi "kartın kendi sayısı" gereken yerler
 *    bunu kullanır.
 *  - `belgeFiyatiCoz` o sayıyı EVRAĞIN düzenine çevirir (KDV dahil/hariç, para,
 *    kur), kanalın yuvarlama kuralını ÇEVRİMDEN SONRA uygular ve satırın iki
 *    değerini birlikte döner. Belge sayfaları bunu
 *    kullanır — dönüşüm eskiden istemcideydi ve her head kendi kopyasını
 *    taşıyordu (G5: kayıp sessizdi).
 *
 * Sözleşme alan adları İngilizce (md. 7); görünüm modeli Türkçe adlarını korur.
 */

export interface CozulenFiyat {
  /** Çözücünün ürettiği ham fiyat (KDV durumu kartın bayrağına tabidir). */
  salePrice: Para
  curCode: number
  /** liste | temel | yok */
  katman: string
  listeUid: string
  /** acik | kanal-ezme | cari | grup | kanal | yok */
  listeKaynagi: string
  /** Uygulanan formül zinciri (boş = net fiyat). */
  formul: string
  odemeKosuluUid: string
  /** Koşulun uyguladığı formül (boş = koşul fiyatı değiştirmedi). */
  odemeFormulu: string
  /** Fiyatı veren listenin satır iskonto önerisi; null = öneri yok (G32). */
  listeIskontosu: ListeIskontosuOnerisi | null
}

/**
 * Fiyat listesinin satır iskonto ÖNERİSİ (G10/G61) — fiyata katılmaz; evrakta
 * "fiyat listesi" kaynaklı (kaynak 5) satır kaydı olarak uygulanır ve kayıtta
 * `priceListUid`/`priceListRowUid` ile aynen gönderilir. Oran yeniden çözülmez.
 */
export interface ListeIskontosuOnerisi {
  /** Yüzde, kanonik ondalık metin ("5" = %5). */
  oran: string
  /** Önerinin kaynağı olan fiyat listesi. */
  listeUid: string
  /** Liste satırı; '' = oran listenin genelinden geldi. */
  satirUid: string
}

/**
 * Tel önerisini görünüm modeline indirger. Alan YOKSA öneri yoktur (G32:
 * `?? null`, sıfıra çevrilmez); sıfır oran ve kaynaksız öneri de öneri sayılmaz
 * — kaynağı olmayan kayıt "fiyat listesi" kaydı olarak gönderilemez.
 */
export function listeIskontosuOku(r: { listDiscountPercent?: string; listDiscountListUid: string; listDiscountRowUid: string }): ListeIskontosuOnerisi | null {
  const ham = (r.listDiscountPercent ?? '').trim()
  const listeUid = (r.listDiscountListUid ?? '').trim()
  if (!ham || !listeUid) return null
  const oran = Para.oku(ham)
  if (!oran.pozitifMi()) return null
  return { oran: oran.metin(), listeUid, satirUid: (r.listDiscountRowUid ?? '').trim() }
}

export interface FiyatCozBaglami {
  /** Cari kartı — liste çözümünde cari > grup > kanal sırası işler. */
  partnerUid?: string
  /** Ödeme koşulu — listenin bu koşul için formülü fiyata uygulanır. */
  paymentTermUid?: string
  /** YYYY-MM-DD (boş = bugün) — tarihli liste/fiyat pencereleri için. */
  date?: string
}

/** Ürün/miktar dışındaki ortak bağlam — tekil ve toplu uç aynı kümeyi paylaşır. */
function baglamProto(baglam: FiyatCozBaglami) {
  return {
    partnerUid: baglam.partnerUid ?? '',
    asOfDate: baglam.date ?? '',
    paymentTermUid: baglam.paymentTermUid ?? '',
  }
}

function cozulenFiyat(r: PriceResolveResult): CozulenFiyat {
  return {
    salePrice: Para.oku(r.salePrice),
    curCode: r.curCode,
    katman: r.layer,
    listeUid: r.priceListUid,
    listeKaynagi: r.listSource,
    formul: r.formula,
    odemeKosuluUid: r.paymentTermUid,
    odemeFormulu: r.paymentFormula,
    listeIskontosu: listeIskontosuOku(r),
  }
}

export async function fiyatCoz(
  productUid: string,
  baglam: FiyatCozBaglami,
  quantity = 1,
): Promise<CozulenFiyat> {
  const yanit = await rpcIstemci(FiyatCozucuServisi).coz({
    context: baglamProto(baglam),
    productUid,
    quantity: String(quantity),
  })
  if (!yanit.result) throw new Error('Fiyat çözülemedi.')
  return cozulenFiyat(yanit.result)
}

export interface TopluFiyatSatiri {
  productUid: string
  /** Hata varsa null. */
  sonuc: CozulenFiyat | null
  /** Boş = çözüldü. Çözülemeyen satır diğerlerini düşürmez. */
  hata: string
}

/**
 * Aynı bağlamda birden çok ürünü TEK turda çözer — ödeme koşulu değişince
 * belge satırları yeniden fiyatlanırken kullanılır (50 satır = 50 tur değil).
 */
export async function fiyatCozToplu(
  items: { productUid: string; quantity: number }[],
  baglam: FiyatCozBaglami,
): Promise<TopluFiyatSatiri[]> {
  if (items.length === 0) return []
  const yanit = await rpcIstemci(FiyatCozucuServisi).topluCoz({
    context: baglamProto(baglam),
    items: items.map((i) => ({ productUid: i.productUid, quantity: String(i.quantity) })),
  })
  return yanit.rows.map((r) => ({
    productUid: r.productUid,
    // Çözülemeyen satır diğerlerini düşürmez: sonuç boş, hata dolu gelir.
    sonuc: r.result ? cozulenFiyat(r.result) : null,
    hata: r.error,
  }))
}

// ── Satır şablonları (FiyatCozucuServisi.SatirSablonuListele) ─────────────────

/** SatirSablonlari'nın tek istekte kabul ettiği en çok ürün (Core `SatirSablonuSiniri`). */
export const SATIR_SABLONU_SINIRI = 1000

/**
 * Ürünlerin stok takip tipi TEK istekte (SatirBilestir'in girdisiz çağrısının toplu
 * hâli; 1000'lik parçalar). Yanıtta olmayan ürün haritada yoktur. Belge açılışı ürün
 * başına istek göndermez — istek bütçesi büyük belgede tükenmesin (G55).
 */
export async function satirTakipTipleri(productUids: readonly string[]): Promise<Map<string, number>> {
  const tekil = [...new Set(productUids)]
  const sonuc = new Map<string, number>()
  for (let i = 0; i < tekil.length; i += SATIR_SABLONU_SINIRI) {
    const y = await rpcIstemci(FiyatCozucuServisi).satirSablonuListele({
      productUids: tekil.slice(i, i + SATIR_SABLONU_SINIRI),
    })
    for (const o of y.items) sonuc.set(o.productUid, o.trackMethod)
  }
  return sonuc
}

// ── Satır parametre bileşimi (FiyatCozucuServisi.SatirHesapla) ──────────
// Motor SUNUCUDADIR (service/parametre_motoru.go) — belge kaydı aynı formülle
// koşar; canlı önizleme ile kayıt asla ayrışmaz. params boş çağrılırsa yalnız
// şablon döner (satır paneli bununla kurulur).

export interface SatirParametreTanimi {
  key: string
  label: string
  effect: number // 0 bilgi · 1 miktar çarpanı · 2 fiyat sabiti · 3 fiyat çarpanı
  unit: string
  coefficient: number
  min?: number
  max?: number
  defaultValue?: number
}

export interface SatirBilesimi {
  template: SatirParametreTanimi[]
  /** Bileşik birim fiyat — parametresiz üründe priceBase aynen döner. */
  price: Para
  baseQuantity: number
  /** Ürünün stok takip tipi (BİT alanı: 1 seri · 2 lot · 3 ikisi). */
  trackMethod: number
}

export async function satirBilestir(
  productUid: string,
  priceBase: Para | number,
  quantity: number,
  unitMultiply: number,
  params: { paramKey: string; numValue: number }[],
  /**
   * KDV bağlamı: parametre parası KDV HARİÇ tanımlıdır; belge KDV
   * dahilse sunucu fiyat sabitini satırın oranıyla brütleştirir. Verilmezse
   * KDV hariç varsayılır.
   */
  vergi?: { kdvDahil: boolean; kdvOran: number },
): Promise<SatirBilesimi> {
  const y = await rpcIstemci(FiyatCozucuServisi).satirHesapla({
    productUid,
    priceBase: (priceBase instanceof Para ? priceBase : Para.sayidan(priceBase)).metin(),
    quantity: String(quantity),
    unitMultiply,
    params,
    vatIncluded: vergi?.kdvDahil ?? false,
    vatRate: String(vergi?.kdvOran ?? 0),
  })
  return {
    template: y.template.map((t) => ({
      key: t.key,
      label: t.label,
      effect: t.effect,
      unit: t.unit,
      coefficient: t.coefficient,
      min: t.min,
      max: t.max,
      defaultValue: t.defaultValue,
    })),
    price: Para.oku(y.price),
    baseQuantity: Number(y.baseQuantity),
    trackMethod: y.trackMethod,
  }
}

// ── Set patlatma önizlemesi (FiyatCozucuServisi.SetDagilimiOnizle) ─────────

/** Setin bir bileşeninin dağıtılmış payı (G48). */
export interface SetOnizlemeSatiri {
  productUid: string
  productName: string
  unit: string
  quantity: string
  vatRate: string
  /** Dağıtılmış KDV hariç/dahil birim fiyat (5 hane). */
  price: Para
  vatIncPrice: Para
  taxExclAmount: Para
  taxAmount: Para
  /** Grup payı — Σ paylar set toplamını kuruşu kuruşuna verir. */
  taxInclAmount: Para
  cardType: number
}

export interface SetOnizleme {
  items: SetOnizlemeSatiri[]
  toplamTaxExcl: Para
  toplamTax: Para
  toplamTaxIncl: Para
}

/**
 * Set satırının bileşen dağılım ÖNİZLEMESİ — belge kaydındaki patlatmayla aynı
 * matematik (sunucuda, tek yer). Kayıt yine SET satırıyla gönderilir; bu uç
 * yalnız gösterimdir. brutToplam boş ise sunucu çözücü fiyatından türetir.
 */
export async function setPatlatOnizle(
  setUid: string,
  quantity: number,
  brutToplam?: Para,
  salesChannelUid = '',
  partnerUid = '',
): Promise<SetOnizleme> {
  const yanit = await rpcIstemci(FiyatCozucuServisi).setDagilimiOnizle({
    setUid,
    quantity: String(quantity),
    grossTotal: brutToplam?.pozitifMi() ? brutToplam.metin() : '',
    salesChannelUid,
    partnerUid,
  })
  return {
    items: yanit.items.map((c) => ({
      productUid: c.productUid,
      productName: c.productName,
      unit: c.unit,
      quantity: c.quantity,
      vatRate: c.vatRate,
      price: Para.oku(c.price),
      vatIncPrice: Para.oku(c.vatIncPrice),
      taxExclAmount: Para.oku(c.taxExclAmount),
      taxAmount: Para.oku(c.taxAmount),
      taxInclAmount: Para.oku(c.taxInclAmount),
      cardType: c.cardType,
    })),
    toplamTaxExcl: Para.oku(yanit.totalTaxExcl),
    toplamTax: Para.oku(yanit.totalTax),
    toplamTaxIncl: Para.oku(yanit.totalTaxIncl),
  }
}

// ---------------------------------------------------------------------------
// Belge satır fiyatı — zincirin ham sayısı EVRAĞIN düzenine çevrilmiş hâli.
// ---------------------------------------------------------------------------

export interface BelgeDuzeni {
  /** Belge "KDV Dahil" modunda mı. */
  kdvDahil: boolean
  /** Belgenin parası (0 = kartın parası, çevrim yok). */
  curCode?: number
  /** Belgenin kuru — belgeye damgalanan kur; boş = sunucu son kuru okur. */
  kur?: number
  /** Alış belgesi mi — alışta çözücü koşmaz, kartın alış kolonu tabandır. */
  alis?: boolean
}

export interface BelgeSatirFiyati {
  productUid: string
  /** KDV HARİÇ, belgenin parasında. */
  fiyatHaric: Para
  /** KDV DAHİL, belgenin parasında. */
  fiyatDahil: Para
  vatRate: number
  /** Kartın fiyatı KDV dahil mi — "neden bu sayı" sorusunun cevabı. */
  kartKdvDahil: boolean
  kartCurCode: number
  katman: string
  /** Liste iskonto önerisi; null = yok. Alış belgesinde çözücü koşmaz, öneri gelmez. */
  listeIskontosu: ListeIskontosuOnerisi | null
  /**
   * Kartın parası belgeninkinden farklıysa fiyatın kaynağı (sunucudan, G2):
   * kartın parasında, belgenin KDV rejiminde birim fiyat ve kartın TL kuru.
   * Yok = aynı parada ya da fiyat yok (G32). Ekran "10,00 USD × 41,62" gösterir.
   */
  kartKaynagi?: KartFiyatKaynagi | null
  /** Dolu = bu satır çözülemedi; diğer satırlar geçerlidir. */
  hata: string
}

export interface KartFiyatKaynagi {
  /** Kartın parasında birim fiyat (belgenin KDV rejiminde, dört hane). */
  fiyat: Para
  /** Kartın parasının TL kuru — telin ondalık metni. */
  kur: string
}

function sayi(s: string): number {
  const n = Number(s)
  return Number.isFinite(n) ? n : 0
}

/**
 * Belge satır fiyatlarını TEK turda çözer.
 *
 * Dönen dizi girdiyle hizalıdır. Çözülemeyen satır `hata` alanıyla döner ve
 * çağıran o satıra DOKUNMAZ — tek bozuk kart belgeyi düşürmez.
 */
export async function belgeFiyatiCoz(
  urunler: { productUid: string; miktar?: number }[],
  baglam: FiyatCozBaglami,
  duzen: BelgeDuzeni,
): Promise<BelgeSatirFiyati[]> {
  if (urunler.length === 0) return []
  const yanit = await rpcIstemci(FiyatCozucuServisi).belgeFiyatiCoz({
    context: {
      vatIncluded: duzen.kdvDahil,
      curCode: duzen.curCode ?? 0,
      exchRate: duzen.kur != null && duzen.kur > 0 ? String(duzen.kur) : '',
      purchase: duzen.alis ?? false,
      resolve: baglamProto(baglam),
    },
    items: urunler.map((u) => ({
      productUid: u.productUid,
      quantity: String(u.miktar && u.miktar > 0 ? u.miktar : 1),
    })),
  })
  return yanit.rows.map((r) => ({
    productUid: r.productUid,
    fiyatHaric: Para.oku(r.docPrice),
    fiyatDahil: Para.oku(r.docVatIncPrice),
    vatRate: sayi(r.vatRate),
    kartKdvDahil: r.cardVatIncluded,
    kartCurCode: r.cardCurCode,
    katman: r.layer,
    listeIskontosu: r.error ? null : listeIskontosuOku(r),
    kartKaynagi: !r.error && r.cardPrice != null && r.cardExchRate != null
      ? { fiyat: Para.oku(r.cardPrice), kur: r.cardExchRate }
      : null,
    hata: r.error,
  }))
}
