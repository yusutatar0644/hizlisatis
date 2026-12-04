import { describe, expect, it } from 'vitest'
import { HATIRLA_ANAHTARLARI as A, hatirlaKayitlari, hatirlanabilirMi, hatirlananiOku } from './hatirla'

describe('kullanıcı adı hatırlama', () => {
  it('kayıt yoksa kutu işaretli, ad boş gelir', () => {
    expect(hatirlananiOku({})).toEqual({ hatirla: true, kullanici: '' })
  })

  it('hatırlanan ad gelir; kutu kapalıysa gelmez', () => {
    expect(hatirlananiOku({ [A.hatirla]: 'True', [A.sonKullanici]: 'kasiyer' })).toEqual({ hatirla: true, kullanici: 'kasiyer' })
    expect(hatirlananiOku({ [A.hatirla]: 'False', [A.sonKullanici]: 'kasiyer' })).toEqual({ hatirla: false, kullanici: '' })
  })

  it('yönetici hesabı hatırlanmaz', () => {
    expect(hatirlanabilirMi('admin')).toBe(false)
    expect(hatirlanabilirMi(' Admin ')).toBe(false)
    expect(hatirlanabilirMi('')).toBe(false)
    expect(hatirlananiOku({ [A.sonKullanici]: 'ADMIN' }).kullanici).toBe('')
  })

  it('yazımda kutu kapalıysa ad silinir', () => {
    expect(hatirlaKayitlari(' kasiyer ', true)).toEqual({ [A.hatirla]: 'True', [A.sonKullanici]: 'kasiyer' })
    expect(hatirlaKayitlari('kasiyer', false)).toEqual({ [A.hatirla]: 'False', [A.sonKullanici]: null })
    expect(hatirlaKayitlari('Admin', true)).toEqual({ [A.hatirla]: 'True', [A.sonKullanici]: null })
  })
})
