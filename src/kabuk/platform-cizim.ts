// Gövdenin platform kancaları (Y3): gövde DOM bilmez; tuval, rulo resim çözücüsü
// ve PDF resim çeviricisi tarayıcı uygulamalarıyla açılışta BİR KEZ buradan
// tanıtılır (kök `Uygulama.tsx`). Kaynak: mobil POS `yazici/cizim/cizim.ts`
// `tarayiciTuvali`, `yazici/cizim/rulo-resim.ts` `tarayiciRuloResimCozucu`,
// `pdf/cizici.ts` `tarayiciResimCevirici`.
import { tuvalUreticisiAyarla, type Tuval2D, type TuvalUretici } from '@/govde/fis/cizim/cizim'
import { dataUriBaytlari, ruloResimCozucusuAyarla, type RuloResimCozucu } from '@/govde/fis/cizim/rulo-resim'
import { pdfResimCeviricisiAyarla, type ResimCevirici } from '@/govde/pdf/cizici'

type Tuval2B = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

function tuvalAc(w: number, h: number): OffscreenCanvas | HTMLCanvasElement {
  return typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h })
}

/** Tarayıcı tuvali (OffscreenCanvas, yoksa canvas). */
export const tarayiciTuvali: TuvalUretici = (w, h) => {
  const ctx = tuvalAc(w, h).getContext('2d') as Tuval2B | null
  if (!ctx) throw new Error('Tuval açılamadı.')
  return {
    ctx: ctx as unknown as Tuval2D,
    goruntu: () => ctx.getImageData(0, 0, w, h),
  }
}

/** Data URI → ön çarpımsız RGBA görüntü (doğal boyutunda); okunamazsa null. */
export const tarayiciRuloResimCozucu: RuloResimCozucu = async (veri) => {
  try {
    const { tur, baytlar } = dataUriBaytlari(veri)
    const bitmap = await createImageBitmap(new Blob([baytlar as BlobPart], { type: tur }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
    try {
      const w = bitmap.width
      const h = bitmap.height
      if (w < 1 || h < 1) return null
      const ctx = tuvalAc(w, h).getContext('2d') as Tuval2B | null
      if (!ctx) return null
      ctx.drawImage(bitmap, 0, 0)
      return ctx.getImageData(0, 0, w, h)
    } finally {
      bitmap.close()
    }
  } catch {
    return null
  }
}

/** PNG/JPEG dışındaki resmi (WebP vb.) PNG'ye çevirir; açılamayan resim null. */
export const tarayiciResimCevirici: ResimCevirici = async (veri) => {
  if (typeof document === 'undefined') return null
  try {
    const img = new Image()
    img.src = veri
    await img.decode()
    const tuval = document.createElement('canvas')
    tuval.width = img.naturalWidth
    tuval.height = img.naturalHeight
    const c = tuval.getContext('2d')
    if (!c) return null
    c.drawImage(img, 0, 0)
    const blob = await new Promise<Blob | null>((coz) => tuval.toBlob(coz, 'image/png'))
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null
  } catch {
    return null
  }
}

/** Üç platform kancasını gövdeye tanıtır (açılışta bir kez). */
export function platformCizimiKaydet(): void {
  tuvalUreticisiAyarla(tarayiciTuvali)
  ruloResimCozucusuAyarla(tarayiciRuloResimCozucu)
  pdfResimCeviricisiAyarla(tarayiciResimCevirici)
}
