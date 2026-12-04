// ESC/POS METİN kodlayıcısı (Hızlı Satış `EscPos.Kodla` aynası): çizilmiş fiş
// satırlarını termal yazıcı baytlarına çevirir. Komutlar: başlat (ESC @), kod
// sayfası (ESC t 13 = CP857 Türkçe), kalın (ESC E), çift boy (GS ! 0x11),
// barkod (GS k 73), nesne rasteri (GS v 0), kesme (GS V 66 0). Görüntü dili
// `src/govde/fis/kodlayici` (ESC/POS grafik) ayrıdır.
import { fisOlcusu, karekodYerlestir, resimYerlestir, type FisOlcusu } from '../fis/cizim/fis'
import type { FisCiktiSatiri, FisCiktisi } from '../fis/cizim/fis-sablon'
import type { TekRenkKaynak } from '../fis/cizim/rulo-resim'

const ESC = 0x1b
const GS = 0x1d

/** ESC t n — CP857 (Türkçe) çoğu yazıcıda 13'tür. */
export const KOD_SAYFASI_CP857 = 13

/** `GS v 0` başına en çok satır. */
export const RASTER_PARCA_SATIRI = 255

/** CP857 üst yarısı (0x80–0xFF); tanımsız hücre boş dizedir. */
const CP857_UST =
  'ÇüéâäàåçêëèïîıÄÅ' +
  'ÉæÆôöòûùİÖÜø£ØŞş' +
  'áíóúñÑĞğ¿®¬½¼¡«»' +
  '░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐' +
  '└┴┬├─┼ãÃ╚╔╩╦╠═╬¤' +
  'ºªÊËÈ\u0000ÍÎÏ┘┌█▄¦Ì▀' +
  'ÓßÔÒõÕµ\u0000×ÚÛÙìÿ¯´' +
  '­±\u0000¾¶§÷¸°¨·¹³²■ '

const CP857 = new Map<string, number>()
for (let i = 0; i < 128; i++) {
  const c = CP857_UST[i]
  if (c !== '\u0000') CP857.set(c, 0x80 + i)
}

const ASCII_KARSILIGI: Record<string, string> = {
  ç: 'c', Ç: 'C', ğ: 'g', Ğ: 'G', ı: 'i', İ: 'I', ö: 'o', Ö: 'O', ş: 's', Ş: 'S', ü: 'u', Ü: 'U',
}

/** Türkçe harfleri ASCII karşılığına indirger (barkod verisi ve kod sayfası dışı karakterler için). */
export function aksansiz(s: string): string {
  return [...s].map((c) => ASCII_KARSILIGI[c] ?? c).join('')
}

/**
 * Metni CP857 baytlarına çevirir. Kod sayfasında karşılığı olmayan karakter
 * aksansız ASCII karşılığına, o da yoksa `?`'ye düşer (bozuk karakter basmaktansa).
 */
export function cp857Kodla(s: string): number[] {
  const cikti: number[] = []
  for (const c of s) {
    const k = c.codePointAt(0) as number
    if (k < 0x80) {
      cikti.push(k)
      continue
    }
    const b = CP857.get(c)
    if (b !== undefined) {
      cikti.push(b)
      continue
    }
    const a = ASCII_KARSILIGI[c]
    cikti.push(a ? a.charCodeAt(0) : 0x3f)
  }
  return cikti
}

function barkod(cikti: number[], veri: string): void {
  const bayt = [...aksansiz(veri)].map((c) => c.charCodeAt(0))
  // CODE128 ASCII taşır; 255 baytı aşan ya da basılamayan veri düz metin basılır (numara okunabilsin).
  if (bayt.length === 0 || bayt.length > 255 || bayt.some((b) => b < 32 || b > 126)) {
    cikti.push(...bayt.map((b) => (b > 126 || b < 32 ? 0x3f : b)), 0x0a)
    return
  }
  cikti.push(GS, 0x68, 80) // yükseklik ≈ 10 mm
  cikti.push(GS, 0x77, 2) // modül genişliği
  cikti.push(GS, 0x48, 2) // veriyi barkodun altına yaz
  cikti.push(ESC, 0x61, 1) // ortala
  cikti.push(GS, 0x6b, 73, bayt.length, ...bayt)
  cikti.push(ESC, 0x61, 0) // hizayı sola döndür
  cikti.push(0x0a)
}

