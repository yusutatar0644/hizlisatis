// FİYAT LİSTESİ ÇALIŞMA SAYFASI ve SATIR FORMU — gövde (Hızlı Satış `FiyatListesi.cs`: `FiyatSatiri`,
// `FiyatKademesi`, `FiyatCalismaSayfasi`, `FiyatSatirFormu`).
//
// Dört hâl (G10 — liste fiyatı listenin KENDİ cevabıdır): Miras (satır yok, varsayılan formül
// veriyor) · Tanımsız (satır da formül de yok) · Formül · Özel. İSTEMCİ FİYAT ÇÖZMEZ (G2): efektif
// fiyat ve KDV görünümünün üç değeri sunucudan gelir; burada yalnız SEÇİLİR (G5).
import { Para } from '@/govde/ortak/para'
import { GirdiHatasi } from '../kategoriler/girdi-hatasi'
import type { FiyatListesiTanimi } from './fiyat-listesi'
import { fiyatBicimi, iskontoOraniCoz, iskontoOraniMetni, ondalikOku } from './iskonto-orani'

export type FiyatSatirDurumu = 'miras' | 'tanimsiz' | 'formul' | 'ozel'
/** Durum süzgecinin düğme sırası (Tümü'den sonra). */
export const FIYAT_SATIR_DURUMLARI: readonly FiyatSatirDurumu[] = ['miras', 'tanimsiz', 'formul', 'ozel']

/** KDV görünümü — SEÇİM, hesap değil. */
export type KdvGorunumu = 'orijinal' | 'dahil' | 'haric'
export const KDV_GORUNUMLERI: readonly KdvGorunumu[] = ['orijinal', 'dahil', 'haric']

/** Çalışma sayfasının satırı — sunucunun PriceListLineListItem'ı. Boş para = yokluk (G32). */
export interface FiyatSatiri {
  urunUid: string
  kod: string
  ad: string
  kartFiyati: Para | null
  kartAlisi: Para | null
  satirVar: boolean
  satirUid: string
  /** 1 = ifadeli. */
  fiyatTuru: number
  sabitFiyat: Para | null
  formul: string
  karsilastirmaFiyati: Para | null
  efektifFiyat: Para | null
  /** "liste" | "yok". */
  efektifKatman: string
  kademeSayisi: number
  kdvOrani: string
  kdvDahil: boolean
  fiyatKdvDahil: Para | null
  fiyatKdvHaric: Para | null
  formulHatasi: string
  iskontoOrani: string | null
}

export function satirDurumu(s: FiyatSatiri): FiyatSatirDurumu {
  if (!s.satirVar) return s.efektifKatman === 'liste' ? 'miras' : 'tanimsiz'
  return s.fiyatTuru === 1 ? 'formul' : 'ozel'
}

/** İfadeli satırın son hesabı başarısız (sayı son başarılı değerde kalır — G16). */
export function hesaplanamadi(s: FiyatSatiri): boolean {
  return s.formulHatasi.length > 0
}

/** Izgaranın iskonto önerisi: satırın kendi oranı ya da listenin geneli; liste ürüne cevap vermiyorsa yok. */
export function satirIskontosu(s: FiyatSatiri, liste: FiyatListesiTanimi | null): { oran: string; genel: boolean } | null {
  if (s.satirVar && s.iskontoOrani !== null) return { oran: s.iskontoOrani, genel: false }
  const cevapVerir = s.satirVar || (liste?.varsayilanFormul ?? '').trim().length > 0
  return cevapVerir && liste?.listeIskontosu != null ? { oran: liste.listeIskontosu, genel: true } : null
}

export function satirIskontoMetni(s: FiyatSatiri, liste: FiyatListesiTanimi | null): string {
  const i = satirIskontosu(s, liste)
  return i ? '%' + iskontoOraniMetni(i.oran) : '—'
}

/** Rozet: "Miras" · "Liste formülü" · "Tanımsız" · "ƒ Formül" · "● Özel". */
export function durumEtiketi(s: FiyatSatiri, listeFormulu: string | null | undefined): string {
  switch (satirDurumu(s)) {
    case 'formul':
      return 'ƒ Formül'
    case 'ozel':
      return '● Özel'
    case 'tanimsiz':
      return 'Tanımsız'
    default:
      return (listeFormulu ?? '').trim().toLowerCase() === 'p' ? 'Miras' : 'Liste formülü'
  }
}

/** Durum rozeti + kademe notu ("● Özel · 2 kademe") + hesap hatası. */
export function durumGorunumu(s: FiyatSatiri, listeFormulu: string | null | undefined): string {
  const e = durumEtiketi(s, listeFormulu)
  return (s.kademeSayisi > 0 ? `${e} · ${s.kademeSayisi} kademe` : e) + (hesaplanamadi(s) ? ' · ⚠ hesaplanamadı' : '')
}

/** Izgaradaki liste fiyatı — sunucunun üç değerinden seçilen. Tanımsız üründe yoktur (G10). */
export function gosterilenFiyat(s: FiyatSatiri, g: KdvGorunumu): Para | null {
  if (satirDurumu(s) === 'tanimsiz') return null
  return g === 'dahil' ? s.fiyatKdvDahil : g === 'haric' ? s.fiyatKdvHaric : s.efektifFiyat
}

/** Ürünün listedeki tek satırı (ana satır dahil) — satır kartının kademe listesi. */
export interface FiyatKademesi {
  satirUid: string
  minMiktar: string
  sabitFiyat: Para | null
  formul: string
  baslangic: string
  bitis: string
  karsilastirmaFiyati: Para | null
  iskontoOrani: string | null
}

