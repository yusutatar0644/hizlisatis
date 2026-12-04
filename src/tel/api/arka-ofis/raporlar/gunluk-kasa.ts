// Günlük Kasa Raporu tel katmanı — rapor.OzetRaporuServisi/Satis (bir kullanıcının bir günü),
// rapor.GunlukKasaRaporuServisi/Olustur (anlık hâlin arşive kaydı) ve yonetim.KullaniciServisi/Listele
// (yöneticinin kasiyer seçimi). Hızlı Satış `Uygulama/ArkaOfis/Raporlar.cs` (`SatisOzetiRaporu.Coz`) ve
// `WebKasaRaporuJson.cs` karşılığıdır. Para alanları metin iner ve `Para` olarak taşınır (G5); metrik
// tanımı sunucudadır (G41), burada yalnız eşlenir. Ekran bu görünüm modellerini tüketir (G34).
import { timestampDate, type Timestamp } from '@bufbuild/protobuf/wkt'
import { Para } from '@/govde/ortak/para'
import { rpcIstemci } from '../../connect'
import {
  OzetRaporuServisi,
  type SummaryReportSalesAccount,
  type SummaryReportSalesAccountDetail,
  type SummaryReportSalesCashier,
  type SummaryReportSalesDocType,
  type SummaryReportSalesReceipt,
  type SummaryReportSalesResponse,
  type SummaryReportSalesShift,
} from '../../../rpc/ticari/v1/rapor/ozet_raporu_pb'
import { GunlukKasaRaporuServisi } from '../../../rpc/ticari/v1/rapor/gunluk_kasa_raporu_pb'
import { KullaniciServisi } from '../../../rpc/ticari/v1/yonetim/kullanici_pb'

/** Bir kasa/banka hesabının gün kırılımı; `*Doviz` alanları hesabın KENDİ parasındadır. */
export interface SatisOzetiHesap {
  uid: string
  kod: string
  ad: string
  /** 1 kasa · 2 banka */
  tip: number
  satis: Para
  tahsilat: Para
  odeme: Para
  net: Para
  /** Boş metin YOKLUKTUR (kasiyer süzgecinde devir/kapanış gelmez). */
  devir: Para | null
  kapanis: Para | null
  doviz: string
  dovizSimgesi: string
  satisDoviz: Para
  tahsilatDoviz: Para
  odemeDoviz: Para
  netDoviz: Para
}

/** Hesabın evrak türü kırılımı — net hareketin hangi belgelerden geldiğinin ispatı. */
export interface SatisOzetiHesapDetay {
  hesapUid: string
  hesapAd: string
  tip: number
  evrakTuru: number
  evrakAd: string
  adet: number
  tutar: Para
  tutarDoviz: Para
}

/** Evrak türü kırılımı (ciro ya da işlem türü dökümü). */
export interface SatisOzetiEvrak {
  evrakTuru: number
  ad: string
  adet: number
  tutar: Para
}

/** Günün vardiyası — yalnız arşiv biçimi için taşınır (ekranda çizilmez). */
export interface SatisOzetiVardiya {
  uid: string
  kasiyer: string
  hesapAd: string
  /** ISO an; yoksa boş. */
  acilis: string
  /** ISO an; açık vardiyada null. */
  kapanis: string | null
  durum: number
  acilisNakdi: Para
  beklenen: Para
  sayilan: Para | null
  fark: Para | null
}

export interface SatisOzetiKasiyer {
  uid: string
  ad: string
  fisAdedi: number
  ciro: Para
  nakit: Para
  kart: Para
}

export interface SatisOzetiFis {
  belgeNo: string
  /** ISO an; yoksa boş. */
  zaman: string
  kasiyer: string
  tutar: Para
  iade: boolean
  odeme: string
}

/**
 * Günlük Kasa Raporu: para ekseni (hesaplar + evrak türü ispatı), ciro ekseni (kesilen satış) ve AÇIK
 * UÇLAR (askıda bekleyen, silinen satır, iptal fiş) ayrı durur.
 */
