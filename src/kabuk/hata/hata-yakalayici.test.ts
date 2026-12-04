import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Code } from '@connectrpc/connect'
import { RpcHatasi } from '@/tel/api/connect'
import { hataRaporu, hataYakala } from './hata-yakalayici'

const bildir = vi.fn(async () => {})
beforeEach(() => {
  bildir.mockClear()
  ;(globalThis as unknown as { window: unknown }).window = { hizlipos: { hata: { bildir } } }
})
afterEach(() => {
  delete (globalThis as unknown as { window?: unknown }).window
})

describe('hata yakalayıcı (Y7)', () => {
  it('beklenmeyen hata bildirilir; yer verilmezse çağırandan alınır', () => {
    function kaydetIsi() {
      hataYakala(new TypeError('x tanımsız'))
    }
    kaydetIsi()
    expect(bildir).toHaveBeenCalledTimes(1)
    const r = (bildir.mock.calls[0] as unknown as [{ tur: string; mesaj: string; yer: string }])[0]
    expect(r.tur).toBe('TypeError')
    expect(r.mesaj).toBe('x tanımsız')
    expect(r.yer).toContain('kaydetIsi')
  })

  it('sunucu reddi, ağ kesintisi ve iptal bildirilmez', () => {
    hataYakala(new RpcHatasi(Code.PermissionDenied, 'yetki yok'), 'yer')
    hataYakala(new RpcHatasi(Code.Unavailable, 'ağ'), 'yer')
    hataYakala(new RpcHatasi(Code.Canceled, 'iptal'), 'yer')
    expect(bildir).not.toHaveBeenCalled()
  })

  it('rapor yalnız tür, mesaj, yer ve yığın taşır', () => {
    expect(Object.keys(hataRaporu(new Error('m'), 'y')).sort()).toEqual(['mesaj', 'tur', 'yer', 'yigin'])
    expect(hataRaporu('düz', 'y')).toEqual({ tur: 'string', mesaj: 'düz', yer: 'y', yigin: '' })
  })
})
