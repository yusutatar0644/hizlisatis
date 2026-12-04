// Sayıları kesin taşıyan JSON: okurken her sayı kaynak metniyle tutulur,
// yazarken `Para` değeri JSON sayısı olarak aynen yazılır. Para `number`'a
// inmez (G5).
import { Para } from '@/govde/ortak/para'

/** JSON'daki sayının kaynak metni. */
export class JsonSayi {
  readonly ham: string
  constructor(ham: string) {
    this.ham = ham
  }
}

type Canlandirici = (this: unknown, anahtar: string, deger: unknown, baglam?: { source?: string }) => unknown

/** JSON metnini okur; sayılar `JsonSayi` olur. Bozuksa SyntaxError fırlatır. */
export function jsonOku(metin: string): unknown {
  const canlandir: Canlandirici = (_a, d, b) => (typeof d === 'number' ? new JsonSayi(b?.source ?? String(d)) : d)
  return JSON.parse(metin, canlandir as (this: unknown, k: string, v: unknown) => unknown)
}

const ISARET = '\u0001sayi:'

/** Değeri JSON metnine yazar; `Para` ve `JsonSayi` sayı olarak çıkar. */
export function jsonYaz(deger: unknown): string {
  const metin = JSON.stringify(deger, function (this: Record<string, unknown>, anahtar: string, v: unknown) {
    const asil = this[anahtar]
    if (asil instanceof Para) return ISARET + asil.metin()
    if (asil instanceof JsonSayi) return ISARET + asil.ham
    return v
  })
  return metin.replace(/"\\u0001sayi:(-?[0-9.eE+-]+)"/g, '$1')
}

export const nesneMi = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v) && !(v instanceof JsonSayi)

/** Alan metinse metni, değilse null. */
export function alanMetin(o: Record<string, unknown>, ad: string): string | null {
  const v = o[ad]
  return typeof v === 'string' ? v : null
}

function hamPara(ham: string): Para {
  try {
    return Para.oku(ham)
  } catch {
    const n = Number(ham)
    return Number.isFinite(n) ? Para.sayidan(n) : Para.SIFIR
  }
}

/** Alan sayıysa değeri, değilse 0. */
export function alanSayi(o: Record<string, unknown>, ad: string): Para {
  const v = o[ad]
  if (v instanceof JsonSayi) return hamPara(v.ham)
  if (typeof v === 'number' && Number.isFinite(v)) return Para.sayidan(v)
  return Para.SIFIR
}

/** Alan metin sayıysa onu, değilse sayı alanını okur. */
export function alanSayiYaDaMetin(o: Record<string, unknown>, ad: string): Para {
  const m = alanMetin(o, ad)
  if (m && /^[+-]?(\d+\.?\d*|\.\d+)$/.test(m.trim())) return Para.oku(m.trim())
  return alanSayi(o, ad)
}

/** Alanın tam sayı kısmı (kesir atılır). */
export function alanTam(o: Record<string, unknown>, ad: string): number {
  const p = alanSayi(o, ad).metin()
  return Number(p.split('.')[0])
}
