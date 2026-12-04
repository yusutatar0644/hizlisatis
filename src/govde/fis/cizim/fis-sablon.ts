import { RESIM_COK_BUYUK_MESAJI, RESIM_EN_COK_KARAKTER, RESIM_TOPLAM_EN_COK_KARAKTER, RESIM_TOPLAM_SINIR_MESAJI } from '../../ortak/sablon-resim'

/**
 * FİŞ SATIR MODELİ — kurulu kasanın satır tabanlı termal fiş tasarımıyla AYNI
 * kayıt ve AYNI çizim kuralı (hizlisatis Uygulama/Fis/FisSablon.cs,
 * FisCizici.cs, VarsayilanSablon.cs, FisDizaynDepo.cs). Satış fişi ve rulo
 * belge (makbuz/evrak, rulo-belge.ts) bu satır kurallarını paylaşır; kurallar
 * etiket kılavuzunun "Rulo belge (fiş satır modeli)" bölümündedir.
 *
 * Satış fişi kaydı: TicariCore şablon ailesi (`report_template`,
 * YonetimServisi/EvrakSablon*), tür `pos_receipt` satış · `pos_return_receipt`
 * iade fişi; varsayılan tür başınadır. Şablonun `design`'ı bu dosyadaki
 * şablonun JSON'udur: alan adları camelCase, sıralamalar PascalCase METİN
 * ("Metin", "Sol"); okuma anahtarları harf duyarsız eşler. `key_value`
 * 9103/9104'ten taşınmış ve bant taşımayan eski kayıt yalnız
 * `{"genislikMm","ustYazi","altYazi"}` taşır; varsayılan şablon bu üç
 * değerden üretilir. Bu head satış fişi tasarımı yazmaz; yalnız okur ve
 * basar — tasarımcı kurulu kasadadır.
 *
 * Yeni alanlar (`kolonlar`, `bosIseGizle`, `resim`, `genislikMm`,
 * `yukseklikMm`, `boyutMm`) yalnız DOLUYKEN yazılır: kolonsuz ve bayraksız
 * satır bugünkü altı anahtarla kalır. `Resim`, `Karekod` ve `OdemeDokumu`
 * satır tipleri yalnız rulo belgede (layout_version 4) bulunur; satış fişi
 * şablonunda doğrulama hatasıdır. Bu sürümün tanımadığı
 * alanlar satırda, kolonda, bantta ve kökte `ek` içinde korunur ve yazımda
 * aynen geri yazılır.
 */

export type FisSatirTipi = 'Metin' | 'Ayrac' | 'Bosluk' | 'Barkod' | 'Kolonlar' | 'VergiKirilimi' | 'Resim' | 'Karekod' | 'OdemeDokumu'
export type FisHizalama = 'Sol' | 'Orta' | 'Sag'

/** Satır tipleri (kasa FisSatirTipi sırası — sayı kayıtları bu sıraya göre okunur). */
export const FIS_SATIR_TIPLERI: readonly FisSatirTipi[] = ['Metin', 'Ayrac', 'Bosluk', 'Barkod', 'Kolonlar', 'VergiKirilimi', 'Resim', 'Karekod', 'OdemeDokumu']

/** Yalnız rulo belgede bulunan satır tipleri (kasa FisSablonDogrulama.YalnizRulo). */
export function yalnizRuloTipi(t: FisSatirTipi): boolean {
  return t === 'Resim' || t === 'Karekod' || t === 'OdemeDokumu'
}
export const FIS_HIZALAMALARI: readonly FisHizalama[] = ['Sol', 'Orta', 'Sag']

/** Bu sürümün tanımadığı alanlar (anahtar özgün yazımıyla) — yazımda aynen geri yazılır. */
export type EkAlanlar = Record<string, unknown>

/** `Kolonlar` satırının tek kolonu: metin (belirteç çözülür), genişlik (karakter sütunu), hizalama. */
export interface FisKolon {
  metin: string
  genislik: number
  hizalama: FisHizalama
  ek?: EkAlanlar
}

export interface FisSatir {
  tip: FisSatirTipi
  /** Sol metin alanı — statik metin + gömülü [BELIRTEC]; Barkod satırında barkodun verisi. */
  sol: string
  /** İsteğe bağlı sağ metin alanı (ad solda / fiyat sağda). */
  sag: string
  hizalama: FisHizalama
  kalin: boolean
  /** Çift en ve çift boy (yarı sütun). */
  buyuk: boolean
  /** Yalnız `Kolonlar` satırında: kolonlar (toplam genişlik satırın sütununu aşamaz). */
  kolonlar?: (FisKolon | null)[]
  /** Satırdaki BÜTÜN değişkenler boş çözülürse satır basılmaz (değişkensiz satır gizlenmez). */
  bosIseGizle?: boolean
  /** Yalnız `Resim` satırında: gömülü png/jpeg data URI'si (boş = logo yuvası, basılmaz). */
  resim?: string
  /** Yalnız `Resim` satırında: kutunun genişliği (tam mm, 5 – basılabilir genişlik). */
  genislikMm?: number
  /** Yalnız `Resim` satırında: kutunun yüksekliği (tam mm, 5–60). */
  yukseklikMm?: number
  /** Yalnız `Karekod` satırında: kenar (tam mm, sessiz bölge dahil; 10 – basılabilir genişlik). */
  boyutMm?: number
  ek?: EkAlanlar
}

