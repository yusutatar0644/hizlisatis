// ÜRÜN KARTI KURALLARI — Hızlı Satış `Uygulama/ArkaOfis/Girdiler.cs` (`UrunKarti`) ve
// `UrunKartiDialog`'un saf parçaları. Güncelleme sunucuda TAM ÜZERİNE YAZMADIR: girdi kartın sunucudaki
// hâlinden (taban) kurulur, formun alanları üstüne yazılır — formda olmayan alanlar (resim, etiketler,
// koleksiyonlar, SEO, parametreler) korunur. Fiyat kapısı G59/5: yeni kartın ilk fiyatı her pakette
// buradan girilir; açılmış kartın fiyatı yalnız hızlı satış paketinde yazılır. Saf işlevlerdir (Y3).
import { t } from '@/metin'
import { Para } from '@/govde/ortak/para'
import { trEsit } from './liste'

/** Girdi doğrulama hatası: bantta uyarı olarak görünür (kabuk `hataBandi` adına bakar). */
export class UrunGirdiHatasi extends Error {
  constructor(mesaj: string) {
    super(mesaj)
    this.name = 'DogrulamaHatasi'
  }
}

/** Formun alanları. Para ve miktar biçimsiz ondalık metindir (`"12.5"`), null = boş (G5). */
export interface UrunKartFormu {
  kod: string
  ad: string
  barkod: string
  kategoriUid: string
  /** '' = departmansız. */
  kdvDepartmani: string
  kdvOrani: number
  birim: string
  alis: string | null
  satis: string | null
  fiyatKdvDahil: boolean
  tartili: boolean
  eksiStokMuaf: boolean
  aktif: boolean
  marka: string
  model: string
  ureticiKodu: string
  uretimYeri: string
  aciklama: string
  kritikSeviye: string | null
  dovizKodu: number
}

/** Açılan kart: form + kapı bilgisi. */
export interface UrunKarti {
  /** '' = yeni kart. */
  uid: string
  form: UrunKartFormu
  /** Paket kartın fiyatını yazar mı (hızlı satış paketi, `posYalniz`). */
  fiyatYazilir: boolean
  /** Sunucudaki formüller ('' = yok); formüllü fiyatın sayısını sunucu yazar (G16). */
  alisFormulu: string
  satisFormulu: string
  /** Sunucudaki eksi stok muafiyeti (yeni kartta null): yalnız değişince yazılır. */
  kayitliEksiStok: boolean | null
}

/** Sunucuya giden kart girdisi (`ProductCardInput` alanları; tanımsız isteğe bağlı alan = temizle). */
export interface UrunKartGirdisi {
  categoryUid: string
  parentUid?: string
  code: string
  name: string
  subtitle?: string
  description?: string
  handle?: string
  mainImageUrl?: string
  status: boolean
  sortOrder: number
  subCode?: string
  unit?: string
  isScale: boolean
  weight: number
  trackMethod: number
  isGoNegative: number
  isMadeToOrder: boolean
  curCode: number
  purchasePrice?: string
  purchaseFormula?: string
  salePrice?: string
  saleFormula?: string
  priceVatIncluded: boolean
  barcode?: string
  medical?: string
  mfrCode?: string
  productionLocation?: string
  brandName?: string
  modelName?: string
  vatDepartmentUid?: string
  vatRate?: number
  collectionUids: string[]
  attributesJson: string
  contentsJson: string
  groupsJson: string
  urlsJson: string
  textsJson: string
  productionLeadDays: number
  priceApprovalRequired: boolean
  metaTitle?: string
  metaDescription?: string
  parametersJson: string
  warrantyMonths: number
  minStock: string
  maxStock: string
  tags: Array<{ slot: number; valueUid: string }>
}

/** Birim yazılmamışsa kartın birimi (veri sabiti, sunucuyla aynı). */
export const VARSAYILAN_BIRIM = 'Adet'

export function bosForm(kategoriUid = ''): UrunKartFormu {
  return {
    kod: '',
    ad: '',
    barkod: '',
    kategoriUid,
    kdvDepartmani: '',
    kdvOrani: 20,
    birim: VARSAYILAN_BIRIM,
    alis: null,
    satis: null,
    fiyatKdvDahil: true,
    tartili: false,
    eksiStokMuaf: false,
    aktif: true,
    marka: '',
    model: '',
    ureticiKodu: '',
    uretimYeri: '',
    aciklama: '',
    kritikSeviye: null,
    dovizKodu: 0,
  }
}

export function yeniKart(kategoriUid: string, fiyatYazilir: boolean): UrunKarti {
  return { uid: '', form: bosForm(kategoriUid), fiyatYazilir, alisFormulu: '', satisFormulu: '', kayitliEksiStok: null }
}

/** Fiyat kutuları açık mı (G59/5): paket yazıyorsa ya da kart yeniyse. */
export function fiyatGirilir(k: Pick<UrunKarti, 'uid' | 'fiyatYazilir'>): boolean {
  return k.fiyatYazilir || k.uid === ''
}

