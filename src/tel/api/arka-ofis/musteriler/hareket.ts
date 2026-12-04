// CARİ HAREKET VE EKSTREDEN DÜZELTME UÇLARI — Connect teli (Hızlı Satış `SunucuIslemleri.CariHareketKaydetAsync`,
// `SunucuIslemleri.HareketDuzeltme`). Tahsilat/ödeme ve dekontlar kendi tür servisinden yazılır (G28); okumalarda
// NotFound "bulunamadı"dır (null), öteki hatalar çağırana yükselir. Hepsi çevrimiçidir (Y1).
import { rpcIstemci, isRpcBulunamadi } from '@/tel/api/connect'
import { TahsilatServisi } from '@/tel/rpc/ticari/v1/finans/tahsilat_pb'
import { OdemeServisi } from '@/tel/rpc/ticari/v1/finans/odeme_pb'
import { AlacakDekontuServisi } from '@/tel/rpc/ticari/v1/finans/alacak_dekontu_pb'
import { BorcDekontuServisi } from '@/tel/rpc/ticari/v1/finans/borc_dekontu_pb'
import { AvansServisi } from '@/tel/rpc/ticari/v1/finans/avans_pb'
import { HakedisServisi } from '@/tel/rpc/ticari/v1/finans/hakedis_pb'
import { DekontServisi, type Voucher } from '@/tel/rpc/ticari/v1/finans/dekont_pb'
import { KapidaOdemeServisi } from '@/tel/rpc/ticari/v1/finans/kapida_odeme_pb'
import { KapidaOdemeIadeServisi } from '@/tel/rpc/ticari/v1/finans/kapida_odeme_iade_pb'
import { KasaServisi } from '@/tel/rpc/ticari/v1/finans/kasa_pb'
import { BankaServisi } from '@/tel/rpc/ticari/v1/finans/banka_pb'
import type { AccountListItem, AccountPaymentDetail } from '@/tel/rpc/ticari/v1/finans/ortak_finans_pb'
import { FaturaServisi } from '@/tel/rpc/ticari/v1/evrak/fatura_pb'
import { MakbuzServisi } from '@/tel/rpc/ticari/v1/evrak/makbuz_pb'
import type { Invoice } from '@/tel/rpc/ticari/v1/evrak/ortak_fatura_pb'
import { cariOtomatikKapamayaAl } from '@/tel/api/muhasebe'
import { paymentClient } from '@/tel/api/odeme'
import { cariKunyesiGetir } from '@/tel/api/cari'
import { baskiBilgisiGetir } from '@/tel/api/baski-bilgisi'
import { listEvrakSablonlari, type EvrakSablonu } from '@/tel/api/evrak-sablon'
import { hareketBelgesiSil as hesapHareketBelgesiSil } from '@/tel/api/arka-ofis/hesaplar/hesaplar'
import type { EkstreSatiri, HesapSatiri } from '@/tel/api/arka-ofis/ortak-modeller'
import {
  cariHareketServisi,
  cariHareketTelGirdisi,
  cariHareketYontemi,
  type CariHareketGirdisi,
} from '@/govde/arka-ofis/musteriler/cari-hareket'
import type { FaturaBasligi, KapidaOdemeBilgisi, DuzeltmeOkuyuculari, OdemeGuncellemeIstegi } from '@/govde/arka-ofis/hareket-duzeltme/hareket-duzeltme'
import { bosCari, makbuzRuloVerisi, makbuzTipi, type MakbuzGirdisi } from '@/govde/evrak/makbuz'
import { odemeMakbuzGirdisi } from '@/govde/evrak/veri'
import { magazaKunyesiGetir } from '@/govde/fis/fis-kaynagi'
import { baskiBilgisiniUygula } from '@/govde/fis/cizim/rulo-baski-bilgisi'
import type { RuloBelgeVerisi } from '@/govde/fis/cizim/rulo-belge'
import { paraBirimiAdi } from '@/govde/fis/fis-verisi'

// Ortak biçimli finans servislerinin okuma/yazma uçları aynı şekildedir; tek istemci tipiyle çağrılır.
type FinansServisi = typeof TahsilatServisi

const SERVISLER: Record<ReturnType<typeof cariHareketServisi>, unknown> = {
  tahsilat: TahsilatServisi,
  odeme: OdemeServisi,
  alacakDekontu: AlacakDekontuServisi,
  borcDekontu: BorcDekontuServisi,
}

