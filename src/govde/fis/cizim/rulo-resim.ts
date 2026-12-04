import type { GoruntuVerisi } from '../raster'
import { ruloResimBicimiGecerli, type FisCiktiSatiri, type FisHizalama } from './fis-sablon'

/**
 * RULO RESMİ — rulo belgenin `Resim` satırının yazıcı noktasına oturan 1 bit
 * kaynağı. Referans kurulu kasadır (hizlisatis Uygulama/Fis/RuloResmi.cs);
 * kural etiket kılavuzunun "Rulo belge (fiş satır modeli)" → "Ortak çizim
 * kuralı" → "Resim satırı" maddesidir. Dört istemci aynı tam sayı hesabını
 * yapar:
 *
 *   1 bit kaynak    : resim çözülür (RGBA, ön çarpımsız), her piksel beyaz zemine
 *                     düzleştirilir v = (c·a + 255·(255 − a) + 127) div 255, parlaklık
 *                     l = (299R + 587G + 114B) div 1000, l < 128 siyah. Eşik ÖLÇEKLEMEDEN
 *                     ÖNCE, kaynak çözünürlüğünde uygulanır.
 *   sığdırma        : w·kutuBoy ≤ h·kutuEn ise boy = kutuBoy, en = en büyük(1, w·kutuBoy div h);
 *                     değilse en = kutuEn, boy = en büyük(1, h·kutuEn div w).
 *   en yakın komşu  : hedef (x, y) kaynağın ((2x+1)·w div (2·en), (2y+1)·h div (2·boy)) pikselidir.
 *   yatay hiza      : Sol → 0, Orta → (W − en) div 2, Sag → W − en.
 *
 * Resmin çözülmesi eşzamansızdır; yerleşim (cizim/fis.ts) ise
 * eşzamanlıdır. Bu yüzden rulo çıktısının resimleri yerleşimden ÖNCE
 * `ruloResimleriniHazirla` ile çözülüp önbelleğe alınır (rulo-baski.ts ve
 * tasarımcı önizlemesi bunu yapar). Hazırlanmamış ya da okunamayan resim
 * çizimde 0 boyludur; baskı sürer (logo yuvası baskıyı durdurmaz).
 *
 * Platformlar arası çözücü farkı (renk yönetimi, JPEG, yarı saydamlık) birkaç
 * noktayı değiştirebilir; yerleşim (en, boy, x) her zaman birebirdir, bitler
 * yalnız opak siyah-beyaz PNG için birebir sayılır.
 */

/** 1 bit görüntü parçası: `siyah[y · genislik + x] = 1` siyah. */
export interface TekRenkKaynak {
  genislik: number
  yukseklik: number
  siyah: Uint8Array
}

/**
 * Paketlenmiş bitler: her satır en div 8 yukarı bayt, en anlamlı bit soldaki
 * nokta, 1 = siyah, dolgu bitleri 0 (ortak örneklerin `bitSha256`'sının kaynağı).
 */
export function tekRenkPaketi(k: TekRenkKaynak): Uint8Array {
  const r = (k.genislik + 7) >> 3
  const b = new Uint8Array(r * k.yukseklik)
  for (let y = 0; y < k.yukseklik; y++) {
    for (let x = 0; x < k.genislik; x++) if (k.siyah[y * k.genislik + x]) b[y * r + (x >> 3)] |= 0x80 >> (x & 7)
  }
  return b
}

/** Beyaz zemine düzleştirme (tam sayı, yarım yukarı). */
export function duzlestir(c: number, a: number): number {
  return Math.floor((c * a + 255 * (255 - a) + 127) / 255)
}

/** Ön çarpımsız RGBA görüntünün 1 bit kaynağı (kaynak çözünürlüğünde, eşiklenmiş). */
export function goruntuKaynagi(g: GoruntuVerisi): TekRenkKaynak {
  const n = g.width * g.height
  const siyah = new Uint8Array(n)
  const d = g.data
  for (let i = 0; i < n; i++) {
    const a = d[i * 4 + 3]
    const l = Math.floor((299 * duzlestir(d[i * 4], a) + 587 * duzlestir(d[i * 4 + 1], a) + 114 * duzlestir(d[i * 4 + 2], a)) / 1000)
    if (l < 128) siyah[i] = 1
  }
  return { genislik: g.width, yukseklik: g.height, siyah }
}

/** Çizim ölçüsü: resim (w×h) kutuya oran korunarak sığar; geçersiz ölçüde [0, 0]. */
export function resimSigdir(w: number, h: number, kutuEn: number, kutuBoy: number): [number, number] {
  if (w <= 0 || h <= 0 || kutuEn <= 0 || kutuBoy <= 0) return [0, 0]
  return w * kutuBoy <= h * kutuEn ? [Math.max(1, Math.floor((w * kutuBoy) / h)), kutuBoy] : [kutuEn, Math.max(1, Math.floor((h * kutuEn) / w))]
}

