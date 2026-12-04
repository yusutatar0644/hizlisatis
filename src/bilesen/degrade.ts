// Kasa degradeleri ve Avalonia'nın göreli doğrusal degradesinin CSS karşılığı.
//
// Avalonia `LinearGradientBrush StartPoint="0%,0%" EndPoint="100%,100%"` başlangıç rengini sol üst
// KÖŞEYE, bitiş rengini sağ alt KÖŞEYE koyar; eş renk çizgileri köşegene DİK durur. CSS'in
// `to bottom right` yazımı ise eş renk çizgisini öbür köşegene PARALEL kurar; kare olmayan kutuda
// (150×48'lik düğme) iki çizim farklı açıdadır. Bu yüzden degrade, kutunun ölçüsünden hesaplanan
// açı ve durak konumlarıyla yazılır (`degradeCss`); ölçü bilinmeden (ilk kare) `to bottom right`
// kullanılır.

export interface DegradeTanimi {
  /** Göreli başlangıç noktası (0..1, 0..1). */
  bas: readonly [number, number]
  /** Göreli bitiş noktası (0..1, 0..1). */
  son: readonly [number, number]
  /** Duraklar: [konum 0..1, renk]. */
  duraklar: readonly (readonly [number, string])[]
}

const kose = (r0: string, r1: string): DegradeTanimi => ({ bas: [0, 0], son: [1, 1], duraklar: [[0, r0], [1, r1]] })

/** KasaRenkleri.axaml degradeleri (ad → tanım). */
export const KASA_DEGRADELERI = {
  bant: kose('#0F172A', '#1E293B'),
  cekmece: { bas: [0.33, 0], son: [0.67, 1], duraklar: [[0, '#0F172A'], [1, '#1E293B']] },
  yesil: kose('#10B981', '#059669'),
  amber: kose('#F59E0B', '#D97706'),
  mavi: kose('#3B82F6', '#6366F1'),
  maviKoyu: kose('#2563EB', '#6366F1'),
  mor: kose('#8B5CF6', '#6D28D9'),
  kirmizi: kose('#F43F5E', '#DC2626'),
} as const satisfies Record<string, DegradeTanimi>

export type KasaDegradesi = keyof typeof KASA_DEGRADELERI

const yuvarla = (x: number, hane = 4) => Math.round(x * 10 ** hane) / 10 ** hane

/**
 * Avalonia'nın göreli degradesini verilen kutu ölçüsünde CSS `linear-gradient` metnine çevirir.
 * Açı, başlangıçtan bitişe giden mutlak vektörün yönüdür; duraklar CSS degrade çizgisinin
 * uzunluğuna göre yeniden konumlanır (CSS çizgisi kutu merkezinden geçer ve köşelere kadar uzar).
 */
export function degradeCss(t: DegradeTanimi, genislik: number, yukseklik: number): string {
  const w = Math.max(genislik, 0)
  const h = Math.max(yukseklik, 0)
  if (w === 0 || h === 0) return degradeVarsayilanCss(t)
  const x0 = t.bas[0] * w
  const y0 = t.bas[1] * h
  const x1 = t.son[0] * w
  const y1 = t.son[1] * h
  const dx = x1 - x0
  const dy = y1 - y0
  const uzunluk = Math.hypot(dx, dy)
  if (uzunluk === 0) return degradeVarsayilanCss(t)
  // CSS açısı: 0deg yukarı, saat yönünde. Yön vektörü (sin a, -cos a).
  const aci = (Math.atan2(dx, -dy) * 180) / Math.PI
  const ux = dx / uzunluk
  const uy = dy / uzunluk
  // CSS degrade çizgisinin uzunluğu: |w·sin a| + |h·cos a|.
  const cssUzunluk = Math.abs(w * ux) + Math.abs(h * uy)
  // Avalonia başlangıç noktasının, merkezden geçen CSS çizgisi üzerindeki konumu.
  const merkezX = w / 2
  const merkezY = h / 2
  const izdusum = (x: number, y: number) => ((x - merkezX) * ux + (y - merkezY) * uy) / cssUzunluk + 0.5
  const p0 = izdusum(x0, y0)
  const p1 = izdusum(x1, y1)
  const duraklar = t.duraklar
    .map(([o, renk]) => `${renk} ${yuvarla((p0 + (p1 - p0) * o) * 100, 3)}%`)
    .join(', ')
  return `linear-gradient(${yuvarla(((aci % 360) + 360) % 360, 3)}deg, ${duraklar})`
}

/** Ölçü bilinmeden kullanılan yaklaşık yazım. */
export function degradeVarsayilanCss(t: DegradeTanimi): string {
  const duraklar = t.duraklar.map(([o, renk]) => `${renk} ${yuvarla(o * 100, 3)}%`).join(', ')
  return `linear-gradient(to bottom right, ${duraklar})`
}
