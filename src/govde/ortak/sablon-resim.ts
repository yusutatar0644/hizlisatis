/**
 * ŞABLON RESMİ — A4/A5 evrak ve etiket tasarımlarının `resim` öğesi (logo,
 * kaşe, imza). Sözleşme: evrak şablonu kılavuzu "Resim öğesi"
 * (ticaricore/docs/kilavuz/evrak-sablonu-servis-standardi.md).
 *
 * Resim şablona `data:` URI olarak gömülür; nesne deposu ve ayrı indirme
 * yolu yoktur. Bu dosya model, sınır denetimi, dosyadan kodlama ve HTML
 * çiziminin ortak parçalarını taşır; doğrudan etiket rasteri
 * lib/yazici/cizim/resim.ts'tedir. Rulo (fiş satır modeli) şablonunda resim yoktur.
 */

/** `oran`: en-boy oranı korunur, kutuda ortalanır; `uzat`: kutuyu doldurur. */
export type ResimSigdir = 'oran' | 'uzat'

/** Tek resmin `veri` alanının azami karakter sayısı. */
export const RESIM_EN_COK_KARAKTER = 400_000
/** Bir şablondaki bütün resimlerin `veri` toplamının azami karakter sayısı. */
export const RESIM_TOPLAM_EN_COK_KARAKTER = 1_200_000
/** Uzun kenarı bundan büyük resim kodlamadan önce küçültülür (piksel). */
export const RESIM_EN_COK_PIKSEL = 1000
/** PNG sınırı aşınca beyaz zemine düzleştirilmiş JPEG'in kalitesi. */
export const RESIM_JPEG_KALITESI = 0.85
/** Yeni resim öğesinin genişliği (mm). */
export const RESIM_VARSAYILAN_GENISLIK_MM = 40

export const RESIM_COK_BUYUK_MESAJI = 'Resim çok büyük; daha küçük bir dosya seçin.'
export const RESIM_TOPLAM_SINIR_MESAJI = 'Şablondaki resimler toplam sınırı aşıyor.'
export const RESIM_OKUNAMADI_MESAJI = 'Resim okunamadı'

/** Kabul edilen `veri`: PNG ya da JPEG öneki + boşluksuz standart base64. */
const VERI_DESENI = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]*={0,2})$/

/** `sigdir` alanının okunuşu: yoksa ya da tanınmıyorsa `oran`. */
export function sigdirCoz(v: unknown): ResimSigdir {
  return v === 'uzat' ? 'uzat' : 'oran'
}

/**
 * `veri` sözleşmeye uygun bir data URI mi (önek, base64 alfabesi, 4'ün katı
 * uzunluk). Uymayan resim çizilmez (boş kalır); baskı sürer.
 */
export function resimVerisiGecerliMi(veri: unknown): veri is string {
  if (typeof veri !== 'string') return false
  const m = VERI_DESENI.exec(veri)
  return !!m && m[2].length > 0 && m[2].length % 4 === 0
}

/** Şablondaki resimlerin `veri` uzunlukları toplamı (karakter). */
export function resimToplami(elemanlar: readonly { tur: string; veri?: unknown }[]): number {
  let toplam = 0
  for (const e of elemanlar) if (e.tur === 'resim' && typeof e.veri === 'string') toplam += e.veri.length
  return toplam
}

/** Ham JSON öğesini resim öğesine tamamlar: `veri` metin, `sigdir` tanınan değer. */
export function resimAlanlariniCoz<T extends { tur: string }>(el: T): T {
  if (el.tur !== 'resim') return el
  const o = el as T & { veri?: unknown; sigdir?: unknown }
  return { ...o, veri: typeof o.veri === 'string' ? o.veri : '', sigdir: sigdirCoz(o.sigdir) }
}

/** Kodlamanın kullanıcıya gösterilen hatası (mesaj kılavuzdaki metindir). */
export class ResimHatasi extends Error {
  constructor(mesaj: string) {
    super(mesaj)
    this.name = 'ResimHatasi'
  }
}

