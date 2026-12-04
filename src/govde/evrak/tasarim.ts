/**
 * Bantlı evrak tasarım modeli — DevExpress rapor bantlarının lite hâli.
 * Etiket tasarımcısından farkı: evrak AKIŞKANDIR (kalem tablosu uzar), bu yüzden
 * belge sabit sıralı dikey BANTLARDAN oluşur:
 *   Belge Başlığı (ilk sayfa) → Kalem Tablosu (akar, sayfa doldukça bölünür;
 *   kolon başlıkları her sayfada yinelenir) → Toplamlar → Dipnot.
 * Bant içi, etiket tasarımcısıyla aynı mantıkta mm-konumlu elemanlardır.
 * Tasarım JSON'ı report_template.layout'ta saklanır (tür başına müstakil yüzey),
 * render İSTEMCİDE yapılır (bkz. lib/evrak/render).
 */

import { Para } from '@/govde/ortak/para'
import { resimAlanlariniCoz, type ResimSigdir } from '@/govde/ortak/sablon-resim'
import { degerTaniniyorMu, duzenSurumuTaniniyorMu, SablonSurumHatasi } from '@/govde/ortak/sablon-surumu'
import type { EvrakTip } from '@/tel/api/evrak-sablon'

export type { EvrakTip }

export const EVRAK_TIPLERI: { tip: EvrakTip; ad: string; belgeAdi: string }[] = [
  { tip: 'invoice', ad: 'Fatura', belgeAdi: 'FATURA' },
  { tip: 'despatch', ad: 'İrsaliye', belgeAdi: 'SEVK İRSALİYESİ' },
  { tip: 'order', ad: 'Sipariş', belgeAdi: 'SİPARİŞ FORMU' },
  { tip: 'offer', ad: 'Teklif', belgeAdi: 'FİYAT TEKLİFİ' },
  { tip: 'collection_receipt', ad: 'Tahsilat Makbuzu', belgeAdi: 'TAHSİLAT MAKBUZU' },
  { tip: 'payment_receipt', ad: 'Ödeme Makbuzu', belgeAdi: 'ÖDEME MAKBUZU' },
  { tip: 'shipping_label', ad: 'Kargo Fişi', belgeAdi: 'KARGO FİŞİ' },
  { tip: 'partner_statement', ad: 'Cari Ekstresi', belgeAdi: 'CARİ HESAP EKSTRESİ' },
]

/* ---------- Alan sözlükleri ---------- */

/** Başlık/Toplam/Dipnot bantlarında kullanılabilen belge alanları. */
export const ORTAK_ALANLAR: { key: string; ad: string }[] = [
  { key: 'firmaAdi', ad: 'Firma Adı' },
  // Firmanın KEP adresi: mağaza kartından (firma adıyla aynı mağaza). Carinin
  // KEP adresi belgeye damgalanmaz, şablonda alanı yoktur (K4/K5).
  { key: 'firmaKep', ad: 'Firma KEP' },
  { key: 'belgeAdi', ad: 'Belge Adı (FATURA…)' },
  { key: 'belgeNo', ad: 'Belge No' },
  { key: 'tarih', ad: 'Tarih' },
  { key: 'vade', ad: 'Vade / Geçerlilik' },
  { key: 'cariUnvan', ad: 'Cari Ünvan' },
  { key: 'cariVkn', ad: 'Vergi No / TC' },
  { key: 'cariVergiDairesi', ad: 'Vergi Dairesi' },
  { key: 'cariAdres', ad: 'Cari Adres' },
  { key: 'cariTel', ad: 'Cari Telefon' },
  { key: 'cariEposta', ad: 'Cari E-posta' },
  { key: 'belgeNotu', ad: 'Belge Notu' },
  { key: 'araToplam', ad: 'Ara Toplam' },
  { key: 'iskonto', ad: 'İskonto' },
  { key: 'kdv', ad: 'KDV Toplamı' },
  { key: 'genelToplam', ad: 'Genel Toplam' },
  { key: 'genelToplamYaziyla', ad: 'Genel Toplam (Yazıyla)' },
  { key: 'sayfa', ad: 'Sayfa X / Y' },
]

export const EVRAK_OZEL_ALANLAR: Record<EvrakTip, { key: string; ad: string }[]> = {
  invoice: [
    { key: 'odenen', ad: 'Ödenen (Peşin)' },
    { key: 'kalan', ad: 'Kalan Bakiye' },
  ],
  despatch: [
    { key: 'plaka', ad: 'Araç Plakası' },
    { key: 'sofor', ad: 'Şoför' },
    { key: 'sevkAdresi', ad: 'Sevk Adresi' },
  ],
  order: [],
  offer: [],
  collection_receipt: [],
  payment_receipt: [],
  /**
   * Kargo Fişi (siparişten): kargo bilgileri siparişin kargo damgalarından,
   * teslim adresi siparişin sevk (`despatch_*`) alanlarından. Sevk adresi
   * irsaliyedeki mevcut `sevkAdresi` anahtarıdır (adres + ilçe + il tek
   * satır); ilçe, il, ülke ve posta kodu ayrıca seçilebilir. Ortak sözleşme:
   * .NET Ticari aynı anahtarları okur.
   */
  // Ekstrenin alanları EKSTRE_ALANLARI'dır (evrakAlanlari ORTAK_ALANLAR'ı katmaz).
  partner_statement: [],
  shipping_label: [
    { key: 'kargoFirmasi', ad: 'Kargo Firması' },
    { key: 'kargoVkn', ad: 'Kargo VKN' },
    { key: 'kargoTakipKodu', ad: 'Takip Kodu' },
    { key: 'kargoBedeli', ad: 'Kargo Bedeli' },
    { key: 'kargoOdeyen', ad: 'Ödeyen' },
    { key: 'kargoNotu', ad: 'Kargo Notu' },
    { key: 'sevkAlici', ad: 'Teslim Alacak' },
    { key: 'sevkAdresi', ad: 'Sevk Adresi' },
    { key: 'sevkIlce', ad: 'Sevk İlçe' },
    { key: 'sevkIl', ad: 'Sevk İl' },
    { key: 'sevkUlke', ad: 'Sevk Ülke' },
    { key: 'sevkPostaKodu', ad: 'Sevk Posta Kodu' },
  ],
}

