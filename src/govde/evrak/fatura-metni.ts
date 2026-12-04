import { DOVIZ_KATALOG } from '@/tel/api/doviz'
import { Para } from '@/govde/ortak/para'

/** Kaynak tutarı sayı tipine indirmeden kendi parasında gösterir. */
export function faturaParaMetni(tutar: Para, paraKodu: number, birimFiyat = false): string {
  const para = DOVIZ_KATALOG.find((p) => p.id === paraKodu)
  if (!para) throw new Error('Fatura para birimi tanınmıyor.')
  const [tam, kesir = ''] = tutar.metin().split('.')
  const hane = birimFiyat ? Math.max(para.minorUnits, kesir.length) : para.minorUnits
  if (kesir.length > hane) throw new Error('Fatura tutarı kendi para hassasiyetini aşıyor.')
  const govde = tam.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${govde}${hane ? ',' + kesir.padEnd(hane, '0') : ''} ${para.code}`
}
