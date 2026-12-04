import JsBarcode from 'jsbarcode'
import qrcode from 'qrcode-generator'

/**
 * Barkod ve karekod SVG dizesi — fiş ve evrak HTML'ine gömülür.
 *
 * Kaynak mobil `lib/etiket/barkod.ts`'tir; HizliPOS'ta etiket yoktur (Y10),
 * bu yüzden yalnız fiş/evrak çizicilerinin kullandığı parça alındı. Kaynak
 * SVG'yi DOM öğesine çizip `XMLSerializer` ile dizeye çeviriyordu; gövde DOM
 * bilmediği için (Y3) burada jsbarcode'un nesne çıktısındaki modül dizisinden
 * ("1"/"0") SVG metni doğrudan kurulur. Kodlama aynı kütüphaneden gelir;
 * fark yalnız çizimdedir (EAN kılavuz çubukları uzatılmaz, metin tek satır
 * ortalanır).
 */

/** Desteklenen 1D barkod biçimleri (kaynak: etiket tasarımının biçim listesi). */
export type BarkodFormat = 'EAN13' | 'EAN8' | 'CODE128' | 'CODE39' | 'ITF14' | 'UPC'

const SVG_NS = 'http://www.w3.org/2000/svg'

/** EAN/UPC gibi sayısal formatlar için değer ön-denetimi (jsbarcode valid'ine ek). */
export function barkodDegeriGecerliMi(format: BarkodFormat, deger: string): boolean {
  const d = deger.trim()
  if (!d) return false
  switch (format) {
    case 'EAN13':
      return /^\d{12,13}$/.test(d)
    case 'EAN8':
      return /^\d{7,8}$/.test(d)
    case 'UPC':
      return /^\d{11,12}$/.test(d)
    case 'ITF14':
      return /^\d{13,14}$/.test(d)
    case 'CODE39':
      return /^[0-9A-Z\-. $/+%]+$/.test(d)
    case 'CODE128':
      return d.length > 0
  }
}

function hataKutusu(mesaj: string): string {
  return `<svg xmlns="${SVG_NS}" viewBox="0 0 100 40" preserveAspectRatio="none">
    <rect x="0.5" y="0.5" width="99" height="39" fill="#fef2f2" stroke="#ef4444" stroke-width="1" stroke-dasharray="3 2"/>
    <text x="50" y="22" text-anchor="middle" font-family="sans-serif" font-size="8" fill="#b91c1c">${mesaj}</text>
  </svg>`
}

/** XML metin kaçışı (barkod değeri SVG metnine girer). */
function kacir(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

// Kaynaktaki jsbarcode seçenekleriyle aynı ölçüler.
const MODUL = 2
const YUKSEKLIK = 48
const YAZI_PUNTO = 14
const YAZI_BOSLUGU = 1

/**
 * 1D barkod SVG dizesi üretir. Kutuya sığdırma çağıranın işi: dönen SVG
 * width/height=100% ile ölçeklenir (viewBox modül dizisinden gelir).
 */
export function barkodSvg(format: BarkodFormat, deger: string, metinGoster: boolean): string {
  const d = deger.trim()
  if (!barkodDegeriGecerliMi(format, d)) {
    return hataKutusu(d ? 'geçersiz barkod' : 'barkod yok')
  }
  const hedef: { encodings?: { data: string; text?: string }[] } = {}
  let gecerli = true
  try {
    JsBarcode(hedef, d, {
      format,
      flat: true,
      displayValue: false,
      margin: 0,
      valid: (v: boolean) => {
        gecerli = v
      },
    })
  } catch {
    gecerli = false
  }
  if (!gecerli || !hedef.encodings?.length) return hataKutusu('geçersiz barkod')

  const moduller = hedef.encodings.map((e) => e.data).join('')
  const genislik = moduller.length * MODUL
  const yukseklik = YUKSEKLIK + (metinGoster ? YAZI_BOSLUGU + YAZI_PUNTO : 0)
  let cubuklar = ''
  let i = 0
  while (i < moduller.length) {
    if (moduller[i] !== '1') {
      i++
      continue
    }
    const bas = i
    while (i < moduller.length && moduller[i] === '1') i++
    cubuklar += `<rect x="${bas * MODUL}" y="0" width="${(i - bas) * MODUL}" height="${YUKSEKLIK}"/>`
  }
  const metin = metinGoster
    ? `<text x="${genislik / 2}" y="${yukseklik}" text-anchor="middle" style="font: ${YAZI_PUNTO}px monospace">${kacir(d)}</text>`
    : ''
  return (
    `<svg xmlns="${SVG_NS}" version="1.1" viewBox="0 0 ${genislik} ${yukseklik}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">` +
    `<rect x="0" y="0" width="${genislik}" height="${yukseklik}" style="fill:#ffffff;"/>` +
    `<g style="fill:#000000;">${cubuklar}${metin}</g></svg>`
  )
}

/** QR (karekod) SVG dizesi üretir — hücre boyutu kutuya oranlanır. */
export function karekodSvg(deger: string): string {
  const d = deger.trim()
  if (!d) return hataKutusu('içerik yok')
  try {
    const qr = qrcode(0, 'M')
    qr.addData(d)
    qr.make()
    const n = qr.getModuleCount()
    const kenar = n + 8 // 4 modül sessiz bölge her yanda
    let path = ''
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (qr.isDark(y, x)) path += `M${x + 4},${y + 4}h1v1h-1z`
      }
    }
    return `<svg xmlns="${SVG_NS}" viewBox="0 0 ${kenar} ${kenar}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${path}" fill="#000"/></svg>`
  } catch {
    return hataKutusu('QR üretilemedi')
  }
}
