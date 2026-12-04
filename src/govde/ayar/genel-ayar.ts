// Genel Ayarlar'ın saf kuralları (GenelAyarModeli.cs, BelgeAlanAyarlari.cs, KdvOranlari ek oran çözümü).
// İki kayda yazar: tipli parametreler tam yazılır; belge alanı, ek KDV oranları ve varsayılan KDV
// departmanı firma demetine HARMANLANARAK yazılır (Y4): tanımadığı anahtarlar korunur.
// DOM ve Electron bilmez (Y3).
import { bolum, koy, metin, type DemetKok } from './demet'
import { AyarHatasi } from './hata'

/** Tenant geneli tipli sistem parametreleri (setting tablosu). */
export interface GenelParametreler {
  eksiStok: boolean
  stokDisiUrun: boolean
  barkoddaBayrak: boolean
  alisKartFiyati: boolean
  sonFiyat: boolean
  makbuz: boolean
  apiKonsolu: boolean
}

export const BOS_PARAMETRELER: GenelParametreler = {
  eksiStok: false,
  stokDisiUrun: false,
  barkoddaBayrak: false,
  alisKartFiyati: false,
  sonFiyat: false,
  makbuz: false,
  apiKonsolu: false,
}

/** Genel Ayarlar'ın firma demetindeki bölümü. */
export interface GenelAyarDemeti {
  personelGoster: boolean
  /** Boş başlık varsayılan adı kullanır; kutuda ipucu olarak görünür. */
  personelBaslik: string
  /** "16, 5" biçiminde kullanıcı metni. */
  ekKdvOranlari: string
  /** "" = seçilmedi: manuel ürün %20 departmanına düşer. */
  varsayilanKdvDepartmanUid: string
}

const SATICI_ALANI = 'satici'
const MAGAZA_BOLUMU = 'Magaza'
const VARSAYILAN_KDV_ANAHTARI = 'VarsayilanKdvDepartmani'
/** Ayar demetindeki anahtar — veri sözleşmesi katmanı, İngilizce (G1). */
export const EK_ORANLAR_ANAHTARI = 'extraVatRates'

/** Türkiye'nin yürürlükteki oranları; ek oran olarak yazılmaz. */
export const HAZIR_KDV_ORANLARI: readonly number[] = [0, 1, 10, 20]

type Nesne = Record<string, unknown>

function nesneMi(v: unknown): v is Nesne {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
}

// ── Belge alanı (satıcı/personel kutusu) ────────────────────────────────────

/** Belge alanı görünür mü: yalnız açıkça `false` yazılmışsa gizli. */
export function belgeAlaniGorunur(kok: DemetKok, anahtar: string): boolean {
  const b = kok.belgeEtiketGoster
  return !(nesneMi(b) && b[anahtar] === false)
}

export function belgeAlaniBasligi(kok: DemetKok, anahtar: string, varsayilan: string): string {
  const b = kok.belgeAlanBasliklari
  const s = nesneMi(b) ? b[anahtar] : undefined
  return typeof s === 'string' && s.trim() !== '' ? s.trim() : varsayilan
}

export function belgeAlaniYaz(kok: DemetKok, anahtar: string, gorunur: boolean, baslik: string): void {
  if (!nesneMi(kok.belgeEtiketGoster)) kok.belgeEtiketGoster = {}
  if (!nesneMi(kok.belgeAlanBasliklari)) kok.belgeAlanBasliklari = {}
  ;(kok.belgeEtiketGoster as Nesne)[anahtar] = gorunur
  ;(kok.belgeAlanBasliklari as Nesne)[anahtar] = baslik.trim()
}

// ── Ek KDV oranları (G60/9) ─────────────────────────────────────────────────

/** Demetten ek oranları okur; 0–99 dışı, tam sayı olmayan ve metin değerler elenir. */
export function ekOranlariOku(kok: DemetKok): number[] {
  const ham = kok[EK_ORANLAR_ANAHTARI]
  if (!Array.isArray(ham)) return []
  const sonuc: number[] = []
  for (const oge of ham) {
    if (typeof oge !== 'number' || !Number.isInteger(oge) || oge < 0 || oge > 99) continue
    sonuc.push(oge)
  }
  return sonuc
}

export type EkOranSonucu = { oranlar: number[]; hata: null } | { oranlar: []; hata: string }

const AYIRACLAR = /[ \t\r\n,;]+/
const ONDALIK = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/