export function evrakAlanlari(tip: EvrakTip): { key: string; ad: string }[] {
  // Ekstre evrak alanlarını taşımaz (belge no, KDV, genel toplam…): kendi sözlüğü tamdır.
  if (tip === 'partner_statement') return EKSTRE_ALANLARI
  return [...ORTAK_ALANLAR, ...EVRAK_OZEL_ALANLAR[tip]]
}

/**
 * CARİ EKSTRESİ belge alanları (Ekstre Tasarım). "Hesap" alanları ekstrenin
 * hesabını taşır: web'de cari; masaüstünde kasa/banka ekstresi aynı şablonla
 * hesabın adını basar. Tutarlar ekstrenin para birimiyle biçimlenir, bakiye
 * (B)/(A) işaretlidir. Veri lib/evrak/ekstre `ekstreYerlesimVerisi`'nden gelir;
 * anahtarlar dört istemcinin ortak sözleşmesidir.
 */
export const EKSTRE_ALANLARI: { key: string; ad: string }[] = [
  { key: 'firmaAdi', ad: 'Firma Adı' },
  { key: 'firmaKep', ad: 'Firma KEP' },
  { key: 'belgeAdi', ad: 'Belge Adı (CARİ HESAP EKSTRESİ)' },
  { key: 'hesapUnvan', ad: 'Hesap Ünvanı' },
  { key: 'hesapKod', ad: 'Hesap Kodu' },
  { key: 'hesapUnvanKod', ad: 'Hesap Ünvanı (Kodu)' },
  { key: 'hesapVkn', ad: 'VKN / TCKN' },
  { key: 'hesapVergiDairesi', ad: 'Vergi Dairesi' },
  { key: 'hesapAdres', ad: 'Adres' },
  { key: 'hesapTel', ad: 'Telefon' },
  { key: 'hesapEposta', ad: 'E-posta' },
  { key: 'baslangicTarihi', ad: 'Başlangıç Tarihi' },
  { key: 'bitisTarihi', ad: 'Bitiş Tarihi' },
  { key: 'donem', ad: 'Dönem (Başlangıç – Bitiş)' },
  { key: 'duzenlemeTarihi', ad: 'Düzenleme Tarihi' },
  { key: 'devirBakiyesi', ad: 'Devir Bakiyesi' },
  { key: 'toplamBorc', ad: 'Toplam Borç' },
  { key: 'toplamAlacak', ad: 'Toplam Alacak' },
  { key: 'bakiye', ad: 'Bakiye (B/A)' },
  { key: 'paraBirimi', ad: 'Para Birimi' },
  { key: 'yerelKapamaBaslik', ad: 'Yerel Kapama — Başlık (döviz ekstresi)' },
  { key: 'yerelKapamaFark', ad: 'Yerel Kapama — Dönem TL Farkı' },
  { key: 'yerelKapamaAcik', ad: 'Yerel Kapama — Açık Kalemler' },
  { key: 'yerelKapamaNot', ad: 'Yerel Kapama — Not' },
  { key: 'sayfa', ad: 'Sayfa X / Y' },
]

/**
 * Ekstre hareket tablosunun satır alanları. İlk satır devir satırıdır (devir
 * bakiyesi sıfır değilse): Evrak Türü "Devir", Açıklama "Devir (önceki dönem)".
 */
export const EKSTRE_KALEM_ALANLARI: { key: string; ad: string; sayisal: boolean }[] = [
  { key: 'tarih', ad: 'Tarih', sayisal: false },
  { key: 'evrakNo', ad: 'Evrak No', sayisal: false },
  { key: 'evrakTuru', ad: 'Evrak Türü', sayisal: false },
  { key: 'aciklama', ad: 'Açıklama', sayisal: false },
  { key: 'borc', ad: 'Borç', sayisal: true },
  { key: 'alacak', ad: 'Alacak', sayisal: true },
  { key: 'bakiye', ad: 'Bakiye (B/A)', sayisal: true },
]

/** Kalem tablosu kolonlarında kullanılabilen satır alanları. */
export const KALEM_ALANLARI: { key: string; ad: string; sayisal: boolean }[] = [
  { key: 'sira', ad: 'Sıra', sayisal: false },
  { key: 'kod', ad: 'Ürün Kodu', sayisal: false },
  { key: 'barkod', ad: 'Barkod', sayisal: false },
  { key: 'ad', ad: 'Ürün / Açıklama', sayisal: false },
  { key: 'miktar', ad: 'Miktar', sayisal: true },
  { key: 'birim', ad: 'Birim', sayisal: false },
  { key: 'birimFiyat', ad: 'Birim Fiyat', sayisal: true },
  { key: 'iskonto', ad: 'İskonto', sayisal: true },
  { key: 'kdvOran', ad: 'KDV %', sayisal: true },
  { key: 'kdvTutar', ad: 'KDV Tutarı', sayisal: true },
  { key: 'tutar', ad: 'Tutar (KDV Hariç)', sayisal: true },
  { key: 'tutarKdvli', ad: 'Tutar (KDV Dahil)', sayisal: true },
]

