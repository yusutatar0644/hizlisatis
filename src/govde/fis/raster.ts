/**
 * Tek renkli (1 bit) baskı görüntüsü — doğrudan yazdırmanın ortak girdisi.
 *
 * Kodlama sözleşmesi (etiket kılavuzu "Kodlama sözleşmesi"): genişlik `W`
 * nokta 8'in katına BEYAZLA tamamlanır, satırlar yukarıdan aşağı, her satır
 * `R = W/8` bayt, bayt içinde en anlamlı bit soldadır, **1 = siyah**. Dört
 * istemci aynı biçimi üretir; dil kodlayıcıları yalnız bu tipi okur.
 */
export interface Raster {
  /** Nokta genişliği — her zaman 8'in katı. */
  readonly genislik: number
  readonly yukseklik: number
  /** Satır başına bayt (R = genislik / 8). */
  readonly satirBayt: number
  /** R × H bayt; satır satır. */
  readonly veri: Uint8Array
}

/** Canvas `ImageData` ile aynı şekil (testte düz nesne verilebilir). */
export interface GoruntuVerisi {
  readonly width: number
  readonly height: number
  /** RGBA, piksel başına 4 bayt. */
  readonly data: ArrayLike<number>
}

/** Genişliği 8'in katına yukarı yuvarlar (beyaz dolgu payı). */
export function sekizinKati(n: number): number {
  const t = Math.max(0, Math.ceil(n))
  return Math.ceil(t / 8) * 8
}

/** Bembeyaz görüntü; genişlik 8'in katına tamamlanır. */
export function bosRaster(genislik: number, yukseklik: number): Raster {
  const w = sekizinKati(genislik)
  const h = Math.max(0, Math.floor(yukseklik))
  const r = w / 8
  return { genislik: w, yukseklik: h, satirBayt: r, veri: new Uint8Array(r * h) }
}

/** Noktayı siyah yapar; görüntü dışı koordinat yok sayılır. */
export function siyahYak(r: Raster, x: number, y: number): void {
  if (x < 0 || y < 0 || x >= r.genislik || y >= r.yukseklik) return
  const i = y * r.satirBayt + (x >> 3)
  ;(r.veri as Uint8Array)[i] |= 0x80 >> (x & 7)
}

/** Nokta siyah mı. */
export function siyahMi(r: Raster, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= r.genislik || y >= r.yukseklik) return false
  return (r.veri[y * r.satirBayt + (x >> 3)] & (0x80 >> (x & 7))) !== 0
}

/** Bayt dizilerinden görüntü (test ve sabit desenler için); satırlar R bayt olmalı. */
export function baytlardanRaster(satirlar: readonly (readonly number[])[]): Raster {
  const r = satirlar[0]?.length ?? 0
  const veri = new Uint8Array(r * satirlar.length)
  satirlar.forEach((s, y) => {
    if (s.length !== r) throw new Error('Raster satırları eşit uzunlukta olmalı.')
    veri.set(s, y * r)
  })
  return { genislik: r * 8, yukseklik: satirlar.length, satirBayt: r, veri }
}

/**
 * RGBA görüntüden 1 bit görüntü: parlaklığı eşiğin altındaki ve yarıdan
 * fazla örtük piksel siyah, gerisi (saydam dahil) beyazdır. Genişlik 8'in
 * katına beyazla tamamlanır.
 */
export function goruntudenRaster(g: GoruntuVerisi, esik = 160): Raster {
  const r = bosRaster(g.width, g.height)
  for (let y = 0; y < g.height; y++) {
    for (let x = 0; x < g.width; x++) {
      const i = (y * g.width + x) * 4
      const a = g.data[i + 3]
      if (a < 128) continue
      // ITU-R BT.601 parlaklığı (tam sayı yaklaşımı).
      const l = (g.data[i] * 299 + g.data[i + 1] * 587 + g.data[i + 2] * 114) / 1000
      if (l < esik) siyahYak(r, x, y)
    }
  }
  return r
}

/** Görüntünün `y0`dan başlayan en çok `adet` satırlık dilimi (ESC/POS bantları). */
export function satirDilimi(r: Raster, y0: number, adet: number): Uint8Array {
  const bas = y0 * r.satirBayt
  const son = Math.min(r.yukseklik, y0 + adet) * r.satirBayt
  return r.veri.subarray(bas, son)
}

/**
 * 1 bit görüntünün RGBA karşılığı (siyah nokta 0, beyaz 255; tam örtük) —
 * ekranda yazıcı görünümünü göstermek için. Dolgu payı dahil tam genişliktir.
 */
export function rasterRgba(r: Raster): Uint8ClampedArray<ArrayBuffer> {
  const d = new Uint8ClampedArray(r.genislik * r.yukseklik * 4)
  for (let y = 0; y < r.yukseklik; y++) {
    for (let x = 0; x < r.genislik; x++) {
      const i = (y * r.genislik + x) * 4
      const v = siyahMi(r, x, y) ? 0 : 255
      d[i] = v
      d[i + 1] = v
      d[i + 2] = v
      d[i + 3] = 255
    }
  }
  return d
}
