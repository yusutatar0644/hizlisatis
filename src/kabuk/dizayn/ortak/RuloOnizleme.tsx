// Rulo belgenin ve fişin yazıcı görünümü: doğrudan baskıyla AYNI raster (gövdenin `fisRasteri`'si,
// yazıcının dpi'si), 300 px genişlikte, piksel büyütmesiz. Tuval yoksa (test DOM'u) satırlar metin
// olarak görünür.
import { fisRasteri } from '@/govde/fis/cizim/fis'
import type { FisCiktisi } from '@/govde/fis/cizim/fis-sablon'
import { ruloResimleriniHazirla } from '@/govde/fis/cizim/rulo-resim'
import { rasterRgba } from '@/govde/fis/raster'
import { useEffect, useRef, useState } from 'react'
import { dizaynPlatformunuKur, tuvalVarMi } from './platform'

const MONO = 'Consolas, Menlo, monospace'

export function RuloOnizleme({ cikti, dpi }: { cikti: FisCiktisi; dpi: number }) {
  const tuval = useRef<HTMLCanvasElement>(null)
  const [cizilemedi, setCizilemedi] = useState(!tuvalVarMi())
  useEffect(() => {
    if (!tuvalVarMi()) return
    dizaynPlatformunuKur()
    let iptal = false
    void (async () => {
      try {
        await ruloResimleriniHazirla(cikti.satirlar)
        if (iptal) return
        const r = fisRasteri(cikti.satirlar, cikti.kagitMm, dpi)
        const c = tuval.current
        const ctx = c?.getContext('2d')
        if (!c || !ctx) return
        c.width = r.genislik
        c.height = r.yukseklik
        ctx.putImageData(new ImageData(rasterRgba(r), r.genislik, r.yukseklik), 0, 0)
        setCizilemedi(false)
      } catch {
        if (!iptal) setCizilemedi(true)
      }
    })()
    return () => {
      iptal = true
    }
  }, [cikti, dpi])
  return (
    <div data-rulo-onizleme style={{ background: '#fff', padding: 8, boxShadow: '0 2px 8px 0 #00000040', alignSelf: 'center', margin: '0 auto' }}>
      {cizilemedi ? (
        <div style={{ width: 300, fontFamily: MONO, fontSize: 10, color: '#000', whiteSpace: 'pre', overflow: 'hidden' }}>
          {cikti.satirlar.map((s, i) => (
            <div key={i} style={{ fontWeight: s.kalin ? 700 : 400, fontSize: s.buyuk ? 13 : 10, textAlign: s.barkod ? 'center' : 'left' }}>
              {s.metin.length === 0 ? ' ' : s.metin}
            </div>
          ))}
        </div>
      ) : (
        <canvas ref={tuval} style={{ width: 300, imageRendering: 'pixelated', display: 'block' }} />
      )}
    </div>
  )
}
