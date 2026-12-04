// Cihaz pencerelerinin ortak kancası: Ctrl+S ile kaydet (Hızlı Satış aynası).
import { useEffect, useRef } from 'react'

/** Pencere açıkken Ctrl+S (Mac'te Cmd+S) `kaydet`'i çağırır; tarayıcının kaydet penceresi açılmaz. */
export function useCtrlSKaydet(kaydet: () => void): void {
  const son = useRef(kaydet)
  son.current = kaydet
  useEffect(() => {
    const dinle = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault()
        son.current()
      }
    }
    window.addEventListener('keydown', dinle)
    return () => window.removeEventListener('keydown', dinle)
  }, [])
}

/** Deneme sonuç metinleri (Hızlı Satış kaynağında da sözlük dışı satır içi metindir). */
export const DENEME_METNI = {
  terazi: (kg: string, kararli: boolean) => `Terazi — ${kg} kg (${kararli ? 'kararlı' : 'kararsız'})`,
  ekran: 'Müşteri ekranına yazıldı',
  cekmece: 'Para çekmecesi açıldı (kick)',
  ekranSatir1: 'HizliPOS',
  ekranSatir2: 'Ekran denemesi',
} as const