/** Ödeme ailesinin türü → okuma servisi (ekstre satırının türü). */
const OKUMA_SERVISLERI = new Map<number, unknown>([
  [1047, TahsilatServisi],
  [1048, TahsilatServisi],
  [1052, TahsilatServisi],
  [2001, TahsilatServisi],
  [1049, OdemeServisi],
  [1050, OdemeServisi],
  [1051, OdemeServisi],
  [2002, OdemeServisi],
  [1053, AlacakDekontuServisi],
  [1054, BorcDekontuServisi],
  [1055, AvansServisi],
  [1056, AvansServisi],
  [1057, HakedisServisi],
])

const finans = (servis: unknown) => rpcIstemci(servis as FinansServisi)

/** NotFound → null; öteki hatalar yükselir. */
async function bulunamazsaNull<T>(is: () => Promise<T | null | undefined>): Promise<T | null> {
  try {
    return (await is()) ?? null
  } catch (e) {
    if (isRpcBulunamadi(e)) return null
    throw e
  }
}

/** Kaydedilen belgenin kimliği ve numarası. */
export interface KayitSonucu {
  uid: string
  belgeNo: string
}

/** Yeni cari hareketi türün servisine yazar (yöntem yalnız tahsilat/ödemede gider). */
export async function cariHareketKaydet(g: CariHareketGirdisi, bugun: string): Promise<KayitSonucu> {
  const input = cariHareketTelGirdisi(g, bugun)
  const servis = cariHareketServisi(g.evrakTuru)
  const istemci = finans(SERVISLER[servis])
  const y =
    servis === 'tahsilat' || servis === 'odeme'
      ? await istemci.olustur({ input, method: cariHareketYontemi(g.evrakTuru) })
      : await istemci.olustur({ input })
  return { uid: y.uid, belgeNo: y.docNum }
}

/** Tahsilat/ödeme düzeltmesi (türün kendi servisi); belge numarasını döner. Dekont servislerinde yöntem gitmez. */
export async function cariHareketGuncelle(istek: OdemeGuncellemeIstegi, tur: number): Promise<string> {
  const servis = cariHareketServisi(tur)
  const { method, ...ortak } = istek
  const y =
    servis === 'tahsilat' || servis === 'odeme'
      ? await finans(SERVISLER[servis]).guncelle({ ...ortak, payments: [], method })
      : await finans(SERVISLER[servis]).guncelle({ ...ortak, payments: [] })
  return y.docNum
}

/** Tek başına kesilmiş tahsilat/ödeme belgesi; yoksa null. Tür bilinmiyorsa servisler sırayla aranır. */
export async function odemeGetir(uid: string, tur: number): Promise<AccountPaymentDetail | null> {
  const servis = OKUMA_SERVISLERI.get(tur)
  if (servis) return bulunamazsaNull(async () => (await finans(servis).getir({ uid })).payment)
  for (const s of new Set(OKUMA_SERVISLERI.values())) {
    const p = await bulunamazsaNull(async () => (await finans(s).getir({ uid })).payment)
    if (p) return p
  }
  return null
}

function faturaBasligi(f: Invoice | undefined): FaturaBasligi | null {
  const h = f?.header
  if (!f) return null
  return { uid: h?.uid ?? '', belgeNo: h?.docNum ?? '', tur: h?.transType ?? 0, cariUid: h?.partnerUid ?? '' }
}

/**
 * Faturanın başlığı; yoksa null. Fatura servisi makbuz türlerini (POS makbuzu dahil) tanımaz: bulunamazsa
 * makbuz servisinde aranır.
 */
export async function faturaBasligiGetir(uid: string): Promise<FaturaBasligi | null> {
  const f = await bulunamazsaNull(async () => faturaBasligi((await rpcIstemci(FaturaServisi).getir({ uid })).invoice))
  if (f) return f
  return bulunamazsaNull(async () => faturaBasligi((await rpcIstemci(MakbuzServisi).getir({ uid })).invoice))
}

/** Kasa/banka dekontu; yoksa null. */
export function dekontGetir(transUid: string): Promise<Voucher | null> {
  return bulunamazsaNull(async () => (await rpcIstemci(DekontServisi).getir({ transUid })).voucher)
}

/** Kapıda ödemenin (1058) ya da iadesinin (1059) bağlı belgesi; yoksa null. */
export function kapidaOdemeGetir(uid: string, tur: number): Promise<KapidaOdemeBilgisi | null> {
  return bulunamazsaNull(async () => {
    const y = tur === 1059 ? await rpcIstemci(KapidaOdemeIadeServisi).getir({ uid }) : await rpcIstemci(KapidaOdemeServisi).getir({ uid })
    return y.cashOnDelivery ? { belgeUid: y.cashOnDelivery.documentUid } : null
  })
}

