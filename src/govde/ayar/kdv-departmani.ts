// KDV departmanı (G60): verginin TEK kaynağı ORANDIR. Ad serbesttir ve boş kalabilir (ekranda
// yalnız `%oran` görünür); kod boş kalabilir, doluysa büyük/küçük harf duyarsız tekildir —
// tekilliği sunucu zorlar. Oran değişikliği bağlı kartlara sunucuda yayılır (G60/4); bu yüzden
// kayıttan ÖNCE kaç kartın etkileneceği sorulur. DOM ve Electron bilmez (Y3).
import { AyarHatasi } from './hata'
import { kdvDepartmanEtiketi } from './genel-ayar'

export interface KdvDepartmanSatiri {
  uid: string
  ad: string
  kod: string
  /** 0–99 tam sayı (veritabanı da zorlar). */
  oran: number
  /** Kayıttaki oran: değişip değişmediği buna göre söylenir. */
  ilkOran: number
  /** Bu departmana bağlı ürün kartı adedi (sunucu sayar). */
  kullanim: number
}

/** Yeni departman %20 ile doğar: sessiz bir 0, "KDV'si %0" demek olurdu (G60/3). */
export function yeniKdvDepartmani(): KdvDepartmanSatiri {
  return { uid: '', ad: '', kod: '', oran: 20, ilkOran: 20, kullanim: 0 }
}

export interface KdvDepartmanGirdisi {
  uid: string
  vatName: string
  vatCode: string
  vatRate: number
}

/** Oran 0–99 arası tam sayıdır. */
export function kdvGirdisi(d: KdvDepartmanSatiri): KdvDepartmanGirdisi {
  if (!Number.isInteger(d.oran) || d.oran < 0 || d.oran > 99) throw new AyarHatasi('KDV oranı 0-99 arası tam sayı olmalı.')
  return { uid: d.uid, vatName: d.ad.trim(), vatCode: d.kod.trim(), vatRate: d.oran }
}

/** Düzeltmede oran değişiyorsa bağlı kartların oranı da değişecektir. */
export function oranDegisiyor(d: KdvDepartmanSatiri): boolean {
  return d.uid.length > 0 && d.oran !== d.ilkOran
}

/** Tek biçim (G60/5): `ad %oran`, ad boşsa `%oran`. */
export function kdvEtiketi(d: Pick<KdvDepartmanSatiri, 'ad' | 'oran'>): string {
  return kdvDepartmanEtiketi(d)
}

export function kdvOranMetni(d: Pick<KdvDepartmanSatiri, 'oran'>): string {
  return `%${d.oran}`
}

export function kdvKullanimMetni(d: Pick<KdvDepartmanSatiri, 'kullanim'>): string {
  return d.kullanim > 0 ? `${d.kullanim} kart` : '—'
}

/** Oran kutusuna yazılan metin: tam sayı değilse null (kutu eski değerinde kalır). */
export function kdvOranCoz(metin: string): number | null {
  const m = metin.trim()
  if (!/^[+-]?\d+$/.test(m)) return null
  const n = Number(m)
  return Number.isSafeInteger(n) ? n : null
}