/** Makbuz (tahsilat/ödeme) kalem tablosunun satır alanları: her satır bir ödeme satırıdır. */
export const MAKBUZ_KALEM_ALANLARI: { key: string; ad: string; sayisal: boolean }[] = [
  { key: 'sira', ad: 'Sıra', sayisal: false },
  { key: 'kod', ad: 'İşlem Türü', sayisal: false },
  { key: 'ad', ad: 'Açıklama / Evrak No', sayisal: false },
  { key: 'birim', ad: 'Döviz', sayisal: false },
  { key: 'vade', ad: 'Vade', sayisal: false },
  { key: 'tutar', ad: 'Tutar', sayisal: true },
]

/** Belge türünün kalem tablosu alanları: makbuzda ödeme satırı, evrakta ürün kalemi. */
export function kalemAlanlari(tip: EvrakTip): { key: string; ad: string; sayisal: boolean }[] {
  if (tip === 'partner_statement') return EKSTRE_KALEM_ALANLARI
  return tip === 'collection_receipt' || tip === 'payment_receipt' ? MAKBUZ_KALEM_ALANLARI : KALEM_ALANLARI
}

/* ---------- Eleman ve bant modeli ---------- */

interface ElemanOrtak {
  id: string
  x: number
  y: number
  w: number
  h: number
}

interface MetinStil {
  fontPt: number
  kalin: boolean
  italik: boolean
  hiza: 'sol' | 'orta' | 'sag'
  renk: string
}

export interface EvrakAlanElemani extends ElemanOrtak, MetinStil {
  tur: 'alan'
  alan: string
  onEk: string
  sonEk: string
}

export interface EvrakMetinElemani extends ElemanOrtak, MetinStil {
  tur: 'metin'
  metin: string
}

export interface EvrakKutuElemani extends ElemanOrtak {
  tur: 'kutu'
  kalinlikMm: number
  renk: string
  dolgu: string
  koseMm: number
}

export interface EvrakCizgiElemani extends ElemanOrtak {
  tur: 'cizgi'
  renk: string
}

/**
 * Şablona gömülü sabit resim (logo, kaşe, imza) — evrak şablonu kılavuzu
 * "Resim öğesi". `veri` PNG/JPEG data URI, `sigdir` oran|uzat (lib/sablon-resim).
 */
export interface EvrakResimElemani extends ElemanOrtak {
  tur: 'resim'
  veri: string
  sigdir: ResimSigdir
}

/** Barkod öğesinin sembolojisi: 1D Code 128 ya da karekod (QR). */
export type EvrakBarkodSembolu = 'code128' | 'qr'

export const EVRAK_BARKOD_SEMBOLLERI: readonly { deger: EvrakBarkodSembolu; ad: string }[] = [
  { deger: 'code128', ad: 'Code 128' },
  { deger: 'qr', ad: 'Karekod (QR)' },
]

/**
 * Barkod öğesi — bir belge alanının değeri barkod/karekod olarak çizilir
 * (Kargo Fişi'nde takip kodu). Değer boşsa öğe boş kalır. Bu öğeyi taşıyan
 * düzen `layout_version: 4` ile kaydedilir (lib/sablon-surumu). Araç kutusunda
 * yalnız Kargo Fişi tasarımında sunulur.
 */
export interface EvrakBarkodElemani extends ElemanOrtak {
  tur: 'barkod'
  /** Değerin alındığı belge alanının anahtarı. */
  alan: string
  sembol: EvrakBarkodSembolu
  /** Barkodun altına değeri yazı olarak basar. */
  metinGoster: boolean
}

export type EvrakElemani = EvrakAlanElemani | EvrakMetinElemani | EvrakKutuElemani | EvrakCizgiElemani | EvrakResimElemani | EvrakBarkodElemani

/** Barkod öğesi bu türün araç kutusunda sunulur mu (yalnız Kargo Fişi). */
export function barkodOgesiSunulurMu(tip: EvrakTip): boolean {
  return tip === 'shipping_label'
}

/** Kayıtlı barkod öğesinin eksik alanlarını tamamlar (sembol bekçisi `evrakSablonuTaniniyorMu`'dadır). */
function barkodAlanlariniCoz(e: EvrakElemani): EvrakElemani {
  if (e.tur !== 'barkod') return e
  return {
    ...e,
    alan: typeof e.alan === 'string' && e.alan ? e.alan : 'kargoTakipKodu',
    sembol: e.sembol ?? 'code128',
    metinGoster: typeof e.metinGoster === 'boolean' ? e.metinGoster : true,
  }
}

/** Bantların bütün öğeleri (toplam resim sınırı bütün şablonda sayılır). */
export function tumEvrakElemanlari(t: EvrakTasarim): EvrakElemani[] {
  return [...t.bantlar.baslik.elemanlar, ...t.bantlar.toplam.elemanlar, ...t.bantlar.dipnot.elemanlar]
}

/** Kayıtlı bandın öğe listesini okur: resim öğesinin `veri`/`sigdir` alanları tamamlanır. */
function bantCoz(b: { yukMm: number; elemanlar: EvrakElemani[] } | undefined, vars: { yukMm: number; elemanlar: EvrakElemani[] }) {
  if (!b) return vars
  return { ...b, elemanlar: Array.isArray(b.elemanlar) ? b.elemanlar.map(resimAlanlariniCoz).map(barkodAlanlariniCoz) : [] }
}

/** Elemanlı bant adları (kalem tablosu ayrı yapıdadır). */
export type BantAd = 'baslik' | 'toplam' | 'dipnot'

export const BANT_ADLARI: { bant: BantAd; ad: string }[] = [
  { bant: 'baslik', ad: 'Belge Başlığı' },
  { bant: 'toplam', ad: 'Toplamlar' },
  { bant: 'dipnot', ad: 'Dipnot' },
]

