import { goruntudenRaster, type GoruntuVerisi, type Raster } from '../raster'

/**
 * ÇİZİM LİSTESİ — yerleşim hesabı ile tuvale boyamayı ayırır.
 *
 * Yerleşim (etiket/fiş/test sayfası) saf fonksiyonlarla NOKTA cinsinden bu
 * listeyi üretir ve testte tuval olmadan sınanır; tuval yalnız listeyi boyar.
 * Siyah/beyaz kararı listededir: termal kafa tek renktir, tasarımın rengi
 * yalnız "mürekkep var mı" sorusuna indirgenir (bkz. olcu.ts koyuMu).
 */
export type Hiza = 'sol' | 'orta' | 'sag'

export interface Kutu {
  x: number
  y: number
  w: number
  h: number
}

export type CizimOgesi =
  | ({ tur: 'dolgu'; siyah: boolean } & Kutu)
  | {
      tur: 'metin'
      metin: string
      /** Hizaya göre çapa noktası: sol kenar, orta ya da sağ kenar. */
      x: number
      /** Taban çizgisi (alphabetic baseline). */
      y: number
      font: string
      hiza: Hiza
      siyah: boolean
      kirp?: Kutu
    }
  /**
   * Hazır 1 bit maske (resim öğesi, cizim/resim.ts): `bitler[y * w + x] = 1`
   * noktası siyah boyanır, 0 olan nokta altındakine dokunmaz.
   */
  | ({ tur: 'maske'; bitler: Uint8Array } & Kutu)
  /**
   * Döndürülmüş öğe (etiket kılavuzu "Öğe döndürme"): kutu, tuvalde kaplanan
   * alandır; `ogeler` yerel koordinattadır (sol üst 0,0; 90/270'te ölçü h × w)
   * ve saat yönünde `aci` derece döndürülerek kutuya oturur. Dönüş tam sayılı
   * matristir: nokta ızgarası bozulmaz (barkod modülü tam nokta kalır).
   */
  | ({ tur: 'grup'; aci: 90 | 180 | 270; ogeler: CizimOgesi[] } & Kutu)

export interface Cizim {
  genislik: number
  yukseklik: number
  ogeler: CizimOgesi[]
}

/** Metnin verilen fontta nokta genişliği. */
export type MetinOlcer = (metin: string, font: string) => number

/** Tuvalin bu katmanın kullandığı alt kümesi (CanvasRenderingContext2D uyumlu). */
export interface Tuval2D {
  fillStyle: unknown
  font: string
  textAlign: CanvasTextAlign
  textBaseline: CanvasTextBaseline
  imageSmoothingEnabled: boolean
  fillRect(x: number, y: number, w: number, h: number): void
  fillText(metin: string, x: number, y: number): void
  measureText(metin: string): { width: number }
  save(): void
  restore(): void
  beginPath(): void
  rect(x: number, y: number, w: number, h: number): void
  clip(): void
  /** Geçerli dönüşümü çarpar: x' = a·x + c·y + e, y' = b·x + d·y + f. */
  transform(a: number, b: number, c: number, d: number, e: number, f: number): void
}

export interface Tuval {
  ctx: Tuval2D
  goruntu(): GoruntuVerisi
}

export type TuvalUretici = (genislik: number, yukseklik: number) => Tuval

/**
 * Platform tuvali. Gövde DOM bilmez (Y3): kabuk açılışta tarayıcı tuvalini
 * (OffscreenCanvas ya da canvas) `tuvalUreticisiAyarla` ile tanıtır. Testler
 * sahte tuval verir (test-araclari.ts). Tanıtılmamışsa açık hata verir.
 */
let platformUretici: TuvalUretici | null = null

let olcumTuvali: Tuval | null = null

/** Kabuğun tuval üreticisini tanıtır (null: kaldırır). */
export function tuvalUreticisiAyarla(u: TuvalUretici | null): void {
  platformUretici = u
  olcumTuvali = null
}

export const platformTuvali: TuvalUretici = (w, h) => {
  if (!platformUretici) throw new Error('Tuval tanıtılmadı (kabuk açılışta tuvalUreticisiAyarla çağırır).')
  return platformUretici(w, h)
}

/** Platform tuvaliyle metin ölçer (yerleşim için tek ölçüm kaynağı). */
export const platformOlcer: MetinOlcer = (metin, font) => {
  olcumTuvali ??= platformTuvali(8, 8)
  olcumTuvali.ctx.font = font
  return olcumTuvali.ctx.measureText(metin).width
}

/** Listeyi tuvale boyar: önce beyaz zemin, sonra sırayla öğeler. */
export function cizimiUygula(ctx: Tuval2D, c: Cizim): void {
  ctx.imageSmoothingEnabled = false
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, c.genislik, c.yukseklik)
  ctx.textBaseline = 'alphabetic'
  ogeleriBoya(ctx, c.ogeler)
}

function ogeleriBoya(ctx: Tuval2D, ogeler: readonly CizimOgesi[]): void {
  for (const o of ogeler) {
    if (o.tur === 'grup') {
      ctx.save()
      ctx.beginPath()
      ctx.rect(o.x, o.y, o.w, o.h)
      ctx.clip()
      // Yerel (0,0) köşesi: 90'da kutunun sağ üstü, 180'de sağ altı, 270'te sol altı.
      if (o.aci === 90) ctx.transform(0, 1, -1, 0, o.x + o.w, o.y)
      else if (o.aci === 180) ctx.transform(-1, 0, 0, -1, o.x + o.w, o.y + o.h)
      else ctx.transform(0, -1, 1, 0, o.x, o.y + o.h)
      ogeleriBoya(ctx, o.ogeler)
      ctx.restore()
      continue
    }
    if (o.tur === 'maske') {
      maskeyiBoya(ctx, o)
      continue
    }
    ctx.fillStyle = o.siyah ? '#000' : '#fff'
    if (o.tur === 'dolgu') {
      ctx.fillRect(o.x, o.y, o.w, o.h)
      continue
    }
    ctx.save()
    if (o.kirp) {
      ctx.beginPath()
      ctx.rect(o.kirp.x, o.kirp.y, o.kirp.w, o.kirp.h)
      ctx.clip()
    }
    ctx.font = o.font
    ctx.textAlign = o.hiza === 'orta' ? 'center' : o.hiza === 'sag' ? 'right' : 'left'
    ctx.fillText(o.metin, o.x, o.y)
    ctx.restore()
  }
}

/** Maskenin siyah noktalarını satır satır ardışık parçalar hâlinde boyar. */
function maskeyiBoya(ctx: Tuval2D, m: { x: number; y: number; w: number; h: number; bitler: Uint8Array }): void {
  ctx.fillStyle = '#000'
  for (let y = 0; y < m.h; y++) {
    const satir = y * m.w
    let x = 0
    while (x < m.w) {
      if (!m.bitler[satir + x]) {
        x++
        continue
      }
      const bas = x
      while (x < m.w && m.bitler[satir + x]) x++
      ctx.fillRect(m.x + bas, m.y + y, x - bas, 1)
    }
  }
}

/** Çizim listesini 1 bit görüntüye çevirir. */
export function cizimiRasterla(c: Cizim, uretici: TuvalUretici = platformTuvali): Raster {
  const t = uretici(c.genislik, c.yukseklik)
  cizimiUygula(t.ctx, c)
  return goruntudenRaster(t.goruntu())
}
