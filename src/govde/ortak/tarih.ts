/**
 * Tarih yardımcıları — DateBox / StartEndDateBox (Avalonia) portlarının ortak
 * matematiği. Tümü saf fonksiyon; gg.aa.yyyy görünümü ve Pazartesi-başlangıçlı
 * ay ızgarası (tr-TR) üretir.
 *
 * ORTAK PAKETTEDİR çünkü aynı matematiği üç arayüz de kullanır: masaüstündeki
 * çift takvimli StartEndDateBox ile mobildeki alt sayfa seçici AYNI hazır
 * aralıkları (RANGE_PRESETS) ve aynı ay ızgarasını üretmek zorundadır — iki
 * kopya, iki farklı "Bu Ay" demektir. Bileşenin KENDİSİ head'e aittir
 * (masaüstü fare, mobil dokunuş); ortak olan hesaptır.
 */

export const WEEKDAYS_TR = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'] as const

export const MONTHS_TR = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
] as const

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

export function firstOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

export function addMonths(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, 1)
}

export function addDays(d: Date, n: number): Date {
  const c = new Date(d)
  c.setDate(c.getDate() + n)
  return startOfDay(c)
}

export function isSameDay(a?: Date | null, b?: Date | null): boolean {
  if (!a || !b) return false
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

const pad = (n: number) => String(n).padStart(2, '0')

/** dd.MM.yyyy */
export function formatTR(d?: Date | null): string {
  if (!d) return ''
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`
}

/** "Haziran 2026" */
export function monthLabelTR(d: Date): string {
  return `${MONTHS_TR[d.getMonth()]} ${d.getFullYear()}`
}

/**
 * Esnek tarih ayrıştırma — dd.MM.yyyy, d.M.yyyy, dd/MM/yyyy, yyyy-MM-dd.
 * Geçersizse null döner.
 */
export function parseTR(input: string): Date | null {
  const raw = input.trim()
  if (!raw) return null
  const m = raw.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/)
  if (m) {
    const day = +m[1]
    const month = +m[2]
    const year = +m[3]
    const d = new Date(year, month - 1, day)
    if (d.getDate() === day && d.getMonth() === month - 1 && d.getFullYear() === year) {
      return d
    }
    return null
  }
  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (iso) {
    // Takvimde olmayan gün (2026-02-31) sonraki aya taşınmaz, geçersizdir.
    const d = new Date(+iso[1], +iso[2] - 1, +iso[3])
    if (d.getFullYear() === +iso[1] && d.getMonth() === +iso[2] - 1 && d.getDate() === +iso[3]) return d
    return null
  }
  return null
}

/**
 * Bir ay için 42 günlük (6×7) ızgara — Pazartesi başlangıçlı, komşu ayların
 * taşma günleri dahil.
 */
export function monthMatrix(month: Date): Date[] {
  const first = firstOfMonth(month)
  // JS: Pazar=0 … Cumartesi=6 → Pazartesi=0 düzeltmesi
  const offset = (first.getDay() + 6) % 7
  const start = addDays(first, -offset)
  return Array.from({ length: 42 }, (_, i) => addDays(start, i))
}

export type RangePresetKey =
  | 'today'
  | 'yesterday'
  | 'last-7-days'
  | 'last-30-days'
  | 'this-week'
  | 'last-week'
  | 'this-month'
  | 'last-month'
  | 'this-year'

export const RANGE_PRESETS: { key: RangePresetKey; label: string }[] = [
  { key: 'today', label: 'Bugün' },
  { key: 'yesterday', label: 'Dün' },
  { key: 'last-7-days', label: 'Son 7 Gün' },
  { key: 'last-30-days', label: 'Son 30 Gün' },
  { key: 'this-week', label: 'Bu Hafta' },
  { key: 'last-week', label: 'Geçen Hafta' },
  { key: 'this-month', label: 'Bu Ay' },
  { key: 'last-month', label: 'Geçen Ay' },
  { key: 'this-year', label: 'Bu Yıl' },
]

export function presetRange(key: RangePresetKey): { start: Date; end: Date } {
  const today = startOfDay(new Date())
  switch (key) {
    case 'today':
      return { start: today, end: today }
    case 'yesterday': {
      const y = addDays(today, -1)
      return { start: y, end: y }
    }
    case 'last-7-days':
      return { start: addDays(today, -7), end: today }
    case 'last-30-days':
      return { start: addDays(today, -30), end: today }
    case 'this-week': {
      const diff = (today.getDay() + 6) % 7 // Pazartesi=0
      const start = addDays(today, -diff)
      return { start, end: addDays(start, 6) }
    }
    case 'last-week': {
      const diff = (today.getDay() + 6) % 7
      const start = addDays(today, -diff - 7)
      return { start, end: addDays(start, 6) }
    }
    case 'this-month': {
      const start = firstOfMonth(today)
      return { start, end: addDays(addMonths(start, 1), -1) }
    }
    case 'last-month': {
      const start = addMonths(today, -1)
      return { start, end: addDays(addMonths(start, 1), -1) }
    }
    case 'this-year':
      return {
        start: new Date(today.getFullYear(), 0, 1),
        end: new Date(today.getFullYear(), 11, 31),
      }
  }
}
