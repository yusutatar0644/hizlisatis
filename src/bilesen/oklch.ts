// OKLCH → sRGB çevrimi — Hızlı Satış'ın Uygulama/Tema/Oklch.cs dosyasının birebir karşılığı.
//
// Neden tarayıcının kendi `oklch()` yazımı kullanılmıyor: Hızlı Satış gamut dışı bileşeni KANAL
// BAZINDA kırpar; tarayıcı gamut eşlemesi yapabilir ve aynı palet iki programda farklı ton verir.
// Vurgu belirteçleri bu yüzden burada, aynı matris ve aynı yuvarlamayla hex'e çevrilir.

export interface OklchRengi {
  /** Açıklık, 0..1 */
  L: number
  /** Doygunluk, ≥ 0 */
  C: number
  /** Ton, derece */
  H: number
}

/** `oklch(0.55 0.22 295)` yazımını çözer; alfa desteklenmez (Hızlı Satış'taki gibi hata verir). */
export function oklchCoz(ham: string): OklchRengi {
  const m = ham.trim()
  if (!m.toLowerCase().startsWith('oklch(') || !m.endsWith(')')) {
    throw new Error(`oklch yazımı beklendi: '${ham}'`)
  }
  const ic = m.slice(6, -1).trim()
  if (ic.includes('/')) throw new Error(`alfa kanalı desteklenmiyor: '${ham}'`)
  const p = ic.split(/[ \t]+/).filter(Boolean)
  if (p.length !== 3) throw new Error(`üç bileşen beklendi: '${ham}'`)
  const say = (s: string) => Number.parseFloat(s.replace(/%$/, '')) * (s.endsWith('%') ? 0.01 : 1)
  return { L: say(p[0]!), C: say(p[1]!), H: say(p[2]!) }
}

/** Doğrusal ışıktan sRGB baytına: gama eğrisi, sıfırdan uzağa yuvarlama, kırpma. */
function kanal(dogrusal: number): number {
  const v = dogrusal <= 0.0031308 ? 12.92 * dogrusal : 1.055 * Math.pow(dogrusal, 1 / 2.4) - 0.055
  const x = v * 255
  // Math.Round(…, AwayFromZero) karşılığı.
  const b = Math.sign(x) * Math.round(Math.abs(x))
  return Math.min(255, Math.max(0, b))
}

/** OKLCH → 0..255 sRGB üçlüsü. */
export function oklchRgb(r: OklchRengi): [number, number, number] {
  const aci = (r.H * Math.PI) / 180
  const a = r.C * Math.cos(aci)
  const b = r.C * Math.sin(aci)
  const lC = r.L + 0.3963377774 * a + 0.2158037573 * b
  const mC = r.L - 0.1055613458 * a - 0.0638541728 * b
  const sC = r.L - 0.0894841775 * a - 1.291485548 * b
  const l = lC * lC * lC
  const m = mC * mC * mC
  const s = sC * sC * sC
  return [
    kanal(+4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    kanal(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    kanal(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ]
}

/** OKLCH → "#RRGGBB". */
export function oklchHex(r: OklchRengi | string): string {
  const renk = typeof r === 'string' ? oklchCoz(r) : r
  return '#' + oklchRgb(renk).map(k => k.toString(16).toUpperCase().padStart(2, '0')).join('')
}

/** Açıklığı kaydırır (0..1'e kırpılır) — vurgunun üzerine gelme/basılı tonları. */
export function aciklik(r: OklchRengi, fark: number): OklchRengi {
  return { ...r, L: Math.min(1, Math.max(0, r.L + fark)) }
}