/** Satırın düzeltme okuyucuları (gövdenin `duzeltmeHedefiCoz`'u bunlarla okur). */
export function duzeltmeOkuyuculari(satir: EkstreSatiri): DuzeltmeOkuyuculari {
  return {
    fatura: faturaBasligiGetir,
    odeme: uid => odemeGetir(uid, satir.tur),
    dekont: dekontGetir,
    kapida: uid => kapidaOdemeGetir(uid, satir.tur),
  }
}

/** Ekstre satırının belgesini kendi silme ucundan siler (kasa/banka defteriyle aynı uç). */
export const hareketBelgesiSil = (s: EkstreSatiri): Promise<void> => hesapHareketBelgesiSil(s)

/** Yalnız seçili kalemin manuel beklemesini kaldırır; sunucu FIFO'yu çalıştırır. */
export const otomatigeAl = (movementUid: string): Promise<void> => cariOtomatikKapamayaAl(movementUid)

/** Cari hareket formunun hesap seçeneği. */
export interface HareketHesabi {
  uid: string
  kod: string
  ad: string
  tip: 'kasa' | 'banka'
  aktif: boolean
  paraKodu: number
}

/** TL hesabı mı (0 ya da 1). */
export const tlHesabiMi = (h: { paraKodu: number }) => h.paraKodu <= 1

/** Kasa ve banka hesapları (tek listede). */
export async function hareketHesaplari(): Promise<HareketHesabi[]> {
  const [k, b] = await Promise.all([rpcIstemci(KasaServisi).listele({}), rpcIstemci(BankaServisi).listele({})])
  const coz = (tip: 'kasa' | 'banka') => (h: AccountListItem): HareketHesabi => ({ uid: h.uid, kod: h.code, ad: h.name, tip, aktif: h.status, paraKodu: h.curCode })
  return [...k.accounts.map(coz('kasa')), ...b.accounts.map(coz('banka'))]
}

/** Dekontun açılacağı hesap satırı: listede varsa o, yoksa dekontun bildikleri. */
export function dekontHesabi(d: Voucher, hesaplar: readonly HareketHesabi[]): HesapSatiri {
  const h = hesaplar.find(x => x.uid === d.payAccountUid)
  return h
    ? { uid: h.uid, kod: h.kod, ad: h.ad, grup: '', aciklama: '', aktif: h.aktif, paraKodu: h.paraKodu, bakiye: null, iban: '' }
    : { uid: d.payAccountUid, kod: '', ad: d.accountName, grup: '', aciklama: '', aktif: true, paraKodu: d.curCode, bakiye: null, iban: '' }
}

// ── Makbuz ───────────────────────────────────────────────────────────

/**
 * Kaydedilmiş tahsilat/ödemenin makbuz girdisi: belge sunucudan okunur (numara, tutar, para birimi), firma
 * künyesi mağazadan, cari künyesi kartından; saat ve düzenleyen basım anınındır.
 */
export async function makbuzGirdisiOku(uid: string, tur: number, magazaUid: string, duzenleyen: string, saat: string): Promise<MakbuzGirdisi> {
  const p = await paymentClient.getPayment(uid, tur)
  const [firma, cari] = await Promise.all([magazaKunyesiGetir(magazaUid), cariKunyesiGetir(p.partnerUid, p.partnerName).catch(() => null)])
  return { ...odemeMakbuzGirdisi(p, firma, cari ?? bosCari(p.partnerName)), saat, duzenleyen }
}

/** Rulo makbuz verisi: bakiye, ödeme tipi ve satışçı sunucunun baskı bilgisindendir; okunamazsa boş kalır. */
export async function makbuzRuloVerisiKur(g: MakbuzGirdisi, uid: string): Promise<RuloBelgeVerisi> {
  const bilgi = await baskiBilgisiGetir(g.tip, uid)
  return baskiBilgisiniUygula(makbuzRuloVerisi(g), bilgi, paraBirimiAdi)
}

/** Türün makbuz şablonları (varsayılan önce gelmez; seçimi çağıran yapar). */
export const makbuzSablonlari = (tur: number): Promise<EvrakSablonu[]> => listEvrakSablonlari(makbuzTipi(tur))
