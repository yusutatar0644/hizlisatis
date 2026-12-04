import { Para } from '@/govde/ortak/para'

export function kdvOraniTuret(kdv: Para, matrah: Para): number {
  if (!matrah.pozitifMi()) return 0
  return kdv.carpBolYuvarla(100, matrah, 0).sayi()
}
