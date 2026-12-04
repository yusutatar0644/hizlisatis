import { isRpcBulunamadi, rpcIstemci } from './connect'
import { Para } from '@/govde/ortak/para'
import { TaslakServisi } from '../rpc/ticari/v1/taslak/taslak_pb'
import type { Draft, DraftListItem } from '../rpc/ticari/v1/taslak/taslak_pb'
import { numarali } from './sayfalama'
import { faturaHesapIstegi, hesapSonucunuUygula, invoiceClient, type FaturaGirdisi } from './fatura'
import { taslakListeToplamlari, type TaslakListeToplamlari } from './belge-liste-toplami'

/**
 * Taslak (basket) katmanı — tüm belge formları (fatura/irsaliye/teklif/sipariş)
 * için ortak. Tel: Connect (ticari.v1.taslak.TaslakServisi).
 *
 * Satırlar/ödemeler YAPISAL tablolara (basket_line / basket_payment) yazılır;
 * formun satır/ödeme DIŞI durumu `data` (jsonb) içinde tutulur. Geri yükleme:
 * `data` → temel form; `lines`/`payments` → yapısal tablolardan bindirilir.
 *
 * POS'un askıya alınan satışı da burada yaşar (status "suspended") — ayrı tablo
 * yoktur, ayrım `status` alanındadır.
 */

export interface DraftListRow {
  uid: string
  /** Belge türü — taslak hangi editörde açılacak (alış / satış) buradan seçilir. */
  transType: number
  docNum: string
  title: string
  /** Cari UID'si — kod belgede taşınmaz, sunucu damgalar (partnerKod). */
  partnerUid: string
  /** Cari kodu — SUNUCU damgalar; istemci cari kataloğu çekmez. */
  partnerKod: string
  partnerName: string
  taxNumber: string
  amount: Para
  issueDate: string
  updatedAt: string
}

/** Yapısal taslak satırı — form hareket satırının wire karşılığı. */
// NOT: bu tip PROTO sözleşmesinin (ticari.v1.BasketLine) görünümüdür ve alan
// adları oradan gelir. Sunucu tarafında basket_line invoice_line'a aynalandı
// (cins → card_type, cur_code metin → sayı) ama proto alanı SİLİNMEZ/
// YENİDEN ADLANDIRILMAZ (G30): yeni alanlar eklenip istemciler geçtikten
// sonra buradaki adlar da güncellenecek.
export interface DraftLine {
  lineNo: number
  /** Kartın UID'si ('' = kartsız satır). */
  productUid?: string
  cins: string
  barcode: string
  /** Kartın güncel kodu — yalnız okunur (satırda saklanmaz); tele GİTMEZ (G14). */
  productCode?: string
  /**
   * Marka/model/üretici kodu: `undefined` = tele gönderilmez, sunucu ürün
   * kartından doldurur (yeni satır) ya da kayıtlı değeri korur. Boş metin
   * "boş yaz" demektir (G32); yalnız kullanıcı boşalttıysa verilir.
   */
  brandName?: string
  modelName?: string
  mfrCode?: string
  productName: string
  quantity: number
  unit: string
  multiply: number
  price: Para
  curCode: string
  kdv: number
  amount: Para
  /** Çok değişken kısım (vergiler[]+iskontolar[]) — jsonb string. */
  data: string
}

/** Yapısal taslak ödemesi. */
export interface DraftPayment {
  exchRateText?: string
  exchRateCurCode?: string
  sourcePaymentUid?: string
  sourcePaymentRevision?: bigint
  tip: string
  payAccountUid: string
  payAccountName: string
  description: string
  amount: Para
  curCode: string
}

export interface SaveDraftInput {
  calculation?: FaturaGirdisi
  transType: number
  /**
   * Taslak durumu — "draft" (belge formu taslağı, varsayılan), "suspended"
   * (POS askıya alınan satış) veya "recalled" (askı bir kasada çağrılmış,
   * çifte çağırma kilidi — bkz. pos/aski.ts). Liste süzgeci de aynı değeri
   * kullanır; akışlar aynı tabloda yaşar ama birbirinin listesine karışmaz.
   */
  status?: string
  docNum: string
  title: string
  partnerUid: string
  partnerName: string
  taxNumber: string
  issueDate: string
  amount: Para
  /** Satır/ödeme DIŞI form durumu — data (jsonb) içine gider. */
  rest: unknown
  lines: DraftLine[]
  payments: DraftPayment[]
}

function errMsg(e: unknown) {
  return e instanceof Error ? e.message : String(e)
}

