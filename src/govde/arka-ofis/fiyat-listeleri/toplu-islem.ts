// TOPLU İŞLEM ve ÖDEME KOŞULU ŞERİDİ — gövde (Hızlı Satış `FiyatListesi.cs`: `FiyatTopluFormu`,
// `FiyatTopluSonucu`, `IsDurumu`, `ListeOdemeKosulu`). ÖNİZLEME KAPISI ekranın işidir; imza burada:
// form önizlenen formdan ayrılınca önizleme bayattır. Uygulama iş kuyruğunda koşar (B14).
import type { Para } from '@/govde/ortak/para'
import { GirdiHatasi } from '../kategoriler/girdi-hatasi'
import { iskontoOraniCoz, iskontoOraniMetni, ondalikOku } from './iskonto-orani'

export type FiyatTopluKapsami = 'secili' | 'kategori' | 'tumu'
export const TOPLU_KAPSAMLAR: readonly FiyatTopluKapsami[] = ['secili', 'kategori', 'tumu']

/** formül ata · net sabitle · iskonto öner · ana satırı sil (ekrandaki sırayla). */
export type FiyatTopluIslemi = 'formul' | 'sabitle' | 'iskonto' | 'miras'
export const TOPLU_ISLEMLER: readonly FiyatTopluIslemi[] = ['formul', 'sabitle', 'iskonto', 'miras']

/** Yuvarlama seçenekleri: değer → ekran adı. */
export const YUVARLAMALAR: readonly { deger: number; ad: string }[] = [
  { deger: 0, ad: '— Yok —' },
  { deger: 90, ad: ",90'a bitir" },
  { deger: 99, ad: ",99'a bitir" },
  { deger: 50, ad: ",50'ye bitir" },
  { deger: 100, ad: 'Tam sayıya yuvarla' },
]

export interface FiyatTopluFormu {
  kapsam: FiyatTopluKapsami
  kategoriUid: string
  seciliUrunler: readonly string[]
  islem: FiyatTopluIslemi
  formul: string
  /** false = yüzde, true = tutar. */
  tutar: boolean
  deger: string
  yuvarlama: number
  /** '' = listenin geneli, "0" = iskonto yok. */
  iskonto: string
}

/** Formül işleminde formül dolu, seçili kapsamda seçim var, kategori kapsamında kategori seçili. */
export function topluGecerli(f: FiyatTopluFormu): boolean {
  return (
    (f.islem !== 'formul' || f.formul.trim().length > 0) &&
    (f.kapsam !== 'secili' || f.seciliUrunler.length > 0) &&
    (f.kapsam !== 'kategori' || f.kategoriUid.length > 0)
  )
}

/** Formun imzası — önizlemenin koştuğu formdan ayrılan form önizlemeyi bayatlatır. */
export function topluImza(f: FiyatTopluFormu): string {
  return [f.kapsam, f.kategoriUid, f.islem, f.formul.trim(), String(f.tutar), f.deger.trim(), String(f.yuvarlama), f.iskonto.trim(), f.seciliUrunler.join(',')].join('|')
}

/** Tel isteği (PriceListLineBulkUpdate[Start]Request alanları; önizleme ayrı bayraktır). */
export interface FiyatTopluIstegi {
  listUid: string
  categoryUid: string
  productUids: string[]
  operation: FiyatTopluIslemi
  formula: string
  valueKind: 'yuzde' | 'tutar'
  value: string
  rounding: number
  discountPercent: string
}

/** Tel isteği; geçersizse GirdiHatasi. İskonto oranı yalnız iskonto işleminde çözülür. */
export function topluIstegi(f: FiyatTopluFormu, listeUid: string): FiyatTopluIstegi {
  if (!topluGecerli(f)) throw new GirdiHatasi('Toplu işlem eksik: kapsamı ve işlemi tamamlayın.')
  let iskonto = ''
  if (f.islem === 'iskonto') {
    const c = iskontoOraniCoz(f.iskonto)
    if (c.hata) throw new GirdiHatasi(c.hata)
    iskonto = c.oran ?? ''
  }
  let deger: Para
  try {
    deger = ondalikOku(f.deger)
  } catch {
    throw new GirdiHatasi('Geçerli bir sayı girin.')
  }
  return {
    listUid: listeUid,
    categoryUid: f.kapsam === 'kategori' ? f.kategoriUid : '',
    productUids: f.kapsam === 'secili' ? [...f.seciliUrunler] : [],
    operation: f.islem,
    formula: f.formul.trim(),
    valueKind: f.tutar ? 'tutar' : 'yuzde',
    // Tutar ise para, yüzde ise oran — ikisi de ondalık metin (G5).
    value: deger.metin(),
    rounding: f.yuvarlama,
    discountPercent: iskonto,
  }
}

/** Toplu işlem örneği; iskonto oranları iskonto işleminde dolar (null = listenin geneli). */
export interface FiyatTopluOrnegi {
  urunUid: string
  kod: string
  ad: string
  eskiFiyat: Para | null
  yeniFiyat: Para | null
  eskiIskonto: string | null
  yeniIskonto: string | null
}

export interface FiyatTopluSonucu {
  etkilenen: number
  atlanan: number
  onizleme: boolean
  ornekler: FiyatTopluOrnegi[]
}

/** Önizleme hücresi: oran "%12,5", yoksa "liste" (listenin geneli). */
export function ornekIskontoMetni(oran: string | null): string {
  return oran ? '%' + iskontoOraniMetni(oran) : 'liste'
}

/** Toplu fiyat işinin sonucu `{"affected":N}`; çözülemezse 0. */
export function isEtkilenen(sonucJson: string): number {
  try {
    const v: unknown = JSON.parse(sonucJson.length > 0 ? sonucJson : '{}')
    const a = v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>).affected : undefined
    return typeof a === 'number' && Number.isInteger(a) ? a : 0
  } catch {
    return 0
  }
}

/** İş kuyruğu durumu (B14): 0 bekliyor · 1 çalışıyor · 2 bitti · 3 başarısız. */
export interface IsDurumu {
  durum: number
  sonucJson: string
  hata: string
}
export const IS_BITTI = 2
export const IS_BASARISIZ = 3

/** Bir fiyat listesinin ödeme koşulu şeridi satırı: koşul + bu listedeki formülü ('' = etkisiz). */
export interface ListeOdemeKosulu {
  kosulUid: string
  kod: string
  ad: string
  vadeGun: number
  sira: number
  varsayilan: boolean
  formul: string
  ornek: string
}