export interface FisBant {
  satirlar: FisSatir[]
  ek?: EkAlanlar
}

export interface FisSablon {
  genislikMm: 58 | 80
  header: FisBant
  content: FisBant
  footer: FisBant
  ek?: EkAlanlar
}

export type FisTuru = 'satis' | 'iade'

/** Şablon türleri (`kind`, Core `report_type`; EvrakSablonListele sözlüğü). */
export const FIS_SABLON_TURU: Record<FisTuru, 'pos_receipt' | 'pos_return_receipt'> = { satis: 'pos_receipt', iade: 'pos_return_receipt' }

/* ---------- JSON okuma/yazma (kasa System.Text.Json ayarlarının aynası) ---------- */

/** Okunan JSON'da alan tipi yanlış: `yol` System.Text.Json biçimindedir ("$.content.satirlar[0].kalin"). */
export class FisJsonTipHatasi extends Error {
  readonly yol: string
  constructor(yol: string) {
    super(`alan tipi hatalı (${yol})`)
    this.name = 'FisJsonTipHatasi'
    this.yol = yol
  }
}

type Nesne = Record<string, unknown>

function nesneMi(v: unknown): v is Nesne {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

/** Nesnede alanı harf duyarsız arar (C# PropertyNameCaseInsensitive aynası); anahtarı da döner. */
export function alanBul(o: unknown, ad: string): { anahtar: string; deger: unknown } | undefined {
  if (!nesneMi(o)) return undefined
  const k = Object.keys(o).find((x) => x.toLowerCase() === ad.toLowerCase())
  return k === undefined ? undefined : { anahtar: k, deger: o[k] }
}

/** Nesnede alanın değeri (harf duyarsız). */
export function alan(o: unknown, ad: string): unknown {
  return alanBul(o, ad)?.deger
}

/** Bilinen alanlar dışındakiler (harf duyarsız karşılaştırma); yoksa undefined. */
function ekAlanlar(o: Nesne, bilinen: readonly string[]): EkAlanlar | undefined {
  const b = bilinen.map((x) => x.toLowerCase())
  const ek: EkAlanlar = {}
  let var_ = false
  for (const k of Object.keys(o)) {
    if (b.includes(k.toLowerCase())) continue
    ek[k] = o[k]
    var_ = true
  }
  return var_ ? ek : undefined
}

function metinOku(o: Nesne, ad: string, yol: string): string {
  const a = alanBul(o, ad)
  if (!a || a.deger === null) return ''
  if (typeof a.deger !== 'string') throw new FisJsonTipHatasi(`${yol}.${a.anahtar}`)
  return a.deger
}

function mantikOku(o: Nesne, ad: string, yol: string): boolean {
  const a = alanBul(o, ad)
  if (!a) return false
  if (typeof a.deger !== 'boolean') throw new FisJsonTipHatasi(`${yol}.${a.anahtar}`)
  return a.deger
}

function tamSayiOku(o: Nesne, ad: string, yol: string): number {
  const a = alanBul(o, ad)
  if (!a) return 0
  if (typeof a.deger !== 'number' || !Number.isInteger(a.deger) || a.deger < -2147483648 || a.deger > 2147483647) {
    throw new FisJsonTipHatasi(`${yol}.${a.anahtar}`)
  }
  return a.deger
}

/** İsteğe bağlı tam sayı (C# `int?`): yok ya da null → undefined; tam sayı olmayan değer tip hatasıdır. */
function secimliTamSayiOku(o: Nesne, ad: string, yol: string): number | undefined {
  const a = alanBul(o, ad)
  if (!a || a.deger === null) return undefined
  return tamSayiOku(o, ad, yol)
}

/** İsteğe bağlı metin (C# `string?`): yok ya da null → undefined. */
function secimliMetinOku(o: Nesne, ad: string, yol: string): string | undefined {
  const a = alanBul(o, ad)
  if (!a || a.deger === null) return undefined
  return metinOku(o, ad, yol)
}

/** Sıralama değeri: metin (harf duyarsız) ya da tanımlı sıra numarası; tanınmayan değer tip hatasıdır. */
function siralamaOku<T extends string>(o: Nesne, ad: string, liste: readonly T[], varsayilan: T, yol: string): T {
  const a = alanBul(o, ad)
  if (!a) return varsayilan
  const v = a.deger
  if (typeof v === 'string') {
    const t = liste.find((x) => x.toLowerCase() === v.toLowerCase())
    if (t) return t
  } else if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < liste.length) {
    return liste[v]
  }
  throw new FisJsonTipHatasi(`${yol}.${a.anahtar}`)
}

function kolonOku(v: unknown, yol: string): FisKolon | null {
  if (v === null) return null
  if (!nesneMi(v)) throw new FisJsonTipHatasi(yol)
  return {
    metin: metinOku(v, 'metin', yol),
    genislik: tamSayiOku(v, 'genislik', yol),
    hizalama: siralamaOku(v, 'hizalama', FIS_HIZALAMALARI, 'Sol', yol),
    ek: ekAlanlar(v, ['metin', 'genislik', 'hizalama']),
  }
}

