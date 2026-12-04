// Tasarımcıların platform bağları: gövde DOM bilmez (Y3); fiş/rulo rasteri tuval, rulo resim satırı
// resim çözücü, PDF çizici WebP gibi resimler için PNG çevirici ister. Kabuk bunları tarayıcının
// tuvaliyle tanıtır. `dizaynPlatformunuKur` tekrar güvenlidir; pencereler açılışta çağırır. Uygulama
// açılışında (kabuk girişi) da bir kez çağrılması gerekir: satış ekranının rulo baskısı ve PDF
// çıktısı tasarımcı açılmadan da bu bağlara dayanır.
import { tuvalUreticisiAyarla } from '@/govde/fis/cizim/cizim'
import { ruloResimCozucusuAyarla } from '@/govde/fis/cizim/rulo-resim'
import { pdfResimCeviricisiAyarla } from '@/govde/pdf/cizici'

let kuruldu = false

/** Tarayıcıda 2B tuval açılabiliyor mu (testin DOM'unda açılamaz). */
export function tuvalVarMi(): boolean {
  if (typeof document === 'undefined') return false
  try {
    return document.createElement('canvas').getContext('2d') !== null
  } catch {
    return false
  }
}

/** Data URI'yi resim öğesine çözer; açılamazsa null. */
export async function resimAc(veri: string): Promise<HTMLImageElement | null> {
  const img = new Image()
  img.src = veri
  try {
    await img.decode()
  } catch {
    return null
  }
  return img.naturalWidth > 0 && img.naturalHeight > 0 ? img : null
}

function tuval(w: number, h: number): { tuval: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const c = document.createElement('canvas')
  c.width = Math.max(1, w)
  c.height = Math.max(1, h)
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Tuval açılamadı.')
  return { tuval: c, ctx }
}

/** Üç platform bağını tanıtır (bir kez). Tuvalsiz ortamda hiçbir şey yapmaz. */
export function dizaynPlatformunuKur(): void {
  if (kuruldu || !tuvalVarMi()) return
  kuruldu = true
  tuvalUreticisiAyarla((w, h) => {
    const { ctx } = tuval(w, h)
    return { ctx, goruntu: () => ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height) }
  })
  ruloResimCozucusuAyarla(async (veri) => {
    const img = await resimAc(veri)
    if (!img) return null
    const { ctx } = tuval(img.naturalWidth, img.naturalHeight)
    ctx.drawImage(img, 0, 0)
    return ctx.getImageData(0, 0, img.naturalWidth, img.naturalHeight)
  })
  pdfResimCeviricisiAyarla(async (veri) => {
    const img = await resimAc(veri)
    if (!img) return null
    const { tuval: c, ctx } = tuval(img.naturalWidth, img.naturalHeight)
    ctx.drawImage(img, 0, 0)
    const blob = await new Promise<Blob | null>((coz) => c.toBlob(coz, 'image/png'))
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null
  })
}
