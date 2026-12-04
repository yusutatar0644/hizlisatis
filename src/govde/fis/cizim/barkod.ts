import JsBarcode from 'jsbarcode'
import qrcode from 'qrcode-generator'

import { barkodDegeriGecerliMi } from '../../ortak/barkod-svg'
import type { BarkodFormat } from '../../ortak/barkod-svg'
import type { CizimOgesi, Kutu } from './cizim'

/**
 * Barkod modülleri — jsbarcode'un KODLAMASI (nesne çıktısı: `encodings[].data`
 * "1"/"0" modül dizisi) kullanılır, çizim burada yapılır: her modül TAM
 * nokta sayısıdır, ölçek kayması olmaz (etiket kılavuzu "Görüntü"). jsbarcode'un tuval
 * çıktısı kesirli ölçekte kenar yumuşatması üretip çubukları bulanıklaştırır;
 * kodlama aynı kütüphaneden geldiği için içerik HTML yoluyla birebir aynıdır.
 */
export function barkodModulleri(format: BarkodFormat, deger: string): string | null {
  const d = deger.trim()
  if (!barkodDegeriGecerliMi(format, d)) return null
  const hedef: { encodings?: { data: string }[] } = {}
  let gecerli = true
  try {
    JsBarcode(hedef, d, {
      format,
      displayValue: false,
      margin: 0,
      valid: (v: boolean) => {
        gecerli = v
      },
    })
  } catch {
    return null
  }
  if (!gecerli || !hedef.encodings?.length) return null
  // Baştaki/sondaki beyaz modüller sessiz bölgedir; çubuk dizisi siyahla başlar.
  const moduller = hedef.encodings.map((e) => e.data).join('').replace(/^0+|0+$/g, '')
  return moduller || null
}

/** Modül genişliği: kutuya sığan en büyük tam nokta (en az 1). */
export function modulGenisligi(kutuGenisligi: number, modulSayisi: number, enCok = Infinity): number {
  if (modulSayisi <= 0) return 1
  return Math.max(1, Math.min(enCok, Math.floor(kutuGenisligi / modulSayisi)))
}

/** Modül dizisinden çubuk dolguları (ardışık siyahlar tek dikdörtgen). */
export function cubuklar(moduller: string, x0: number, y: number, m: number, h: number): CizimOgesi[] {
  const cikti: CizimOgesi[] = []
  let i = 0
  while (i < moduller.length) {
    if (moduller[i] !== '1') {
      i++
      continue
    }
    let j = i
    while (j < moduller.length && moduller[j] === '1') j++
    cikti.push({ tur: 'dolgu', siyah: true, x: x0 + i * m, y, w: (j - i) * m, h })
    i = j
  }
  return cikti
}

/** QR modülleri (karanlık mı) — boş/hatalı içerikte null. */
export function karekodModulleri(deger: string): boolean[][] | null {
  const d = deger.trim()
  if (!d) return null
  try {
    const qr = qrcode(0, 'M')
    qr.addData(d)
    qr.make()
    const n = qr.getModuleCount()
    return Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => qr.isDark(y, x)))
  } catch {
    return null
  }
}

/** QR'yi kutuya ortalar; HTML ile aynı 4 modül sessiz bölge payı bırakılır. */
export function karekodCiz(moduller: boolean[][], k: Kutu): CizimOgesi[] {
  const n = moduller.length
  const m = Math.max(1, Math.floor(Math.min(k.w, k.h) / (n + 8)))
  const boy = n * m
  const x0 = k.x + Math.floor((k.w - boy) / 2)
  const y0 = k.y + Math.floor((k.h - boy) / 2)
  const cikti: CizimOgesi[] = []
  moduller.forEach((satir, y) => {
    let x = 0
    while (x < n) {
      if (!satir[x]) {
        x++
        continue
      }
      let s = x
      while (s < n && satir[s]) s++
      cikti.push({ tur: 'dolgu', siyah: true, x: x0 + x * m, y: y0 + y * m, w: (s - x) * m, h: m })
      x = s
    }
  })
  return cikti
}