/** Tek satırı okur (tip hatasında FisJsonTipHatasi). */
export function fisSatirOku(v: unknown, yol: string): FisSatir {
  if (!nesneMi(v)) throw new FisJsonTipHatasi(yol)
  const s: FisSatir = {
    tip: siralamaOku(v, 'tip', FIS_SATIR_TIPLERI, 'Metin', yol),
    sol: metinOku(v, 'sol', yol),
    sag: metinOku(v, 'sag', yol),
    hizalama: siralamaOku(v, 'hizalama', FIS_HIZALAMALARI, 'Sol', yol),
    kalin: mantikOku(v, 'kalin', yol),
    buyuk: mantikOku(v, 'buyuk', yol),
  }
  const k = alanBul(v, 'kolonlar')
  if (k && k.deger !== null) {
    if (!Array.isArray(k.deger)) throw new FisJsonTipHatasi(`${yol}.${k.anahtar}`)
    s.kolonlar = k.deger.map((x, i) => kolonOku(x, `${yol}.${k.anahtar}[${i}]`))
  }
  if (mantikOku(v, 'bosIseGizle', yol)) s.bosIseGizle = true
  const resim = secimliMetinOku(v, 'resim', yol)
  if (resim !== undefined) s.resim = resim
  for (const ad of ['genislikMm', 'yukseklikMm', 'boyutMm'] as const) {
    const n = secimliTamSayiOku(v, ad, yol)
    if (n !== undefined) s[ad] = n
  }
  const ek = ekAlanlar(v, ['tip', 'sol', 'sag', 'hizalama', 'kalin', 'buyuk', 'kolonlar', 'bosIseGizle', 'resim', 'genislikMm', 'yukseklikMm', 'boyutMm'])
  if (ek) s.ek = ek
  return s
}

/** Bandı okur; null satırlar atılır (kasa Normalle). Bant yoksa boş bant. */
export function fisBantOku(v: unknown, yol: string): FisBant {
  if (v === undefined || v === null) return { satirlar: [] }
  if (!nesneMi(v)) throw new FisJsonTipHatasi(yol)
  const s = alanBul(v, 'satirlar')
  const satirlar: FisSatir[] = []
  if (s && s.deger !== null) {
    if (!Array.isArray(s.deger)) throw new FisJsonTipHatasi(`${yol}.${s.anahtar}`)
    s.deger.forEach((x, i) => {
      if (x !== null) satirlar.push(fisSatirOku(x, `${yol}.${s.anahtar}[${i}]`))
    })
  }
  const b: FisBant = { satirlar }
  const ek = ekAlanlar(v, ['satirlar'])
  if (ek) b.ek = ek
  return b
}

/**
 * Satırın kayıt nesnesi: altı anahtar, ardından doluysa kolonlar, bosIseGizle,
 * resim, genislikMm, yukseklikMm, boyutMm; sonra bilinmeyenler.
 */
export function fisSatirYaz(s: FisSatir): Nesne {
  const o: Nesne = { tip: s.tip, sol: s.sol, sag: s.sag, hizalama: s.hizalama, kalin: s.kalin, buyuk: s.buyuk }
  if (s.kolonlar) o.kolonlar = s.kolonlar.map((k) => (k === null ? null : { metin: k.metin, genislik: k.genislik, hizalama: k.hizalama, ...k.ek }))
  if (s.bosIseGizle) o.bosIseGizle = true
  if (s.resim !== undefined) o.resim = s.resim
  if (s.genislikMm !== undefined) o.genislikMm = s.genislikMm
  if (s.yukseklikMm !== undefined) o.yukseklikMm = s.yukseklikMm
  if (s.boyutMm !== undefined) o.boyutMm = s.boyutMm
  return { ...o, ...s.ek }
}

export function fisBantYaz(b: FisBant): Nesne {
  return { satirlar: b.satirlar.map(fisSatirYaz), ...b.ek }
}

/* ---------- Doğrulama (kasa FisSablonDogrulama) ---------- */

/** Bantlar: üst bilgi, satırlar (içerik), alt bilgi. */
export type FisBantTuru = 'ust' | 'kalemler' | 'alt'

/** Bant adları kullanıcı dilinde (tasarımcının bant başlıklarıyla aynı). */
export function fisBantAdi(b: FisBantTuru): string {
  return b === 'kalemler' ? 'Satırlar' : b === 'alt' ? 'Alt bilgi' : 'Üst bilgi'
}

/** Resim kutusu yüksekliğinin üst sınırı (mm). */
export const RULO_RESIM_EN_COK_YUKSEKLIK_MM = 60
/** Resim kutusunun en küçük ölçüsü (mm). */
export const RULO_RESIM_EN_AZ_MM = 5
/** Karekodun en küçük kenarı (mm). */
export const RULO_KAREKOD_EN_AZ_MM = 10

/** Sütundan basılabilir genişlik (mm): 32 sütun → 48, 48 sütun → 72. */
export function sutunBasilabilirMm(sutun: number): number {
  return sutun <= 32 ? 48 : 72
}

const RULO_PNG_ONEKI = 'data:image/png;base64,'
const RULO_JPEG_ONEKI = 'data:image/jpeg;base64,'

/**
 * Rulo resim verisinin biçimi doğru mu (kasa RuloResmi.BicimGecerli): png/jpeg
 * data URI öneki, boşluksuz standart base64 alfabesi, gövde uzunluğu 4'ün katı.
 */
export function ruloResimBicimiGecerli(veri: string | null | undefined): boolean {
  if (!veri) return false
  const onek = veri.startsWith(RULO_PNG_ONEKI) ? RULO_PNG_ONEKI : veri.startsWith(RULO_JPEG_ONEKI) ? RULO_JPEG_ONEKI : null
  if (onek === null) return false
  const govde = veri.slice(onek.length)
  return govde.length > 0 && govde.length % 4 === 0 && /^[A-Za-z0-9+/=]+$/.test(govde)
}

