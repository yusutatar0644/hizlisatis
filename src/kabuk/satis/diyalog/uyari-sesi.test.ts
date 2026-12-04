import { afterEach, describe, expect, it, vi } from 'vitest'
import { HATA_TONLARI, hataSesiCal } from './uyari-sesi'

afterEach(() => vi.unstubAllGlobals())

describe('uyari-sesi', () => {
  it('ses bağlamı yoksa sessizce döner', () => {
    vi.stubGlobal('AudioContext', undefined)
    expect(() => hataSesiCal()).not.toThrow()
  })

  it('iki ton (tiz → pes) art arda zamanlanır', () => {
    const baslar: number[] = []
    const frekanslar: number[] = []
    class SahteBaglam {
      currentTime = 10
      destination = {}
      state = 'running'
      resume = async () => undefined
      createOscillator() {
        let hz = 0
        const sira = frekanslar.push(0) - 1
        const o = {
          type: '',
          frequency: {
            get value() {
              return hz
            },
            set value(v: number) {
              hz = v
              frekanslar[sira] = v
            },
          },
          connect: (x: unknown) => x,
          start: (an: number) => baslar.push(an),
          stop: () => undefined,
        }
        return o as unknown as OscillatorNode
      }
      createGain() {
        const g = { gain: { setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined }, connect: (x: unknown) => x }
        return g as unknown as GainNode
      }
    }
    vi.stubGlobal('AudioContext', SahteBaglam)
    hataSesiCal()
    expect(frekanslar).toEqual([1200, 650])
    expect(baslar[0]).toBe(10)
    expect(baslar[1]).toBeCloseTo(10 + HATA_TONLARI[0][1] / 1000, 5)
  })

  it('bağlam hata verirse yutulur', () => {
    vi.stubGlobal('AudioContext', class { constructor() { throw new Error('engelli') } })
    expect(() => hataSesiCal()).not.toThrow()
  })
})
