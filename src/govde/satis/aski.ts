// Askı: açık sepetin sunucudaki ortak listede bekletilmesi (`taslak.
// TaslakServisi`, durum suspended/recalled). Askıya alma ve askı silme
// sunucuya anında yazılır (Y1); askı numarası sayaçtan (tür 21) alınır.
import { create } from '@bufbuild/protobuf'
import { timestampDate } from '@bufbuild/protobuf/wkt'
import { isoTarih } from '@/govde/ortak/bicim'
import { Para } from '@/govde/ortak/para'
import { RpcHatasi } from '@/tel/api/connect'
import type { InvoiceCalculation, InvoiceInput } from '@/tel/rpc/ticari/v1/evrak/ortak_fatura_pb'
import { DraftInputSchema, DraftLineInputSchema, type DraftInput, type DraftListItem } from '@/tel/rpc/ticari/v1/taslak/taslak_pb'
import { Code } from '@connectrpc/connect'
import { jsonOku, jsonYaz, nesneMi, alanMetin, alanSayi, JsonSayi } from './json-sayi'
import type { OdemeNiyeti } from './satis-sepeti'
import { PARA_KODU_TL } from './kur-tanimi'
import { IADE_TURU, SATIS_TURU, satisFaturasiKur } from './satis-faturasi'
import { satirTutar, toplam, yuvarla } from './sepet-hesap'
import { OdemeYontemi, seceneklerKur, type Sepet } from './tipler'
import { webSepetDegeri, webSepetOku } from './web-sepet-json'

export const ASKI_BEKLEYEN = 'suspended'
export const ASKI_CAGRILMIS = 'recalled'
export const ASKI_SAYAC_TURU = 21

export interface AskiMusterisi {
  readonly uid: string
  readonly unvan: string
}

export interface AskiOzeti {
  readonly uid: string
  readonly no: string
  readonly baslik: string
  readonly musteri: string
  readonly tutar: Para
  readonly zaman: Date
  /** Başka kasada çağrılmış (açık). */
  readonly acikMi: boolean
}

export interface AskiDetayi {
  readonly uid: string
  readonly no: string
  readonly baslik: string
  readonly sepet: Sepet
  readonly musteri: AskiMusterisi | null
  readonly telefon: string
  readonly ad: string
  readonly odemeNiyeti: readonly OdemeNiyeti[]
  readonly acikMi: boolean
}

/** Askıdan çağrılan satışın ilk açılacak ödeme yöntemi: seçim yoksa ve listeden çağrıldıysa planın ilki. */
export function askidanAcilacakYontem(secim: OdemeYontemi | null, plan: readonly OdemeNiyeti[], listedenMi: boolean): OdemeYontemi | null {
  if (secim !== null) return secim
  if (!listedenMi || plan.length === 0) return null
  return plan[0].tur === 'kart' ? OdemeYontemi.Kart : OdemeYontemi.Nakit
}

/** Seçim yapıldıysa askının planı uygulanmaz. */
export function askidanTahsilatPlani(secim: OdemeYontemi | null, plan: readonly OdemeNiyeti[]): readonly OdemeNiyeti[] {
  return secim === null ? plan : []
}

const EN_ESKI = new Date(-62135596800000)

export function askiOzetiOku(b: DraftListItem, acik: boolean): AskiOzeti {
  const zaman = b.updatedAt ?? b.createdAt
  return {
    uid: b.uid,
    no: b.docNum,
    baslik: b.title,
    musteri: b.partnerName,
    tutar: Para.oku(b.taxIncTotalAmount),
    zaman: zaman ? timestampDate(zaman) : EN_ESKI,
    acikMi: acik,
  }
}