export interface SatisOzetiRaporu {
  toplamGiris: Para
  toplamCikis: Para
  netNakitAkisi: Para
  ciro: Para
  pesinCiro: Para
  veresiyeCiro: Para
  iadeler: Para
  netCiro: Para
  satisAdedi: number
  iadeAdedi: number
  ortalamaFis: Para
  nakit: Para
  kart: Para
  havale: Para
  hesaplar: SatisOzetiHesap[]
  kasiyerler: SatisOzetiKasiyer[]
  fisler: SatisOzetiFis[]
  fisToplamSayisi: number
  hesapDetaylari: SatisOzetiHesapDetay[]
  ciroKirilim: SatisOzetiEvrak[]
  islemTuruDokumu: SatisOzetiEvrak[]
  vardiyalar: SatisOzetiVardiya[]
  nakitFarki: Para
  askidaAdet: number
  askidaTutar: Para
  silinenAdet: number
  silinenTutar: Para
  iptalFisAdet: number
  iptalFisTutar: Para
}

/** Kasiyer kutusunun seçeneği. */
export interface KasiyerSecenegi {
  uid: string
  ad: string
}

/** Boş metin yokluktur, sıfır değil. */
const bosDegilse = (ham: string): Para | null => (ham.trim().length === 0 ? null : Para.oku(ham))
const adet = (n: bigint | number): number => Number(n)
const zaman = (t: Timestamp | undefined): string => (t ? timestampDate(t).toISOString() : '')

function hesap(a: SummaryReportSalesAccount): SatisOzetiHesap {
  return {
    uid: a.payAccountUid,
    kod: a.code,
    ad: a.name,
    tip: a.kind,
    satis: Para.oku(a.sales),
    tahsilat: Para.oku(a.collections),
    odeme: Para.oku(a.payments),
    net: Para.oku(a.net),
    devir: bosDegilse(a.opening),
    kapanis: bosDegilse(a.closing),
    doviz: a.curCode,
    dovizSimgesi: a.curSymbol,
    satisDoviz: Para.oku(a.salesCur),
    tahsilatDoviz: Para.oku(a.collectionsCur),
    odemeDoviz: Para.oku(a.paymentsCur),
    netDoviz: Para.oku(a.netCur),
  }
}

function hesapDetay(d: SummaryReportSalesAccountDetail): SatisOzetiHesapDetay {
  return {
    hesapUid: d.payAccountUid,
    hesapAd: d.accountName,
    tip: d.kind,
    evrakTuru: d.transType,
    evrakAd: d.transTypeName,
    adet: adet(d.count),
    tutar: Para.oku(d.amount),
    tutarDoviz: Para.oku(d.amountCur),
  }
}

const evrak = (e: SummaryReportSalesDocType): SatisOzetiEvrak => ({ evrakTuru: e.transType, ad: e.name, adet: adet(e.count), tutar: Para.oku(e.amount) })

const kasiyer = (k: SummaryReportSalesCashier): SatisOzetiKasiyer => ({
  uid: k.userUid,
  ad: k.name,
  fisAdedi: adet(k.salesCount),
  ciro: Para.oku(k.revenue),
  nakit: Para.oku(k.cashTotal),
  kart: Para.oku(k.cardTotal),
})

const fis = (f: SummaryReportSalesReceipt): SatisOzetiFis => ({
  belgeNo: f.docNum,
  zaman: zaman(f.createdAt),
  kasiyer: f.cashier,
  tutar: Para.oku(f.amount),
  iade: f.isReturn,
  odeme: f.paymentSummary,
})

const vardiya = (v: SummaryReportSalesShift): SatisOzetiVardiya => ({
  uid: v.uid,
  kasiyer: v.cashier,
  hesapAd: v.accountName,
  acilis: zaman(v.openedAt),
  kapanis: v.closedAt ? zaman(v.closedAt) : null,
  durum: v.status,
  acilisNakdi: Para.oku(v.openingFloat),
  beklenen: Para.oku(v.expectedCash),
  sayilan: bosDegilse(v.countedCash),
  fark: bosDegilse(v.difference),
})

