// Kutunun ölçüsünü izleyip Avalonia degradesini doğru açıyla zemine yazan kanca.
import { useCallback, useEffect, useRef } from 'react'
import { KASA_DEGRADELERI, degradeCss, degradeVarsayilanCss, type KasaDegradesi } from './degrade'

/**
 * Dönen ref geri çağrısı öğeye bağlanır; öğe boyut değiştirdikçe `background-image` yeniden
 * hesaplanır. `ad` boşsa zemin resmi temizlenir. Ölçü gelmeden `to bottom right` yazılır.
 */
export function useDegrade<T extends HTMLElement>(ad: KasaDegradesi | undefined | null) {
  const oge = useRef<T | null>(null)
  const gozlemci = useRef<ResizeObserver | null>(null)
  const adRef = useRef(ad)
  adRef.current = ad

  const ciz = useCallback((el: T) => {
    const a = adRef.current
    if (!a) {
      el.style.backgroundImage = ''
      return
    }
    const t = KASA_DEGRADELERI[a]
    const r = el.getBoundingClientRect()
    // Ölçek dönüşümü (basılı düğme .98) oranı değiştirmez; offset ölçüsü dönüşümsüzdür.
    const w = el.offsetWidth || r.width
    const h = el.offsetHeight || r.height
    el.style.backgroundImage = w > 0 && h > 0 ? degradeCss(t, w, h) : degradeVarsayilanCss(t)
  }, [])

  const bagla = useCallback(
    (el: T | null) => {
      gozlemci.current?.disconnect()
      gozlemci.current = null
      oge.current = el
      if (!el) return
      ciz(el)
      if (typeof ResizeObserver !== 'undefined') {
        gozlemci.current = new ResizeObserver(() => ciz(el))
        gozlemci.current.observe(el)
      }
    },
    [ciz],
  )

  useEffect(() => {
    if (oge.current) ciz(oge.current)
  }, [ad, ciz])

  useEffect(() => () => gozlemci.current?.disconnect(), [])

  return bagla
}