/**
 * Satış fişi ve rulo belgenin ortak satır kuralları (kasa FisSablonDogrulama):
 * tanınan tip ve hizalama; `Kolonlar` satırında en az bir kolon, her kolon en
 * az 1 sütun ve toplam genişlik satırın sütununu (büyük satırda yarısını)
 * aşmaz; kolon listesi yalnız Kolonlar satırında bulunur. `ruloBelge` true:
 * rulo belge — vergi kırılımı, ödeme dökümü, resim ve karekod içerik bandında
 * hatadır; false: satış fişi — rulo satır tipleri (Resim, Karekod, Ödeme
 * dökümü) bulunamaz. Resim/Karekod alanları yalnız kendi satırında ve
 * sınırları içinde bulunur. Hata metinleri kullanıcıya konumuyla gösterilir.
 */
export function fisSablonHatalari(ust: FisBant, icerik: FisBant, alt: FisBant, sutun: number, ruloBelge: boolean): string[] {
  const hatalar: string[] = []
  const basilabilir = sutunBasilabilirMm(sutun)
  let resimToplami = 0
  const bantlar: [FisBant, FisBantTuru][] = [[ust, 'ust'], [icerik, 'kalemler'], [alt, 'alt']]
  for (const [bant, tur] of bantlar) {
    bant.satirlar.forEach((s, i) => {
      const yer = `${fisBantAdi(tur)} ${i + 1}. satır`
      if (!FIS_SATIR_TIPLERI.includes(s.tip)) return void hatalar.push(`${yer}: satır tipi tanınmıyor.`)
      if (!FIS_HIZALAMALARI.includes(s.hizalama)) hatalar.push(`${yer}: hizalama tanınmıyor.`)
      if (yalnizRuloTipi(s.tip) && !ruloBelge) return void hatalar.push(`${yer}: bu satır tipi yalnız rulo belgede kullanılır.`)
      if (ruloBelge && tur === 'kalemler') {
        if (s.tip === 'VergiKirilimi') hatalar.push(`${yer}: vergi kırılımı yalnız üst ya da alt bilgide basılır.`)
        if (s.tip === 'OdemeDokumu') hatalar.push(`${yer}: ödeme dökümü yalnız üst ya da alt bilgide basılır.`)
        if (s.tip === 'Resim') hatalar.push(`${yer}: resim yalnız üst ya da alt bilgide basılır.`)
        if (s.tip === 'Karekod') hatalar.push(`${yer}: karekod yalnız üst ya da alt bilgide basılır.`)
      }
      if (s.tip !== 'Resim' && (s.resim !== undefined || s.genislikMm !== undefined || s.yukseklikMm !== undefined)) {
        hatalar.push(`${yer}: resim alanları yalnız Resim satırında bulunur.`)
      }
      if (s.tip !== 'Karekod' && s.boyutMm !== undefined) hatalar.push(`${yer}: karekod boyutu yalnız Karekod satırında bulunur.`)
      if (s.tip === 'Resim') {
        const gw = s.genislikMm
        if (gw === undefined || gw < RULO_RESIM_EN_AZ_MM || gw > basilabilir) {
          hatalar.push(`${yer}: resim genişliği ${RULO_RESIM_EN_AZ_MM}–${basilabilir} mm arasında tam sayı olmalı.`)
        }
        const gh = s.yukseklikMm
        if (gh === undefined || gh < RULO_RESIM_EN_AZ_MM || gh > RULO_RESIM_EN_COK_YUKSEKLIK_MM) {
          hatalar.push(`${yer}: resim yüksekliği ${RULO_RESIM_EN_AZ_MM}–${RULO_RESIM_EN_COK_YUKSEKLIK_MM} mm arasında tam sayı olmalı.`)
        }
        const veri = s.resim ?? ''
        if (veri.length > 0 && !ruloResimBicimiGecerli(veri)) hatalar.push(`${yer}: resim verisi png ya da jpeg data URI'si olmalı.`)
        if (veri.length > RESIM_EN_COK_KARAKTER) hatalar.push(`${yer}: ${RESIM_COK_BUYUK_MESAJI}`)
        resimToplami += veri.length
      }
      if (s.tip === 'Karekod') {
        const kb = s.boyutMm
        if (kb === undefined || kb < RULO_KAREKOD_EN_AZ_MM || kb > basilabilir) {
          hatalar.push(`${yer}: karekod boyutu ${RULO_KAREKOD_EN_AZ_MM}–${basilabilir} mm arasında tam sayı olmalı.`)
        }
      }
      if (s.tip !== 'Kolonlar') {
        if (s.kolonlar !== undefined) hatalar.push(`${yer}: kolon listesi yalnız Kolonlar satırında bulunur.`)
        return
      }
      const kolonlar = s.kolonlar
      if (!kolonlar || kolonlar.length === 0) return void hatalar.push(`${yer}: Kolonlar satırında en az bir kolon olmalı.`)
      const sinir = s.buyuk ? Math.max(1, Math.floor(sutun / 2)) : sutun
      let toplam = 0
      kolonlar.forEach((k, j) => {
        if (k === null) return void hatalar.push(`${yer}: ${j + 1}. kolon boş.`)
        if (k.genislik < 1) hatalar.push(`${yer}: ${j + 1}. kolonun genişliği en az 1 sütun olmalı.`)
        if (!FIS_HIZALAMALARI.includes(k.hizalama)) hatalar.push(`${yer}: ${j + 1}. kolonun hizalaması tanınmıyor.`)
        toplam += Math.max(0, k.genislik)
      })
      if (toplam > sinir) {
        hatalar.push(`${yer}: kolon genişlikleri toplamı ${toplam} sütun; bu satır en çok ${sinir} sütun alır${s.buyuk ? ' (büyük satır yarı sütundur)' : ''}.`)
      }
    })
  }
  if (resimToplami > RESIM_TOPLAM_EN_COK_KARAKTER) hatalar.push(RESIM_TOPLAM_SINIR_MESAJI)
  return hatalar
}