export interface KolonTanimi {
  id: string
  alan: string
  baslik: string
  genislikMm: number
  hiza: 'sol' | 'orta' | 'sag'
}

export interface EvrakTasarim {
  evrak: EvrakTip
  sayfaTipi: 'A4' | 'A5'
  kenarUstMm: number
  kenarAltMm: number
  kenarSolMm: number
  kenarSagMm: number
  bantlar: Record<BantAd, { yukMm: number; elemanlar: EvrakElemani[] }>
  tablo: {
    kolonlar: KolonTanimi[]
    baslikYukMm: number
    satirYukMm: number
    baslikFontPt: number
    satirFontPt: number
    izgara: boolean // satır ayraç çizgileri
    baslikArkaplan: string
  }
}

export const EVRAK_SAYFALARI: Record<'A4' | 'A5', { w: number; h: number }> = {
  A4: { w: 210, h: 297 },
  A5: { w: 148, h: 210 },
}

/** İçerik alanı genişliği (kenarlar düşülmüş). */
export function icerikGenisligi(t: EvrakTasarim): number {
  return EVRAK_SAYFALARI[t.sayfaTipi].w - t.kenarSolMm - t.kenarSagMm
}

let sayac = 0
export function yeniEvrakElemanId(): string {
  sayac += 1
  return `v${Date.now().toString(36)}${sayac}`
}

/* ---------- Varsayılan tasarımlar ---------- */

function alan(
  alanKey: string, x: number, y: number, w: number, h: number, fontPt: number,
  opts: Partial<EvrakAlanElemani> = {},
): EvrakAlanElemani {
  return {
    id: yeniEvrakElemanId(), tur: 'alan', alan: alanKey, onEk: '', sonEk: '',
    x, y, w, h, fontPt, kalin: false, italik: false, hiza: 'sol', renk: '#0f172a', ...opts,
  }
}

function metin(
  m: string, x: number, y: number, w: number, h: number, fontPt: number,
  opts: Partial<EvrakMetinElemani> = {},
): EvrakMetinElemani {
  return {
    id: yeniEvrakElemanId(), tur: 'metin', metin: m,
    x, y, w, h, fontPt, kalin: false, italik: false, hiza: 'sol', renk: '#0f172a', ...opts,
  }
}

function kolon(alanKey: string, baslik: string, genislikMm: number, hiza: 'sol' | 'orta' | 'sag' = 'sol'): KolonTanimi {
  return { id: yeniEvrakElemanId(), alan: alanKey, baslik, genislikMm, hiza }
}

/**
 * Türe göre şık A4 varsayılanı — yeşil vurgulu, cari bilgi kutulu klasik yerleşim.
 * İçerik genişliği 190mm (10mm kenarlar).
 */
