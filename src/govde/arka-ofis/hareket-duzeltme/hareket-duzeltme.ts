// EKSTREDEN DÜZELTME — gövde (Hızlı Satış `HareketDuzeltme`). Cari ya da kasa/banka ekstresindeki satırın
// belgesini HizliPOS'un düzeltme yoluna bağlar (web ve masaüstü Ticari ile aynı kural):
//
// 1. Ödeme türlü satırda `trans_group_uid` doluysa ve `trans_uid`'den farklıysa ödeme bir FATURAYA
//    GÖMÜLÜDÜR: önce fatura okunur. Bulunursa fatura açılır (POS evrakı ve satış/satış iade faturası
//    burada düzeltilir, öteki türde yeri söylenir); bulunamazsa ödeme formu. Ödeme servisinin güncellemesi
//    gömülü ödemeyi zaten reddeder — doğrudan form açmak yalnız bir ret gösterirdi.
// 2. Bağımsız tahsilat/tediye okunur; cari hareket formu yalnız TL'li, tek yöntemli 1047–1054 türlerini
//    taşır, ötekinde yeri söylenir.
// 3. Kasa dekontu (1060–1063) okunur ve giriş/çıkış dekontu formu açılır. Virman okunamaz; düzeltme yolu
//    silip yeniden kesmektir.
// 4. Kapıda ödeme (1058) ve iadesi (1059) kasa/banka hareketi değildir: bağlı belgenin uid'i okunur ve belge
//    fatura formunda açılır (kapıda ödemeli belge görüntüleme kipine girer). Bağlı belge bu formun türü
//    değilse yeri söylenir.
// 5. Öteki satırlar burada düzeltilmez; sessiz kalınmaz, nereden düzeltileceği söylenir.
//
// Düzeltme çevrimiçidir (Y1): bu modül yalnız karar verir ve tel girdisini kurar; okuma çağıranın verdiği
// okuyucularla yapılır ("bulunamadı" null döner, öteki sunucu hataları çağırana yükselir). Revizyon formun
// okuduğu belgeden gider (bayat revizyonu sunucu reddeder).
import type { AccountPaymentDetail, AccountTag } from '@/tel/rpc/ticari/v1/finans/ortak_finans_pb'
import type { PaymentMethod } from '@/tel/rpc/ticari/v1/finans/ortak_finans_pb'
import type { Voucher } from '@/tel/rpc/ticari/v1/finans/dekont_pb'
import type { CariOzeti, EkstreSatiri } from '@/tel/api/arka-ofis/ortak-modeller'
import { hareketSilmeTuru } from '@/govde/arka-ofis/hesaplar/hesap-defteri'
import { cariHareketGecerli, cariHareketTelGirdisi, cariHareketYontemi, PARA_KODU_TL, type CariHareketGirdisi } from '../musteriler/cari-hareket'
import { islemTuruAdi } from './islem-turu-adlari'
import { DuzeltmeHatasi } from './girdi-hatasi'

/** Faturanın düzeltme kararına gereken başlığı. */
export interface FaturaBasligi {
  uid: string
  belgeNo: string
  tur: number
  cariUid: string
}

/** Kapıda ödeme belgesinin bağlı belgesi (boş = okunamadı). */
export interface KapidaOdemeBilgisi {
  belgeUid: string
}

/** Satırın düzeltmesi nereye açılır. */
export type DuzeltmeHedefi =
  /** Burada düzeltilemez ya da belge yok; mesaj nedeni ve yeri söyler. */
  | { tur: 'engel'; mesaj: string }
  /** POS evrakı düzeltme formu. */
  | { tur: 'posFisi'; faturaUid: string; faturaTuru: number; belgeNo: string }
  /** Satış (iade) faturası formu, düzeltme kipinde. */
  | { tur: 'satisFaturasi'; faturaUid: string; faturaTuru: number; belgeNo: string }
  /** Cari hareket (tahsilat/ödeme) formu, düzeltme kipinde. */
  | { tur: 'odeme'; odeme: AccountPaymentDetail }
  /** Kasa/banka giriş-çıkış dekontu formu, düzeltme kipinde. */
  | { tur: 'dekont'; dekont: Voucher }

/** Sunucu okumaları; "bulunamadı" null döner. */
export interface DuzeltmeOkuyuculari {
  fatura: (uid: string) => Promise<FaturaBasligi | null>
  odeme: (uid: string) => Promise<AccountPaymentDetail | null>
  dekont: (transUid: string) => Promise<Voucher | null>
  kapida: (uid: string) => Promise<KapidaOdemeBilgisi | null>
}

const engel = (mesaj: string): DuzeltmeHedefi => ({ tur: 'engel', mesaj })
const TICARIDEN_DUZELTIN = "Ticari'den (web ya da masaüstü) düzeltin."