/* ---------- Satış fişi şablonu ---------- */

/**
 * LayoutJson'u çözer; bozuk/boş/eski JSON ya da doğrulama hatası (tanınmayan
 * satır tipi, sütunu aşan Kolonlar…) null (çağıran varsayılana düşer — kasa
 * FisSablonJson.Oku). Kâğıt 58 değilse 80. Eksik alanlar tamamlanır.
 */
export function sablonCoz(ham: string | null | undefined): FisSablon | null {
  if (!ham || !ham.trim()) return null
  try {
    const o = JSON.parse(ham) as unknown
    if (!nesneMi(o)) return null
    const g = alanBul(o, 'genislikMm') ? tamSayiOku(o, 'genislikMm', '$') : 80
    const s: FisSablon = {
      genislikMm: kagitMm(g),
      header: fisBantOku(alan(o, 'header'), '$.header'),
      content: fisBantOku(alan(o, 'content'), '$.content'),
      footer: fisBantOku(alan(o, 'footer'), '$.footer'),
    }
    const ek = ekAlanlar(o, ['genislikMm', 'header', 'content', 'footer'])
    if (ek) s.ek = ek
    return fisSablonHatalari(s.header, s.content, s.footer, sutunSayisi(s.genislikMm), false).length === 0 ? s : null
  } catch {
    return null
  }
}

/** Satış fişi şablonunun JSON'u (kasa FisSablonJson.Yaz biçimi; bilinmeyen alanlar korunur). */
export function fisSablonYaz(s: FisSablon): string {
  return JSON.stringify({
    genislikMm: s.genislikMm,
    header: fisBantYaz(s.header),
    content: fisBantYaz(s.content),
    footer: fisBantYaz(s.footer),
    ...s.ek,
  })
}

/** Şablon ailesindeki tek fiş tasarımı kaydının bu head'in kullandığı alanları. */
export interface FisSablonKaydi {
  isDefault: boolean
  /** Fiş şablonunun JSON'u (ya da bant taşımayan eski üç alanlı düzen). */
  design: string
}

/**
 * Kaydın tasarımından baskı şablonu: bant (`header`/`content`/`footer`)
 * taşıyan düzen fiş şablonu okuyucusuna girer; bant taşımayan düzen (adım
 * 24'ün boş ya da geçersiz `LayoutJson` için yazdığı
 * `{"genislikMm","ustYazi","altYazi"}`) türün varsayılan şablonunu bu üç
 * değerden üretir. Okunamayan şablon da varsayılana düşer — fiş YİNE
 * basılır (eski depo okuyucusuyla aynı).
 */
export function tasarimdanSablon(design: string, tur: FisTuru): FisSablon {
  let o: unknown = null
  try {
    o = JSON.parse(design)
  } catch {
    o = null
  }
  const metin = (ad: string, v: string) => {
    const x = alan(o, ad)
    return typeof x === 'string' ? x : v
  }
  const g = alan(o, 'genislikMm')
  const varsayilan = () =>
    varsayilanSablon(tur, typeof g === 'number' && Number.isInteger(g) ? g : 80, metin('ustYazi', ustYazi(tur)), metin('altYazi', VARSAYILAN_ALT_YAZI))
  const bantli = nesneMi(o) && ['header', 'content', 'footer'].some((b) => alanBul(o, b) !== undefined)
  return (bantli ? sablonCoz(design) : null) ?? varsayilan()
}

/**
 * Baskı şablonu (Hızlı Satış'ın baskı seçimi): türün varsayılan şablonu,
 * yoksa ilki, o da yoksa türün varsayılan düzeni. İade listesi boşsa satışa
 * DÜŞÜLMEZ — iade fişi "SATIŞ FİŞİ" başlığıyla basılamaz.
 */
export function baskiSablonu(kayitlar: readonly FisSablonKaydi[], tur: FisTuru): FisSablon {
  const secili = kayitlar.find((k) => k.isDefault) ?? kayitlar[0]
  if (secili) return tasarimdanSablon(secili.design, tur)
  return varsayilanSablon(tur, 80, ustYazi(tur), VARSAYILAN_ALT_YAZI)
}

export const VARSAYILAN_ALT_YAZI = 'Teşekkür ederiz!'

export function ustYazi(tur: FisTuru): string {
  return tur === 'iade' ? 'İADE FİŞİ' : 'SATIŞ FİŞİ'
}

/** Satır kurucusu (varsayılan şablonlar ve tasarımcı için). */
export function fisSatiri(sol = '', sag = '', hizalama: FisHizalama = 'Sol', kalin = false, buyuk = false, tip: FisSatirTipi = 'Metin'): FisSatir {
  return { tip, sol, sag, hizalama, kalin, buyuk }
}
const S = fisSatiri
const ayrac = () => S('', '', 'Sol', false, false, 'Ayrac')
const bosluk = () => S('', '', 'Sol', false, false, 'Bosluk')

