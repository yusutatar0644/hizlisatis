import JsBarcode from 'jsbarcode'
import qrcode from 'qrcode-generator'

/**
 * PDF BARKODU — evrak barkod öğesinin vektör çizim modeli (DOM'suz). Ölçüler
 * etiket çizicisinin (lib/etiket/barkod `barkodSvg`, masaüstü `EtiketBarkodu`)
 * geometrisidir: Code 128'de modül 2 birim, çubuk 48 birim, yazı 14 birim ve
 * 1 birim aralık; karekod M düzeltme düzeyi, her yanda 4 modül sessiz bölge.
 * Çizici modeli kutuya oranıyla sığdırıp ortalar.
 */

export const CODE128_MODUL = 2
export const CODE128_CUBUK_YUK = 48
export const CODE128_YAZI_BOYU = 14
export const CODE128_YAZI_ARALIGI = 1

export interface Code128Cizimi {
  /** Model genişliği (birim). */
  genislik: number
  /** Model yüksekliği (birim). */
  yukseklik: number
  /** Siyah çubuklar: sol kenar ve genişlik (birim); hepsi 0..CODE128_CUBUK_YUK yükseklikte. */
  cubuklar: { x: number; w: number }[]
  /** Altına basılacak değer (metin göster kapalıysa null). */
  yazi: string | null
}

/**
 * Code 128 çizimi; kodlanamayan değer `null` döner (çizici "geçersiz barkod"
 * kutusu basar). `yaziGenisligi` yazının model birimindeki genişliğidir: yazı
 * çubuklardan genişse çubuklar ortalanır (jsbarcode `getBarcodePadding`).
 */
export function code128Cizimi(deger: string, metinGoster: boolean, yaziGenisligi: (s: string) => number = () => 0): Code128Cizimi | null {
  const d = deger.trim()
  if (!d) return null
  const hedef: { encodings?: { data: string; text: string }[] } = {}
  let gecerli = true
  try {
    JsBarcode(hedef as unknown as SVGElement, d, {
      format: 'CODE128',
      displayValue: metinGoster,
      valid: (v: boolean) => {
        gecerli = v
      },
    })
  } catch {
    return null
  }
  const kodlar = hedef.encodings
  if (!gecerli || !kodlar || kodlar.length === 0) return null
  const ikili = kodlar.map((k) => k.data).join('')
  const cubukGenisligi = ikili.length * CODE128_MODUL
  const yazi = metinGoster ? d : null
  const yaziG = yazi ? yaziGenisligi(yazi) : 0
  const pay = yaziG > cubukGenisligi ? Math.floor((yaziG - cubukGenisligi) / 2) : 0
  const cubuklar: { x: number; w: number }[] = []
  let i = 0
  while (i < ikili.length) {
    if (ikili[i] === '1') {
      let j = i
      while (j < ikili.length && ikili[j] === '1') j++
      cubuklar.push({ x: pay + i * CODE128_MODUL, w: (j - i) * CODE128_MODUL })
      i = j
    } else i++
  }
  return {
    genislik: Math.max(cubukGenisligi, cubukGenisligi + 2 * pay),
    yukseklik: CODE128_CUBUK_YUK + (yazi ? CODE128_YAZI_BOYU + CODE128_YAZI_ARALIGI : 0),
    cubuklar,
    yazi,
  }
}

export interface KarekodCizimi {
  /** Modül sayısı (bir kenar). */
  modul: number
  /** Sessiz bölge dahil kenar (modül + 8). */
  kenar: number
  /** Koyu modüller (satır, sütun). */
  koyu: (y: number, x: number) => boolean
}

/** Karekod çizimi; boş ya da kodlanamayan değer `null`. */
export function karekodCizimi(deger: string): KarekodCizimi | null {
  const d = deger.trim()
  if (!d) return null
  try {
    const qr = qrcode(0, 'M')
    qr.addData(d)
    qr.make()
    const n = qr.getModuleCount()
    return { modul: n, kenar: n + 8, koyu: (y, x) => qr.isDark(y, x) }
  } catch {
    return null
  }
}

/** Modeli kutuya oranıyla sığdırıp ortalar: ölçek ve sol üst köşe. */
export function sigdir(kutuW: number, kutuH: number, modelW: number, modelH: number): { olcek: number; dx: number; dy: number } {
  const olcek = Math.min(kutuW / modelW, kutuH / modelH)
  return { olcek, dx: (kutuW - modelW * olcek) / 2, dy: (kutuH - modelH * olcek) / 2 }
}
