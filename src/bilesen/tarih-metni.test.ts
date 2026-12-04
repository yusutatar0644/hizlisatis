import { describe, expect, it } from 'vitest'
import { ayBasligi, ayKaydir, aydakiGun, bugun, takvimGunleri, tarihCoz, tarihYaz } from './tarih-metni'

describe('tarihCoz', () => {
  it.each([
    ['04.12.2026', '2026-12-04'],
    ['4.12.2026', '2026-12-04'],
    ['4/1/2026', '2026-01-04'],
    ['2026-12-04', '2026-12-04'],
    ['2026-2-9', '2026-02-09'],
    [' 29.02.2028 ', '2028-02-29'],
  ])('%s → %s', (m, b) => expect(tarihCoz(m)).toBe(b))

  it.each(['', '31.02.2026', '29.02.2027', '00.01.2026', '12.13.2026', '1.1.26', 'dün', '2026/12/04'])('%s geçersiz', m =>
    expect(tarihCoz(m)).toBeNull(),
  )
})

describe('tarihYaz', () => {
  it('gg.aa.yyyy yazar', () => {
    expect(tarihYaz('2026-01-04')).toBe('04.01.2026')
    expect(tarihYaz(null)).toBe('')
    expect(tarihYaz('bozuk')).toBe('')
  })
  it('bugün yerel takvim günüdür', () => {
    expect(bugun(new Date(2026, 11, 4, 23, 59))).toBe('2026-12-04')
  })
})

describe('takvim', () => {
  it('42 gün, pazartesi başlar', () => {
    const g = takvimGunleri({ yil: 2026, ay: 12 })
    expect(g).toHaveLength(42)
    // 1 Aralık 2026 salıdır: ilk hücre 30 Kasım pazartesi.
    expect(g[0]).toEqual({ tarih: '2026-11-30', gun: 30, disarida: true })
    expect(g[1]).toEqual({ tarih: '2026-12-01', gun: 1, disarida: false })
    expect(g[41]!.tarih).toBe('2027-01-10')
    expect(g.filter(x => !x.disarida)).toHaveLength(31)
  })
  it('ay pazartesi başlıyorsa taşan gün yoktur', () => {
    expect(takvimGunleri({ yil: 2026, ay: 6 })[0]!.tarih).toBe('2026-06-01')
  })
  it('ay kaydırma yıl sınırını geçer', () => {
    expect(ayKaydir({ yil: 2026, ay: 12 }, 1)).toEqual({ yil: 2027, ay: 1 })
    expect(ayKaydir({ yil: 2026, ay: 1 }, -1)).toEqual({ yil: 2025, ay: 12 })
  })
  it('başlık ve gün sayısı', () => {
    expect(ayBasligi({ yil: 2026, ay: 12 })).toBe('aralık 2026')
    expect(ayBasligi({ yil: 2026, ay: 2 })).toBe('şubat 2026')
    expect(aydakiGun(2028, 2)).toBe(29)
  })
})
