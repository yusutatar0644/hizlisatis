import { describe, expect, it } from 'vitest'
import { gorunumKipi, paletSecenekleri, yerelAyarKayitlari, yerelAyarOku } from './yerel-ayar'

describe('yerel ayarlar', () => {
  it('boş depo varsayılanları verir: seçim yoksa görünüm gündüzdür', () => {
    expect(yerelAyarOku({})).toEqual({ gorunum: 'aydinlik', palet: '', tedarikcileriGoster: false })
  })

  it('açıkça seçilmiş Sistem (boş kayıt) korunur', () => {
    expect(yerelAyarOku({ Gorunum: '' }).gorunum).toBe('sistem')
  })

  it('Hızlı Satış yazımını okur ve aynı biçimde yazar', () => {
    const a = yerelAyarOku({ Gorunum: 'karanlik', Palet: 'blue', TedarikcileriGoster: 'True' })
    expect(a).toEqual({ gorunum: 'karanlik', palet: 'blue', tedarikcileriGoster: true })
    expect(yerelAyarKayitlari(a)).toEqual({ Gorunum: 'karanlik', Palet: 'blue', TedarikcileriGoster: 'True' })
    expect(yerelAyarKayitlari({ gorunum: 'sistem', palet: '', tedarikcileriGoster: false })).toEqual({ Gorunum: '', Palet: '', TedarikcileriGoster: 'False' })
  })

  it('bilinmeyen görünüm sistem sayılır; kip eşlemesi', () => {
    expect(yerelAyarOku({ Gorunum: 'garip' }).gorunum).toBe('sistem')
    expect(gorunumKipi('aydinlik')).toBe('gunduz')
    expect(gorunumKipi('karanlik')).toBe('gece')
    expect(gorunumKipi('sistem')).toBe('sistem')
  })

  it('palet seçenekleri yedi palettir', () => {
    expect(paletSecenekleri()).toHaveLength(7)
  })
})