/** Askı kaydını çözer; verisi boş ya da bozuksa null. */
export function askiDetayiOku(b: DraftListItem): AskiDetayi | null {
  if (!b.data.trim()) return null
  let kok: unknown
  try {
    kok = jsonOku(b.data)
  } catch {
    return null
  }
  if (!nesneMi(kok)) return null
  const sepet = webSepetOku(kok.cart)
  if (!sepet) return null
  let musteri: AskiMusterisi | null = null
  const m = kok.musteri
  if (nesneMi(m) && (typeof m.id === 'string' || m.id instanceof JsonSayi)) {
    musteri = { uid: typeof m.id === 'string' ? m.id : m.id.ham, unvan: alanMetin(m, 'unvan') ?? '' }
  }
  const niyet: OdemeNiyeti[] = []
  if (Array.isArray(kok.odemeNiyeti)) {
    for (const n of kok.odemeNiyeti) {
      if (!nesneMi(n) || typeof n.tur !== 'string' || !(n.tutar instanceof JsonSayi)) continue
      const tutar = alanSayi(n, 'tutar')
      if (tutar.pozitifMi()) niyet.push({ tur: n.tur, tutar })
    }
  }
  return {
    uid: b.uid,
    no: b.docNum,
    baslik: b.title,
    sepet,
    musteri,
    telefon: alanMetin(kok, 'telefon') ?? '',
    ad: alanMetin(kok, 'ad') ?? '',
    odemeNiyeti: niyet,
    acikMi: b.status === ASKI_CAGRILMIS,
  }
}

export interface AskiGirdisiSecenekleri {
  readonly sepet: Sepet
  readonly uid: string
  readonly no: string
  readonly baslik: string
  readonly musteri: AskiMusterisi | null
  readonly telefon: string
  readonly ad: string
  readonly niyet: readonly OdemeNiyeti[]
  readonly durum: string
  readonly an: Date
}

/**
 * Askı girdisi. Bütün satırların vergisi beyan edilebiliyorsa (KDV sıfır
 * satırda istisna kodu) belge hesabı da eklenir; satır tutarları hesaptan gelir.
 */
export function askiGirdisi(g: AskiGirdisiSecenekleri): DraftInput {
  const { sepet, an } = g
  const data = {
    cart: webSepetDegeri(sepet, g.uid),
    musteri: g.musteri ? { id: g.musteri.uid, unvan: g.musteri.unvan } : null,
    telefon: g.telefon,
    ad: g.ad,
    odemeNiyeti: g.niyet.map((n) => ({ tur: n.tur, tutar: n.tutar })),
    kayitZamani: an.toISOString(),
  }
  const tutar = yuvarla(toplam(sepet)).metin()
  const girdi = create(DraftInputSchema, {
    transType: sepet.iade ? IADE_TURU : SATIS_TURU,
    status: g.durum,
    docNum: g.no,
    title: g.baslik,
    partnerUid: g.musteri?.uid ?? '',
    partnerName: g.musteri?.unvan ?? '',
    taxNumber: '',
    issueDate: isoTarih(an),
    taxIncTotalAmount: tutar,
    docAmount: tutar,
    data: jsonYaz(data),
    lines: sepet.satirlar.map((s, i) =>
      create(DraftLineInputSchema, {
        lineNo: i + 1,
        barcode: s.barkod,
        productName: s.ad,
        quantity: s.miktar.metin(),
        unit: s.birim,
        multiply: 1,
        price: s.fiyat.metin(),
        curCode: 'TL',
        currency: PARA_KODU_TL,
        vatRate: Math.trunc(s.kdvOrani),
        amount: yuvarla(satirTutar(s)).metin(),
      }),
    ),
  })
  if (sepet.satirlar.length > 0 && sepet.satirlar.every((l) => l.kdvOrani !== 0 || l.kdvIstisnaKodu.trim().length > 0)) {
    const hesap = satisFaturasiKur(
      sepet,
      [],
      seceneklerKur({ musteriUid: g.musteri?.uid ?? '', musteriAd: g.musteri?.unvan ?? '', kesimAni: an.toISOString() }),
      g.uid.trim() ? g.uid : crypto.randomUUID(),
    )
    girdi.calculation = hesap
    girdi.docAmount = hesap.docAmount
    girdi.taxIncTotalAmount = hesap.taxIncTotalAmount
    hesap.lines.forEach((l, n) => {
      girdi.lines[n].productUid = l.productUid
      girdi.lines[n].price = l.price
      girdi.lines[n].amount = l.amount
    })
  }
  return girdi
}

