// KATEGORİLER — gövde (Hızlı Satış `Uygulama/ArkaOfis/Kategoriler.cs`): ürün kategorisi listesinin
// ağaç satırları ve süzgeci, kart formunun üst kategori seçenekleri, kategoriye özel alan şablonu
// ve tel girdisi kurucusu. HizliPOS yalnız ÜRÜN ailesini açar (scope 0): hizmet/masraf kartı yoktur.
// Saf TypeScript; DOM bilmez (Y3).
import { GirdiHatasi } from './girdi-hatasi'

/** Kategori — sunucunun liste/kayıt yanıtının görünüm modeli (G34). */
export interface KategoriOgesi {
  uid: string
  /** Üst kategorinin uid'si; '' = kök. */
  ustUid: string
  kapsam: number
  kod: string
  ad: string
  /** "Üst > Alt" — sunucu türetir; yoksa ''. */
  tamAd: string
  durum: boolean
  sira: number
  ozellikSablonuJson: string
  parametreSablonuJson: string
  /** Negatif stok bekçisinden kategori muafiyeti — alt ağaca iner. */
  eksiStokMuaf: boolean
  /** Vitrin alanları ('' = yok): formda yoktur ama kayıtta KORUNUR. */
  vitrinAdresi: string
  vitrinAciklamasi: string
  vitrinGorseli: string
  metaBaslik: string
  metaAciklama: string
}

/** Kategoriler penceresinin durum süzgeci (Tümü · Aktif · Pasif). */
export type KategoriDurumSuzgeci = 'hepsi' | 'aktif' | 'pasif'
export const KATEGORI_DURUMLARI: readonly KategoriDurumSuzgeci[] = ['hepsi', 'aktif', 'pasif']

/** Listenin bir satırı — ağaç sırasıyla gelen kategori ve görsel girintisi. */
export interface KategoriSatiri {
  kategori: KategoriOgesi
  derinlik: number
}

/** Tam ad ("Üst > Alt") — sunucu türetir; yoksa ad. */
export function kategoriTamAd(k: KategoriOgesi): string {
  return k.tamAd.length > 0 ? k.tamAd : k.ad
}

/** Ad sütununun metni: alt kategori girintili ve ok işaretli. */
export function adGorunumu(s: KategoriSatiri): string {
  return s.derinlik === 0 ? s.kategori.ad : ' '.repeat(s.derinlik * 4) + '↳ ' + s.kategori.ad
}

const kucuk = (s: string) => s.toLocaleLowerCase('tr-TR')

/**
 * Listenin satırları: durum süzgeci + arama (ad, kod, tam ad; Türkçe küçük harf). Sıra sunucunun
 * ağaç sırasıdır. Arama doluyken girinti düşer — eşleşenler ağaçtan kopuk gelir.
 */
export function kategoriSatirlari(liste: readonly KategoriOgesi[], arama: string | null | undefined, durum: KategoriDurumSuzgeci): KategoriSatiri[] {
  const ustler = new Map<string, string>()
  for (const c of liste) ustler.set(c.uid, c.ustUid)
  const derinlik = (uid: string) => {
    let d = 0
    let ust = ustler.get(uid) ?? ''
    // Üst listede yoksa kök sayılır; bozuk veride (döngü) sayaç durur.
    while (ust.length > 0 && ustler.has(ust) && d < 20) {
      d++
      ust = ustler.get(ust) ?? ''
    }
    return d
  }
  const q = kucuk((arama ?? '').trim())
  return liste
    .filter(c => (durum === 'aktif' ? c.durum : durum === 'pasif' ? !c.durum : true))
    .filter(c => q.length === 0 || kucuk(c.ad).includes(q) || kucuk(c.kod).includes(q) || kucuk(c.tamAd).includes(q))
    .map(c => ({ kategori: c, derinlik: q.length > 0 ? 0 : derinlik(c.uid) }))
}

/**
 * Üst kategori seçenekleri: düzeltilen kategorinin KENDİSİ ve KENDİ ALT AĞACI hariç (döngü olmasın).
 */
export function ustSecenekleri(liste: readonly KategoriOgesi[], duzeltilen: KategoriOgesi | null): KategoriOgesi[] {
  if (!duzeltilen) return [...liste]
  const dislanan = new Set<string>([duzeltilen.uid])
  let degisti: boolean
  do {
    degisti = false
    for (const c of liste) {
      if (c.ustUid.length > 0 && dislanan.has(c.ustUid) && !dislanan.has(c.uid)) {
        dislanan.add(c.uid)
        degisti = true
      }
    }
  } while (degisti)
  return liste.filter(c => !dislanan.has(c.uid))
}

