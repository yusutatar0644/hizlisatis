import type { MetinOlcer, Tuval, Tuval2D, TuvalUretici } from './cizim/cizim'

/**
 * Testin tuval ve ölçer yedekleri (node ortamında canvas yoktur). Ölçer her
 * karakteri 0.5 em sayar; tuval dolguları gerçekten boyar, metni ise her
 * karakter için taban çizgisinin üstünde 0.5 em × 0.7 em bir blok olarak boyar
 * — yerleşim ve kodlama zinciri gerçek pikselle sınanır. Dönüşüm (`transform`)
 * 90°'nin katlarıdır: dikdörtgen dikdörtgene gider, köşeleri dönüştürülür.
 */
export function fontPx(font: string): number {
  const m = /([\d.]+)px/.exec(font)
  return m ? Number(m[1]) : 10
}

export const sahteOlcer: MetinOlcer = (metin, font) => metin.length * fontPx(font) * 0.5

export const sahteTuval: TuvalUretici = (w, h) => {
  const data = new Uint8ClampedArray(w * h * 4)
  const kelime = new Uint32Array(data.buffer)
  type Alan = { x: number; y: number; w: number; h: number }
  type Matris = [number, number, number, number, number, number]
  let kirp: Alan | null = null
  let m: Matris = [1, 0, 0, 1, 0, 0]
  const yigin: { kirp: Alan | null; m: Matris }[] = []
  /** Yerel dikdörtgenin tuvaldeki karşılığı (dönüşüm 90°'nin katı). */
  const donustur = (a: Alan): Alan => {
    const [ma, mb, mc, md, me, mf] = m
    const x1 = ma * a.x + mc * a.y + me
    const y1 = mb * a.x + md * a.y + mf
    const x2 = ma * (a.x + a.w) + mc * (a.y + a.h) + me
    const y2 = mb * (a.x + a.w) + md * (a.y + a.h) + mf
    return { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) }
  }
  const boya = (lx: number, ly: number, lw: number, lh: number, renk: number) => {
    const { x, y, w: gw, h: gh } = donustur({ x: lx, y: ly, w: lw, h: lh })
    const x0 = Math.max(0, Math.round(x), kirp ? Math.round(kirp.x) : 0)
    const y0 = Math.max(0, Math.round(y), kirp ? Math.round(kirp.y) : 0)
    const x1 = Math.min(w, Math.round(x + gw), kirp ? Math.round(kirp.x + kirp.w) : w)
    const y1 = Math.min(h, Math.round(y + gh), kirp ? Math.round(kirp.y + kirp.h) : h)
    // RGBA küçük uçlu 32 bit kelime: satır satır tek dolgu (büyük fiş rasterinde hızlı).
    const v = (0xff000000 | (renk << 16) | (renk << 8) | renk) >>> 0
    for (let yy = y0; yy < y1; yy++) kelime.fill(v, yy * w + x0, yy * w + x1)
  }
  let bekleyenKirp: Alan | null = null
  const ctx: Tuval2D & { renk: number } = {
    renk: 0,
    get fillStyle() {
      return this.renk === 0 ? '#000' : '#fff'
    },
    set fillStyle(v: unknown) {
      this.renk = v === '#000' ? 0 : 255
    },
    font: '10px sans',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    imageSmoothingEnabled: false,
    fillRect(x, y, gw, gh) {
      boya(x, y, gw, gh, this.renk)
    },
    fillText(metin, x, y) {
      const px = fontPx(this.font)
      const gw = metin.length * px * 0.5
      const bas = this.textAlign === 'center' ? x - gw / 2 : this.textAlign === 'right' ? x - gw : x
      boya(bas, y - px * 0.7, gw, px * 0.7, this.renk)
    },
    measureText(metin) {
      return { width: sahteOlcer(metin, this.font) }
    },
    save() {
      yigin.push({ kirp, m })
    },
    restore() {
      const s = yigin.pop()
      kirp = s?.kirp ?? null
      m = s?.m ?? [1, 0, 0, 1, 0, 0]
    },
    beginPath() {
      bekleyenKirp = null
    },
    rect(x, y, rw, rh) {
      bekleyenKirp = donustur({ x, y, w: rw, h: rh })
    },
    clip() {
      // Gerçek tuval gibi: yeni kırpma var olanla kesişir.
      const y = bekleyenKirp
      if (!y || !kirp) {
        kirp = y
        return
      }
      const x0 = Math.max(kirp.x, y.x)
      const y0 = Math.max(kirp.y, y.y)
      kirp = { x: x0, y: y0, w: Math.max(0, Math.min(kirp.x + kirp.w, y.x + y.w) - x0), h: Math.max(0, Math.min(kirp.y + kirp.h, y.y + y.h) - y0) }
    },
    transform(a, b, c, d, e, f) {
      const [ma, mb, mc, md, me, mf] = m
      m = [ma * a + mc * b, mb * a + md * b, ma * c + mc * d, mb * c + md * d, ma * e + mc * f + me, mb * e + md * f + mf]
    },
  }
  const t: Tuval = { ctx, goruntu: () => ({ width: w, height: h, data }) }
  return t
}