/** POS evrakı türleri (satış/iade faturası ve makbuzu). */
const POS_EVRAKI = new Set([1021, 1117, 1044, 1045])
/** Carisiz kayıtta POS evrakı formunun açtığı türler (aktarımın carisiz kapalı satış faturası dahil). */
const CARISIZ_POS_TURLERI = new Set([1019, 1021, 1117, 1044, 1045])

/** POS evrakı düzeltme formunun açtığı belge: POS evrakı türleri ve carisiz kapalı satış faturası. */
export const posEvrakFormundaMi = (tur: number, cariUid: string): boolean =>
  POS_EVRAKI.has(tur) || (cariUid.length === 0 && CARISIZ_POS_TURLERI.has(tur))

/** Satış faturası formunun düzelttiği carili türler: Satış Faturası (1019) ve Satış İade Faturası (1020). */
export const satisFaturasiMi = (tur: number): boolean => tur === 1019 || tur === 1020

/** Carisiz kasa/banka giriş-çıkış dekontu (nakit 1060/1061, banka 1062/1063). */
export const kasaDekontuMu = (tur: number): boolean => tur >= 1060 && tur <= 1063

/** Hesap ya da cari virmanı — okunamaz. */
export const virmanMi = (tur: number): boolean => tur === 1064 || tur === 1122

/** Kapıda ödeme (1058) ve kapıda ödeme iadesi (1059). */
export const kapidaOdemeMi = (tur: number): boolean => tur === 1058 || tur === 1059

/** Ödeme ailesi (tahsilat/tediye, dekontlar, avans, hakediş, bordrolar) — ekstreden silme ailesiyle aynı küme. */
export const odemeTuruMu = (tur: number): boolean => hareketSilmeTuru(tur, '-') === 'odeme'

/**
 * Gömülü ödeme mi: ödeme türlü, grubu dolu ve kendisinden farklı. Grup = belge olan bağımsız ödemede (ve
 * grubu boş gelen eski sunucuda) ödeme kendi belgesidir.
 */
export function gomuluOdemeMi(s: EkstreSatiri): boolean {
  return odemeTuruMu(s.tur) && s.grupUid.length > 0 && s.grupUid.toLowerCase() !== s.transUid.toLowerCase()
}

function bulunamadi(s: EkstreSatiri): string {
  return (s.belgeNo.length > 0 ? `"${s.belgeNo}" belgesi` : 'Belge') + ' bulunamadı; silinmiş olabilir — ekstreyi yenileyin.'
}

/** Satırın düzeltme hedefini çözer. Okumalar verilen okuyucularla yapılır. */
export async function duzeltmeHedefiCoz(s: EkstreSatiri, ok: DuzeltmeOkuyuculari): Promise<DuzeltmeHedefi> {
  if (s.transUid.length === 0) return engel('Bu satırın düzeltilecek bir belgesi yok.')

  if (odemeTuruMu(s.tur)) {
    if (gomuluOdemeMi(s)) {
      const fatura = await ok.fatura(s.grupUid)
      if (fatura) return faturaKarari(fatura, true)
    }
    const odeme = await ok.odeme(s.transUid)
    return odeme ? odemeKarari(odeme) : engel(bulunamadi(s))
  }
  if (kapidaOdemeMi(s.tur)) {
    const kapida = await ok.kapida(s.transUid)
    if (!kapida) return engel(bulunamadi(s))
    if (kapida.belgeUid.length === 0) return engel(`${islemTuruAdi(s.tur)} belgesi okunamadı — belgeyi ${TICARIDEN_DUZELTIN}`)
    const bagli = await ok.fatura(kapida.belgeUid)
    // Bağlı belge fatura formunda açılırsa kapıda ödeme taşıdığı için görüntüleme kipine girer; makbuzsa yeri söylenir.
    return bagli ? faturaKarari(bagli, false) : engel(bulunamadi(s))
  }
  if (kasaDekontuMu(s.tur)) {
    const dekont = await ok.dekont(s.transUid)
    return dekont ? { tur: 'dekont', dekont } : engel(bulunamadi(s))
  }
  if (virmanMi(s.tur)) return engel('Virman düzeltilemez — virmanı silip yeniden kesin.')
  if (hareketSilmeTuru(s.tur, s.transUid) === 'fatura') {
    const fatura = await ok.fatura(s.transUid)
    return fatura ? faturaKarari(fatura, false) : engel(bulunamadi(s))
  }
  return engel(`${islemTuruAdi(s.tur)} kasada düzeltilemez — belgeyi ${TICARIDEN_DUZELTIN}`)
}

/**
 * Faturanın düzeltme yolu: POS evrakı (ve aktarımın carisiz kapalı satış faturası) POS evrakı formunda, carili
 * satış/satış iade faturası satış faturası formunda düzeltilir; öteki türün yeri söylenir.
 */