/**
 * VarsayilanSablon.SatisVeIade aynası. KDV kırılımı yalnız `VergiKirilimi`
 * satırıyla basılır ("KDV %20 … 24,98"); varsayılan şablonda `[KDV_TOPLAM]`
 * satırının hemen altındadır (kasanın altın kaydıyla aynı).
 */
export function varsayilanSablon(_tur: FisTuru, genislikMm: number, ust: string, alt: string): FisSablon {
  const basliklar: FisSatir[] = []
  if (ust.trim()) basliklar.push(S(ust, '', 'Orta', true, true))
  basliklar.push(
    S('[MAGAZA_ADI]', '', 'Orta', true),
    S('[MAGAZA_ADRES]', '', 'Orta'),
    S('[MAGAZA_IL_ILCE]', '', 'Orta'),
    S('Tel: [MAGAZA_TELEFON]', '', 'Orta'),
    ayrac(),
    S('Tarih: [TARIH]', '[SAAT]'),
    S('Fiş No: [FIS_NO]', '[KASIYER_ADI]'),
    ayrac(),
  )
  const altlar: FisSatir[] = [
    ayrac(),
    S('ARA TOPLAM', '[ARA_TOPLAM]'),
    S('KDV', '[KDV_TOPLAM]'),
    S('', '', 'Sol', false, false, 'VergiKirilimi'),
    S('TOPLAM', '[TOPLAM] [PARA_BIRIMI]', 'Sol', true),
    S('NAKİT', '[NAKIT]'),
    S('KART', '[KART]'),
    ayrac(),
  ]
  if (alt.trim()) altlar.push(S(alt, '', 'Orta'))
  altlar.push(bosluk())
  return {
    genislikMm: genislikMm <= 58 ? 58 : 80,
    header: { satirlar: basliklar },
    content: { satirlar: [S('[URUN_ADI]', '[SATIR_TOPLAM]'), S('  [ADET] [BIRIM] x [BIRIM_FIYAT]')] },
    footer: { satirlar: altlar },
  }
}

/* ---------- Veri ve çizim (kasa FisCizici) ---------- */

/** Kalemin altında kod tarafından basılan iki alanlı satır (liste/satır iskontosu). */
export interface FisEkSatiri {
  sol: string
  sag: string
}

/**
 * VERGİ KIRILIMI SATIRI — `VergiKirilimi` satırının her vergi/oran için
 * bastığı değerler: ad (KDV için "KDV", diğer vergilerde katalog adı —
 * G60/G63), oran ('%' işaretsiz TR yazımı "20", "7,5"; oransız vergide boş)
 * ve tutar (sunucunun tutarı, TR yazımı). İstemci vergi HESAPLAMAZ (G5).
 */
export interface VergiKirilimSatiri {
  ad: string
  oran: string
  tutar: string
}

/** Satış fişinin yer tutucu değerleri (FisVerisi.cs aynası); anahtarlar BÜYÜK harf. */
export interface FisVerisi {
  fis: Record<string, string>
  urunler: Record<string, string>[]
  /** Kalemin altında basılan satır (iskonto) — yalnız fiyat basan kalem bandında. */
  kalemNotlari?: (FisEkSatiri | null)[]
  /** `VergiKirilimi` satırının listesi (liste sırası korunur). Kendiliğinden basılmaz. */
  vergiKirilimi?: VergiKirilimSatiri[]
}

/**
 * ÖDEME DÖKÜMÜ KALEMİ — `OdemeDokumu` satırının her kalem için bastığı
 * değerler: yöntem etiketi ("Nakit", "Kredi Kartı"…), sunucunun tutarı (TR
 * yazımı) ve döviz adı. İstemci hesaplamaz (G5).
 */
export interface OdemeDokumuSatiri {
  ad: string
  tutar: string
  doviz: string
}

/** Çizilmiş resim satırı (rulo belge): şablonun data URI'si, kutusu (mm) ve hizası. */
export interface FisResimSatiri {
  veri: string
  genislikMm: number
  yukseklikMm: number
  hizalama: FisHizalama
}

/** Çizilmiş karekod satırı (rulo belge): kenar (mm, sessiz bölge dahil) ve hiza. */
export interface FisKarekodSatiri {
  boyutMm: number
  hizalama: FisHizalama
}

/** Çizilmiş fiş satırı: sütuna göre biçimlenmiş düz metin + stil. */
export interface FisCiktiSatiri {
  metin: string
  kalin: boolean
  buyuk: boolean
  /** true = metin barkod VERİSİDİR. */
  barkod?: boolean
  /** Resim satırı: metin boştur, görüntü raster aşamasında yerleşir (cizim/rulo-resim.ts). */
  resim?: FisResimSatiri
  /** Karekod satırı: metin karekodun içeriğidir. */
  karekod?: FisKarekodSatiri
}

/**
 * ÇİZİLMİŞ FİŞ — satırlar ve onları üreten şablonun kâğıdı. Sütun ŞABLONDAN
 * gelir (58 mm → 32, 80 mm → 48); raster yolu satırlardan sütun türetmez.
 * `ruloBelge`: rulo makbuz/evrak çıktısı — basılırken azami uzunluk sınırı
 * uygulanır (satış fişinde uygulanmaz).
 */
