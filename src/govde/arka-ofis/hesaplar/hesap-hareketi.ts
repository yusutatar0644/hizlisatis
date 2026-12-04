// KASA / BANKA HAREKETİ — gövde (Hızlı Satış `HesapDekontuGirdisi`, `VirmanGirdisi`, `VirmanOnizlemesi` ve
// `HareketDuzeltme.DekontGuncelleme` karşılığı).
//
// Dekont: carisiz kasa/banka giriş (1060/1062) ya da çıkış (1061/1063) fişi; türü sunucu hesabın cinsinden ve
// yönden çözer. Para birimi hesabın biriminden gelir. KUR AÇIKÇA GİDER (G3, G59/10): TL'de 1; döviz hesabına
// GİRİŞ tanımın satış, ÇIKIŞ alış kurudur, tanımsız kur 1. 0 kur gönderilmez.
//
// Virman: TEK TUTAR, TEK İŞLEM DÖVİZİ ve EVRAK KURLARI. İki bacağı sunucu hesaplar; istemci çevirmez (G2/G5).
// TL ve 0 kur gönderilmez: verilmeyen gerekli parayı sunucu Döviz Kurları tanımından alır.
import type { MessageInitShape } from '@bufbuild/protobuf'
import { Para } from '@/govde/ortak/para'
import { paraMetni } from '@/govde/ortak/bicim'
import type { VoucherCreateRequestSchema, VoucherUpdateRequestSchema } from '@/tel/rpc/ticari/v1/finans/dekont_pb'
import type { AccountTransferCreateRequestSchema } from '@/tel/rpc/ticari/v1/finans/virman_pb'

/** TL'nin para kodu; 0 da TL sayılır. */
export const TL_KODU = 1

export const paraKodu = (p: number) => (p <= 0 ? TL_KODU : p)

export class HareketGirdiHatasi extends Error {
  constructor(mesaj: string) {
    super(mesaj)
    // Bantta uyarı olarak görünür (ortak `hataBandi`).
    this.name = 'DogrulamaHatasi'
  }
}

/** Yerel Döviz Kurları tanımı: para kodu → alış/satış (yalnız sıfırdan büyük kurlar). */
export type KurTanimi = ReadonlyMap<number, { alis: Para | null; satis: Para | null }>

/** Döviz hesabı hareketinin tanımdaki kuru: giriş satış, çıkış alış; TL 1; tanımsız 1. */
export function tanimKuru(paraKoduDegeri: number, giris: boolean, kurlar: KurTanimi): Para {
  if (paraKoduDegeri <= TL_KODU) return Para.oku('1')
  const k = kurlar.get(paraKoduDegeri)
  const kur = giris ? k?.satis : k?.alis
  return kur && kur.pozitifMi() ? kur : Para.oku('1')
}

export interface DekontGirdisi {
  hesapUid: string
  giris: boolean
  tutar: Para
  aciklama: string
  /** `YYYY-MM-DD`. */
  tarih: string
  /** Hesabın para kodu (0 = TL). */
  paraKodu: number
  /** Tanım kuru (TL'de yok sayılır). */
  kur: Para
}

export type DekontIstegi = MessageInitShape<typeof VoucherCreateRequestSchema>
export type DekontGuncellemeIstegi = MessageInitShape<typeof VoucherUpdateRequestSchema>

export function dekontIstegi(g: DekontGirdisi): DekontIstegi {
  if (g.hesapUid.trim().length === 0) throw new HareketGirdiHatasi('Kasa/banka hesabı seçilmeli.')
  if (!g.tutar.pozitifMi()) throw new HareketGirdiHatasi('Tutar sıfırdan büyük olmalı.')
  const tl = g.paraKodu <= TL_KODU
  return {
    payAccountUid: g.hesapUid,
    entry: g.giris,
    issueDate: g.tarih,
    docNum: '',
    amount: g.tutar.yuvarla(2).metin(),
    curCode: g.paraKodu,
    exchRate: tl ? 1 : g.kur.pozitifMi() ? g.kur.sayi() : 1,
    description: g.aciklama,
  }
}

/** Düzeltilen dekont (okunan `Voucher`'ın gereken alanları). */
export interface OkunanDekont {
  transUid: string
  docNum: string
  entry: boolean
  curCode: number
  exchRate: number
  documentRevision: bigint
  tags: ReadonlyArray<{ slot: number; valueUid: string }>
}

/**
 * Dekont düzeltmesi: tutar, tarih ve açıklama formdan; belge no, para, kur, revizyon ve etiketler okunan
 * dekonttan aynen gider (güncelleme tam değiştirmedir; kasa ekranı etiket sormaz).
 */
export function dekontGuncellemeIstegi(okunan: OkunanDekont, g: DekontGirdisi): DekontGuncellemeIstegi {
  if (g.giris !== okunan.entry) throw new HareketGirdiHatasi('Düzeltmede dekontun yönü değişemez — yeni dekont kesin.')
  if (okunan.documentRevision <= 0n) throw new HareketGirdiHatasi('Dekontun revizyonu okunamadı; dekontu yeniden açın.')
  const tel = dekontIstegi(g)
  return {
    transUid: okunan.transUid,
    issueDate: tel.issueDate,
    docNum: okunan.docNum,
    amount: tel.amount,
    curCode: okunan.curCode,
    exchRate: okunan.exchRate,
    description: tel.description,
    documentRevision: okunan.documentRevision,
    tags: okunan.tags.map(e => ({ slot: e.slot, valueUid: e.valueUid })),
  }
}