/** Uzun kenarı RESIM_EN_COK_PIKSEL'i aşan resmin küçültülmüş piksel ölçüsü (oran korunur). */
export function kucultmeOlcusu(w: number, h: number): { w: number; h: number } {
  const uzun = Math.max(w, h)
  if (uzun <= RESIM_EN_COK_PIKSEL) return { w, h }
  const k = RESIM_EN_COK_PIKSEL / uzun
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) }
}

/**
 * Kodlama kararı: PNG sınıra sığıyorsa PNG; değilse beyaz zemine
 * düzleştirilmiş JPEG (kalite 85); o da aşarsa "Resim çok büyük". Seçilen
 * kodlama şablonun öteki resimleriyle (`digerToplam`) toplam sınırı aşarsa
 * "toplam sınır" hatası. JPEG yalnız gerektiğinde üretilir.
 */
export function kodlamaSec(png: string, jpegUret: () => string, digerToplam: number): string {
  let veri = png
  if (veri.length > RESIM_EN_COK_KARAKTER) {
    veri = jpegUret()
    if (veri.length > RESIM_EN_COK_KARAKTER) throw new ResimHatasi(RESIM_COK_BUYUK_MESAJI)
  }
  if (digerToplam + veri.length > RESIM_TOPLAM_EN_COK_KARAKTER) throw new ResimHatasi(RESIM_TOPLAM_SINIR_MESAJI)
  return veri
}

/** Kodlanmış resim ve piksel ölçüsü (yeni öğenin oranı için). */
export interface KodlanmisResim {
  veri: string
  genislikPx: number
  yukseklikPx: number
}

// Seçilen dosyanın şablon resmine kodlanması (tasarımcının "Resim" ve
// "Resmi değiştir" düğmeleri) tuval ister; gövde DOM bilmez (Y3). Kabuk bunu
// `kucultmeOlcusu`, `kodlamaSec` ve `resimVerisiGecerliMi` ile kurar; hata
// `ResimHatasi`dır ve mesajı olduğu gibi gösterilir.

/**
 * Yeni resim öğesinin kutusu (mm): 40 mm genişlik, resmin oranı; alana
 * (bant ya da etiket) sığmazsa oran korunarak küçültülür. Diğer öğeler gibi
 * sol üstten 2 mm içeride başlar, yer yoksa kenara yaslanır.
 */
export function yeniResimKutusu(
  genislikPx: number,
  yukseklikPx: number,
  alanW: number,
  alanH: number,
): { x: number; y: number; w: number; h: number } {
  const oran = genislikPx > 0 && yukseklikPx > 0 ? genislikPx / yukseklikPx : 1
  let w = RESIM_VARSAYILAN_GENISLIK_MM
  let h = w / oran
  if (alanW > 0 && w > alanW) {
    w = alanW
    h = w / oran
  }
  if (alanH > 0 && h > alanH) {
    h = alanH
    w = h * oran
  }
  const yuv = (v: number) => Math.round(v * 100) / 100
  w = Math.max(0.5, yuv(w))
  h = Math.max(0.5, yuv(h))
  const x = alanW > 0 ? yuv(Math.min(2, Math.max(0, alanW - w))) : 2
  const y = alanH > 0 ? yuv(Math.min(2, Math.max(0, alanH - h))) : 2
  return { x, y, w, h }
}

/**
 * Resim öğesinin HTML'i (evrak ve etiket çizicileri): mm konumlu kutuda
 * `<img>`, `oran` → object-fit contain (ortalı), `uzat` → fill. Geçersiz
 * veri boş kalır; açılamayan resim de `alt=""` ile boş çizilir.
 */
export function resimHtml(el: { x: number; y: number; w: number; h: number; veri: unknown; sigdir: unknown }): string {
  if (!resimVerisiGecerliMi(el.veri)) return ''
  const sigdir = sigdirCoz(el.sigdir) === 'uzat' ? 'fill' : 'contain'
  return (
    `<div style="position:absolute;left:${el.x}mm;top:${el.y}mm;width:${el.w}mm;height:${el.h}mm;overflow:hidden;">` +
    `<img src="${el.veri}" alt="" style="display:block;width:100%;height:100%;object-fit:${sigdir};object-position:center;"></div>`
  )
}
