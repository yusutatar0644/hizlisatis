import { describe, expect, it } from 'vitest'
import { adresGecerli, ayniOrigin, firmaUidGecerli, originCoz, rpcYoluGecerli } from './adres'

describe('firma adresi', () => {
  it('tam adresi origin e indirir', () => {
    expect(originCoz(' https://Demo.Ornek.com/ticari/ ')).toBe('https://demo.ornek.com')
    expect(originCoz('https://demo.nho.test:8443')).toBe('https://demo.nho.test:8443')
  })
  it('kısa adı tamamlamaz', () => {
    expect(adresGecerli('demo')).toBe(false)
    expect(adresGecerli('demo.ornek.com')).toBe(false)
    expect(adresGecerli('')).toBe(false)
  })
  it('yalnız loopback için http kabul eder', () => {
    expect(adresGecerli('http://demo.ornek.com')).toBe(false)
    expect(originCoz('http://127.0.0.1:6210')).toBe('http://127.0.0.1:6210')
    expect(adresGecerli('http://localhost:1')).toBe(true)
  })
  it('kullanıcı bilgisi, sorgu ve parçayı reddeder', () => {
    expect(adresGecerli('https://a:b@demo.ornek.com')).toBe(false)
    expect(adresGecerli('https://demo.ornek.com/?x=1')).toBe(false)
    expect(adresGecerli('https://demo.ornek.com/#x')).toBe(false)
    expect(adresGecerli('ftp://demo.ornek.com')).toBe(false)
  })
  it('origin karşılaştırır', () => {
    expect(ayniOrigin('https://Demo.ornek.com/', 'https://demo.ornek.com/ticari')).toBe(true)
    expect(ayniOrigin('https://demo.ornek.com', 'https://diger.ornek.com')).toBe(false)
  })
  it('firma kimliği ve rpc yolu', () => {
    expect(firmaUidGecerli('0f8fad5b-d9cb-469f-a165-70867728950e')).toBe(true)
    expect(firmaUidGecerli('0F8FAD5B-D9CB-469F-A165-70867728950E')).toBe(false)
    expect(rpcYoluGecerli('/ticari.v1.kimlik.OturumServisi/Baslat')).toBe(true)
    expect(rpcYoluGecerli('/grpc.health.v1.Health/Check')).toBe(false)
    expect(rpcYoluGecerli('/ticari.v1.kimlik.OturumServisi/Baslat/../x')).toBe(false)
  })
})
