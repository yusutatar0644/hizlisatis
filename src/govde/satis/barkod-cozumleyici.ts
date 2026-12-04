// Barkod kutusunun çözümü: GS1 karekod, ekspres karakterler (müşteri, ürün
// kodu, askıdan çağır, askıya ekle, fiş bul, çarpım), terazi barkodu, çarpım
// ve normal barkod. Ekspres karakterler firma ayarıdır; pasif karakter
// sıradan girdidir (G59/3).
import { Para } from '@/govde/ortak/para'
import { gs1Ayristir, gtinVaryantlari, type Gs1Veri } from '@/govde/ortak/gs1/ayristir'

export interface EkspresKarakter {
  readonly karakter: string
  readonly aktif: boolean
}

export interface EkspresKarakterleri {
  readonly musteriCagir: EkspresKarakter
  readonly carpim: EkspresKarakter
  readonly askidanCagir: EkspresKarakter
  readonly askiyaAl: EkspresKarakter
  readonly urunKoduCagir: EkspresKarakter
  readonly fisCagir: EkspresKarakter
}

export const VARSAYILAN_EKSPRES: EkspresKarakterleri = {
  musteriCagir: { karakter: '+', aktif: true },
  carpim: { karakter: '*', aktif: true },
  askidanCagir: { karakter: '/', aktif: true },
  askiyaAl: { karakter: '!', aktif: true },
  urunKoduCagir: { karakter: '-', aktif: true },
  fisCagir: { karakter: '#', aktif: true },
}

export interface TeraziBarkodTanim {
  /** İki haneli bayrak. */
  readonly bayrak: string
  readonly barkodHane: number
  readonly tamHane: number
  readonly ondalikHane: number
}

export interface BarkodAyarlari {
  /** Firma kümesi tanımsızken kullanılan çarpım karakteri. */
  readonly carpimKarakter: string
  /** Barkod bulunamazsa ürün koduyla aranır. */
  readonly kodArama: boolean
  /** Terazi barkodunda ürün barkodu bayrakla birlikte okunur. */
  readonly bayrakBarkod: boolean
  readonly teraziTanimlar: readonly TeraziBarkodTanim[]
  /** Firmanın ekspres karakter kümesi; null = tanımsız. */
  readonly ekspres: EkspresKarakterleri | null
}

export const VARSAYILAN_BARKOD_AYARLARI: BarkodAyarlari = {
  carpimKarakter: '*',
  kodArama: true,
  bayrakBarkod: false,
  teraziTanimlar: [],
  ekspres: null,
}

export const BarkodTipi = {
  Normal: 'normal',
  Carpim: 'carpim',
  Tarti: 'tarti',
  UrunKodu: 'urunKodu',
  Musteri: 'musteri',
  AskidanCagir: 'askidanCagir',
  AskiyaEkle: 'askiyaEkle',
  FisCagir: 'fisCagir',
  YokSay: 'yokSay',
} as const
export type BarkodTipi = (typeof BarkodTipi)[keyof typeof BarkodTipi]

export interface BarkodSonucu {
  readonly tip: BarkodTipi
  readonly arama: string
  readonly kodIle: boolean
  readonly miktar: Para
  /** Askı ya da fiş numarası. */
  readonly no: string
  readonly gs1: Gs1Veri | null
}

const BIR = Para.oku('1')

function sonuc(tip: BarkodTipi, d: Partial<Omit<BarkodSonucu, 'tip'>> = {}): BarkodSonucu {
  return { tip, arama: d.arama ?? '', kodIle: d.kodIle ?? false, miktar: d.miktar ?? BIR, no: d.no ?? '', gs1: d.gs1 ?? null }
}

/** Aranacak barkodlar: karekodda GTIN varyantları, değilse okutulan metin. */
export function aramaAdaylari(s: BarkodSonucu): string[] {
  return s.gs1?.gtin ? gtinVaryantlari(s.gs1.gtin) : [s.arama]
}

/** Miktar metni ("2", "1,5", "0.250"); geçersizse null. */
export function miktarCoz(s: string | null | undefined): Para | null {
  const t = (s ?? '').trim().replaceAll(',', '.')
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) return null
  return Para.oku(t)
}

function kes(s: string, basla1: number, uzunluk: number): string {
  const b = basla1 - 1
  if (b < 0 || b >= s.length || uzunluk <= 0) return ''
  return s.substring(b, b + Math.min(uzunluk, s.length - b))
}

function teraziCoz(metin: string, t: TeraziBarkodTanim, bayrakBarkod: boolean): BarkodSonucu | null {
  let ind = 3
  const barkod = bayrakBarkod ? kes(metin, 1, t.barkodHane + 2) : kes(metin, ind, t.barkodHane)
  ind += t.barkodHane
  const tam = kes(metin, ind, t.tamHane)
  ind += t.tamHane
  const ond = kes(metin, ind, t.ondalikHane)
  if (barkod.length === 0) return null
  const sayi = `${tam.length === 0 ? '0' : tam}.${ond.length === 0 ? '0' : ond}`
  return sonuc(BarkodTipi.Tarti, { arama: barkod, miktar: miktarCoz(sayi) ?? Para.SIFIR })
}