export function varsayilanEvrakTasarim(tip: EvrakTip): EvrakTasarim {
  if (tip === 'shipping_label') return varsayilanKargoFisiTasarim()
  if (tip === 'partner_statement') return varsayilanEkstreTasarim()
  if (tip === 'collection_receipt' || tip === 'payment_receipt') {
    const t = varsayilanEvrakTasarim('order')
    t.evrak = tip
    t.tablo.kolonlar = [kolon('sira', '#', 8), kolon('kod', 'İşlem Türü', 38), kolon('ad', 'Açıklama / Evrak No', 72), kolon('vade', 'Vade', 24), kolon('tutar', 'Tutar', 30, 'sag'), kolon('birim', '', 18)]
    t.bantlar.toplam.elemanlar = [
      alan('genelToplamYaziyla', 0, 2, 105, 7, 8),
      alan('belgeNotu', 0, 11, 105, 8, 7),
      metin(tip === 'collection_receipt' ? 'TAHSİL EDİLEN' : 'ÖDENEN TUTAR', 110, 3, 45, 7, 10, { kalin: true }),
      alan('genelToplam', 155, 3, 35, 7, 12, { kalin: true, hiza: 'sag', renk: '#16a34a' }),
      metin('Teslim Eden', 0, 22, 85, 6, 8),
      metin('Teslim Alan', 105, 22, 85, 6, 8),
    ]
    return t
  }
  const vadeEtiket = tip === 'offer' ? 'Geçerlilik: ' : 'Vade: '

  const baslikElemanlari: EvrakElemani[] = [
    // Sol: firma
    alan('firmaAdi', 0, 1, 95, 8, 14, { kalin: true }),
    metin('Tel/Vergi bilgileri mağaza kartından gelir', 0, 9, 95, 4, 6.5, { renk: '#94a3b8', italik: true }),
    // Sağ: belge kimliği
    alan('belgeAdi', 110, 0, 80, 9, 17, { kalin: true, hiza: 'sag', renk: '#16a34a' }),
    alan('belgeNo', 110, 10, 80, 5, 9, { onEk: 'Belge No: ', hiza: 'sag', kalin: true }),
    alan('tarih', 110, 15.5, 80, 5, 8, { onEk: 'Tarih: ', hiza: 'sag' }),
    alan('vade', 110, 20.5, 80, 5, 8, { onEk: vadeEtiket, hiza: 'sag' }),
    // Cari kutusu
    { id: yeniEvrakElemanId(), tur: 'kutu', x: 0, y: 16, w: 100, h: 26, kalinlikMm: 0.3, renk: '#cbd5e1', dolgu: '#f8fafc', koseMm: 1.5 },
    metin('SAYIN', 3, 18, 40, 4, 6.5, { kalin: true, renk: '#94a3b8' }),
    alan('cariUnvan', 3, 22, 94, 5.5, 10, { kalin: true }),
    alan('cariAdres', 3, 27.5, 94, 5, 7, { renk: '#475569' }),
    alan('cariVkn', 3, 32.5, 45, 4.5, 7, { onEk: 'VKN/TC: ', renk: '#475569' }),
    alan('cariVergiDairesi', 50, 32.5, 47, 4.5, 7, { onEk: 'V.D.: ', renk: '#475569' }),
    alan('cariTel', 3, 37, 94, 4.5, 7, { onEk: 'Tel: ', renk: '#475569' }),
    // Ayraç
    { id: yeniEvrakElemanId(), tur: 'cizgi', x: 0, y: 44.5, w: 190, h: 0.6, renk: '#16a34a' },
  ]

  if (tip === 'despatch') {
    baslikElemanlari.push(
      alan('plaka', 110, 26, 80, 4.5, 7.5, { onEk: 'Plaka: ', hiza: 'sag' }),
      alan('sofor', 110, 31, 80, 4.5, 7.5, { onEk: 'Şoför: ', hiza: 'sag' }),
    )
  }

  const toplamElemanlari: EvrakElemani[] = [
    alan('genelToplamYaziyla', 0, 2, 105, 5, 7.5, { onEk: 'Yalnız: ', italik: true, renk: '#475569' }),
    alan('belgeNotu', 0, 8, 105, 14, 7, { renk: '#64748b' }),
    metin('Ara Toplam', 120, 1, 35, 5, 8, { hiza: 'sag', renk: '#64748b' }),
    alan('araToplam', 157, 1, 33, 5, 8, { hiza: 'sag' }),
    metin('İskonto', 120, 6.5, 35, 5, 8, { hiza: 'sag', renk: '#64748b' }),
    alan('iskonto', 157, 6.5, 33, 5, 8, { hiza: 'sag' }),
    metin('KDV', 120, 12, 35, 5, 8, { hiza: 'sag', renk: '#64748b' }),
    alan('kdv', 157, 12, 33, 5, 8, { hiza: 'sag' }),
    { id: yeniEvrakElemanId(), tur: 'cizgi', x: 120, y: 18, w: 70, h: 0.4, renk: '#16a34a' },
    metin('GENEL TOPLAM', 110, 19.5, 45, 6, 9.5, { hiza: 'sag', kalin: true }),
    alan('genelToplam', 157, 19.5, 33, 6, 11, { hiza: 'sag', kalin: true, renk: '#16a34a' }),
  ]

  if (tip === 'invoice') {
    toplamElemanlari.push(
      metin('Ödenen', 120, 26.5, 35, 4.5, 7.5, { hiza: 'sag', renk: '#64748b' }),
      alan('odenen', 157, 26.5, 33, 4.5, 7.5, { hiza: 'sag' }),
      metin('Kalan', 120, 31, 35, 4.5, 7.5, { hiza: 'sag', renk: '#64748b' }),
      alan('kalan', 157, 31, 33, 4.5, 7.5, { hiza: 'sag', kalin: true }),
    )
  }

  return {
    evrak: tip,
    sayfaTipi: 'A4',
    kenarUstMm: 10,
    kenarAltMm: 10,
    kenarSolMm: 10,
    kenarSagMm: 10,
    bantlar: {
      baslik: { yukMm: 47, elemanlar: baslikElemanlari },
      toplam: { yukMm: tip === 'invoice' ? 37 : 27, elemanlar: toplamElemanlari },
      dipnot: {
        yukMm: 10,
        elemanlar: [
          { id: yeniEvrakElemanId(), tur: 'cizgi', x: 0, y: 1, w: 190, h: 0.2, renk: '#e2e8f0' },
          alan('sayfa', 160, 3, 30, 4, 6.5, { hiza: 'sag', renk: '#94a3b8' }),
          alan('firmaAdi', 0, 3, 120, 4, 6.5, {
            renk: '#94a3b8',
            sonEk: ' — bu belge elektronik ortamda oluşturulmuştur.',
          }),
        ],
      },
    },
    tablo: {
      kolonlar: [
        kolon('sira', '#', 8, 'orta'),
        kolon('kod', 'Kod', 22),
        kolon('ad', 'Ürün / Açıklama', 61),
        kolon('miktar', 'Miktar', 15, 'sag'),
        kolon('birim', 'Birim', 12, 'orta'),
        kolon('birimFiyat', 'B.Fiyat', 22, 'sag'),
        kolon('kdvOran', 'KDV %', 12, 'sag'),
        kolon('tutar', 'Tutar', 26, 'sag'),
      ],
      baslikYukMm: 7,
      satirYukMm: 6,
      baslikFontPt: 7.5,
      satirFontPt: 7.5,
      izgara: true,
      baslikArkaplan: '#f1f5f9',
    },
  }
}

/**
 * Kargo Fişi varsayılanı — A5 dikey (içerik 132 mm, 8 mm kenar). Üstte firma
 * ve "KARGO FİŞİ", gönderen (firma) ve alıcı (teslim alacak, sevk adresi,
 * telefon) kutuları, kargo bilgileri, büyük Code 128 takip kodu barkodu;
 * altta kısa kalem tablosu (sıra, kod, ad, miktar, birim). Kayıtlı şablon
 * yokken bu basılır. .NET Ticari aynı yerleşimi kullanır.
 */