// ── Virman ────────────────────────────────────────────────────────────

export interface VirmanGirdisi {
  kaynakUid: string
  hedefUid: string
  tutar: Para
  /** İşlem dövizi; 0 = TL. */
  islemParaKodu: number
  aciklama: string
  tarih: string
  evrakNo: string
  /** Para kodu → kur. */
  evrakKurlari: ReadonlyMap<number, Para>
  /** Tekrar güvenli yazma anahtarı: formun ömrü boyunca sabittir. */
  istemciUid: string
}

export type VirmanIstegi = MessageInitShape<typeof AccountTransferCreateRequestSchema>

/** Kurun tel metni ("41.62"); sondaki sıfırlar atılır. */
export const kurMetni = (kur: Para) => kur.metin()

export function virmanIstegi(g: VirmanGirdisi): VirmanIstegi {
  if (g.kaynakUid.trim().length === 0) throw new HareketGirdiHatasi('Çıkış hesabı seçilmeli.')
  if (g.hedefUid.trim().length === 0) throw new HareketGirdiHatasi('Giriş hesabı seçilmeli.')
  if (g.kaynakUid === g.hedefUid) throw new HareketGirdiHatasi('Virmanın iki hesabı farklı olmalı.')
  if (!g.tutar.pozitifMi()) throw new HareketGirdiHatasi('Tutar sıfırdan büyük olmalı.')
  if ([...g.evrakKurlari.values()].some(k => k.negatifMi())) throw new HareketGirdiHatasi('Kur negatif olamaz.')
  const exchRates = [...g.evrakKurlari.entries()]
    .sort((a, b) => a[0] - b[0])
    .filter(([para, kur]) => para > TL_KODU && !kur.sifirMi())
    .map(([para, kur]) => ({ curCode: para, exchRate: kur.sayi(), exchRateText: kurMetni(kur) }))
  return {
    fromPayAccountUid: g.kaynakUid,
    toPayAccountUid: g.hedefUid,
    issueDate: g.tarih,
    docNum: g.evrakNo.trim(),
    // İşlem dövizinin küçük birimini sunucu doğrular; taşıyıcı gerçek tutarı yuvarlamaz.
    amount: g.tutar.metin(),
    curCode: paraKodu(g.islemParaKodu),
    description: g.aciklama,
    clientUid: g.istemciUid,
    exchRates,
  }
}

/**
 * EVRAK KURLARININ TOHUMU (G3, G59/10): iki hesabın yabancı paraları, yerel Döviz Kurları tanımının ALIŞ
 * kuruyla. Tanımı olmayan para tohuma girmez — sunucu kendi tanımına, o da yoksa 1'e düşer.
 */
export function virmanKurTohumu(kaynakPara: number, hedefPara: number, kurlar: KurTanimi): Map<number, Para> {
  const tohum = new Map<number, Para>()
  for (const para of new Set([kaynakPara, hedefPara])) {
    if (para <= TL_KODU) continue
    const k = kurlar.get(para)?.alis
    if (k && k.pozitifMi()) tohum.set(para, k)
  }
  return tohum
}

/** Virmanın yabancı paraları (iki hesabın TL dışı paraları, tekil). */
export function virmanYabanciParalari(kaynakPara: number, hedefPara: number): number[] {
  return [...new Set([paraKodu(kaynakPara), paraKodu(hedefPara)])].filter(p => p > TL_KODU)
}

/**
 * Giriş hesabı değişince evrak kurları: kalan paranın değeri korunur, yeni para tohumdan gelir; döviz modülü
 * kapalıyken hiç kur gönderilmez.
 */
export function virmanKurlariniUyarla(mevcut: ReadonlyMap<number, Para>, kaynakPara: number, hedefPara: number, kurlar: KurTanimi, dovizAcik: boolean): Map<number, Para> {
  const yeni = new Map<number, Para>()
  if (!dovizAcik) return yeni
  const tohum = virmanKurTohumu(paraKodu(kaynakPara), paraKodu(hedefPara), kurlar)
  for (const p of virmanYabanciParalari(kaynakPara, hedefPara)) {
    const m = mevcut.get(p) ?? tohum.get(p)
    if (m) yeni.set(p, m)
  }
  return yeni
}

/** Önizlemenin bir bacağı (sunucunun `VirmanHesapla` sonucu). */
export interface VirmanBacagi {
  tutar: Para
  para: number
  kur: Para
}

export interface VirmanOnizlemesi {
  cikan: VirmanBacagi
  giren: VirmanBacagi
  tlKarsiligi: Para
}

/** Bacağın tutar metni: kendi parasının küçük birim hanesiyle ve para kodu ("18,50 EUR"). Çevirmez. */
export function bacakTutarMetni(b: VirmanBacagi, hane: number, paraAdi: string): string {
  return `${paraMetni(b.tutar.yuvarla(hane), hane)} ${paraAdi}`
}

/** Bacağın evrak kurunun ekran metni ("41,62"); TL'de null — TL kuru daima 1'dir, yazılmaz. */
export function bacakKurMetni(b: VirmanBacagi): string | null {
  if (b.para <= TL_KODU) return null
  return b.kur.metin().replace('.', ',')
}
