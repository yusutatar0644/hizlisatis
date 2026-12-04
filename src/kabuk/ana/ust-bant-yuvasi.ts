// Üst bandın orta yuvası: satış ekranı barkod kutusunu buraya çizer (portal). Bant yuvayı
// kaydeder; yuva yoksa (bant çizilmemişse, ör. testte) satış ekranı kutuyu kendi içinde çizer.
import { useSyncExternalStore } from 'react'

let yuva: HTMLElement | null = null
const dinleyiciler = new Set<() => void>()

/** Bant yuva öğesini bağlar ya da (null) bırakır. */
export function ustBantYuvasiYaz(el: HTMLElement | null): void {
  if (yuva === el) return
  yuva = el
  for (const d of dinleyiciler) d()
}

function abone(d: () => void): () => void {
  dinleyiciler.add(d)
  return () => dinleyiciler.delete(d)
}

export function useUstBantYuvasi(): HTMLElement | null {
  return useSyncExternalStore(abone, () => yuva)
}
