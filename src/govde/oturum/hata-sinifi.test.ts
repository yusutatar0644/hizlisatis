import { Code, ConnectError } from '@connectrpc/connect'
import { describe, expect, it } from 'vitest'
import { ErisilemezHatasi, ErisimReddiHatasi, PaketteYokHatasi, RpcHatasi } from '@/tel/api/connect'
import { AgHatasi, YetkiHatasi } from '@/tel/api/istemci'
import { bildirilmeli, hataSinifi, sunucuMesaji } from './hata-sinifi'

describe('hata sınıfı', () => {
  it('ağ, sunucu, erişim, iptal ve beklenmeyen ayrılır', () => {
    expect(hataSinifi(new AgHatasi('x'))).toBe('ag')
    expect(hataSinifi(new ErisilemezHatasi('bakım', 'MAINTENANCE'))).toBe('sunucu')
    expect(hataSinifi(new RpcHatasi(Code.Unauthenticated, 'hatalı'))).toBe('sunucu')
    expect(hataSinifi(new YetkiHatasi('yok'))).toBe('sunucu')
    expect(hataSinifi(new PaketteYokHatasi('paket', 'stores'))).toBe('sunucu')
    expect(hataSinifi(new ErisimReddiHatasi('saat dışı', 'ACCESS_TIME_DENIED', 'saat'))).toBe('erisim')
    expect(hataSinifi(new ConnectError('iptal', Code.Canceled))).toBe('iptal')
    const abort = new Error('durdu')
    abort.name = 'AbortError'
    expect(hataSinifi(abort)).toBe('iptal')
    expect(hataSinifi(new TypeError('x is undefined'))).toBe('beklenmeyen')
    expect(hataSinifi('metin')).toBe('beklenmeyen')
  })
  it('yalnız beklenmeyen hata bildirilir (Y7)', () => {
    expect(bildirilmeli(new TypeError('x'))).toBe(true)
    expect(bildirilmeli(new RpcHatasi(Code.InvalidArgument, 'ret'))).toBe(false)
    expect(bildirilmeli(new AgHatasi('ağ'))).toBe(false)
    expect(bildirilmeli(new ConnectError('iptal', Code.Canceled))).toBe(false)
  })
  it('e-posta ailesinin nedeni Türkçe cümleye, öteki sunucu mesajına çıkar', () => {
    expect(sunucuMesaji(new RpcHatasi(Code.InvalidArgument, 'code invalid', 'EMAIL_CODE_INVALID'))).toBe('Kod yanlış. Kontrol edip yeniden girin.')
    expect(sunucuMesaji(new RpcHatasi(Code.Unauthenticated, 'Kullanıcı adı veya şifre hatalı'))).toBe('Kullanıcı adı veya şifre hatalı')
  })
})