/** Sunucu hesabını beyana uygular; başlık, para ya da satır sayısı uyuşmazsa hata. */
export function faturaHesabiniUygula(girdi: InvoiceInput, yanit: InvoiceCalculation): InvoiceInput {
  if (!yanit.totals || yanit.lines.length !== girdi.lines.length || yanit.curCode !== girdi.curCode) {
    throw new Error('Sunucu hesap yanıtının başlık, para veya satır sayısı uyuşmuyor.')
  }
  const tutar = (m: string): string => {
    if (!m.trim() || !/^[0-9.]+$/.test(m) || !/^(\d+\.?\d*|\.\d+)$/.test(m)) throw new Error('Sunucu hesap yanıtında zorunlu tutar eksik veya negatif.')
    return m
  }
  const t = yanit.totals
  const g: InvoiceInput = { ...girdi, lines: girdi.lines.map((l) => ({ ...l })) }
  g.calcVersion = 1
  g.taxExcTotalAmount = tutar(t.taxExcTotalAmount)
  g.discountAmount = tutar(t.discountAmount)
  g.chargeAmount = tutar(t.chargeAmount)
  g.taxExcAmount = tutar(t.taxExcAmount)
  g.taxAmount = tutar(t.taxAmount)
  g.taxIncAmount = g.taxIncTotalAmount = tutar(t.taxIncAmount)
  g.docAmount = g.payableAmount = tutar(t.payableAmount)
  g.lines.forEach((l, i) => {
    const y = yanit.lines[i]
    l.amount = tutar(y.amount)
    l.discountAmount = tutar(y.discountAmount)
    l.chargeAmount = tutar(y.chargeAmount)
    l.taxExclAmount = tutar(y.taxExclAmount)
    l.taxAmount = tutar(y.taxAmount)
    l.taxInclAmount = tutar(y.taxInclAmount)
    l.payableAmount = tutar(y.payableAmount)
  })
  return g
}

/** Askı işlemlerinin sunucu çağrıları. `taslakGetir` bulunamazsa null döner. */
export interface AskiSunucusu {
  taslakListele(durum: string): Promise<readonly DraftListItem[]>
  taslakGetir(uid: string): Promise<DraftListItem | null>
  taslakOlustur(girdi: DraftInput): Promise<DraftListItem | null>
  taslakGuncelle(uid: string, revizyon: bigint, girdi: DraftInput): Promise<DraftListItem | null>
  taslakSil(uid: string, satisBelgeUid: string): Promise<void>
  /** Askı numarası (sayaç türü 21). */
  sayacUret(): Promise<string>
  iadeHesapla(fatura: InvoiceInput): Promise<InvoiceCalculation>
}

export const ASKI_BULUNAMADI = 'Askı kaydı bulunamadı.'
export const ASKI_BASKA_KASADA = 'Bu askı başka kasada açık — üzerine eklenemez.'
export const ASKI_TUR_UYUSMAZ = 'Satış ve iade sepetleri aynı askıda birleştirilemez.'

const saatDakika = (d: Date): string => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

export class SunucuAski {
  private readonly sunucu: AskiSunucusu

  constructor(sunucu: AskiSunucusu) {
    this.sunucu = sunucu
  }

  /** Bekleyen ve çağrılmış askılar, yeniden eskiye. */
  async listele(): Promise<AskiOzeti[]> {
    const [bekleyen, acik] = await Promise.all([this.sunucu.taslakListele(ASKI_BEKLEYEN), this.sunucu.taslakListele(ASKI_CAGRILMIS)])
    return [...bekleyen.map((b) => askiOzetiOku(b, false)), ...acik.map((b) => askiOzetiOku(b, true))].sort((a, b) => b.zaman.getTime() - a.zaman.getTime())
  }

  async getir(uid: string): Promise<AskiDetayi | null> {
    const b = await this.sunucu.taslakGetir(uid)
    return b ? askiDetayiOku(b) : null
  }

  private async kaydet(uid: string | null, girdi: DraftInput): Promise<DraftListItem | null> {
    if (girdi.transType === IADE_TURU && girdi.calculation) {
      const hesap = faturaHesabiniUygula(girdi.calculation, await this.sunucu.iadeHesapla(girdi.calculation))
      girdi.calculation = hesap
      girdi.docAmount = hesap.docAmount
      girdi.taxIncTotalAmount = hesap.taxIncTotalAmount
      hesap.lines.forEach((l, i) => {
        girdi.lines[i].amount = l.amount
      })
    }
    if (uid) {
      const revizyon = (await this.sunucu.taslakGetir(uid))?.revision ?? 0n
      return this.sunucu.taslakGuncelle(uid, revizyon, girdi)
    }
    return this.sunucu.taslakOlustur(girdi)
  }

