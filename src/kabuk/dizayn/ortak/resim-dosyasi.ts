// Şablona gömülü resim (logo, kaşe, imza): dosya seçtirilir, en çok 1000 px'e küçültülür, PNG ya da
// beyaz zemine düzleştirilmiş JPEG data URI'ye kodlanır (gövdenin `kodlamaSec` kuralı). Resim
// şablonun İÇİNDEDİR; hiçbir adrese gitmez, adresle de okunmaz (Y10).
import {
  kodlamaSec,
  kucultmeOlcusu,
  RESIM_JPEG_KALITESI,
  RESIM_OKUNAMADI_MESAJI,
  ResimHatasi,
  resimVerisiGecerliMi,
  type KodlanmisResim,
} from '@/govde/ortak/sablon-resim'
import { resimAc } from './platform'

/** Dosya seçicisini açar; vazgeçilirse null. */
export function resimDosyasiSec(): Promise<File | null> {
  return new Promise((coz) => {
    const g = document.createElement('input')
    g.type = 'file'
    g.accept = '.png,.jpg,.jpeg,.bmp,.gif,.webp,image/png,image/jpeg,image/bmp,image/gif,image/webp'
    g.addEventListener('change', () => coz(g.files?.[0] ?? null), { once: true })
    g.addEventListener('cancel', () => coz(null), { once: true })
    g.click()
  })
}

function dataUri(b: Blob): Promise<string> {
  return new Promise((coz, red) => {
    const r = new FileReader()
    r.onload = () => coz(String(r.result))
    r.onerror = () => red(new ResimHatasi(RESIM_OKUNAMADI_MESAJI))
    r.readAsDataURL(b)
  })
}

/** Dosyayı şablon resmine kodlar; `digerToplam` şablonun öteki resimlerinin uzunluğu. */
export async function resimKodla(dosya: Blob, digerToplam: number): Promise<KodlanmisResim> {
  const img = await resimAc(await dataUri(dosya))
  if (!img) throw new ResimHatasi(RESIM_OKUNAMADI_MESAJI)
  const { w, h } = kucultmeOlcusu(img.naturalWidth, img.naturalHeight)
  const tuval = (beyaz: boolean): HTMLCanvasElement => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')
    if (!ctx) throw new ResimHatasi(RESIM_OKUNAMADI_MESAJI)
    if (beyaz) {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, w, h)
    }
    ctx.drawImage(img, 0, 0, w, h)
    return c
  }
  const png = tuval(false).toDataURL('image/png')
  const veri = kodlamaSec(png, () => tuval(true).toDataURL('image/jpeg', RESIM_JPEG_KALITESI), digerToplam)
  if (!resimVerisiGecerliMi(veri)) throw new ResimHatasi(RESIM_OKUNAMADI_MESAJI)
  return { veri, genislikPx: w, yukseklikPx: h }
}