/** Kutunun ondalık hanesi: fiyatın anlamlı hanesi, 2 ile 4 arası (birim fiyat 4 hanedir — G5). */
export function fiyatHanesi(fiyat: string | null): number {
  if (!fiyat) return 2
  const kesir = (Para.oku(fiyat).yuvarla(4).metin().split('.')[1] ?? '').replace(/0+$/, '')
  return Math.max(2, Math.min(4, kesir.length))
}

/** Kâr % — (satış − alış) / alış × 100, "0,##"; alış 0 ya da boşsa tanımsızdır (''). */
export function karYuzdesi(alis: string | null, satis: string | null): string {
  const a = Para.oku(alis ?? '')
  if (!a.pozitifMi()) return ''
  const s = Para.oku(satis ?? '')
  const oran = s.cikar(a).carpBolYuvarla(100, a, 2)
  return oran.sayi().toLocaleString('tr-TR', { maximumFractionDigits: 2 })
}

/** Fiyat kutularının altındaki not. */
export function fiyatNotu(k: UrunKarti): string {
  if (!fiyatGirilir(k)) return t('UrunKarti.FiyatSaltOkunur')
  const formuller = [k.alisFormulu, k.satisFormulu].filter(f => f.length > 0)
  if (formuller.length > 0) return t('UrunKarti.FiyatFormullu', formuller.join(' · '))
  return k.fiyatYazilir ? t('UrunKarti.FiyatBuradan') : t('UrunKarti.FiyatIlkGiris')
}

/** Kartın kaydı için ilk doğrulama (C# `Girdi` başı) — eksikte uyarı hatası. */
export function kartDogrula(f: UrunKartFormu): void {
  // EKSİK-METİN: UrunKarti.KodZorunlu ("Ürün kodu boş olamaz.")
  if (!f.kod.trim()) throw new UrunGirdiHatasi(t('UrunKarti.YeniBilgi'))
  if (!f.ad.trim()) throw new UrunGirdiHatasi(t('ManuelUrun.AdYok'))
  // EKSİK-METİN: UrunKarti.KategoriZorunlu ("Kategori seçilmeli.")
  if (!f.kategoriUid) throw new UrunGirdiHatasi(t('UrunKarti.YeniBilgi'))
}

function dolu(v: string): string | undefined {
  const s = v.trim()
  return s.length > 0 ? s : undefined
}

/** Yeni kartın tabanı: sunucunun sıfır değerleri. */
export function bosGirdi(): UrunKartGirdisi {
  return {
    categoryUid: '',
    code: '',
    name: '',
    status: true,
    sortOrder: 0,
    isScale: false,
    weight: 0,
    trackMethod: 0,
    isGoNegative: 0,
    isMadeToOrder: false,
    curCode: 0,
    priceVatIncluded: true,
    collectionUids: [],
    attributesJson: '',
    contentsJson: '',
    groupsJson: '',
    urlsJson: '',
    textsJson: '',
    productionLeadDays: 0,
    priceApprovalRequired: false,
    parametersJson: '',
    warrantyMonths: 0,
    minStock: '',
    maxStock: '',
    tags: [],
  }
}

/**
 * Kartın girdisi (C# `UrunKarti.Girdi`). `taban`: düzenlemede kartın sunucudaki güncel hâlinden kurulan
 * girdi (fiyatlar ve formüller dahil); yeni kartta null. Fiyat kapısı kapalıyken fiyat ve formül tabandan
 * aynen gider — kasa kart fiyatını değiştiremez.
 */
export function urunKartGirdisi(k: UrunKarti, taban: UrunKartGirdisi | null): UrunKartGirdisi {
  const f = k.form
  kartDogrula(f)
  const g: UrunKartGirdisi = taban ? { ...taban, collectionUids: [...taban.collectionUids], tags: taban.tags.map(x => ({ ...x })) } : bosGirdi()
  g.categoryUid = f.kategoriUid
  g.code = f.kod.trim()
  g.name = f.ad.trim()
  g.status = f.aktif
  g.unit = f.birim.trim() || VARSAYILAN_BIRIM
  g.isScale = f.tartili
  if (k.kayitliEksiStok === null || k.kayitliEksiStok !== f.eksiStokMuaf) g.isGoNegative = f.eksiStokMuaf ? 1 : 0
  g.priceVatIncluded = f.fiyatKdvDahil
  g.vatRate = f.kdvOrani
  g.vatDepartmentUid = f.kdvDepartmani || undefined
  g.barcode = dolu(f.barkod)
  g.brandName = dolu(f.marka)
  g.modelName = dolu(f.model)
  g.mfrCode = dolu(f.ureticiKodu)
  g.productionLocation = dolu(f.uretimYeri)
  g.description = dolu(f.aciklama)
  // Kritik seviye miktardır ve telde metindir: 0 "eşik yok"tur ve boş gider.
  const kritik = Para.oku(f.kritikSeviye ?? '')
  g.minStock = kritik.pozitifMi() ? kritik.metin() : ''
  g.curCode = f.dovizKodu
  if (fiyatGirilir(k)) {
    // Birim fiyat dört hanedir (G5): iki haneye kesmek 0,1234'lük fiyatı her kayıtta küçültürdü.
    g.purchasePrice = Para.oku(f.alis ?? '').yuvarla(4).metin()
    g.salePrice = Para.oku(f.satis ?? '').yuvarla(4).metin()
  }
  return g
}