  /**
   * Sepeti askıya alır. Askıdan çağrılmış sepet aynı kayda ve numaraya
   * yazılır. Başlık sırası: başlık, müşteri unvanı, ad, "Askı {no}", "Askı SS:dd".
   */
  async askiyaAl(
    sepet: Sepet,
    mevcutUid: string | null,
    baslik: string,
    musteri: AskiMusterisi | null,
    telefon: string,
    ad: string,
    an: Date,
  ): Promise<{ uid: string; no: string }> {
    let no = ''
    if (mevcutUid) no = (await this.getir(mevcutUid))?.no ?? ''
    if (!no) {
      try {
        no = await this.sunucu.sayacUret()
      } catch (e) {
        if (!(e instanceof RpcHatasi)) throw e
        no = ''
      }
    }
    let ust = baslik.trim()
    if (!ust) ust = musteri?.unvan ?? ''
    if (!ust) ust = ad.trim()
    if (!ust) ust = no ? `Askı ${no}` : `Askı ${saatDakika(an)}`
    const y = await this.kaydet(
      mevcutUid,
      askiGirdisi({ sepet, uid: mevcutUid ?? '', no, baslik: ust, musteri, telefon, ad, niyet: [], durum: ASKI_BEKLEYEN, an }),
    )
    return { uid: y?.uid ?? mevcutUid ?? '', no }
  }

  /** Askıyı çağırır: kayıt "çağrılmış" olur (başka kasa üzerine ekleyemez). */
  async cagir(uid: string, an: Date = new Date()): Promise<AskiDetayi | null> {
    const d = await this.getir(uid)
    if (!d) return null
    await this.kaydet(uid, askiGirdisi({ sepet: d.sepet, uid, no: d.no, baslik: d.baslik, musteri: d.musteri, telefon: d.telefon, ad: d.ad, niyet: d.odemeNiyeti, durum: ASKI_CAGRILMIS, an }))
    return d
  }

  /** Çağrılmış askıyı yeniden bekleyene döndürür; hata yutulur. */
  async geriBirak(uid: string, an: Date = new Date()): Promise<void> {
    try {
      const d = await this.getir(uid)
      if (!d || !d.acikMi) return
      await this.kaydet(uid, askiGirdisi({ sepet: d.sepet, uid, no: d.no, baslik: d.baslik, musteri: d.musteri, telefon: d.telefon, ad: d.ad, niyet: d.odemeNiyeti, durum: ASKI_BEKLEYEN, an }))
    } catch {
      // Geri bırakma en iyi çabadır; askı çağrılmış kalırsa listeden yeniden çağrılabilir.
    }
  }

  /** Sepetin satırlarını mevcut askıya ekler; askının numarasını döner. */
  async ekle(uid: string, sepet: Sepet, an: Date = new Date()): Promise<string> {
    const d = await this.getir(uid)
    if (!d) throw new Error(ASKI_BULUNAMADI)
    if (d.acikMi) throw new Error(ASKI_BASKA_KASADA)
    if (d.sepet.iade !== sepet.iade) throw new Error(ASKI_TUR_UYUSMAZ)
    const birlesik: Sepet = { ...d.sepet, satirlar: [...d.sepet.satirlar, ...sepet.satirlar] }
    await this.kaydet(uid, askiGirdisi({ sepet: birlesik, uid, no: d.no, baslik: d.baslik, musteri: d.musteri, telefon: d.telefon, ad: d.ad, niyet: [], durum: ASKI_BEKLEYEN, an }))
    return d.no
  }

  async noIleBul(no: string): Promise<AskiOzeti | null> {
    const aranan = no.trim()
    if (!aranan) return null
    return (await this.listele()).find((a) => a.no === aranan) ?? null
  }

  /** Askıyı siler; satışla kapanan askıda satış belgesinin UID'si verilir. */
  sil(uid: string, satisBelgeUid = ''): Promise<void> {
    return this.sunucu.taslakSil(uid, satisBelgeUid)
  }
}

/** Bulunamadı hatası mı (askı getirmede null'a çevrilir). */
export function bulunamadiMi(e: unknown): boolean {
  return e instanceof RpcHatasi && e.kod === Code.NotFound
}
