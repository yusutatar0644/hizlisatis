// FİYAT LİSTELERİ — liste TANIMI gövdesi (Hızlı Satış `FiyatListesi.cs`: `FiyatListesiTanimi`,
// `FiyatListesiFormu`). Liste tanımı mağaza-üstü ortak karttır (G23); LİSTE PARASIZDIR. Varsayılan
// formülün sözdizimi kayıtta SUNUCUDA doğrulanır (G16): istemci formül yorumlamaz.
import { GirdiHatasi } from '../kategoriler/girdi-hatasi'
import { iskontoOraniCoz, iskontoOraniMetni } from './iskonto-orani'

/** Hızlı Satışta gösterilebilecek liste sayısı (sunucu da zorlar). */
export const HIZLI_SATIS_SINIRI = 5
/** Altıncı "Hızlı Satışta göster" işaretinin sunucu reddi — alan hatası kodu (G35). */
export const HIZLI_SATIS_SINIRI_KODU = 'QUICK_SALE_PRICE_LIST_LIMIT'

/** Fiyat listesi tanımı — sunucunun PriceList'inin görünüm modeli. */
export interface FiyatListesiTanimi {
  uid: string
  ad: string
  aciklama: string
  durum: boolean
  /** ISO "yyyy-aa-gg"; '' = süresiz uç. */
  baslangic: string
  bitis: string
  fiyatSayisi: number
  varsayilanFormul: string
  hizliSatistaGoster: boolean
  hizliSatisSirasi: number
  /** Liste geneli iskonto önerisi (ondalık metin); yoksa null. */
  listeIskontosu: string | null
  magazaUid: string
  magazaAdi: string
}

/** Mağazaya özel liste mi (G71; boş mağaza = ortak). */
export function magazayaOzel(l: FiyatListesiTanimi): boolean {
  return l.magazaUid.length > 0
}

/** "Mağaza" sütunu: ortakta "Ortak", mağazaya özelde mağazanın adı. */
export function magazaMetni(l: FiyatListesiTanimi): string {
  return l.magazaUid.length === 0 ? 'Ortak' : l.magazaAdi.length > 0 ? l.magazaAdi : 'Mağazaya özel'
}

/** Liste geneli iskonto önerisinin hücre metni ("%5"); yoksa "—". */
export function listeIskontosuMetni(l: FiyatListesiTanimi): string {
  return l.listeIskontosu !== null ? '%' + iskontoOraniMetni(l.listeIskontosu) : '—'
}

/** Telin ISO uçlarını ekran metnine çevirir ("2026-11-20" → "20.11.2026", boş uç "…"); iki uç boşsa null. */
export function donemMetni(baslangic: string, bitis: string): string | null {
  if (baslangic.length === 0 && bitis.length === 0) return null
  const uc = (t: string) => {
    if (t.length === 0) return '…'
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t)
    return m ? `${m[3]}.${m[2]}.${m[1]}` : t
  }
  return `${uc(baslangic)} → ${uc(bitis)}`
}

/** "01.01.2026 → 31.12.2026"; iki uç boşsa "Süresiz". */
export function donemEtiketi(l: FiyatListesiTanimi): string {
  return donemMetni(l.baslangic, l.bitis) ?? 'Süresiz'
}

export function durumMetni(l: FiyatListesiTanimi): string {
  return l.durum ? 'Aktif' : 'Pasif'
}

/** Liste bugün geçerli mi — pasif ya da dönem dışı liste çözücüde ATLANIR. `bugun` ISO metnidir. */
export function listeGecerli(l: FiyatListesiTanimi, bugun: string): boolean {
  return l.durum && (l.baslangic.length === 0 || l.baslangic <= bugun) && (l.bitis.length === 0 || l.bitis >= bugun)
}

/** Liste seçicisindeki ad: pasif liste " (pasif)" ekini taşır. */
export function seciciAdi(l: FiyatListesiTanimi): string {
  return l.durum ? l.ad : l.ad + ' (pasif)'
}

const kucuk = (s: string) => s.toLocaleLowerCase('tr-TR')

/** Tanım ızgarasının araması: liste adı ve varsayılan formül. */
export function listeSuz(listeler: readonly FiyatListesiTanimi[], arama: string | null | undefined): FiyatListesiTanimi[] {
  const a = kucuk((arama ?? '').trim())
  return a.length === 0 ? [...listeler] : listeler.filter(l => kucuk(l.ad).includes(a) || kucuk(l.varsayilanFormul).includes(a))
}