export interface FisCiktisi {
  kagitMm: 58 | 80
  sutun: number
  ruloBelge: boolean
  satirlar: FisCiktiSatiri[]
}

/** Font A sütun sayısı: 58 mm → 32, 80 mm → 48. */
export function sutunSayisi(genislikMm: number): number {
  return genislikMm <= 58 ? 32 : 48
}

/** Kâğıt genişliği: 58'e kadar 58, gerisi 80. */
export function kagitMm(genislikMm: number): 58 | 80 {
  return genislikMm <= 58 ? 58 : 80
}

const BELIRTEC = /\[([A-Za-z0-9_]+)\]/g

/** Bir satırdaki değişkenlerin izi: kaç belirteç çözüldü, kaçı dolu. */
export interface DegiskenIzi {
  degisken: number
  dolu: number
}

/** En az bir değişken var ve hepsi boş (boşluktan ibaret) çözüldü. */
export function gizlenirMi(iz: DegiskenIzi): boolean {
  return iz.degisken > 0 && iz.dolu === 0
}

/** Satır sonu (\r\n, \r, \n) ve sekme tek boşluğa: fişin bir satırı tek satırdır. */
export function temizle(s: string | null | undefined): string {
  if (!s) return ''
  return /[\r\n\t]/.test(s) ? s.replace(/\r\n/g, ' ').replace(/[\r\n\t]/g, ' ') : s
}

/**
 * [BELIRTEC] → sözlük değeri (harf duyarsız). Sözlükte olmayan belirteç olduğu
 * gibi basılır ve `iz`'de DOLU sayılır. Sonuçtaki satır sonu ve sekme tek
 * boşluğa çevrilir.
 */
export function degisken(s: string, sozluk: Record<string, string>, iz?: DegiskenIzi): string {
  if (!s) return ''
  return temizle(
    s.replace(BELIRTEC, (tam, ad: string) => {
      const a = ad.toUpperCase()
      let deger: string | undefined
      if (Object.prototype.hasOwnProperty.call(sozluk, a)) deger = sozluk[a]
      else {
        const k = Object.keys(sozluk).find((x) => x.toUpperCase() === a)
        if (k !== undefined) deger = sozluk[k]
      }
      if (iz) {
        iz.degisken++
        if (deger === undefined || deger.trim() !== '') iz.dolu++
      }
      return deger ?? tam
    }),
  )
}

/** Tek alanlı uzun metni kelime kelime sarar (uzun kelime sert bölünür). */
export function sar(metin: string, genislik: number): string[] {
  if (metin.length <= genislik) return [metin]
  const cikti: string[] = []
  let sb = ''
  for (const w of metin.split(' ')) {
    let kelime = w
    if (sb.length === 0) {
      while (kelime.length > genislik) {
        cikti.push(kelime.slice(0, genislik))
        kelime = kelime.slice(genislik)
      }
      sb = kelime
    } else if (sb.length + 1 + kelime.length <= genislik) {
      sb += ' ' + kelime
    } else {
      cikti.push(sb)
      sb = ''
      while (kelime.length > genislik) {
        cikti.push(kelime.slice(0, genislik))
        kelime = kelime.slice(genislik)
      }
      sb = kelime
    }
  }
  if (sb.length > 0) cikti.push(sb)
  return cikti
}

function hizala(metin: string, genislik: number, h: FisHizalama): string {
  if (metin.length >= genislik) return metin
  const bos = genislik - metin.length
  if (h === 'Sag') return ' '.repeat(bos) + metin
  if (h === 'Orta') return ' '.repeat(Math.floor(bos / 2)) + metin
  return metin
}

/**
 * Metin satırı: sağ alan doluysa tek satır (sol alan sağa yer bırakacak kadar
 * KIRPILIR, araya en az bir boşluk); sağ alan boşsa sol alan kelime kelime
 * sarılır ve her parça hizalanır.
 */
function metinSatirlari(sol: string, sag: string, s: FisSatir, sutun: number): FisCiktiSatiri[] {
  const genislik = s.buyuk ? Math.max(1, Math.floor(sutun / 2)) : sutun
  if (sag.length > 0) {
    const maxSol = Math.max(0, genislik - sag.length - 1)
    if (sol.length > maxSol) sol = sol.slice(0, maxSol)
    const ara = Math.max(1, genislik - sol.length - sag.length)
    return [{ metin: sol + ' '.repeat(ara) + sag, kalin: s.kalin, buyuk: s.buyuk }]
  }
  return sar(sol, genislik).map((x) => ({ metin: hizala(x, genislik, s.hizalama), kalin: s.kalin, buyuk: s.buyuk }))
}

/**
 * KOLONLAR: her kolon kendi genişliğinde sarılır (kırpılmaz), kendi hizasıyla
 * hizalanır ve genişliğine boşlukla tamamlanır; satırın i. çıktı satırı
 * kolonların i. parçalarının birleşimidir (sağdaki boşluklar atılır).
 */
