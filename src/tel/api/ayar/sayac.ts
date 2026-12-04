// Kart sayaçları — tanim.SayacServisi (tür 20). Hazır `counter.ts` kopyasına dayanır; sayfa
// görünüm modelini tüketir (G34), girdiyi gövde kurar (Y3). Evrak numarası sunucunundur (G26).
import { createCounter, deleteCounter, listCounters, updateCounter, type CounterItem } from '../counter'
import { SAYAC_KART_TIPI, sayacGirdisi, type SayacSatiri } from '@/govde/ayar/sayac'

/** G33: sayaç sorgu anahtarları tek kökten; yazım sonrası köke invalidate edilir. */
export const sayacQk = {
  kok: ['ayar', 'sayac'] as const,
  liste: () => [...sayacQk.kok, 'liste'] as const,
}

function satir(c: CounterItem): SayacSatiri {
  return { uid: c.uid, ad: c.name, onek: c.prefix, sonraki: c.value, dolgu: c.padding, aktif: c.active, sonradanArtir: c.postIncrement }
}

/** Yalnız kart sayaçları (tür 20). */
export async function sayacListele(): Promise<SayacSatiri[]> {
  return (await listCounters()).filter((c) => c.counterType === SAYAC_KART_TIPI).map(satir)
}

/** uid boş = yeni sayaç, dolu = güncelleme. */
export async function sayacKaydet(s: SayacSatiri): Promise<void> {
  const g = sayacGirdisi(s)
  const girdi = { counterType: g.counterType, name: g.name, prefix: g.prefix, value: g.value, padding: g.padding, postIncrement: g.postIncrement, active: g.active }
  if (s.uid) await updateCounter(s.uid, girdi)
  else await createCounter(girdi)
}

export async function sayacSil(uid: string): Promise<void> {
  await deleteCounter(uid)
}