/** Resim/karekod satırının nokta ızgarasındaki görüntüsü ve x'i; yoksa null. */
function nesneBul(s: FisCiktiSatiri, o: FisOlcusu): { nesne: TekRenkKaynak; x: number } | null {
  if (s.resim) return resimYerlestir(s.resim, o)
  if (s.karekod) {
    const q = karekodYerlestir(s.metin, s.karekod, o)
    return q ? { nesne: q.nesne, x: q.x } : null
  }
  return null
}

/** Nesne tam genişlikli (W) 1 bit görüntü olarak GS v 0 ile en çok 255 satırlık parçalarla gider. */
function nesneYaz(cikti: number[], n: TekRenkKaynak, x: number, o: FisOlcusu): void {
  const R = o.genislik / 8
  for (let bas = 0; bas < n.yukseklik; bas += RASTER_PARCA_SATIRI) {
    const h = Math.min(RASTER_PARCA_SATIRI, n.yukseklik - bas)
    cikti.push(GS, 0x76, 0x30, 0, R & 0xff, R >> 8, h & 0xff, h >> 8)
    const satir = new Uint8Array(R)
    for (let y = 0; y < h; y++) {
      satir.fill(0)
      for (let i = 0; i < n.genislik; i++) {
        if (n.siyah[(bas + y) * n.genislik + i] && x + i < R * 8) satir[(x + i) >> 3] |= 0x80 >> ((x + i) & 7)
      }
      for (const b of satir) cikti.push(b)
    }
  }
}

/**
 * Çizilmiş satırları ESC/POS metin baytlarına çevirir. `kagitMm`, resim ve
 * karekod satırlarının 203 dpi nokta ızgarasını belirler (çıktı FisCiktisi
 * değilse 80 mm). `kes`: fiş sonunda besleme ve kısmi kesme.
 */
export function escposMetinKodla(satirlar: readonly FisCiktiSatiri[] | FisCiktisi, kes = true): Uint8Array {
  const liste = Array.isArray(satirlar) ? (satirlar as readonly FisCiktiSatiri[]) : (satirlar as FisCiktisi).satirlar
  const kagitMm = Array.isArray(satirlar) ? 80 : (satirlar as FisCiktisi).kagitMm
  const cikti: number[] = [ESC, 0x40, ESC, 0x74, KOD_SAYFASI_CP857]
  let olcu: FisOlcusu | null = null
  for (const s of liste) {
    if (s.resim || s.karekod) {
      olcu ??= fisOlcusu(kagitMm, 203)
      const n = nesneBul(s, olcu)
      if (n) {
        nesneYaz(cikti, n.nesne, n.x, olcu)
        continue
      }
      if (s.resim) continue // okunamayan resim basılmaz
      cikti.push(...cp857Kodla(s.metin), 0x0a)
      continue
    }
    if (s.barkod) {
      barkod(cikti, s.metin)
      continue
    }
    if (s.kalin) cikti.push(ESC, 0x45, 1)
    if (s.buyuk) cikti.push(GS, 0x21, 0x11)
    cikti.push(...cp857Kodla(s.metin), 0x0a)
    if (s.buyuk) cikti.push(GS, 0x21, 0)
    if (s.kalin) cikti.push(ESC, 0x45, 0)
  }
  if (kes) cikti.push(0x0a, 0x0a, 0x0a, 0x0a, GS, 0x56, 66, 0)
  return Uint8Array.from(cikti)
}