export function faturaKarari(f: FaturaBasligi, gomulu: boolean): DuzeltmeHedefi {
  if (posEvrakFormundaMi(f.tur, f.cariUid)) return { tur: 'posFisi', faturaUid: f.uid, faturaTuru: f.tur, belgeNo: f.belgeNo }
  if (satisFaturasiMi(f.tur)) return { tur: 'satisFaturasi', faturaUid: f.uid, faturaTuru: f.tur, belgeNo: f.belgeNo }
  const belge = f.belgeNo.length > 0 ? `"${f.belgeNo}" (${islemTuruAdi(f.tur)})` : islemTuruAdi(f.tur)
  return engel(
    gomulu
      ? `Bu ödeme ${belge} faturasının parçasıdır; düzeltme faturanın kendisinden yapılır. Bu fatura türü kasada düzeltilemez — faturayı ${TICARIDEN_DUZELTIN}`
      : `${belge} kasada düzeltilemez — faturayı ${TICARIDEN_DUZELTIN}`,
  )
}

/**
 * Okunan tahsilat/ödemenin cari hareket formuna uyup uymadığı: tür 1047–1054, tek yöntem, TL, carili.
 * Uymayanı formda açmak sunucunun kabul ettiği alanları sessizce düşürürdü.
 */
export function odemeKarari(p: AccountPaymentDetail): DuzeltmeHedefi {
  const ad = islemTuruAdi(p.transType)
  if (!cariHareketGecerli(p.transType)) return engel(`${ad} kasada düzeltilemez — belgeyi ${TICARIDEN_DUZELTIN}`)
  if (p.payments.length > 1) return engel(`Birden çok ödeme yöntemli ${ad} kasada düzeltilemez — belgeyi ${TICARIDEN_DUZELTIN}`)
  if (p.curCode !== 0 && p.curCode !== PARA_KODU_TL) return engel(`Dövizli ${ad} kasada düzeltilemez — belgeyi ${TICARIDEN_DUZELTIN}`)
  if (!p.partnerUid) return engel(`Carisi olmayan ${ad} kasada düzeltilemez — belgeyi ${TICARIDEN_DUZELTIN}`)
  return { tur: 'odeme', odeme: p }
}

/**
 * Düzeltme formunun carisi: belgenin cari kimliği ve adı. Yerel cari kopyası tutulmaz (Y1); kod, telefon
 * ve bakiye formda gösterilmez.
 */
export function duzeltilenCari(p: AccountPaymentDetail): CariOzeti {
  return { uid: p.partnerUid, kod: '', ad: p.partnerName, telefon: '', eposta: '', bakiye: '', paraKodu: p.curCode, tedarikci: false }
}

/** Belgenin "YYYY-MM-DD" tarihi; okunamazsa null (form bugünü gösterir). */
export function belgeTarihi(tarih: string | null | undefined): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tarih ?? '')
  if (!m) return null
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]) ? m[0] : null
}

/** Etiket damgaları okunduğu gibi geri gider (form etiket sormaz; kayıt etiketini kaybetmez). */
export const etiketGirdileri = (etiketler: readonly AccountTag[]) => etiketler.map(e => ({ slot: e.slot, valueUid: e.valueUid }))

/** Tahsilat/ödeme düzeltmesinin isteği (dört tür servisinin ortak alanları; dekont servislerinde yöntem gitmez). */
export interface OdemeGuncellemeIstegi {
  uid: string
  issueDate: string
  payAccountUid: string
  amount: string
  curCode: number
  exchRate: number
  description: string
  personnelUid?: string
  documentRevision: bigint
  tags: { slot: number; valueUid: string }[]
  replacePayments: boolean
  method: PaymentMethod
}

/**
 * TAHSİLAT/ÖDEME DÜZELTMESİ — formun girdisi (aynı doğrulama) + okunan belge. Cari ve tür belgenin
 * kimliğidir, değişemez. Güncelleme TAM DEĞİŞTİRMEDİR: formda olmayan satışçı ve etiket damgaları okunan
 * belgeden aynen geri gider; revizyon okunan belgeninkidir.
 */
export function odemeGuncelleme(okunan: AccountPaymentDetail, g: CariHareketGirdisi, bugun: string): OdemeGuncellemeIstegi {
  if (g.evrakTuru !== okunan.transType || g.musteriUid !== okunan.partnerUid)
    throw new DuzeltmeHatasi('Düzeltmede cari ve belge türü değişemez — yeni belge kesin.')
  if (okunan.documentRevision <= 0n) throw new DuzeltmeHatasi('Belgenin revizyonu okunamadı; belgeyi yeniden açın.')
  const tel = cariHareketTelGirdisi(g, bugun)
  const istek: OdemeGuncellemeIstegi = {
    uid: okunan.uid,
    issueDate: tel.issueDate,
    payAccountUid: tel.payAccountUid,
    amount: tel.amount,
    curCode: tel.curCode,
    exchRate: 1,
    description: tel.description,
    documentRevision: okunan.documentRevision,
    tags: etiketGirdileri(okunan.tags),
    replacePayments: false,
    method: cariHareketYontemi(g.evrakTuru),
  }
  if (okunan.personnelUid !== undefined) istek.personnelUid = okunan.personnelUid
  return istek
}