function varsayilanKargoFisiTasarim(): EvrakTasarim {
  const gri = '#64748b'
  const etiket = (m: string, x: number, y: number, w = 40) => metin(m, x, y, w, 4, 6.5, { kalin: true, renk: '#94a3b8' })
  const kutu = (x: number, y: number, w: number, h: number): EvrakKutuElemani => ({
    id: yeniEvrakElemanId(), tur: 'kutu', x, y, w, h, kalinlikMm: 0.3, renk: '#cbd5e1', dolgu: '', koseMm: 1.5,
  })
  const baslikElemanlari: EvrakElemani[] = [
    alan('firmaAdi', 0, 0, 80, 7, 13, { kalin: true }),
    alan('belgeAdi', 82, 0, 50, 7, 14, { kalin: true, hiza: 'sag', renk: '#16a34a' }),
    alan('belgeNo', 82, 8, 50, 4.5, 8, { onEk: 'Sipariş No: ', hiza: 'sag', kalin: true }),
    alan('tarih', 82, 12.5, 50, 4.5, 8, { onEk: 'Tarih: ', hiza: 'sag' }),
    { id: yeniEvrakElemanId(), tur: 'cizgi', x: 0, y: 18, w: 132, h: 0.5, renk: '#16a34a' },
    // Gönderen
    kutu(0, 20, 132, 15),
    etiket('GÖNDEREN', 3, 21.5),
    alan('firmaAdi', 3, 26, 126, 6, 10, { kalin: true }),
    // Alıcı
    kutu(0, 37, 132, 37),
    etiket('ALICI', 3, 38.5),
    alan('sevkAlici', 3, 43, 126, 6, 11, { kalin: true }),
    alan('sevkAdresi', 3, 49.5, 126, 10, 8.5),
    alan('sevkPostaKodu', 3, 60, 40, 4.5, 7.5, { onEk: 'Posta Kodu: ', renk: gri }),
    alan('sevkUlke', 45, 60, 40, 4.5, 7.5, { renk: gri }),
    alan('cariTel', 3, 65, 80, 4.5, 7.5, { onEk: 'Tel: ', renk: gri }),
    // Kargo
    kutu(0, 76, 132, 23),
    etiket('KARGO', 3, 77.5),
    alan('kargoFirmasi', 3, 82, 80, 5.5, 10, { kalin: true }),
    alan('kargoOdeyen', 85, 82, 44, 5, 8, { onEk: 'Ödeyen: ', hiza: 'sag' }),
    alan('kargoTakipKodu', 3, 88, 126, 4.5, 8, { onEk: 'Takip Kodu: ' }),
    alan('kargoNotu', 3, 93, 126, 4.5, 7.5, { onEk: 'Not: ', renk: gri }),
    // Takip kodu barkodu
    { id: yeniEvrakElemanId(), tur: 'barkod', alan: 'kargoTakipKodu', sembol: 'code128', metinGoster: true, x: 16, y: 101, w: 100, h: 22 },
    { id: yeniEvrakElemanId(), tur: 'cizgi', x: 0, y: 125, w: 132, h: 0.3, renk: '#e2e8f0' },
  ]
  return {
    evrak: 'shipping_label',
    sayfaTipi: 'A5',
    kenarUstMm: 8,
    kenarAltMm: 8,
    kenarSolMm: 8,
    kenarSagMm: 8,
    bantlar: {
      baslik: { yukMm: 127, elemanlar: baslikElemanlari },
      toplam: { yukMm: 8, elemanlar: [alan('belgeNotu', 0, 1.5, 132, 5, 7, { renk: gri })] },
      dipnot: {
        yukMm: 7,
        elemanlar: [
          { id: yeniEvrakElemanId(), tur: 'cizgi', x: 0, y: 1, w: 132, h: 0.2, renk: '#e2e8f0' },
          alan('sayfa', 102, 2.5, 30, 4, 6.5, { hiza: 'sag', renk: '#94a3b8' }),
          alan('firmaAdi', 0, 2.5, 100, 4, 6.5, { renk: '#94a3b8' }),
        ],
      },
    },
    tablo: {
      kolonlar: [
        kolon('sira', '#', 8, 'orta'),
        kolon('kod', 'Kod', 24),
        kolon('ad', 'Ürün / Açıklama', 68),
        kolon('miktar', 'Miktar', 18, 'sag'),
        kolon('birim', 'Birim', 14, 'orta'),
      ],
      baslikYukMm: 6,
      satirYukMm: 5,
      baslikFontPt: 7,
      satirFontPt: 7,
      izgara: true,
      baslikArkaplan: '#f1f5f9',
    },
  }
}

/**
 * Cari Ekstresi varsayılanı — eski HTML sistem şablonunun görünüşü bantlı
 * modelde (A4, 12 mm kenar, içerik 186 mm): başlıkta belge adı, dönem,
 * düzenleme tarihi ve firma; hesap kutusu ve dönem sonu bakiye; hareket
 * tablosu (ilk satır devir); toplamlar (TL dışı ekstrede yerel kapama
 * bilgisi solda) ve dipnot. Firmanın varsayılan ekstre tasarımı yoksa bu basılır.
 */