/** İlk açılışta seçilecek liste: istenen, yoksa ilk aktif, yoksa ilki. */
export function ilkSecim(listeler: readonly FiyatListesiTanimi[], istenen: string | null | undefined): FiyatListesiTanimi | null {
  return listeler.find(l => l.uid === istenen) ?? listeler.find(l => l.durum) ?? listeler[0] ?? null
}

/** Bu liste dışında beş liste zaten işaretli mi. */
export function hizliSatisDolu(listeler: readonly FiyatListesiTanimi[], kendisi: string | null | undefined): boolean {
  return listeler.filter(l => l.hizliSatistaGoster && l.uid !== kendisi).length >= HIZLI_SATIS_SINIRI
}

// ── Tanım formu ──

/** Liste tanım formu. Tarih ISO metnidir ('' = süresiz). */
export interface FiyatListesiFormu {
  ad: string
  aciklama: string
  durum: boolean
  baslangic: string
  bitis: string
  varsayilanFormul: string
  /** Kutuda Türkçe ("12,5"); '' = liste iskonto önermez. HER ZAMAN gönderilir. */
  listeIskontosu: string
  hizliSatistaGoster: boolean
  /** Kutunun açılıştaki değeri; null = yeni liste. İşaret yalnız değiştiyse gönderilir. */
  hizliSatistaGosterIlk: boolean | null
  /** "Bu mağazaya özel" — yalnız yeni listede; null = gönderme. */
  magazayaOzel: boolean | null
}

export function yeniFiyatListesiFormu(): FiyatListesiFormu {
  return {
    ad: '',
    aciklama: '',
    durum: true,
    baslangic: '',
    bitis: '',
    varsayilanFormul: '',
    listeIskontosu: '',
    hizliSatistaGoster: false,
    hizliSatistaGosterIlk: null,
    magazayaOzel: null,
  }
}

export function fiyatListesiFormuCoz(l: FiyatListesiTanimi): FiyatListesiFormu {
  return {
    ad: l.ad,
    aciklama: l.aciklama,
    durum: l.durum,
    baslangic: l.baslangic,
    bitis: l.bitis,
    varsayilanFormul: l.varsayilanFormul,
    listeIskontosu: iskontoOraniMetni(l.listeIskontosu),
    hizliSatistaGoster: l.hizliSatistaGoster,
    hizliSatistaGosterIlk: l.hizliSatistaGoster,
    magazayaOzel: null,
  }
}

/** Oran yazılmış ama varsayılan formül boş mu: liste yalnız kendi satırı olan ürünlere cevap verir (G10). */
export function iskontoFormulsuz(listeIskontosu: string, varsayilanFormul: string): boolean {
  const c = iskontoOraniCoz(listeIskontosu)
  return c.oran !== null && c.oran.length > 0 && varsayilanFormul.trim().length === 0
}

/** Formu doğrular — web sırası ve metni; sorun yoksa null. */
export function fiyatListesiFormuDogrula(f: FiyatListesiFormu): string | null {
  if (!f.ad.trim()) return 'Liste adı zorunludur.'
  if (f.baslangic.length > 0 && f.bitis.length > 0 && f.bitis < f.baslangic) return 'Bitiş tarihi başlangıçtan önce olamaz.'
  return iskontoOraniCoz(f.listeIskontosu).hata
}

/** Tel girdisi (PriceListInput alanları). */
export interface FiyatListesiGirdisi {
  name: string
  description: string
  status: boolean
  startDate: string
  endDate: string
  defaultFormula: string
  defaultDiscountPercent: string
  showInQuickSale?: boolean
  storeOnly?: boolean
}

/** Tel girdisi; geçersizse GirdiHatasi. */
export function fiyatListesiGirdisi(f: FiyatListesiFormu): FiyatListesiGirdisi {
  const sorun = fiyatListesiFormuDogrula(f)
  if (sorun) throw new GirdiHatasi(sorun)
  const g: FiyatListesiGirdisi = {
    name: f.ad.trim(),
    description: f.aciklama,
    status: f.durum,
    startDate: f.baslangic,
    endDate: f.bitis,
    defaultFormula: f.varsayilanFormul,
    // Tele ondalık metin gider ("12,5" → "12.5"); '' = öneriyi kaldır.
    defaultDiscountPercent: iskontoOraniCoz(f.listeIskontosu).oran ?? '',
  }
  // Yeni listede işaret açıksa; düzenlemede yalnız kullanıcı değiştirdiyse.
  if (f.hizliSatistaGosterIlk !== null ? f.hizliSatistaGosterIlk !== f.hizliSatistaGoster : f.hizliSatistaGoster) g.showInQuickSale = f.hizliSatistaGoster
  if (f.magazayaOzel !== null) g.storeOnly = f.magazayaOzel
  return g
}
