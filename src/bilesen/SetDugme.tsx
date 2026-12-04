// Setin düğmesi (BilesenSeti Button teması): diyalog alt şeridi ve arka ofis pencereleri.

import clsx from 'clsx'
import type { ButtonHTMLAttributes, Ref } from 'react'

export type SetDugmeTuru = 'varsayilan' | 'vurgu' | 'sade' | 'tehlike' | 'baglanti'

export interface SetDugmeOzellikleri extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'ref'> {
  /** `.accent` → vurgu, `.subtle` → sade, `.danger` → tehlike, `.link` → bağlantı. */
  tur?: SetDugmeTuru
  ref?: Ref<HTMLButtonElement>
}

/** 26 px en az yükseklik, köşe 3, 12 px; üzerine gelince ControlHover + BorderStrong, odakta Tb.Focus kenar. */
export function SetDugme({ tur = 'varsayilan', className, type = 'button', ...kalan }: SetDugmeOzellikleri) {
  return <button type={type} className={clsx('tb-dugme', className)} data-tur={tur === 'varsayilan' ? undefined : tur} {...kalan} />
}
