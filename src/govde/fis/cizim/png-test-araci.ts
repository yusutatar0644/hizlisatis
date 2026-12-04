/// <reference types="node" />
import { deflateSync, inflateSync } from 'node:zlib'

import type { GoruntuVerisi } from '../raster'

/**
 * YALNIZ TESTLER İÇİN — Node'da tarayıcının resim çözücüsü (createImageBitmap)
 * yoktur. Rulo resim satırının ortak örnekleri opak siyah-beyaz PNG'dir; bu
 * küçük çözücü 8 bit, taramasız (non-interlaced) gri/RGB/gri+alfa/RGBA
 * PNG'yi ön çarpımsız RGBA'ya açar (kasa Skia çözücüsüyle aynı pikseller).
 * Desteklenmeyen biçim ya da bozuk veri null'dır (okunamayan resim kuralı).
 * Uygulama kodu bu dosyayı içe aktarmaz.
 */

const IMZA = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const KANAL: Record<number, number> = { 0: 1, 2: 3, 4: 2, 6: 4 }

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
}

/** data URI ya da ham PNG baytları → RGBA; çözülemezse null. */
export function pngCoz(veri: string | Uint8Array): GoruntuVerisi | null {
  try {
    const b = typeof veri === 'string' ? new Uint8Array(Buffer.from(veri.slice(veri.indexOf(',') + 1), 'base64')) : veri
    if (b.length < 8 || IMZA.some((x, i) => b[i] !== x)) return null
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength)
    let w = 0
    let h = 0
    let kanal = 0
    let tur = -1
    const idat: Uint8Array[] = []
    for (let p = 8; p + 8 <= b.length; ) {
      const uz = dv.getUint32(p)
      const ad = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7])
      const govde = b.subarray(p + 8, p + 8 + uz)
      if (ad === 'IHDR') {
        w = dv.getUint32(p + 8)
        h = dv.getUint32(p + 12)
        const derinlik = govde[8]
        tur = govde[9]
        if (derinlik !== 8 || govde[12] !== 0 || !(tur in KANAL)) return null
        kanal = KANAL[tur]
      } else if (ad === 'IDAT') idat.push(govde)
      else if (ad === 'IEND') break
      p += 12 + uz
    }
    if (w < 1 || h < 1 || kanal === 0) return null
    const ham = inflateSync(Buffer.concat(idat))
    const satir = w * kanal
    if (ham.length < (satir + 1) * h) return null
    const acik = new Uint8Array(satir * h)
    for (let y = 0; y < h; y++) {
      const filtre = ham[y * (satir + 1)]
      for (let x = 0; x < satir; x++) {
        const v = ham[y * (satir + 1) + 1 + x]
        const a = x >= kanal ? acik[y * satir + x - kanal] : 0
        const u = y > 0 ? acik[(y - 1) * satir + x] : 0
        const c = x >= kanal && y > 0 ? acik[(y - 1) * satir + x - kanal] : 0
        const t = filtre === 0 ? 0 : filtre === 1 ? a : filtre === 2 ? u : filtre === 3 ? (a + u) >> 1 : filtre === 4 ? paeth(a, u, c) : -1
        if (t < 0) return null
        acik[y * satir + x] = (v + t) & 0xff
      }
    }
    const data = new Uint8ClampedArray(w * h * 4)
    for (let i = 0; i < w * h; i++) {
      const k = i * kanal
      const [r, g, bb, al] =
        tur === 0 ? [acik[k], acik[k], acik[k], 255] : tur === 2 ? [acik[k], acik[k + 1], acik[k + 2], 255] : tur === 4 ? [acik[k], acik[k], acik[k], acik[k + 1]] : [acik[k], acik[k + 1], acik[k + 2], acik[k + 3]]
      data.set([r, g, bb, al], i * 4)
    }
    return { width: w, height: h, data }
  } catch {
    return null
  }
}

function crc32(b: Uint8Array): number {
  let c = ~0
  for (const x of b) {
    c ^= x
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return ~c >>> 0
}

function parca(ad: string, govde: Uint8Array): Uint8Array {
  const b = new Uint8Array(12 + govde.length)
  const dv = new DataView(b.buffer)
  dv.setUint32(0, govde.length)
  for (let i = 0; i < 4; i++) b[4 + i] = ad.charCodeAt(i)
  b.set(govde, 8)
  dv.setUint32(8 + govde.length, crc32(b.subarray(4, 8 + govde.length)))
  return b
}

/** RGBA (ön çarpımsız) 8 bit PNG data URI'si; `renk(x, y)` [r, g, b, a] verir. */
export function pngYaz(w: number, h: number, renk: (x: number, y: number) => [number, number, number, number]): string {
  const ham = new Uint8Array((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) ham.set(renk(x, y), y * (w * 4 + 1) + 1 + x * 4)
  const ihdr = new Uint8Array(13)
  const dv = new DataView(ihdr.buffer)
  dv.setUint32(0, w)
  dv.setUint32(4, h)
  ihdr.set([8, 6, 0, 0, 0], 8)
  const png = Buffer.concat([Buffer.from(IMZA), parca('IHDR', ihdr), parca('IDAT', new Uint8Array(deflateSync(ham))), parca('IEND', new Uint8Array(0))])
  return 'data:image/png;base64,' + png.toString('base64')
}