function toInput(input: SaveDraftInput) {
  const calculation = input.calculation ? faturaHesapIstegi(input.calculation).invoice : undefined
  return {
    transType: input.transType,
    status: input.status || 'draft',
    docNum: input.docNum.trim(),
    title: input.title.trim(),
    partnerUid: input.partnerUid,
    partnerName: input.partnerName.trim(),
    taxNumber: input.taxNumber.trim(),
    issueDate: input.issueDate || '',
    // G5: para tel'de string.
    taxIncTotalAmount: calculation?.taxIncTotalAmount ?? input.amount.metin(),
    docAmount: calculation?.docAmount ?? input.amount.metin(),
    calculation,
    data: JSON.stringify(input.rest),
    lines: input.lines.map((l, i) => ({
      lineNo: l.lineNo,
      cardType: 0,
      productUid: l.productUid ?? '',
      currency: 0,
      kind: l.cins,
      barcode: l.barcode,
      brandName: l.brandName,
      modelName: l.modelName,
      mfrCode: l.mfrCode,
      productName: l.productName,
      unit: l.unit,
      curCode: l.curCode,
      vatRate: l.kdv,
      data: l.data,
      quantity: String(l.quantity),
      multiply: l.multiply,
      price: l.price.metin(),
      amount: l.amount.metin(),
      ...(calculation?.lines[i] ? {
        productUid: calculation.lines[i].productUid, currency: calculation.lines[i].curCode,
        price: calculation.lines[i].price, amount: calculation.lines[i].amount,
        quantity: calculation.lines[i].quantity, multiply: Number(calculation.lines[i].multiply),
      } : {}),
    })),
    payments: input.payments.map((p) => ({
      exchRate: p.exchRateText ?? '',
      sourcePaymentUid: p.sourcePaymentUid ?? '',
      sourcePaymentRevision: p.sourcePaymentRevision ?? 0n,
      exchRateCurCode: p.exchRateCurCode ?? '',
      method: p.tip,
      payAccountUid: p.payAccountUid,
      payAccountName: p.payAccountName,
      description: p.description,
      amount: p.amount.metin(),
      curCode: p.curCode,
    })),
  }
}

/** Taslağı kaydeder (yeni) veya günceller (existingUid varsa). */
export async function saveDraft(
  input: SaveDraftInput,
  existingUid?: string | null,
): Promise<{ success: boolean; uid?: string; message?: string }> {
  try {
    if (input.calculation) {
      const hesap = await invoiceClient.hesapla(input.calculation)
      input = { ...input, calculation: hesapSonucunuUygula(input.calculation, hesap) }
    }
    const uc = rpcIstemci(TaslakServisi)
    if (existingUid) {
      await uc.guncelle({ uid: existingUid, revision: 0n, input: toInput(input) })
      return { success: true, uid: existingUid }
    }
    const yanit = await uc.olustur({ input: toInput(input) })
    return { success: true, uid: yanit.draft?.header?.uid }
  } catch (e) {
    return { success: false, message: errMsg(e) }
  }
}

/** Tel'deki taslak başlığını liste satırına çevirir (tek eşleyici, iki çağıran). */
function taslakBasligi(b: DraftListItem): DraftListRow {
  return {
    uid: b.uid,
    transType: b.transType,
    docNum: b.docNum,
    title: b.title,
    partnerUid: b.partnerUid,
    partnerKod: b.partnerCode,
    partnerName: b.partnerName,
    taxNumber: b.taxNumber,
    amount: Para.oku(b.taxIncTotalAmount),
    issueDate: b.issueDate,
    updatedAt: zamanMetni(b),
  }
}

/**
 * Belirli belge türünün taslaklarını listeler (status varsayılanı "draft").
 * SAYFASIZDIR: POS askısı ve mobil park ekranı bunu çağırır — oralarda kayıt
 * sayısı yapısal olarak azdır. Sayfalı ekran listDraftsSayfali kullanır.
 */
export async function listDrafts(
  transType: number | number[],
  status = 'draft',
): Promise<DraftListRow[]> {
  // transType 0/negatif "süzgeç yok" demektir ve tel'de ALAN GÖNDERİLMEYEREK
  // anlatılır — sunucu tarafında da 0 zaten süzmüyor.
  const yanit = await rpcIstemci(TaslakServisi).listele({
    transType: typeof transType === 'number' && transType > 0 ? transType : undefined,
    transTypes: Array.isArray(transType) ? transType : [],
    status,
  })
  return yanit.drafts.map(taslakBasligi)
}

/** Sayfalı taslak listesinin süzgeci — evrak listelerindeki ikiziyle aynı alanlar. */
export interface TaslakListeSuzgeci {
  arama: string
  /** "YYYY-AA-GG"; boş = sınırsız. */
  baslangic?: string
  bitis?: string
  /** Doluysa yalnız bu evrak türleri (yön sekmesi bundan kurulur). */
  transTipleri?: number[]
  /** Boş = "draft"; "suspended" POS askısıdır. */
  status?: string
  sayfa: number
  sayfaBoyu: number
}