/**
 * Ayar kutusundaki metni ek oranlara çevirir ("16, 5" · "%16;5"). Hazır oranlar (0, 1, 10, 20) ve
 * yinelenenler ayıklanır, sonuç sıralıdır. Geçersiz parça varsa hata metni döner — kayıt yapılmaz.
 */
export function ekOranlariCoz(girdi: string | null | undefined): EkOranSonucu {
  const oranlar: number[] = []
  for (const ham of (girdi ?? '').split(AYIRACLAR)) {
    if (ham === '') continue
    // Yalnız İLK % kaldırılır.
    const parca = ham.replace('%', '')
    const n = ONDALIK.test(parca) ? Number(parca) : Number.NaN
    if (!Number.isInteger(n) || n < 0 || n > 99) {
      return { oranlar: [], hata: `"${ham}" geçerli bir oran değil (0-99 arası tam sayı).` }
    }
    if (!HAZIR_KDV_ORANLARI.includes(n) && !oranlar.includes(n)) oranlar.push(n)
  }
  oranlar.sort((a, b) => a - b)
  return { oranlar, hata: null }
}

// ── Demet bölümü ────────────────────────────────────────────────────────────

/** Mağaza bölümünü demeti değiştirmeden okur (camelCase yazım da bulunur). */
function magazaBolumuOku(kok: DemetKok): string {
  const b = kok[MAGAZA_BOLUMU] ?? kok.magaza
  return nesneMi(b) ? metin(b, VARSAYILAN_KDV_ANAHTARI).trim() : ''
}

export function genelDemetiOku(kok: DemetKok): GenelAyarDemeti {
  return {
    personelGoster: belgeAlaniGorunur(kok, SATICI_ALANI),
    personelBaslik: belgeAlaniBasligi(kok, SATICI_ALANI, ''),
    ekKdvOranlari: ekOranlariOku(kok).join(', '),
    varsayilanKdvDepartmanUid: magazaBolumuOku(kok),
  }
}

/** Oran hatasını yazmadan yakalar: yarım kayıt kalmasın. */
export function genelDemetiniDogrula(d: GenelAyarDemeti): number[] {
  const ek = ekOranlariCoz(d.ekKdvOranlari)
  if (ek.hata !== null) throw new AyarHatasi(ek.hata)
  return ek.oranlar
}

/** Yalnız kendi anahtarlarını değiştirir; kalan demet aynen korunur (Y4). Geçersiz oranda kök değişmez. */
export function genelDemetiniYaz(kok: DemetKok, d: GenelAyarDemeti): void {
  const oranlar = genelDemetiniDogrula(d)
  belgeAlaniYaz(kok, SATICI_ALANI, d.personelGoster, d.personelBaslik)
  kok[EK_ORANLAR_ANAHTARI] = oranlar
  koy(bolum(kok, MAGAZA_BOLUMU), VARSAYILAN_KDV_ANAHTARI, d.varsayilanKdvDepartmanUid ?? '')
}

// ── KDV departmanı seçeneği ─────────────────────────────────────────────────

export interface KdvDepartmanSecenegi {
  uid: string
  etiket: string
}

/** Ekran adı tek biçim (G60/5): `ad %oran`, ad boşsa `%oran`. */
export function kdvDepartmanEtiketi(d: { ad: string; oran: number }): string {
  const ad = d.ad.trim()
  return ad ? `${ad} %${d.oran}` : `%${d.oran}`
}

/**
 * Seçenek listesi: "Seçilmedi" + departmanlar. Kayıtlı departman listede yoksa seçenek olarak kalır:
 * kaydetmek değeri sessizce silmez.
 */
export function kdvSecenekleri(departmanlar: readonly KdvDepartmanSecenegi[], kayitliUid: string, secilmediEtiketi: string): KdvDepartmanSecenegi[] {
  const sonuc: KdvDepartmanSecenegi[] = [{ uid: '', etiket: secilmediEtiketi }, ...departmanlar]
  if (kayitliUid !== '' && !sonuc.some((s) => s.uid === kayitliUid)) sonuc.push({ uid: kayitliUid, etiket: `#${kayitliUid}` })
  return sonuc
}

// ── Barkod sayacı ───────────────────────────────────────────────────────────

/** Sıradaki barkod numarası (kontrol rakamsız, 1–12 hane): geçersizse null. */
export function barkodSayaciCoz(girdi: string): number | null {
  const m = girdi.trim()
  if (m.length < 1 || m.length > 12 || !/^[0-9]+$/.test(m)) return null
  return Number(m)
}