function varsayilanEkstreTasarim(): EvrakTasarim {
  const yesil = '#16a34a'
  const soluk = '#94a3b8'
  const gri = '#64748b'
  const koyuGri = '#475569'
  const baslik: EvrakElemani[] = [
    alan('belgeAdi', 0, 0, 120, 8, 16, { kalin: true, renk: yesil }),
    alan('donem', 0, 9, 120, 5, 9, { onEk: 'Dönem: ', renk: gri }),
    alan('duzenlemeTarihi', 0, 14, 120, 4.5, 8, { onEk: 'Basım: ', renk: soluk }),
    alan('firmaAdi', 100, 0, 86, 7, 11, { kalin: true, hiza: 'sag' }),
    { id: yeniEvrakElemanId(), tur: 'cizgi', x: 0, y: 20, w: 186, h: 0.8, renk: yesil },
    { id: yeniEvrakElemanId(), tur: 'kutu', x: 0, y: 23, w: 186, h: 31, kalinlikMm: 0.3, renk: '#e2e8f0', dolgu: '#f8fafc', koseMm: 2 },
    metin('CARİ', 4, 25, 60, 4, 7, { kalin: true, renk: soluk }),
    // Uzun ünvan iki satıra sarılır.
    alan('hesapUnvanKod', 4, 29, 110, 9.5, 10.5, { kalin: true }),
    alan('hesapVkn', 4, 39, 110, 4.5, 8, { onEk: 'Vergi No: ', renk: koyuGri }),
    alan('hesapAdres', 4, 43.5, 110, 8, 8, { renk: koyuGri }),
    metin('DÖNEM SONU BAKİYE', 120, 25, 62, 4, 7, { kalin: true, hiza: 'sag', renk: soluk }),
    alan('bakiye', 110, 29.5, 72, 8, 14, { kalin: true, hiza: 'sag' }),
    alan('devirBakiyesi', 110, 39.5, 72, 4.5, 7.5, { onEk: 'Devir: ', hiza: 'sag', renk: soluk }),
    metin('Hesap Hareketleri', 0, 58, 100, 6, 10.5, { kalin: true }),
  ]
  const toplam: EvrakElemani[] = [
    metin('Toplam Borç', 106, 2, 38, 5, 8, { hiza: 'sag', renk: gri }),
    alan('toplamBorc', 146, 2, 40, 5, 8, { hiza: 'sag', kalin: true }),
    metin('Toplam Alacak', 106, 7.5, 38, 5, 8, { hiza: 'sag', renk: gri }),
    alan('toplamAlacak', 146, 7.5, 40, 5, 8, { hiza: 'sag', kalin: true }),
    { id: yeniEvrakElemanId(), tur: 'cizgi', x: 116, y: 13.5, w: 70, h: 0.4, renk: yesil },
    metin('Bakiye', 106, 14.5, 38, 5.5, 9, { hiza: 'sag', kalin: true }),
    alan('bakiye', 146, 14.5, 40, 5.5, 9, { hiza: 'sag', kalin: true, renk: yesil }),
    // Yerel kapama bilgisi (TL dışı ekstrede); TL ekstrede alanlar boştur, çizilmez.
    alan('yerelKapamaBaslik', 0, 2, 100, 4.5, 8, { kalin: true }),
    alan('yerelKapamaFark', 0, 6.5, 100, 4.5, 7, { renk: koyuGri }),
    alan('yerelKapamaAcik', 0, 11, 100, 8, 7, { renk: koyuGri }),
    alan('yerelKapamaNot', 0, 19.5, 100, 4.5, 7, { italik: true, renk: gri }),
  ]
  return {
    evrak: 'partner_statement',
    sayfaTipi: 'A4',
    kenarUstMm: 12,
    kenarAltMm: 12,
    kenarSolMm: 12,
    kenarSagMm: 12,
    bantlar: {
      baslik: { yukMm: 65, elemanlar: baslik },
      toplam: { yukMm: 26, elemanlar: toplam },
      dipnot: {
        yukMm: 10,
        elemanlar: [
          { id: yeniEvrakElemanId(), tur: 'cizgi', x: 0, y: 1, w: 186, h: 0.2, renk: '#e2e8f0' },
          alan('firmaAdi', 0, 3, 156, 7, 6.5, {
            renk: soluk,
            onEk: 'Bu ekstre bilgilendirme amaçlıdır. Uyuşmazlık hâlinde lütfen firmamızla irtibata geçiniz. — ',
          }),
          alan('sayfa', 156, 3, 30, 4, 6.5, { hiza: 'sag', renk: soluk }),
        ],
      },
    },
    tablo: {
      kolonlar: [
        kolon('tarih', 'Tarih', 20),
        kolon('evrakNo', 'Evrak No', 28),
        kolon('aciklama', 'Açıklama', 58),
        kolon('borc', 'Borç', 26, 'sag'),
        kolon('alacak', 'Alacak', 26, 'sag'),
        kolon('bakiye', 'Bakiye', 28, 'sag'),
      ],
      baslikYukMm: 7,
      satirYukMm: 6,
      baslikFontPt: 7.5,
      satirFontPt: 7.5,
      izgara: true,
      baslikArkaplan: '#f1f5f9',
    },
  }
}

/** Bu programın tanıdığı evrak sayfa tipleri (koruyucu kural, lib/sablon-surumu). */
export const EVRAK_SAYFA_TIPLERI: readonly EvrakTasarim['sayfaTipi'][] = ['A4', 'A5']

/**
 * Rulo şablonunun sayfa tipleri (fiş satır modeli; lib/yazici/cizim/rulo-belge).
 * Rulo düzeni bant/tablo alanı taşımaz; A4 çözücüsü onu bozuk saymaz, A4'e
 * çevirmez ve A4 tasarımına açmaz.
 */
export const EVRAK_RULO_SAYFA_TIPLERI: readonly string[] = ['rulo58', 'rulo80']

/** Düzen rulo şablonu mu (`sayfaTipi` rulo58/rulo80; harf duyarlı). */
export function evrakDuzeniRuloMu(t: unknown): boolean {
  return !!t && typeof t === 'object' && !Array.isArray(t) && EVRAK_RULO_SAYFA_TIPLERI.includes((t as { sayfaTipi?: unknown }).sayfaTipi as string)
}

export const RULO_SABLON_MESAJI = 'Bu şablon rulo kâğıt şablonudur; A4 tasarımında düzenlenmez ve A4 olarak basılmaz.'

/**
 * Rulo şablonu A4 çözücüsüne geldi: SablonSurumHatasi'nın alt türüdür —
 * A4 tasarımcısı şablonu salt okunur açar, A4 yazdırması basmaz. Yazdırma
 * yüzeyleri rulo şablonunu lib/evrak/rulo `evrakSablonuCoz` ile ayırıp rulo
 * yoluna gönderir.
 */
export class RuloSablonHatasi extends SablonSurumHatasi {
  constructor() {
    super()
    this.message = RULO_SABLON_MESAJI
    this.name = 'RuloSablonHatasi'
  }
}

