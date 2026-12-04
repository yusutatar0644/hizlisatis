import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ERISIM_UYARI_ESIGI_MS, erisimBandiMetni, erisimSaatiMetni, erisimUyarisiGorunur, erisimUyarisiniPlanla, saatBulunmaEkli } from './erisim-uyarisi'

/** Erişim süresi uyarısı (G70, plan K1/K12): bitişten 10 dakika önce kalıcı bant. */

describe('bant metni', () => {
  it('saat firmanın İstanbul saatiyle yazılır', () => {
    // 15:00 UTC = 18:00 İstanbul (UTC+3, yaz saati yok).
    expect(erisimSaatiMetni(new Date('2026-12-01T15:00:00Z'))).toBe('18:00')
    expect(erisimBandiMetni(new Date('2026-12-01T15:00:00Z'))).toBe("Erişim süreniz 18:00'de bitiyor — açık işinizi kaydedin")
  })
  it('bulunma eki okunuşun son sözcüğüne uyar', () => {
    expect(saatBulunmaEkli('18:00')).toBe("18:00'de")
    expect(saatBulunmaEkli('17:30')).toBe("17:30'da")
    expect(saatBulunmaEkli('13:00')).toBe("13:00'te")
    expect(saatBulunmaEkli('09:00')).toBe("09:00'da")
    expect(saatBulunmaEkli('10:00')).toBe("10:00'da")
    expect(saatBulunmaEkli('12:45')).toBe("12:45'te")
    expect(saatBulunmaEkli('20:00')).toBe("20:00'de")
    expect(saatBulunmaEkli('06:40')).toBe("06:40'ta")
    expect(saatBulunmaEkli('00:00')).toBe("00:00'da")
  })
})

describe('uyarı zamanlayıcısı', () => {
  const T0 = new Date('2026-12-01T14:00:00Z').getTime()
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(T0)
  })
  afterEach(() => vi.useRealTimers())

  it('görünürlük eşiğe göre: 10 dakika ve daha az kaldıysa görünür', () => {
    const bitis = new Date(T0 + 30 * 60_000)
    expect(erisimUyarisiGorunur(bitis, new Date(T0))).toBe(false)
    expect(erisimUyarisiGorunur(bitis, new Date(T0 + 20 * 60_000))).toBe(true)
    expect(erisimUyarisiGorunur(null, new Date(T0))).toBe(false)
  })

  it('bitiş yoksa bant kapalıdır, Ben sorulmaz', () => {
    const onGorunur = vi.fn()
    const tazele = vi.fn()
    erisimUyarisiniPlanla(null, { onGorunur, tazele })
    vi.advanceTimersByTime(24 * 60 * 60_000)
    expect(onGorunur).toHaveBeenCalledWith(false)
    expect(tazele).not.toHaveBeenCalled()
  })

  it('uyarı anında Ben tazelenir ve bant açılır; bitiş geçince Ben yeniden sorulur', () => {
    const onGorunur = vi.fn()
    const tazele = vi.fn()
    erisimUyarisiniPlanla(new Date(T0 + 30 * 60_000), { onGorunur, tazele })
    expect(onGorunur).toHaveBeenLastCalledWith(false)
    vi.advanceTimersByTime(20 * 60_000 - 1)
    expect(tazele).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(tazele).toHaveBeenCalledTimes(1)
    expect(onGorunur).toHaveBeenLastCalledWith(true)
    vi.advanceTimersByTime(ERISIM_UYARI_ESIGI_MS + 1000)
    expect(tazele).toHaveBeenCalledTimes(2)
  })

  it('eşiğin içinde kurulursa bant hemen açılır', () => {
    const onGorunur = vi.fn()
    const tazele = vi.fn()
    erisimUyarisiniPlanla(new Date(T0 + 5 * 60_000), { onGorunur, tazele })
    expect(onGorunur).toHaveBeenLastCalledWith(true)
    expect(tazele).not.toHaveBeenCalled()
    vi.advanceTimersByTime(5 * 60_000 + 1000)
    expect(tazele).toHaveBeenCalledTimes(1)
  })

  it('temizleyici zamanlayıcıyı durdurur (bitiş değişince yeniden kurulur)', () => {
    const tazele = vi.fn()
    const birak = erisimUyarisiniPlanla(new Date(T0 + 30 * 60_000), { onGorunur: vi.fn(), tazele })
    birak()
    vi.advanceTimersByTime(60 * 60_000)
    expect(tazele).not.toHaveBeenCalled()
  })
})
