import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  DURUM_HAZIR,
  DURUM_OKUNAMADI,
  DURUM_SORGULARI,
  durumHataKodu,
  durumMetni,
  durumSor,
  escposDurumCoz,
  type DurumBayragi,
} from './durum'
import { GelenTampon, tamponluSorgu, type Tasima } from './tasima'

/** "Durum sorgusu sözleşmesi" ortak test örnekleri — istemciler birebir doğrular (HizliPOS: yalnız ESC/POS). */
const bayt = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0))
const kume = (...b: DurumBayragi[]) => new Set(b)


describe('durum sorgusu sözleşmesinin ortak test örnekleri', () => {
  it('ESC/POS', () => {
    expect(escposDurumCoz(0x12, 0x12)).toEqual(kume())
    expect(escposDurumCoz(0x72, 0x12)).toEqual(kume('kagitYok'))
    expect(escposDurumCoz(0x12, 0x16)).toEqual(kume('kapakAcik'))
  })

})

describe('sorgu baytları', () => {
  it('ESC/POS iki sorgu', () => {
    const b = (d: keyof typeof DURUM_SORGULARI) => DURUM_SORGULARI[d].map((s) => Array.from(s.baytlar))
    expect(b('escpos')).toEqual([
      [0x10, 0x04, 0x04],
      [0x10, 0x04, 0x02],
    ])
  })
})

describe('eksik ve bozuk yanıt → bilinmiyor', () => {
  it('ESC/POS: sabit bitleri tutmayan ya da eksik yanıt', () => {
    expect(escposDurumCoz(0x00, 0x12)).toBe('bilinmiyor')
    expect(escposDurumCoz(0x12, 0x92)).toBe('bilinmiyor')
    expect(escposDurumCoz(0x12, undefined)).toBe('bilinmiyor')
  })

})

describe('durum metni ve engel', () => {
  it('Türkçe metinler', () => {
    expect(durumMetni(kume())).toBe('Hazır')
    expect(DURUM_HAZIR).toBe('Hazır')
    expect(durumMetni('bilinmiyor')).toBe('Durum okunamadı (yazıcı bu bağlantıda durum bildirmiyor)')
    expect(DURUM_OKUNAMADI).toBe('Durum okunamadı (yazıcı bu bağlantıda durum bildirmiyor)')
    expect(durumMetni(kume('kagitYok'))).toBe('Kâğıt yok')
    expect(durumMetni(kume('kapakAcik'))).toBe('Kapak açık')
    expect(durumMetni(kume('duraklatildi'))).toBe('Duraklatılmış')
    expect(durumMetni(kume('sikisma'))).toBe('Kâğıt sıkışmış')
    expect(durumMetni(kume('kagitYok', 'kapakAcik'))).toBe('Kapak açık, Kâğıt yok')
  })

  it('hazır ve bilinmiyor gönderimi durdurmaz; bayrakta önce fiziksel neden', () => {
    expect(durumHataKodu(kume())).toBeNull()
    expect(durumHataKodu('bilinmiyor')).toBeNull()
    expect(durumHataKodu(kume('kagitYok'))).toBe('kagitYok')
    expect(durumHataKodu(kume('sikisma', 'duraklatildi'))).toBe('sikisma')
    expect(durumHataKodu(kume('duraklatildi'))).toBe('duraklatildi')
  })
})

/** Yanıtı parçalar hâlinde, gecikmeyle teslim eden sahte taşıma. */
function yanitlayan(yanitlar: (number[] | string)[][], gecikmeMs = 10) {
  const tampon = new GelenTampon()
  const giden: number[][] = []
  let sira = 0
  const t: Tasima = {
    gonder: async (v) => {
      giden.push(Array.from(v))
      const parcalar = yanitlar[sira++] ?? []
      parcalar.forEach((p, i) => setTimeout(() => tampon.ekle(typeof p === 'string' ? bayt(p) : Uint8Array.from(p)), gecikmeMs * (i + 1)))
    },
    kapat: async () => {},
    sorgula: (b, ms, tamam) => tamponluSorgu(tampon, t.gonder, b, ms, tamam),
  }
  return { t, giden }
}

describe('durumSor', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('ESC/POS iki sorguyu sırayla sorar', async () => {
    const { t, giden } = yanitlayan([[[0x12]], [[0x16]]])
    expect(await durumSor(t, 'escpos')).toEqual(kume('kapakAcik'))
    expect(giden).toEqual([
      [0x10, 0x04, 0x04],
      [0x10, 0x04, 0x02],
    ])
  })

  it('okuma kanalı yoksa bilinmiyor', async () => {
    expect(await durumSor({ gonder: async () => {}, kapat: async () => {} }, 'escpos')).toBe('bilinmiyor')
  })

  it('1500 ms içinde tam yanıt yoksa bilinmiyor (taşıma kendi süresini aşsa da)', async () => {
    vi.useFakeTimers()
    const asili: Tasima = { gonder: async () => {}, kapat: async () => {}, sorgula: () => new Promise(() => {}) }
    const s = durumSor(asili, 'escpos')
    await vi.advanceTimersByTimeAsync(1500)
    expect(await s).toBe('bilinmiyor')
  })

  it('ESC/POS ikinci yanıt gelmezse bilinmiyor; taşıma hatası yükselmez', async () => {
    vi.useFakeTimers()
    const { t } = yanitlayan([[[0x12]]])
    const s = durumSor(t, 'escpos')
    await vi.advanceTimersByTimeAsync(1500)
    expect(await s).toBe('bilinmiyor')
    const hatali: Tasima = { gonder: async () => {}, kapat: async () => {}, sorgula: async () => Promise.reject(new Error('GATT')) }
    expect(await durumSor(hatali, 'escpos')).toBe('bilinmiyor')
  })
})
