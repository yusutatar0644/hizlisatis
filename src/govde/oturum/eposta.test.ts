import { describe, expect, it } from 'vitest'
import {
  dakikaYuvarla,
  EPOSTA_NEDEN,
  epostaAdimiCoz,
  epostaBicimiGecerli,
  epostaBorclu,
  epostaKapisiMi,
  epostaNedenMesaji,
  GeriSayim,
  gidenEposta,
  ikinciAdimiYenile,
  kodTemizle,
} from './eposta'

describe('e-posta adımı', () => {
  it('tel sayısını çözer, bilinmeyen adım değildir', () => {
    expect(epostaAdimiCoz(0)).toBe('yok')
    expect(epostaAdimiCoz(1)).toBe('giris')
    expect(epostaAdimiCoz(2)).toBe('dogrulama')
    expect(epostaAdimiCoz(3)).toBe('onerilen')
    expect(epostaAdimiCoz(9)).toBe('yok')
    expect(epostaAdimiCoz(undefined)).toBe('yok')
  })
  it('yalnız giriş ve zorunlu doğrulama borçludur', () => {
    expect(epostaBorclu('giris')).toBe(true)
    expect(epostaBorclu('dogrulama')).toBe(true)
    expect(epostaBorclu('onerilen')).toBe(false)
    expect(epostaBorclu('yok')).toBe(false)
  })
})

describe('neden kodları', () => {
  it('kapı nedenleri tanınır', () => {
    expect(epostaKapisiMi(EPOSTA_NEDEN.GirisiGerekli)).toBe(true)
    expect(epostaKapisiMi(EPOSTA_NEDEN.DogrulamasiGerekli)).toBe(true)
    expect(epostaKapisiMi(EPOSTA_NEDEN.KodYanlis)).toBe(false)
  })
  it('ailenin her kodunun cümlesi vardır, hız sınırı ve yabancı kod sunucu mesajına kalır', () => {
    for (const k of Object.values(EPOSTA_NEDEN)) {
      if (k === EPOSTA_NEDEN.HizSiniri) expect(epostaNedenMesaji(k)).toBeNull()
      else expect(epostaNedenMesaji(k)).toMatch(/\.$/)
    }
    expect(epostaNedenMesaji('ACCESS_IP_DENIED')).toBeNull()
    expect(epostaNedenMesaji('')).toBeNull()
  })
})

describe('kod kutusu', () => {
  it('boşlukları atar, tam altı rakam ister', () => {
    expect(kodTemizle(' 123 456 ')).toBe('123456')
    expect(kodTemizle('12345')).toBeNull()
    expect(kodTemizle('1234567')).toBeNull()
    expect(kodTemizle('12a456')).toBeNull()
    expect(kodTemizle(null)).toBeNull()
  })
  it('saniye yukarı yuvarlanmış dakikaya çevrilir', () => {
    expect(dakikaYuvarla(0)).toBe(1)
    expect(dakikaYuvarla(60)).toBe(1)
    expect(dakikaYuvarla(61)).toBe(2)
    expect(dakikaYuvarla(600)).toBe(10)
  })
})

describe('geri sayım', () => {
  it('kalan süre saatten hesaplanır', () => {
    const g = new GeriSayim()
    expect(g.kalan(0)).toBe(0)
    g.baslat(30, 1_000)
    expect(g.kalan(1_000)).toBe(30)
    expect(g.kalan(1_500)).toBe(30)
    expect(g.kalan(30_999)).toBe(1)
    expect(g.bitti(31_000)).toBe(true)
  })
  it('negatif süre hemen biter', () => {
    const g = new GeriSayim()
    g.baslat(-5, 0)
    expect(g.kalan(0)).toBe(0)
  })
})

describe('gönderilecek adres', () => {
  it('karttaki adres boş gider; değişiklikte kutudaki gider', () => {
    expect(gidenEposta(' A@b.com ', 'a@B.com', false)).toBe('')
    expect(gidenEposta('yeni@b.com', 'a@b.com', false)).toBe('yeni@b.com')
    expect(gidenEposta('a@b.com', 'a@b.com', true)).toBe('a@b.com')
    expect(gidenEposta('a@b.com', '', false)).toBe('a@b.com')
  })
  it('biçim denetimi kabadır', () => {
    expect(epostaBicimiGecerli('a@b')).toBe(true)
    expect(epostaBicimiGecerli('  ')).toBe(false)
    expect(epostaBicimiGecerli('ab.com')).toBe(false)
  })
  it('yeniden gönderim bileti korur, boş maske eskisini bırakmaz', () => {
    const a = { bilet: 'b', maskeliEposta: 'a***@b.com', kodSuresiSn: 600, yenidenGonderSn: 60, cihazHatirlanabilir: true }
    expect(ikinciAdimiYenile(a, { maskeliEposta: '', yenidenGonderSn: 90, sureSn: 300 })).toEqual({ ...a, kodSuresiSn: 300, yenidenGonderSn: 90 })
    expect(ikinciAdimiYenile(a, { maskeliEposta: 'x***@y.com', yenidenGonderSn: 1, sureSn: 2 }).maskeliEposta).toBe('x***@y.com')
  })
})