const BARKOD_SEMBOL_DEGERLERI: readonly string[] = EVRAK_BARKOD_SEMBOLLERI.map((x) => x.deger)

/** Bantlardaki barkod öğelerinin sembolü tanınıyor mu (tanınmayan sembol Code 128'e indirgenmez). */
function barkodOgeleriTaniniyorMu(t: Record<string, unknown>): boolean {
  const bantlar = t.bantlar
  if (!bantlar || typeof bantlar !== 'object') return true
  return Object.values(bantlar as Record<string, unknown>).every((b) => {
    const elemanlar = (b as { elemanlar?: unknown } | null)?.elemanlar
    if (!Array.isArray(elemanlar)) return true
    return elemanlar.every((e) => {
      const o = e as { tur?: unknown; sembol?: unknown } | null
      return o?.tur !== 'barkod' || degerTaniniyorMu(o.sembol, BARKOD_SEMBOL_DEGERLERI)
    })
  })
}

/** Şablon bu programca basılabilir mi: düzen sürümü, sayfa tipi ve barkod sembolü tanınıyor. */
export function evrakSablonuTaniniyorMu(t: Record<string, unknown>): boolean {
  return duzenSurumuTaniniyorMu(t) && degerTaniniyorMu(t.sayfaTipi, EVRAK_SAYFA_TIPLERI) && barkodOgeleriTaniniyorMu(t)
}

/**
 * design JSON'unu güvenle çözer — bozuksa türün varsayılanı döner.
 * Rulo şablonu (`sayfaTipi` rulo58/rulo80) RuloSablonHatasi verir: bant/tablo
 * alanı olmayan rulo düzeni bozuk sayılmaz, A4'e çevrilmez. Daha yeni
 * sürümün şablonu (A4/A5 dışı `sayfaTipi`, tanınmayan `layout_version`) A4'e
 * İNDİRGENMEZ: SablonSurumHatasi yükselir, basılmaz.
 */
export function evrakTasarimCoz(tip: EvrakTip, design: string): EvrakTasarim {
  let t: Partial<EvrakTasarim> | null
  try {
    t = JSON.parse(design) as Partial<EvrakTasarim>
  } catch {
    return varsayilanEvrakTasarim(tip)
  }
  if (evrakDuzeniRuloMu(t)) throw new RuloSablonHatasi()
  if (t && typeof t === 'object' && !evrakSablonuTaniniyorMu(t as Record<string, unknown>)) throw new SablonSurumHatasi()
  try {
    if (!t || typeof t !== 'object' || !t.bantlar || !t.tablo) return varsayilanEvrakTasarim(tip)
    const vars = varsayilanEvrakTasarim(tip)
    return {
      evrak: tip,
      sayfaTipi: t.sayfaTipi === 'A5' ? 'A5' : 'A4',
      kenarUstMm: t.kenarUstMm ?? vars.kenarUstMm,
      kenarAltMm: t.kenarAltMm ?? vars.kenarAltMm,
      kenarSolMm: t.kenarSolMm ?? vars.kenarSolMm,
      kenarSagMm: t.kenarSagMm ?? vars.kenarSagMm,
      bantlar: {
        baslik: bantCoz(t.bantlar.baslik, vars.bantlar.baslik),
        toplam: bantCoz(t.bantlar.toplam, vars.bantlar.toplam),
        dipnot: bantCoz(t.bantlar.dipnot, vars.bantlar.dipnot),
      },
      tablo: { ...vars.tablo, ...t.tablo },
    }
  } catch {
    return varsayilanEvrakTasarim(tip)
  }
}

/* ---------- Tutar yazıyla ---------- */

const BIRLER = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz']
const ONLAR = ['', 'On', 'Yirmi', 'Otuz', 'Kırk', 'Elli', 'Altmış', 'Yetmiş', 'Seksen', 'Doksan']

function ucBasamak(n: number): string {
  let s = ''
  const yuz = Math.floor(n / 100)
  if (yuz > 0) s += (yuz > 1 ? BIRLER[yuz] : '') + 'Yüz'
  const kalan = n % 100
  s += ONLAR[Math.floor(kalan / 10)] + BIRLER[kalan % 10]
  return s
}

/** Tutarı Türkçe yazıya çevirir: 1250,75 → "BinİkiYüzElli TL YetmişBeş Kr". */
export function tutarYaziyla(tutar: number | Para): string {
  // Lira ve kuruş ONDALIK ayrılır: kuruşa yuvarlanmış kanonik metnin iki yanı.
  // (`(mutlak - lira) * 100` kayan noktada 0,29'u 28 kuruş yazabiliyordu.)
  const p = (tutar instanceof Para ? tutar : Para.sayidan(Number.isFinite(tutar) ? tutar : 0)).yuvarla(2)
  const negatif = p.negatifMi()
  const [liraStr, kurusStr = ''] = p.mutlak().metin().split('.')
  const lira = Number(liraStr)
  const kurus = Number(kurusStr.padEnd(2, '0'))

  const gruplar = ['', 'Bin', 'Milyon', 'Milyar']
  let kalan = lira
  let yazi = ''
  let g = 0
  while (kalan > 0 && g < gruplar.length) {
    const parca = kalan % 1000
    if (parca > 0) {
      const parcaYazi = g === 1 && parca === 1 ? '' : ucBasamak(parca) // "BirBin" değil "Bin"
      yazi = parcaYazi + gruplar[g] + yazi
    }
    kalan = Math.floor(kalan / 1000)
    g += 1
  }
  if (yazi === '') yazi = 'Sıfır'
  let sonuc = `${yazi} TL`
  if (kurus > 0) sonuc += ` ${ucBasamak(kurus)} Kr`
  return (negatif ? 'Eksi ' : '') + sonuc
}