// ── Kategoriye özel alanlar (attribute_template_json) ──

export type KategoriAlanTipi = 'text' | 'number' | 'boolean' | 'date' | 'select'

/** Şablondaki tek alan tanımı. */
export interface KategoriAlani {
  anahtar: string
  etiket: string
  tip: KategoriAlanTipi
  zorunlu: boolean
  /** Yalnız `select` için. */
  secenekler: string[]
}

/** Tipler ve ekran adları (Hızlı Satış `KategoriSablonu.Tipler` sırasıyla). */
export const KATEGORI_ALAN_TIPLERI: readonly { tip: KategoriAlanTipi; etiket: string }[] = [
  { tip: 'text', etiket: 'Metin' },
  { tip: 'number', etiket: 'Sayı' },
  { tip: 'boolean', etiket: 'Evet / Hayır' },
  { tip: 'date', etiket: 'Tarih' },
  { tip: 'select', etiket: 'Seçenek listesi' },
]

const TR_HARF: Record<string, string> = {
  ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u',
  Ç: 'c', Ğ: 'g', İ: 'i', I: 'i', Ö: 'o', Ş: 's', Ü: 'u',
}

/** Etiketten anahtar üretir: "Renk Kodu" → "renk_kodu". Türkçe harfler sadeleşir, en çok 40 karakter. */
export function anahtarUret(etiket: string | null | undefined): string {
  const sade = Array.from(etiket ?? '')
    .map(c => TR_HARF[c] ?? c)
    .join('')
    .toLowerCase()
  const a = sade.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  return a.length > 40 ? a.slice(0, 40) : a
}

/** Yeni boş alan satırı. */
export function yeniAlan(): KategoriAlani {
  return { anahtar: '', etiket: '', tip: 'text', zorunlu: false, secenekler: [] }
}

/** Şablon JSON'unu çözer. Bozuk/boş ise boş liste (şablon yoksa serbest). */
export function sablonCoz(json: string | null | undefined): KategoriAlani[] {
  if (!json || !json.trim()) return []
  let kok: unknown
  try {
    kok = JSON.parse(json)
  } catch {
    return []
  }
  if (!Array.isArray(kok)) return []
  const sonuc: KategoriAlani[] = []
  for (const x of kok) {
    if (x === null || typeof x !== 'object' || Array.isArray(x)) continue
    const o = x as Record<string, unknown>
    const anahtar = typeof o.key === 'string' ? o.key : ''
    if (anahtar.length === 0) continue
    const etiket = typeof o.label === 'string' ? o.label : ''
    const tip = typeof o.type === 'string' ? o.type : ''
    sonuc.push({
      anahtar,
      etiket: etiket.length > 0 ? etiket : anahtar,
      tip: KATEGORI_ALAN_TIPLERI.some(t => t.tip === tip) ? (tip as KategoriAlanTipi) : 'text',
      zorunlu: o.required === true,
      secenekler: Array.isArray(o.options) ? o.options.map(s => (typeof s === 'string' ? s : JSON.stringify(s))) : [],
    })
  }
  return sonuc
}

/** Şablonu JSON'a çevirir. Boş şablon '' döner ki sunucu "şablon yok" saysın. */
export function sablonYaz(alanlar: readonly KategoriAlani[]): string {
  const dizi: Record<string, unknown>[] = []
  for (const a of alanlar) {
    const anahtar = a.anahtar.trim()
    if (anahtar.length === 0) continue
    const o: Record<string, unknown> = {
      key: anahtar,
      label: a.etiket.trim().length > 0 ? a.etiket.trim() : anahtar,
      type: a.tip,
      required: a.zorunlu,
    }
    if (a.tip === 'select' && a.secenekler.length > 0) o.options = [...a.secenekler]
    dizi.push(o)
  }
  return dizi.length === 0 ? '' : JSON.stringify(dizi)
}

/** "Kırmızı, Mavi ,, Yeşil" → [Kırmızı, Mavi, Yeşil]. */
export function secenekleriAyir(metin: string | null | undefined): string[] {
  return (metin ?? '')
    .split(',')
    .map(s => s.trim())
    .filter(s => s.length > 0)
}

