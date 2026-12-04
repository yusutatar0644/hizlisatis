// Kart sayaçları (SayacSatiri, sunucu tür 20): sayaç SIRADAKİ numarayı taşır (G26); evrak numarası
// sunucunundur, burası kart kodları içindir. Girdiyi gövde kurar (Y3). DOM ve Electron bilmez.
import { AyarHatasi } from './hata'

/** Kart sayacının sunucudaki `counter_type` değeri. */
export const SAYAC_KART_TIPI = 20
/** Dolgu en çok on iki basamaktır. */
export const SAYAC_DOLGU_EN_COK = 12

export interface SayacSatiri {
  uid: string
  ad: string
  onek: string
  sonraki: number
  dolgu: number
  aktif: boolean
  /**
   * `post_increment`: pencerede gösterilmez, sunucu saklar. Kayıttan okunduğu gibi geri yazılır
   * (web'in kaydı ezilmesin); yeni sayaç web'deki gibi true doğar.
   */
  sonradanArtir: boolean
}

export function yeniSayac(): SayacSatiri {
  return { uid: '', ad: '', onek: '', sonraki: 1, dolgu: 6, aktif: true, sonradanArtir: true }
}

export interface SayacGirdisi {
  counterType: number
  name: string
  prefix: string
  value: number
  padding: number
  postIncrement: boolean
  active: boolean
}

/** Denetler ve tel girdisini kurar. */
export function sayacGirdisi(s: SayacSatiri): SayacGirdisi {
  if (s.ad.trim().length === 0) throw new AyarHatasi('Sayaç adı boş olamaz.')
  if (!Number.isFinite(s.sonraki) || s.sonraki < 1) throw new AyarHatasi("Sıradaki numara 1'den küçük olamaz.")
  return {
    counterType: SAYAC_KART_TIPI,
    name: s.ad.trim(),
    prefix: s.onek.trim(),
    value: Math.trunc(s.sonraki),
    padding: Math.min(Math.max(Math.trunc(s.dolgu) || 0, 0), SAYAC_DOLGU_EN_COK),
    postIncrement: s.sonradanArtir,
    active: s.aktif,
  }
}

/** Önizleme: önek + dolgulu sıradaki numara. */
export function sayacOrnegi(s: Pick<SayacSatiri, 'onek' | 'sonraki' | 'dolgu'>): string {
  const dolgu = Math.min(Math.max(Math.trunc(s.dolgu) || 0, 0), SAYAC_DOLGU_EN_COK)
  return s.onek.trim() + String(Math.trunc(s.sonraki)).padStart(dolgu, '0')
}

/** Metni tam sayıya çevirir; sayı değilse null. */
export function sayacSayisi(metin: string): number | null {
  const m = metin.trim()
  if (!/^[+-]?\d+$/.test(m)) return null
  const n = Number(m)
  return Number.isSafeInteger(n) ? n : null
}