export function barkodCoz(metinHam: string | null | undefined, ayar: BarkodAyarlari, bugun?: Date): BarkodSonucu {
  const metin = (metinHam ?? '').trim()
  if (metin.length === 0) return sonuc(BarkodTipi.YokSay)
  const ek: EkspresKarakterleri = ayar.ekspres ?? {
    ...VARSAYILAN_EKSPRES,
    carpim: { karakter: ayar.carpimKarakter || '*', aktif: true },
  }
  const carpimKrk = ek.carpim.aktif ? ek.carpim.karakter : ''
  const onek = (k: EkspresKarakter): boolean => k.aktif && k.karakter.length > 0 && metin.startsWith(k.karakter)
  const geri = (k: EkspresKarakter): string => metin.substring(k.karakter.length)

  // GS1 karekodu ekspres karakterlerden önce: ayraçsız karekodun ilk hanesi ekspres sanılmasın.
  const gs1 = gs1Ayristir(metin, bugun)
  if (gs1?.gtin) {
    return sonuc(BarkodTipi.Normal, { arama: gs1.gtin, miktar: gs1.adet !== null && gs1.adet > 0 ? Para.oku(String(gs1.adet)) : BIR, gs1 })
  }

  if (onek(ek.musteriCagir)) return sonuc(BarkodTipi.Musteri, { arama: geri(ek.musteriCagir) })
  if (onek(ek.urunKoduCagir)) return sonuc(BarkodTipi.UrunKodu, { arama: geri(ek.urunKoduCagir), kodIle: true })
  if (onek(ek.askidanCagir)) return sonuc(BarkodTipi.AskidanCagir, { no: geri(ek.askidanCagir).trim() })
  if (onek(ek.askiyaAl)) return sonuc(BarkodTipi.AskiyaEkle, { no: geri(ek.askiyaAl).trim() })
  if (onek(ek.fisCagir)) return sonuc(BarkodTipi.FisCagir, { no: geri(ek.fisCagir).trim() })
  if (carpimKrk.length > 0 && metin.startsWith(carpimKrk)) return sonuc(BarkodTipi.YokSay)

  if (metin.length >= 2 && ayar.teraziTanimlar.length > 0) {
    const tnm = ayar.teraziTanimlar.find((t) => t.bayrak === metin.substring(0, 2))
    const tartili = tnm ? teraziCoz(metin, tnm, ayar.bayrakBarkod) : null
    if (tartili) return tartili
  }

  if (carpimKrk.length > 0) {
    const p = metin.indexOf(carpimKrk)
    if (p > 0 && p < metin.length - carpimKrk.length) {
      const barkod = metin.substring(p + carpimKrk.length)
      const mik = miktarCoz(metin.substring(0, p))
      if (barkod.length > 0 && mik?.pozitifMi()) return sonuc(BarkodTipi.Carpim, { arama: barkod, miktar: mik })
    }
  }

  return sonuc(BarkodTipi.Normal, { arama: metin })
}

// ─────────── Ayar demetlerinden okuma ───────────

const nesneMi = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function jsonOku(metin: string | null | undefined): unknown {
  if (!metin?.trim()) return undefined
  try {
    return JSON.parse(metin)
  } catch {
    return undefined
  }
}

function karakterOku(k: Record<string, unknown>, ad: keyof EkspresKarakterleri): EkspresKarakter {
  const v = VARSAYILAN_EKSPRES[ad]
  const e = k[ad]
  if (!nesneMi(e)) return v
  return {
    karakter: typeof e.karakter === 'string' ? e.karakter : v.karakter,
    aktif: typeof e.aktif === 'boolean' ? e.aktif : v.aktif,
  }
}

/** Firma demetinin `posBarkodKarakterleri` kümesi; yoksa ya da bozuksa null. */
export function ekspresKarakterleriOku(firmaDemeti: string | null | undefined): EkspresKarakterleri | null {
  const kok = jsonOku(firmaDemeti)
  if (!nesneMi(kok) || !nesneMi(kok.posBarkodKarakterleri)) return null
  const k = kok.posBarkodKarakterleri
  return {
    musteriCagir: karakterOku(k, 'musteriCagir'),
    carpim: karakterOku(k, 'carpim'),
    askidanCagir: karakterOku(k, 'askidanCagir'),
    askiyaAl: karakterOku(k, 'askiyaAl'),
    urunKoduCagir: karakterOku(k, 'urunKoduCagir'),
    fisCagir: karakterOku(k, 'fisCagir'),
  }
}

function tamSayi(o: Record<string, unknown>, ad: string, eskiAd: string, varsayilan: number): number {
  for (const a of [ad, eskiAd]) {
    const v = o[a]
    if (typeof v === 'number' && Number.isInteger(v) && Math.abs(v) <= 2147483647) return v
  }
  return varsayilan
}

/** Mağaza demetinin `scaleBarcodeDefs` dizisi; bayrağı iki hane olmayan tanım atlanır. */
export function teraziTanimlariOku(magazaDemeti: string | null | undefined): TeraziBarkodTanim[] {
  const kok = jsonOku(magazaDemeti)
  if (!nesneMi(kok) || !Array.isArray(kok.scaleBarcodeDefs)) return []
  const liste: TeraziBarkodTanim[] = []
  for (const t of kok.scaleBarcodeDefs) {
    if (!nesneMi(t)) continue
    const ham = typeof t.flag === 'string' ? t.flag : typeof t.bayrak === 'string' ? t.bayrak : ''
    const bayrak = ham.trim()
    if (bayrak.length !== 2) continue
    liste.push({
      bayrak,
      barkodHane: tamSayi(t, 'barcodeDigits', 'barkodHane', 5),
      tamHane: tamSayi(t, 'integerDigits', 'tamHane', 2),
      ondalikHane: tamSayi(t, 'decimalDigits', 'ondalikHane', 3),
    })
  }
  return liste
}

/** Firma ve mağaza ayar demetlerinden barkod ayarı. */
export function barkodAyarlariOku(firmaDemeti: string | null | undefined, magazaDemeti: string | null | undefined): BarkodAyarlari {
  return { ...VARSAYILAN_BARKOD_AYARLARI, ekspres: ekspresKarakterleriOku(firmaDemeti), teraziTanimlar: teraziTanimlariOku(magazaDemeti) }
}
