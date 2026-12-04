// Görünüm (Gündüz · Gece · Sistem) ve vurgu paleti.
//
// Hızlı Satış'taki gibi görünüm YALNIZ setin belirteçlerini (Tb.*, diyaloglar) değiştirir; ana
// ekranın Kasa.* renkleri sabittir (tema.css). Sistem kipi işletim sisteminin tercihini izler.

import { PALETLER, VARSAYILAN_PALET, paletBul, vurguBelirtecleri, type VurguBelirtecleri } from './paletler'

export type Gorunum = 'gunduz' | 'gece' | 'sistem'
export type EtkinGorunum = 'gunduz' | 'gece'

let secili: Gorunum = 'gunduz'
let sistemSorgusu: MediaQueryList | null = null
const dinleyiciler = new Set<(g: EtkinGorunum) => void>()

function kok(): HTMLElement | null {
  return typeof document === 'undefined' ? null : document.documentElement
}

/** Sistem tercihinin şu anki karşılığı (matchMedia yoksa gündüz). */
export function sistemGorunumu(): EtkinGorunum {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'gunduz'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'gece' : 'gunduz'
}

/** Seçili kipin çözülmüş hâli. */
export function etkinGorunum(): EtkinGorunum {
  return secili === 'sistem' ? sistemGorunumu() : secili
}

export function seciliGorunum(): Gorunum {
  return secili
}

function uygula() {
  const g = etkinGorunum()
  const k = kok()
  if (k) k.dataset.gorunum = g
  for (const d of dinleyiciler) d(g)
}

function sistemDegisti() {
  if (secili === 'sistem') uygula()
}

/**
 * Görünümü ayarlar: `document.documentElement.dataset.gorunum` = 'gunduz' | 'gece'.
 * 'sistem' kipinde `prefers-color-scheme` dinlenir; başka kipe geçince dinleme bırakılır.
 */
export function gorunumAyarla(g: Gorunum): void {
  secili = g
  if (g === 'sistem') {
    if (!sistemSorgusu && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      sistemSorgusu = window.matchMedia('(prefers-color-scheme: dark)')
      sistemSorgusu.addEventListener('change', sistemDegisti)
    }
  } else if (sistemSorgusu) {
    sistemSorgusu.removeEventListener('change', sistemDegisti)
    sistemSorgusu = null
  }
  uygula()
}

/** Etkin görünüm değişince çağrılır; dönen işlev dinlemeyi bırakır. */
export function gorunumDinle(d: (g: EtkinGorunum) => void): () => void {
  dinleyiciler.add(d)
  return () => dinleyiciler.delete(d)
}

const PALET_STIL_KIMLIGI = 'tb-palet'

function blok(secici: string, v: VurguBelirtecleri): string {
  return (
    `${secici}{--tb-accent:${v.accent};--tb-accent-hover:${v.accentHover};` +
    `--tb-accent-pressed:${v.accentPressed};--tb-accent-subtle:${v.accentSubtle};` +
    `--tb-accent-text:${v.accentText};--tb-text-link:${v.textLink};}`
  )
}

/** Paletin iki görünümdeki vurgu belirteçlerini CSS metni olarak verir (test edilebilir saf işlev). */
export function paletCss(kod: string): string {
  const p = paletBul(kod) ?? paletBul(VARSAYILAN_PALET)!
  return blok(':root', vurguBelirtecleri(p.aydinlik)) + blok("[data-gorunum='gece']", vurguBelirtecleri(p.karanlik))
}

/**
 * Vurgu paletini uygular (Hızlı Satış TbTemaUygulayici: yalnız vurgu ailesi). Bilinmeyen kod
 * fabrika paletine düşer. Belirteçler tek bir <style> öğesinde durur; görünüm değişince yeniden
 * yazmak gerekmez.
 */
export function paletAyarla(kod: string): void {
  if (typeof document === 'undefined') return
  let stil = document.getElementById(PALET_STIL_KIMLIGI) as HTMLStyleElement | null
  if (!stil) {
    stil = document.createElement('style')
    stil.id = PALET_STIL_KIMLIGI
    document.head.appendChild(stil)
  }
  stil.textContent = paletCss(kod)
}

export { PALETLER, VARSAYILAN_PALET }