function kolonSatirlari(s: FisSatir, sozluk: Record<string, string>): FisCiktiSatiri[] {
  const kolonlar = (s.kolonlar ?? []).filter((k): k is FisKolon => k !== null)
  const iz: DegiskenIzi = { degisken: 0, dolu: 0 }
  const parcalar = kolonlar.map((k) => sar(degisken(k.metin, sozluk, iz), Math.max(1, k.genislik)))
  if (s.bosIseGizle && gizlenirMi(iz)) return []
  const yukseklik = parcalar.length === 0 ? 1 : Math.max(...parcalar.map((p) => p.length))
  const cikti: FisCiktiSatiri[] = []
  for (let i = 0; i < yukseklik; i++) {
    let satir = ''
    kolonlar.forEach((k, j) => {
      const w = Math.max(1, k.genislik)
      satir += hizala(parcalar[j][i] ?? '', w, k.hizalama).padEnd(w)
    })
    cikti.push({ metin: satir.replace(/ +$/, ''), kalin: s.kalin, buyuk: s.buyuk })
  }
  return cikti
}

/**
 * Tek şablon satırının çıktı satırları. `vergi`: VergiKirilimi satırının
 * listesi (içerik bandında null — kırılım belge düzeyindedir); `odeme`:
 * OdemeDokumu satırının listesi (yalnız rulo belgenin üst/alt bandı).
 */
export function satirCiz(
  s: FisSatir,
  sozluk: Record<string, string>,
  sutun: number,
  vergi: readonly VergiKirilimSatiri[] | null,
  odeme: readonly OdemeDokumuSatiri[] | null = null,
): FisCiktiSatiri[] {
  switch (s.tip) {
    case 'Resim': {
      // Logo yuvası: resim yoksa satır basılmaz. Okunamayan resim raster aşamasında 0 boyludur.
      const veri = (s.resim ?? '').trim()
      return veri ? [{ metin: '', kalin: false, buyuk: false, resim: { veri, genislikMm: s.genislikMm ?? 0, yukseklikMm: s.yukseklikMm ?? 0, hizalama: s.hizalama } }] : []
    }
    case 'Karekod': {
      // İçerik sarılmaz, kırpılmaz; boş içerikte satır basılmaz (barkod kuralı).
      const icerik = degisken(s.sol, sozluk).trim()
      return icerik ? [{ metin: icerik, kalin: false, buyuk: false, karekod: { boyutMm: s.boyutMm ?? 0, hizalama: s.hizalama } }] : []
    }
    case 'OdemeDokumu':
      // Değerler veridir (sunucu tutarı): belirteç çözülmez, iki alanlı metin kuralı.
      return (odeme ?? []).flatMap((o) => metinSatirlari(temizle(o.ad), `${temizle(o.tutar)} ${temizle(o.doviz)}`.trim(), s, sutun))
    case 'Bosluk':
      return [{ metin: '', kalin: false, buyuk: false }]
    case 'Ayrac':
      return [{ metin: '-'.repeat(sutun), kalin: false, buyuk: false }]
    case 'Barkod': {
      // Veri sarılmaz ve kırpılmaz: yarım barkod okunmaz. Boş veri basılmaz.
      const veri = degisken(s.sol, sozluk).trim()
      return veri ? [{ metin: veri, kalin: false, buyuk: false, barkod: true }] : []
    }
    case 'VergiKirilimi':
      // Değerler veridir (sunucu tutarı): belirteç çözülmez, iki alanlı metin kuralıyla basılır.
      return (vergi ?? []).flatMap((v) =>
        metinSatirlari(temizle(v.ad) + (v.oran.trim() === '' ? '' : ' %' + temizle(v.oran)), temizle(v.tutar), s, sutun),
      )
    case 'Kolonlar':
      return kolonSatirlari(s, sozluk)
  }
  const iz: DegiskenIzi = { degisken: 0, dolu: 0 }
  const sol = degisken(s.sol, sozluk, iz)
  const sag = degisken(s.sag, sozluk, iz)
  if (s.bosIseGizle && gizlenirMi(iz)) return []
  return metinSatirlari(sol, sag, s, sutun)
}

function fiyatGosterir(b: FisBant): boolean {
  return b.satirlar.some((s) => {
    const t = `${s.sol} ${s.sag}`.toUpperCase()
    return t.includes('[BIRIM_FIYAT]') || t.includes('[SATIR_TOPLAM]')
  })
}

/** Satış fişi: şablon + veri → biçimlenmiş satırlar (FisCizici.Ciz aynası; kırılım yalnız VergiKirilimi satırıyla). */
export function fisSatirlari(sablon: FisSablon, veri: FisVerisi): FisCiktiSatiri[] {
  const sutun = sutunSayisi(sablon.genislikMm)
  const vergi = veri.vergiKirilimi ?? []
  const cikti: FisCiktiSatiri[] = []
  for (const s of sablon.header.satirlar) cikti.push(...satirCiz(s, veri.fis, sutun, vergi))
  const fiyatli = fiyatGosterir(sablon.content)
  veri.urunler.forEach((u, i) => {
    const birlesik = { ...veri.fis, ...u }
    for (const s of sablon.content.satirlar) cikti.push(...satirCiz(s, birlesik, sutun, null))
    const not = veri.kalemNotlari?.[i]
    if (fiyatli && not) cikti.push(...satirCiz(S(not.sol, not.sag), birlesik, sutun, null))
  })
  for (const s of sablon.footer.satirlar) cikti.push(...satirCiz(s, veri.fis, sutun, vergi))
  return cikti
}

/** Satış fişinin çıktısı (rulo belge değil: uzunluk sınırı uygulanmaz). */
export function fisCiz(sablon: FisSablon, veri: FisVerisi): FisCiktisi {
  return { kagitMm: kagitMm(sablon.genislikMm), sutun: sutunSayisi(sablon.genislikMm), ruloBelge: false, satirlar: fisSatirlari(sablon, veri) }
}