/** Hizaya göre yatay başlangıç (nokta). */
export function hizaX(hiza: FisHizalama, genislik: number, en: number): number {
  if (hiza === 'Orta') return Math.max(0, Math.floor((genislik - en) / 2))
  if (hiza === 'Sag') return Math.max(0, genislik - en)
  return 0
}

/** Kaynağın en yakın komşu ölçeklemesi (bkz. dosya başı). */
export function kaynakOlcekle(k: TekRenkKaynak, en: number, boy: number): TekRenkKaynak {
  const siyah = new Uint8Array(en * boy)
  for (let y = 0; y < boy; y++) {
    const sy = Math.floor(((2 * y + 1) * k.yukseklik) / (2 * boy))
    for (let x = 0; x < en; x++) {
      const sx = Math.floor(((2 * x + 1) * k.genislik) / (2 * en))
      siyah[y * en + x] = k.siyah[sy * k.genislik + sx]
    }
  }
  return { genislik: en, yukseklik: boy, siyah }
}

/* ---------- Çözücü ve önbellek ---------- */

/** Data URI → ön çarpımsız RGBA görüntü (doğal boyutunda); okunamazsa null. Testte sahtesi verilir. */
export type RuloResimCozucu = (veri: string) => Promise<GoruntuVerisi | null>

/**
 * Platform çözücüsü. Resmi çözmek tuval ister (ImageBitmap); gövde DOM
 * bilmediği için (Y3) kabuk açılışta tarayıcı çözücüsünü
 * `ruloResimCozucusuAyarla` ile tanıtır. Tanıtılmamışsa çözücü hata verir;
 * `ruloResimVerileriniHazirla` bunu okunamayan resim sayar (baskı sürer).
 */
let platformCozucu: RuloResimCozucu | null = null

/** Kabuğun çözücüsünü tanıtır (null: kaldırır). */
export function ruloResimCozucusuAyarla(c: RuloResimCozucu | null): void {
  platformCozucu = c
}

export const platformRuloResimCozucu: RuloResimCozucu = async (veri) => {
  if (!platformCozucu) throw new Error('Rulo resim çözücüsü tanıtılmadı (kabuk açılışta ruloResimCozucusuAyarla çağırır).')
  return platformCozucu(veri)
}

/** Geçerli data URI'nin baytları ve türü (kabuk çözücüsü Blob kurarken kullanır). */
export function dataUriBaytlari(veri: string): { tur: string; baytlar: Uint8Array } {
  const virgul = veri.indexOf(',')
  const tur = veri.slice(5, veri.indexOf(';'))
  const ikili = atob(veri.slice(virgul + 1))
  const baytlar = new Uint8Array(ikili.length)
  for (let i = 0; i < ikili.length; i++) baytlar[i] = ikili.charCodeAt(i)
  return { tur, baytlar }
}

const ONBELLEK_BOYU = 16
const onbellek = new Map<string, TekRenkKaynak | null>()

/**
 * Hazırlanmış resmin 1 bit kaynağı: çözülmüşse kaynak, okunamadıysa null,
 * hiç hazırlanmamışsa undefined (yerleşim ikisini de 0 boylu sayar).
 */
export function ruloResimKaynagi(veri: string): TekRenkKaynak | null | undefined {
  return onbellek.get(veri)
}

/**
 * Resim verilerini (data URI) çözer ve önbelleğe alır (yerleşimden önce).
 * Biçimi geçersiz ya da çözülemeyen resim null kaydedilir; bu fonksiyon hata
 * vermez. Önbellekteki veri yeniden çözülmez.
 */
export async function ruloResimVerileriniHazirla(veriler: Iterable<string>, cozucu: RuloResimCozucu = platformRuloResimCozucu): Promise<void> {
  for (const veri of veriler) {
    if (!veri || onbellek.has(veri)) continue
    let k: TekRenkKaynak | null = null
    if (ruloResimBicimiGecerli(veri)) {
      try {
        const g = await cozucu(veri)
        k = g && g.width > 0 && g.height > 0 ? goruntuKaynagi(g) : null
      } catch {
        k = null
      }
    }
    if (onbellek.size >= ONBELLEK_BOYU) onbellek.delete(onbellek.keys().next().value as string)
    onbellek.set(veri, k)
  }
}

/** Çizilmiş satırların resimlerini hazırlar (rulo baskı yolu; bkz. `ruloResimVerileriniHazirla`). */
export function ruloResimleriniHazirla(satirlar: readonly FisCiktiSatiri[], cozucu?: RuloResimCozucu): Promise<void> {
  return ruloResimVerileriniHazirla(
    satirlar.flatMap((s) => (s.resim?.veri ? [s.resim.veri] : [])),
    cozucu,
  )
}

/** Önbelleği boşaltır (testler). */
export function ruloResimOnbeleginiBosalt(): void {
  onbellek.clear()
}