/** Sunucu yanıtı → görünüm modeli (`SatisOzetiRaporu.Coz`). */
export function satisOzetiCoz(r: Omit<SummaryReportSalesResponse, '$typeName' | '$unknown'>): SatisOzetiRaporu {
  return {
    toplamGiris: Para.oku(r.totalIn),
    toplamCikis: Para.oku(r.totalOut),
    netNakitAkisi: Para.oku(r.netCashFlow),
    ciro: Para.oku(r.revenue),
    pesinCiro: Para.oku(r.paidRevenue),
    veresiyeCiro: Para.oku(r.onAccountRevenue),
    iadeler: Para.oku(r.returnsTotal),
    netCiro: Para.oku(r.netRevenue),
    satisAdedi: adet(r.salesCount),
    iadeAdedi: adet(r.returnCount),
    ortalamaFis: Para.oku(r.averageReceipt),
    nakit: Para.oku(r.cashTotal),
    kart: Para.oku(r.cardTotal),
    havale: Para.oku(r.wireTotal),
    hesaplar: r.accounts.map(hesap),
    kasiyerler: r.cashiers.map(kasiyer),
    fisler: r.receipts.map(fis),
    fisToplamSayisi: adet(r.receiptTotalCount),
    hesapDetaylari: r.accountDetails.map(hesapDetay),
    ciroKirilim: r.revenueByDocType.map(evrak),
    islemTuruDokumu: r.transactionTypes.map(evrak),
    vardiyalar: r.shifts.map(vardiya),
    nakitFarki: Para.oku(r.cashDifference),
    askidaAdet: adet(r.suspendedCount),
    askidaTutar: Para.oku(r.suspendedTotal),
    silinenAdet: adet(r.voidedLineCount),
    silinenTutar: Para.oku(r.voidedLineTotal),
    iptalFisAdet: adet(r.voidedReceiptCount),
    iptalFisTutar: Para.oku(r.voidedReceiptTotal),
  }
}

/** Boş rapor (ilk çizim ve yükleme öncesi). */
export function bosRapor(): SatisOzetiRaporu {
  return satisOzetiCoz({
    totalIn: '',
    totalOut: '',
    netCashFlow: '',
    accounts: [],
    revenue: '',
    paidRevenue: '',
    onAccountRevenue: '',
    returnsTotal: '',
    netRevenue: '',
    salesCount: 0n,
    returnCount: 0n,
    averageReceipt: '',
    cashTotal: '',
    cardTotal: '',
    wireTotal: '',
    buckets: [],
    cashiers: [],
    receipts: [],
    receiptTotalCount: 0n,
    accountDetails: [],
    revenueByDocType: [],
    transactionTypes: [],
    shifts: [],
    cashDifference: '',
    suspendedCount: 0n,
    suspendedTotal: '',
    voidedLineCount: 0n,
    voidedLineTotal: '',
    voidedReceiptCount: 0n,
    voidedReceiptTotal: '',
  })
}

/** Bir kullanıcının bir günü (bitiş başlangıca eşittir; tek günlük rapor). */
export async function satisOzetiGetir(gun: string, kasiyerUid: string): Promise<SatisOzetiRaporu> {
  const r = await rpcIstemci(OzetRaporuServisi).satis({ fromDate: gun, toDate: gun, createdByUid: kasiyerUid })
  return satisOzetiCoz(r)
}

/** Aktif kullanıcılar (ad soyad, boşsa kullanıcı adı). Liste yalnız sistem yöneticisine açıktır. */
export async function aktifKullanicilariGetir(): Promise<KasiyerSecenegi[]> {
  const r = await rpcIstemci(KullaniciServisi).listele({})
  return r.users.filter(u => u.status).map(u => ({ uid: u.uid, ad: u.fullName.trim() ? u.fullName : (u.username ?? '') }))
}

/** Arşiv kaydının tel girdisi (kurucusu gövdede: `kasaRaporuKaydiKur`). */
export interface KasaRaporuKaydi {
  kullaniciUid: string
  gun: string
  not: string
  /** Biçimsiz ondalık metin; boş = girilmedi. */
  posGunSonu: string
  /** Web arşiv biçimindeki JSON (`kasaRaporuJson`). */
  veri: string
  pdf: Uint8Array
}

/** Raporun o anki hâlini arşive yazar; defteri etkilemez. Kaydın UID'sini döner. */
export async function kasaRaporuKaydet(k: KasaRaporuKaydi): Promise<string> {
  const r = await rpcIstemci(GunlukKasaRaporuServisi).olustur({
    userUid: k.kullaniciUid,
    reportDate: k.gun,
    note: k.not,
    posBatchTotal: k.posGunSonu,
    data: k.veri,
    pdf: k.pdf,
  })
  return r.uid
}

// ── Arşiv biçimi (WebKasaRaporuJson) ─────────────────────────────────────

const PARA_ISARETI = '__para__'

