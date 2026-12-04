// Önem (MessageSeverity) → setin durum belirteçleri ve simgesi.
import type { Onem } from './bildirim-deposu'
import type { TakmaAd } from './simge'

export const ONEM_RENGI: Record<Onem, string> = {
  bilgi: 'var(--tb-info)',
  basari: 'var(--tb-success)',
  uyari: 'var(--tb-warning)',
  hata: 'var(--tb-danger)',
}

export const ONEM_ZEMINI: Record<Onem, string> = {
  bilgi: 'var(--tb-info-subtle)',
  basari: 'var(--tb-success-subtle)',
  uyari: 'var(--tb-warning-subtle)',
  hata: 'var(--tb-danger-subtle)',
}

export const ONEM_SIMGESI: Record<Onem, TakmaAd> = {
  bilgi: 'info',
  basari: 'success',
  uyari: 'warning',
  hata: 'error',
}