// ── Seçenek kuralları ───────────────────────────────────────────────────

/**
 * Marka/model/üretim yeri kutusunun seçenekleri (C# `KartGorseli.Secenekler`): değer doluysa başta
 * "(boş)" (değer ''), ardından listede yoksa değerin kendisi, sonra liste.
 */
export function tanimSecenekleri(liste: readonly string[], deger: string): Array<{ deger: string; ad: string }> {
  const v = deger.trim()
  const sonuc: Array<{ deger: string; ad: string }> = []
  if (v.length > 0) sonuc.push({ deger: '', ad: t('TanimListesi.BosSecenek') })
  if (v.length > 0 && !liste.some(x => trEsit(x, v))) sonuc.push({ deger: v, ad: v })
  for (const x of liste) sonuc.push({ deger: x, ad: x })
  return sonuc
}

/** Kutuda seçili görünecek seçeneğin değeri (Türkçe harf duyarsız); boş değer seçimsizdir (null). */
export function tanimSecili(secenekler: ReadonlyArray<{ deger: string }>, deger: string): string | null {
  const v = deger.trim()
  if (!v) return null
  return secenekler.find(s => s.deger.length > 0 && trEsit(s.deger, v))?.deger ?? null
}

/**
 * Birim seçenekleri (C# `Katalog.BirimSecenekleri`): firmanın listesi + kaydın kendi değerleri; boş ve
 * büyük/küçük harf farkıyla gelen ikinci yazım atılır, ilk görülen kalır.
 */
export function birimSecenekleri(liste: readonly string[], ...kayittakiler: string[]): string[] {
  const gorulen = new Set<string>()
  const sonuc: string[] = []
  for (const b of [...liste, ...kayittakiler]) {
    const v = b.trim()
    const k = v.toLocaleLowerCase('tr-TR')
    if (v.length === 0 || gorulen.has(k)) continue
    gorulen.add(k)
    sonuc.push(v)
  }
  return sonuc
}

/** Döviz birimi (görünüm modeli). */
export interface DovizOzeti {
  kurKodu: number
  kod: string
  ad: string
  secili: boolean
}

/**
 * Döviz kutusunun seçenekleri: TL + firmanın seçili dövizleri. Kartın kayıtlı kodu seçili değilse de
 * listeye girer; tanınmayan kod numarasıyla yazılır — kutunun boş görünmesi kartı sessizce TL'ye çevirirdi.
 */
export function dovizSecenekleri(dovizler: readonly DovizOzeti[], kartKodu: number): Array<{ kod: number; ad: string }> {
  const s: Array<{ kod: number; ad: string }> = [{ kod: 0, ad: t('UrunKarti.DovizTl') }]
  for (const d of dovizler) if ((d.secili || d.kurKodu === kartKodu) && d.kurKodu !== 0) s.push({ kod: d.kurKodu, ad: `${d.kod} — ${d.ad}` })
  if (kartKodu !== 0 && !s.some(o => o.kod === kartKodu)) s.push({ kod: kartKodu, ad: String(kartKodu) })
  return s
}

/** Döviz kutusu görünür mü (G69): modül açıksa ya da kartın kayıtlı dövizi varsa. */
export function dovizGorunur(dovizModuluAcik: boolean, kartKodu: number): boolean {
  return dovizModuluAcik || kartKodu !== 0
}

/** KDV departmanı (görünüm modeli). */
export interface KdvDepartmanOzeti {
  uid: string
  oran: number
  etiket: string
}

/** Kartın açılışta seçili departmanı: uid'den, yoksa oranı birebir tutan ilk departman. */
export function kartDepartmani(deptler: readonly KdvDepartmanOzeti[], uid: string, oran: number): KdvDepartmanOzeti | null {
  return deptler.find(d => d.uid === uid) ?? deptler.find(d => d.oran === oran) ?? null
}

/** Barkod havuzunun departmanı: oran BİREBİR tutuyorsa — oran uydurulmaz. */
export function havuzDepartmani(deptler: readonly KdvDepartmanOzeti[], oran: number | null): KdvDepartmanOzeti | null {
  if (oran === null || !Number.isFinite(oran)) return null
  return deptler.find(d => d.oran === oran) ?? null
}

/** Mevcut stok metninin tonu: eksi tehlike, kritik seviyenin altı uyarı. */
export function mevcutTonu(toplam: Para, kritik: string | null): 'tehlike' | 'uyari' | 'normal' {
  if (toplam.negatifMi()) return 'tehlike'
  const k = Para.oku(kritik ?? '')
  return k.pozitifMi() && toplam.kucuk(k) ? 'uyari' : 'normal'
}

/** Ürün kodu sayaçlarının türü (sözleşme: 1 cari, 2 kasa/banka, 3 ürün). */
export const URUN_SAYAC_TURU = 3
