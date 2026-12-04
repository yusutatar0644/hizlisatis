// Gövde tasarımcıları tek `degisti` geri çağrısı taşır; birden çok React bileşeni (pencere + satır
// editörü) aynı tasarımcıyı dinleyebilsin diye çağrı burada çoğaltılır.
import { useEffect, useReducer } from 'react'

interface Bildiren {
  degisti: (() => void) | null
}

const dinleyiciler = new WeakMap<Bildiren, Set<() => void>>()

/** Tasarımcının değişikliğini dinler; dönen işlev dinlemeyi bırakır. */
export function dinle(m: Bildiren, f: () => void): () => void {
  let s = dinleyiciler.get(m)
  if (!s) {
    const kume = new Set<() => void>()
    dinleyiciler.set(m, kume)
    m.degisti = () => {
      for (const d of [...kume]) d()
    }
    s = kume
  }
  s.add(f)
  return () => {
    s.delete(f)
  }
}

/** Bileşeni tasarımcının her değişikliğinde yeniden çizer; çizim sayacını döner. */
export function useTasarimci(m: Bildiren): number {
  const [surum, artir] = useReducer((x: number) => x + 1, 0)
  useEffect(() => dinle(m, artir), [m])
  return surum
}
