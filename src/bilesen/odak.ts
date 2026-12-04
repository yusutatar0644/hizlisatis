// Odak tuzağı: kipli katman (diyalog) içinde Tab/Shift+Tab döner, odak dışarı kaçmaz.

const ODAKLANABILIR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(',')

/** Kap içindeki, klavyeyle odaklanabilir ve görünür öğeler (belge sırasıyla). */
export function odaklanabilirler(kap: HTMLElement): HTMLElement[] {
  return Array.from(kap.querySelectorAll<HTMLElement>(ODAKLANABILIR)).filter(
    el => !el.hasAttribute('inert') && el.getAttribute('aria-hidden') !== 'true' && !el.closest('[inert]') && el.tabIndex >= 0,
  )
}

/**
 * Tab tuşunu kap içinde döndürür. İşlendiyse true (çağıran varsayılan davranışı engeller).
 * Odak kabın dışındaysa ilk (Shift ile son) öğeye taşınır.
 */
export function tabDondur(kap: HTMLElement, geri: boolean, etkin: Element | null = document.activeElement): boolean {
  const liste = odaklanabilirler(kap)
  if (liste.length === 0) {
    kap.focus()
    return true
  }
  const ilk = liste[0]!
  const son = liste[liste.length - 1]!
  const iceride = etkin instanceof HTMLElement && kap.contains(etkin)
  if (!iceride) {
    ;(geri ? son : ilk).focus()
    return true
  }
  if (geri && (etkin === ilk || etkin === kap)) {
    son.focus()
    return true
  }
  if (!geri && etkin === son) {
    ilk.focus()
    return true
  }
  return false
}

/** Açılışta ilk odak: `data-ilk-odak` işaretli öğe, yoksa ilk odaklanabilir, yoksa kabın kendisi. */
export function ilkOdak(kap: HTMLElement): void {
  const isaretli = kap.querySelector<HTMLElement>('[data-ilk-odak]')
  const hedef = isaretli ?? odaklanabilirler(kap)[0] ?? kap
  hedef.focus()
}