/**
 * Alan adı yazıldı: anahtar kullanıcı dokunmadıysa (boş ya da etiketten türemiş) etiketten yeniden türer.
 * Anahtar veri anahtarıdır — sonradan değişirse eski değerler eşleşmez.
 */
export function etiketDegisti(a: KategoriAlani, etiket: string): KategoriAlani {
  const otomatikti = a.anahtar.length === 0 || a.anahtar === anahtarUret(a.etiket)
  return { ...a, etiket, anahtar: otomatikti ? anahtarUret(etiket) : a.anahtar }
}

// ── Kategori kartı ──

/** Kart formunun durumu. */
export interface KategoriKarti {
  /** Düzeltmede sunucudaki kayıt; yeni kartta null. */
  mevcut: KategoriOgesi | null
  kod: string
  ad: string
  /** '' = kök. */
  ustUid: string
  /** Sıra kutusunun metni (sayı değilse 0 sayılır). */
  sira: string
  durum: boolean
  eksiStokMuaf: boolean
  alanlar: KategoriAlani[]
}

export function yeniKategoriKarti(): KategoriKarti {
  return { mevcut: null, kod: '', ad: '', ustUid: '', sira: '0', durum: true, eksiStokMuaf: false, alanlar: [] }
}

export function kategoriKartiCoz(k: KategoriOgesi): KategoriKarti {
  return {
    mevcut: k,
    kod: k.kod,
    ad: k.ad,
    ustUid: k.ustUid,
    sira: String(k.sira),
    durum: k.durum,
    eksiStokMuaf: k.eksiStokMuaf,
    alanlar: sablonCoz(k.ozellikSablonuJson),
  }
}

/** Tel girdisi (CategoryInput alanları). */
export interface KategoriGirdisi {
  parentUid: string
  scope: number
  code: string
  name: string
  handle: string
  status: boolean
  sortOrder: number
  attributeTemplateJson: string
  parameterTemplateJson: string
  allowNegativeStock: boolean
  description: string
  imageUrl: string
  metaTitle: string
  metaDescription: string
}

/** Sıra kutusu: tam sayı değilse 0 (web `Number(sira) || 0`). */
export function siraCoz(metin: string): number {
  const s = metin.trim()
  return /^[+-]?\d+$/.test(s) ? Number.parseInt(s, 10) || 0 : 0
}

/**
 * Tel girdisi — web ile aynı sırada doğrular, aynı metni verir. Formda olmayan alanlar (parametre
 * şablonu, vitrin) mevcut kayıttan AYNEN geri yazılır: güncelleme sunucuda tam üzerine yazar.
 * Yeni kategori aktif doğar.
 */
export function kategoriGirdisi(kart: KategoriKarti): KategoriGirdisi {
  if (!kart.kod.trim()) throw new GirdiHatasi('Kategori kodu zorunludur.')
  if (!kart.ad.trim()) throw new GirdiHatasi('Kategori adı zorunludur.')
  if (kart.alanlar.some(a => a.etiket.trim().length === 0 || a.anahtar.trim().length === 0))
    throw new GirdiHatasi('Her özel alanın adı ve anahtarı dolu olmalı.')
  const anahtarlar = kart.alanlar.map(a => a.anahtar.trim())
  const tekrar = anahtarlar.find((k, i) => anahtarlar.indexOf(k) !== i)
  if (tekrar !== undefined) throw new GirdiHatasi(`"${tekrar}" anahtarı birden fazla alanda kullanılmış.`)
  const m = kart.mevcut
  return {
    parentUid: kart.ustUid,
    scope: 0,
    code: kart.kod.trim(),
    name: kart.ad.trim(),
    handle: (m?.vitrinAdresi ?? '').trim(),
    status: m === null ? true : kart.durum,
    sortOrder: siraCoz(kart.sira),
    attributeTemplateJson: sablonYaz(kart.alanlar),
    parameterTemplateJson: m?.parametreSablonuJson ?? '',
    allowNegativeStock: kart.eksiStokMuaf,
    description: (m?.vitrinAciklamasi ?? '').trim(),
    imageUrl: (m?.vitrinGorseli ?? '').trim(),
    metaTitle: (m?.metaBaslik ?? '').trim(),
    metaDescription: (m?.metaAciklama ?? '').trim(),
  }
}