/** Web'in sayı alanı: JSON sayısı, iki haneye yuvarlı; ondalık metinden yazılır (kayan nokta yok). */
const S = (p: Para): string => `${PARA_ISARETI}${p.yuvarla(2).metin()}${PARA_ISARETI}`
const Sn = (p: Para | null): string | null => (p ? S(p) : null)

/**
 * GÜNLÜK KASA RAPORUNUN ARŞİV BİÇİMİ — web kasanın yazdığı şekil. Bütün istemciler aynı tabloya
 * yazar; alan adları bu yüzden tek gerçektir. Saatlik ciro dilimleri çizilmediği için boş dizidir.
 */
export function kasaRaporuJson(r: SatisOzetiRaporu): string {
  const o = {
    girisToplam: S(r.toplamGiris),
    cikisToplam: S(r.toplamCikis),
    netPara: S(r.netNakitAkisi),
    hesaplar: r.hesaplar.map(h => ({
      payAccountUid: h.uid,
      kod: h.kod,
      ad: h.ad,
      tip: h.tip,
      satis: S(h.satis),
      tahsilat: S(h.tahsilat),
      odeme: S(h.odeme),
      net: S(h.net),
      devir: Sn(h.devir),
      kapanis: Sn(h.kapanis),
      doviz: h.doviz,
      dovizSimgesi: h.dovizSimgesi,
      satisDoviz: S(h.satisDoviz),
      tahsilatDoviz: S(h.tahsilatDoviz),
      odemeDoviz: S(h.odemeDoviz),
      netDoviz: S(h.netDoviz),
    })),
    ciro: S(r.ciro),
    pesin: S(r.pesinCiro),
    veresiye: S(r.veresiyeCiro),
    iade: S(r.iadeler),
    netCiro: S(r.netCiro),
    fisSayisi: r.satisAdedi,
    iadeSayisi: r.iadeAdedi,
    ortalamaFis: S(r.ortalamaFis),
    nakit: S(r.nakit),
    kart: S(r.kart),
    havale: S(r.havale),
    dilimler: [],
    kasiyerler: r.kasiyerler.map(k => ({ userUid: k.uid, ad: k.ad, fisSayisi: k.fisAdedi, ciro: S(k.ciro), nakit: S(k.nakit), kart: S(k.kart) })),
    fisler: r.fisler.map(f => ({ docNum: f.belgeNo, zaman: f.zaman, kasiyer: f.kasiyer, tutar: S(f.tutar), iadeMi: f.iade, odemeOzeti: f.odeme })),
    fisToplam: r.fisToplamSayisi,
    hesapDetaylari: r.hesapDetaylari.map(d => ({
      payAccountUid: d.hesapUid,
      hesapAd: d.hesapAd,
      tip: d.tip,
      transType: d.evrakTuru,
      evrakAd: d.evrakAd,
      adet: d.adet,
      tutar: S(d.tutar),
      tutarDoviz: S(d.tutarDoviz),
    })),
    ciroKirilim: r.ciroKirilim.map(e => ({ transType: e.evrakTuru, ad: e.ad, adet: e.adet, tutar: S(e.tutar) })),
    islemTuruDokumu: r.islemTuruDokumu.map(e => ({ transType: e.evrakTuru, ad: e.ad, adet: e.adet, tutar: S(e.tutar) })),
    vardiyalar: r.vardiyalar.map(v => ({
      uid: v.uid,
      kasiyer: v.kasiyer,
      hesapAd: v.hesapAd,
      acilis: v.acilis,
      // Açık vardiyanın kapanışı BOŞ METİNDİR (null değil).
      kapanis: v.kapanis ?? '',
      durum: v.durum,
      acilisNakit: S(v.acilisNakdi),
      beklenen: S(v.beklenen),
      sayilan: Sn(v.sayilan),
      fark: Sn(v.fark),
    })),
    nakitFark: S(r.nakitFarki),
    askidaAdet: r.askidaAdet,
    askidaTutar: S(r.askidaTutar),
    silinenAdet: r.silinenAdet,
    silinenTutar: S(r.silinenTutar),
    iptalFisAdet: r.iptalFisAdet,
    iptalFisTutar: S(r.iptalFisTutar),
  }
  // İşaretli para metinleri tırnaksız JSON sayısına döner.
  return JSON.stringify(o).replace(new RegExp(`"${PARA_ISARETI}(-?[0-9]+(?:\\.[0-9]+)?)${PARA_ISARETI}"`, 'g'), '$1')
}