/** Kademe eşiği sıfırdan büyük mü — "0", "" ve "0.000" ana satırdır. */
export function kademeVar(k: FiyatKademesi): boolean {
  try {
    return Para.oku(k.minMiktar.trim()).pozitifMi()
  } catch {
    return false
  }
}

/** Ana satır (kademesiz + süresiz) kartın üst yarısında düzenlenir. */
export function anaSatir(k: FiyatKademesi): boolean {
  return !kademeVar(k) && k.baslangic.length === 0 && k.bitis.length === 0
}

// ── Çalışma sayfasının saf hesapları ──

export function durumSay(satirlar: readonly FiyatSatiri[]): Record<FiyatSatirDurumu, number> {
  const s: Record<FiyatSatirDurumu, number> = { miras: 0, tanimsiz: 0, formul: 0, ozel: 0 }
  for (const r of satirlar) s[satirDurumu(r)]++
  return s
}

const kucuk = (s: string) => s.toLocaleLowerCase('tr-TR')

/** Durum süzgeci (null = tümü) ve kod/ad araması. */
export function satirSuz(satirlar: readonly FiyatSatiri[], durum: FiyatSatirDurumu | null, arama: string | null | undefined): FiyatSatiri[] {
  const a = kucuk((arama ?? '').trim())
  return satirlar.filter(s => (durum === null || satirDurumu(s) === durum) && (a.length === 0 || kucuk(s.kod).includes(a) || kucuk(s.ad).includes(a)))
}

// ── Satır formu ──

/** Satır düzenleme formu. ANA satır düzenlenir; kademe/dönem doldurulursa YANINA ayrı satır doğar. */
export interface FiyatSatirFormu {
  /** false = sabit ("net"), true = ifade ("formul"). */
  ifadeli: boolean
  deger: string
  ifade: string
  karsilastirma: string
  kademe: string
  baslangic: string
  bitis: string
  /** '' = listenin geneli, "0" = bu satırda iskonto yok. */
  iskonto: string
}

/** Satırdan ön değerler — sabit değeri yoksa efektif fiyat öneri olarak gelir. */
export function satirFormuCoz(r: FiyatSatiri): FiyatSatirFormu {
  const oneri = r.sabitFiyat ?? r.efektifFiyat
  return {
    ifadeli: satirDurumu(r) === 'formul',
    deger: oneri ? fiyatBicimi(oneri) : '',
    ifade: r.formul,
    karsilastirma: r.karsilastirmaFiyati ? fiyatBicimi(r.karsilastirmaFiyati) : '',
    kademe: '',
    baslangic: '',
    bitis: '',
    iskonto: r.satirVar ? iskontoOraniMetni(r.iskontoOrani) : '',
  }
}

/** Tel isteği (PriceListLineUpdateRequest alanları). */
export interface FiyatSatirIstegi {
  listUid: string
  productUid: string
  kind: 'net' | 'formul'
  value: string
  formula: string
  minQuantity: string
  validFromDate: string
  validToDate: string
  compareAtPrice: string
  discountPercent: string
}

const FIYAT_HATASI = 'Geçerli bir fiyat girin (negatif olamaz).'

function fiyatOku(metin: string): Para {
  try {
    return ondalikOku(metin)
  } catch {
    throw new GirdiHatasi(FIYAT_HATASI)
  }
}

/** Kademe eşiği telde kanonik metindir ("2,5" → "2.5"); okunamayan metin aynen gider (sunucu reddeder). */
function miktarTeli(metin: string): string {
  const m = metin.trim()
  if (m.length === 0) return ''
  try {
    return ondalikOku(m).metin()
  } catch {
    return m
  }
}

/**
 * Tel isteği; geçersizse GirdiHatasi — web ile aynı metinler ve sıra (önce iskonto, sonra
 * fiyat/ifade, en son dönem). Okunamayan fiyat sıfır sayılmaz, reddedilir.
 */
export function satirIstegi(f: FiyatSatirFormu, listeUid: string, urunUid: string): FiyatSatirIstegi {
  const iskonto = iskontoOraniCoz(f.iskonto)
  if (iskonto.hata) throw new GirdiHatasi(iskonto.hata)
  const r: FiyatSatirIstegi = {
    listUid: listeUid,
    productUid: urunUid,
    kind: f.ifadeli ? 'formul' : 'net',
    value: '0',
    formula: '',
    minQuantity: miktarTeli(f.kademe),
    validFromDate: f.baslangic,
    validToDate: f.bitis,
    compareAtPrice: '',
    discountPercent: iskonto.oran ?? '',
  }
  if (!f.ifadeli) {
    const deger = fiyatOku(f.deger)
    if (deger.negatifMi()) throw new GirdiHatasi(FIYAT_HATASI)
    r.value = deger.metin()
    r.compareAtPrice = f.karsilastirma.trim().length > 0 ? fiyatOku(f.karsilastirma).metin() : ''
  } else {
    r.formula = f.ifade.trim()
    if (r.formula.length === 0) throw new GirdiHatasi('İfade boş olamaz.')
  }
  if (f.baslangic.length > 0 && f.bitis.length > 0 && f.bitis < f.baslangic) throw new GirdiHatasi('Bitiş tarihi başlangıçtan önce olamaz.')
  return r
}

/** Formül önizlemesi — sunucunun sonucu (G2). Hata doluysa sonuç boştur. */
export interface FormulOnizlemesi {
  sonuc: Para | null
  taban: Para | null
  hata: string
}
