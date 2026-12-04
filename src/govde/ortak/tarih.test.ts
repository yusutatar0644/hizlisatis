import { describe, expect, it } from 'vitest'
import { addDays, addMonths, formatTR, isSameDay, monthMatrix, parseTR, startOfDay } from './tarih'

describe('parseTR — kullanıcının yazdığı tarih', () => {
  it('gg.aa.yyyy ve gg/aa/yyyy okur', () => {
    expect(parseTR('11.09.2026')).toEqual(new Date(2026, 8, 11))
    expect(parseTR('11/09/2026')).toEqual(new Date(2026, 8, 11))
  })

  it('tek haneli gün/ay kabul eder', () => {
    expect(parseTR('1.9.2026')).toEqual(new Date(2026, 8, 1))
  })

  it('ISO biçimini de okur', () => {
    expect(parseTR('2026-09-11')).toEqual(new Date(2026, 8, 11))
  })

  it('OLMAYAN TARİHİ reddeder — taşırmaz', () => {
    // new Date(2026, 1, 31) sessizce 3 Mart'a taşar. Doğrulama olmasaydı
    // kullanıcı 31.02 yazıp 03.03 kaydetmiş olurdu.
    expect(parseTR('31.02.2026')).toBeNull()
    expect(parseTR('32.01.2026')).toBeNull()
    expect(parseTR('01.13.2026')).toBeNull()
  })

  it('ARTIK YILI bilir', () => {
    expect(parseTR('29.02.2024')).toEqual(new Date(2024, 1, 29))
    expect(parseTR('29.02.2026')).toBeNull()
  })

  it('boş ve anlamsız girdi null verir', () => {
    expect(parseTR('')).toBeNull()
    expect(parseTR('   ')).toBeNull()
    expect(parseTR('bugün')).toBeNull()
    expect(parseTR('11.09.26')).toBeNull() // iki haneli yıl kabul edilmiyor
  })

  it('baştaki/sondaki boşluğu atar', () => {
    expect(parseTR('  11.09.2026  ')).toEqual(new Date(2026, 8, 11))
  })
})

describe('formatTR ↔ parseTR gidiş-dönüşü', () => {
  for (const d of [new Date(2026, 0, 1), new Date(2026, 8, 11), new Date(2024, 1, 29)]) {
    it(`${d.toDateString()} korunur`, () => {
      expect(parseTR(formatTR(d))).toEqual(startOfDay(d))
    })
  }

  it('yokluk boş metindir', () => {
    expect(formatTR(null)).toBe('')
    expect(formatTR(undefined)).toBe('')
  })
})

describe('addMonths — ay sonu taşması', () => {
  it('31 Ocak + 1 ay Şubat\'ı taşırmaz', () => {
    const s = addMonths(new Date(2026, 0, 31), 1)
    expect(s.getMonth()).toBe(1)
    expect(s.getDate()).toBeLessThanOrEqual(28)
  })

  it('yıl sınırını geçer', () => {
    expect(addMonths(new Date(2026, 11, 15), 1).getFullYear()).toBe(2027)
    expect(addMonths(new Date(2026, 0, 15), -1).getFullYear()).toBe(2025)
  })
})

describe('addDays', () => {
  it('ay ve yıl sınırını geçer', () => {
    expect(addDays(new Date(2026, 0, 31), 1)).toEqual(new Date(2026, 1, 1))
    expect(addDays(new Date(2026, 11, 31), 1)).toEqual(new Date(2027, 0, 1))
  })

  it('geriye de gider', () => {
    expect(addDays(new Date(2026, 0, 1), -1)).toEqual(new Date(2025, 11, 31))
  })
})

describe('isSameDay', () => {
  it('saat farkını yok sayar', () => {
    expect(isSameDay(new Date(2026, 8, 11, 0, 1), new Date(2026, 8, 11, 23, 59))).toBe(true)
  })

  it('farklı günü ayırır', () => {
    expect(isSameDay(new Date(2026, 8, 11), new Date(2026, 8, 12))).toBe(false)
  })

  it('yokluk eşit sayılmaz', () => {
    expect(isSameDay(null, null)).toBe(false)
    expect(isSameDay(new Date(), null)).toBe(false)
    expect(isSameDay(undefined, undefined)).toBe(false)
  })
})

describe('monthMatrix — takvim ızgarası', () => {
  it('her zaman 42 gün verir (6×7)', () => {
    for (const m of [new Date(2026, 0, 1), new Date(2026, 1, 1), new Date(2026, 8, 1)]) {
      expect(monthMatrix(m)).toHaveLength(42)
    }
  })

  it('PAZARTESİ ile başlar', () => {
    // getDay(): 0 Pazar, 1 Pazartesi. WEEKDAYS_TR de Pt ile başlıyor —
    // ikisi ayrışırsa takvim bir gün kayar ve kimse fark etmez.
    expect(monthMatrix(new Date(2026, 8, 1))[0].getDay()).toBe(1)
  })

  it('ardışık günlerden oluşur — boşluk yok', () => {
    const g = monthMatrix(new Date(2026, 8, 1))
    for (let i = 1; i < g.length; i++) {
      expect(g[i].getTime() - g[i - 1].getTime()).toBe(24 * 60 * 60 * 1000)
    }
  })

  it('istenen ayın TÜM günlerini kapsar', () => {
    const g = monthMatrix(new Date(2026, 8, 1))
    const eylul = g.filter((d) => d.getMonth() === 8)
    expect(eylul).toHaveLength(30)
  })
})