/** Sayfalı taslak listesinin sonucu. */
export interface TaslakListeSonucu {
  satirlar: DraftListRow[]
  toplam: number
  /**
   * Süzgece uyan TÜM taslakların para kırılımlı tutar toplamı (sayfanın
   * değil) — SUNUCUDAN gelir (G41, G62 §4); ekran sayfa satırlarını toplamaz.
   */
  toplamlar: TaslakListeToplamlari
}

/** Sayfalı + süzgeçli taslak listesi (TaslakServisi.Listele). */
export async function listDraftsSayfali(f: TaslakListeSuzgeci): Promise<TaslakListeSonucu> {
  const istek = {
    status: f.status ?? 'draft',
    pageSize: f.sayfaBoyu,
    query: f.arama,
    fromDate: f.baslangic ?? '',
    toDate: f.bitis ?? '',
    transTypes: f.transTipleri ?? [],
  }
  const y = await numarali(`taslak|${JSON.stringify(istek)}`, f.sayfa,
    (pageToken) => rpcIstemci(TaslakServisi).listele({ ...istek, pageToken }), (r) => r.nextPageToken)
  return {
    satirlar: y.drafts.map(taslakBasligi),
    toplam: Number(y.totalCount),
    toplamlar: taslakListeToplamlari(y),
  }
}

/**
 * Liste satırının "son dokunma" damgası. GraphQL'de ISO metin geliyordu; tel'de
 * Timestamp'tir ve ISO'ya geri çevrilir — çağıranlar (POS askı listesi, park
 * ekranı) metin bekliyor ve sıralama/gösterim ona göre yazılmış.
 */
function zamanMetni(b: DraftListItem): string {
  const ts = b.updatedAt ?? b.createdAt
  if (!ts) return ''
  return new Date(Number(ts.seconds) * 1000 + Math.floor(ts.nanos / 1e6)).toISOString()
}

export interface DraftFull<T> {
  rest: T | null
  /** Header'daki cari UID'si — kesinleştirmede (Kaydet) zorunlu. */
  partnerUid: string
  lines: DraftLine[]
  payments: DraftPayment[]
  // Başlık alanları — kayıt yerinde güncellenirken (askı claim/geri bırakma,
  // askıya ekleme) numara ve künye korunarak yeniden yazılabilsin diye döner.
  status: string
  docNum: string
  title: string
  partnerName: string
  taxNumber: string
  issueDate: string
  amount: Para
}

/** Taslağın tam durumunu (rest jsonb + yapısal satır/ödeme) çözerek döner. */
export async function getDraft<T>(uid: string): Promise<DraftFull<T> | null> {
  let item: Draft | undefined
  try {
    item = (await rpcIstemci(TaslakServisi).getir({ uid })).draft
  } catch (e) {
    if (isRpcBulunamadi(e)) return null
    throw e
  }
  const h = item?.header
  if (!item || !h) return null
  let rest: T | null = null
  try {
    rest = h.data ? (JSON.parse(h.data) as T) : null
  } catch {
    rest = null
  }
  return {
    rest,
    partnerUid: h.partnerUid,
    lines: item.lines.map((l) => ({
      lineNo: l.lineNo,
      productUid: l.productUid,
      cins: l.kind,
      barcode: l.barcode,
      productCode: l.productCode,
      brandName: l.brandName,
      modelName: l.modelName,
      mfrCode: l.mfrCode,
      productName: l.productName,
      quantity: Number(l.quantity),
      unit: l.unit,
      multiply: l.multiply,
      price: Para.oku(l.price),
      curCode: l.curCode,
      kdv: l.vatRate,
      amount: Para.oku(l.amount),
      data: l.data,
    })),
    payments: item.payments.map((p) => ({
      exchRateText: p.exchRate,
      exchRateCurCode: p.exchRateCurCode,
      sourcePaymentUid: p.sourcePaymentUid,
      sourcePaymentRevision: p.sourcePaymentRevision,
      tip: p.method,
      payAccountUid: p.payAccountUid,
      payAccountName: p.payAccountName,
      description: p.description,
      amount: Para.oku(p.amount),
      curCode: p.curCode,
    })),
    status: h.status,
    docNum: h.docNum,
    title: h.title,
    partnerName: h.partnerName,
    taxNumber: h.taxNumber,
    issueDate: h.issueDate,
    amount: Para.oku(h.taxIncTotalAmount),
  }
}

/**
 * Taslağı siler. Taslak kesin belgeye dönüştüğü için siliniyorsa `donusenBelgeUid`
 * o belgenin uid'idir: sunucu belgeyi doğrularsa silmeyi denetim kaydına yazmaz.
 * Elle silmede verilmez — silme taslağın tam hâliyle denetime düşer.
 */
export async function deleteDraft(uid: string, donusenBelgeUid?: string): Promise<boolean> {
  await rpcIstemci(TaslakServisi).sil({ uid, convertedDocUid: donusenBelgeUid ?? '' })
  return true
}
