import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { oturumIzle } from './izleyici'

function olayHedefi() {
  const d = new Map<string, Set<() => void>>()
  return {
    addEventListener: (ad: string, f: () => void) => {
      if (!d.has(ad)) d.set(ad, new Set())
      d.get(ad)!.add(f)
    },
    removeEventListener: (ad: string, f: () => void) => d.get(ad)?.delete(f),
    yay: (ad: string) => d.get(ad)?.forEach((f) => f()),
    sayi: (ad: string) => d.get(ad)?.size ?? 0,
  }
}

describe('oturum izleyicisi', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('hemen, aralıkla ve odakta sorar; eşzamanlı sorgu açmaz', async () => {
    let cozucu: () => void = () => {}
    const sor = vi.fn(() => new Promise<void>((r) => (cozucu = r)))
    const p = olayHedefi()
    const b = { ...olayHedefi(), visibilityState: 'visible' as DocumentVisibilityState }
    const dur = oturumIzle({ sor, aralikMs: 1000, hedef: { pencere: p as never, belge: b as never } })
    expect(sor).toHaveBeenCalledTimes(1)
    p.yay('focus')
    expect(sor).toHaveBeenCalledTimes(1) // ilk sorgu sürüyor
    cozucu()
    await Promise.resolve()
    await Promise.resolve()
    p.yay('focus')
    expect(sor).toHaveBeenCalledTimes(2)
    cozucu()
    await Promise.resolve()
    await Promise.resolve()
    vi.advanceTimersByTime(1000)
    expect(sor).toHaveBeenCalledTimes(3)
    cozucu()
    await Promise.resolve()
    await Promise.resolve()
    b.yay('visibilitychange')
    expect(sor).toHaveBeenCalledTimes(4)
    dur()
    expect(p.sayi('focus')).toBe(0)
    expect(b.sayi('visibilitychange')).toBe(0)
    vi.advanceTimersByTime(5000)
    expect(sor).toHaveBeenCalledTimes(4)
  })

  it('hata yutulur, gizli pencere sormaz', async () => {
    const sor = vi.fn(() => Promise.reject(new Error('ağ')))
    const b = { ...olayHedefi(), visibilityState: 'hidden' as DocumentVisibilityState }
    const dur = oturumIzle({ sor, hemen: false, hedef: { belge: b as never } })
    b.yay('visibilitychange')
    expect(sor).not.toHaveBeenCalled()
    dur()
  })
})
