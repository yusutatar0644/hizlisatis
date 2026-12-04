// Form alanlarında klavye gezintisi (Hızlı Satış `AlanGezintisi`): kasiyer formu fare olmadan doldurur.
// - Enter sonraki, Shift+Enter önceki alana geçer. Sıra kabın içindeki `[data-gezinti]` öğelerinin
//   belge sırasıdır; gizli, kapalı ya da odaklanamayan alan atlanır. Son alanda Enter kaydetmez:
//   odağı `sonHedef`e (Kaydet düğmesi) verir.
// - Açık liste kutusunda (aria-expanded=true) Enter kutunundur; seçimden sonra sonraki alana geçilir.
// - Klavyeyle odak alan metin kutusunun içi seçilir (yazılan değer eskisinin üstüne gelir);
//   fareyle tıklanan kutuda imleç tıklanan yerde kalır.
// Enter yakalama evresinde (capture) işlenir: diyaloğun "Enter kabul eder" davranışından önce.
import { useCallback, useEffect, useRef, type KeyboardEvent, type RefObject } from 'react'

export interface AlanGezintisiSecenekleri {
  /** Son alandan sonra odak alacak öğe (Kaydet düğmesi). */
  sonHedef?: () => HTMLElement | null
  /** Alanın kendi Enter işi; true = üstlenildi, gezinti yapılmaz. */
  ozelEnter?: (alan: HTMLElement) => boolean
}

function kullanilabilir(e: HTMLElement): boolean {
  if (e.closest('[hidden]') || e.getAttribute('aria-hidden') === 'true') return false
  if ((e as HTMLInputElement).disabled || e.getAttribute('aria-disabled') === 'true') return false
  for (let o: HTMLElement | null = e; o; o = o.parentElement) {
    const s = getComputedStyle(o)
    if (s.display === 'none' || s.visibility === 'hidden') return false
  }
  return true
}

function odakOgesi(alan: HTMLElement): HTMLElement {
  if (alan.matches('input,select,textarea,button,[tabindex]')) return alan
  return alan.querySelector<HTMLElement>('input,select,textarea,button,[tabindex]') ?? alan
}

/** Kabın içindeki alanlar arasında Enter gezintisi kurar; kabın `onKeyDownCapture`'ına verilir. */
export function useAlanGezintisi(kap: RefObject<HTMLElement | null>, secenekler: AlanGezintisiSecenekleri = {}) {
  const sec = useRef(secenekler)
  sec.current = secenekler
  const fareyle = useRef(false)

  // Klavyeyle gelen odakta metin kutusunun içi seçilir.
  useEffect(() => {
    const k = kap.current
    if (!k) return
    const asagi = () => {
      fareyle.current = true
    }
    const odak = (e: FocusEvent) => {
      const h = e.target
      const fare = fareyle.current
      fareyle.current = false
      if (fare) return
      if (h instanceof HTMLInputElement && h.closest('[data-gezinti]') && /^(text|search|tel|email|number|)$/.test(h.type)) {
        requestAnimationFrame(() => h.select())
      }
    }
    k.addEventListener('pointerdown', asagi, true)
    k.addEventListener('focusin', odak)
    return () => {
      k.removeEventListener('pointerdown', asagi, true)
      k.removeEventListener('focusin', odak)
    }
  }, [kap])

  const alanlar = useCallback(() => Array.from(kap.current?.querySelectorAll<HTMLElement>('[data-gezinti]') ?? []), [kap])

  const ilerle = useCallback(
    (alan: HTMLElement, yon: 1 | -1) => {
      const tam = alanlar()
      const i = tam.indexOf(alan)
      if (i < 0) return
      let j = i + yon
      while (j >= 0 && j < tam.length && !kullanilabilir(odakOgesi(tam[j]))) j += yon
      if (j >= tam.length) {
        sec.current.sonHedef?.()?.focus()
        return
      }
      if (j < 0) return
      odakOgesi(tam[j]).focus()
    },
    [alanlar],
  )

  const onKeyDownCapture = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      if (e.key !== 'Enter' || e.altKey || e.ctrlKey || e.metaKey) return
      const hedef = e.target as HTMLElement
      if (hedef instanceof HTMLTextAreaElement) return
      const alan = hedef.closest<HTMLElement>('[data-gezinti]')
      if (!alan || !kap.current?.contains(alan)) return
      const acikListe = alan.querySelector('[aria-expanded="true"]') ?? (hedef.getAttribute('aria-expanded') === 'true' ? hedef : null)
      if (acikListe) {
        if (!e.shiftKey) setTimeout(() => ilerle(alan, 1))
        return
      }
      if (!e.shiftKey && sec.current.ozelEnter?.(alan)) {
        e.preventDefault()
        e.stopPropagation()
        return
      }
      e.preventDefault()
      e.stopPropagation()
      ilerle(alan, e.shiftKey ? -1 : 1)
    },
    [kap, ilerle],
  )

  return { onKeyDownCapture, ilerle }
}
