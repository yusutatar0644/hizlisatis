// Şablon resim öğesi (evrak şablonu kılavuzu "Resim öğesi"): JSON biçimi,
// `sigdir` varsayılanı, boyut sınırları ve kodlama kararı, yeni öğenin
// kutusu ve HTML çizimi.

import { describe, expect, it } from 'vitest'

import { bantIcHtml } from '../evrak/render'
import { evrakTasarimCoz, varsayilanEvrakTasarim } from '../evrak/tasarim'
import {
  kodlamaSec,
  kucultmeOlcusu,
  RESIM_COK_BUYUK_MESAJI,
  RESIM_EN_COK_KARAKTER,
  RESIM_TOPLAM_EN_COK_KARAKTER,
  RESIM_TOPLAM_SINIR_MESAJI,
  resimHtml,
  resimToplami,
  resimVerisiGecerliMi,
  sigdirCoz,
  yeniResimKutusu,
} from './sablon-resim'
import { DUZEN_SURUMU, DUZEN_SURUMU_ANAHTARI } from './sablon-surumu'

const surumlu = <T extends object>(d: T) => ({ ...d, [DUZEN_SURUMU_ANAHTARI]: DUZEN_SURUMU })

const PNG = 'data:image/png;base64,iVBORw0KGgo='
const JPEG = 'data:image/jpeg;base64,/9j/4AAQ'
const resim = (ek: object = {}) => ({ id: 'r1', tur: 'resim', x: 1, y: 2, w: 40, h: 15, veri: PNG, sigdir: 'oran', ...ek })

/** `n` karakterlik geçerli PNG verisi. */
const pngUzunlukta = (n: number) => {
  const onek = 'data:image/png;base64,'
  return onek + 'A'.repeat(n - onek.length)
}

describe('resim öğesi — model', () => {
  it('sigdir yoksa ya da tanınmıyorsa oran', () => {
    expect(sigdirCoz(undefined)).toBe('oran')
    expect(sigdirCoz('Uzat')).toBe('oran')
    expect(sigdirCoz('uzat')).toBe('uzat')
  })

  it('veri: PNG/JPEG öneki ve boşluksuz standart base64', () => {
    expect(resimVerisiGecerliMi(PNG)).toBe(true)
    expect(resimVerisiGecerliMi(JPEG)).toBe(true)
    for (const v of ['data:image/gif;base64,R0lG', 'data:image/png;base64,', 'data:image/png;base64,iVBO Rw0K', 'data:image/png;base64,iVBORw0KGg', 'data:image/png,iVBORw0KGgo=', 'data:image/svg+xml;base64,PHN2', 42, null]) {
      expect([v, resimVerisiGecerliMi(v)]).toEqual([v, false])
    }
  })

  it('evrak çözücüsü bant öğelerindeki resmi korur; bilinmeyen sigdir oran, metin olmayan veri boş', () => {
    const v = varsayilanEvrakTasarim('invoice')
    v.bantlar.baslik.elemanlar = [...v.bantlar.baslik.elemanlar, resim({ sigdir: 'garip' }) as never]
    v.bantlar.dipnot.elemanlar = [resim({ id: 'r3', veri: 5 }) as never]
    const t = evrakTasarimCoz('invoice', JSON.stringify(surumlu(v)))
    expect(t.bantlar.baslik.elemanlar.at(-1)).toEqual(resim())
    expect(t.bantlar.dipnot.elemanlar[0]).toEqual(resim({ id: 'r3', veri: '' }))
  })
})

describe('resim öğesi — boyut sınırları', () => {
  it('tek resim 400 000, şablon toplamı 1 200 000 karakter', () => {
    expect(RESIM_EN_COK_KARAKTER).toBe(400_000)
    expect(RESIM_TOPLAM_EN_COK_KARAKTER).toBe(1_200_000)
  })

  it('PNG sığıyorsa PNG; JPEG yalnız gerektiğinde üretilir', () => {
    let jpeg = 0
    expect(kodlamaSec(pngUzunlukta(RESIM_EN_COK_KARAKTER), () => (jpeg++, JPEG), 0)).toHaveLength(RESIM_EN_COK_KARAKTER)
    expect(jpeg).toBe(0)
    expect(kodlamaSec(pngUzunlukta(RESIM_EN_COK_KARAKTER + 1), () => (jpeg++, JPEG), 0)).toBe(JPEG)
    expect(jpeg).toBe(1)
  })

  it('JPEG de sınırı aşarsa "Resim çok büyük"', () => {
    const buyuk = pngUzunlukta(RESIM_EN_COK_KARAKTER + 1)
    expect(() => kodlamaSec(buyuk, () => buyuk.replace('png', 'jpeg'), 0)).toThrow(RESIM_COK_BUYUK_MESAJI)
    expect(RESIM_COK_BUYUK_MESAJI).toBe('Resim çok büyük; daha küçük bir dosya seçin.')
  })

  it('öteki resimlerle toplam sınır aşılırsa "toplam sınır"', () => {
    const v = pngUzunlukta(300_000)
    expect(kodlamaSec(v, () => JPEG, RESIM_TOPLAM_EN_COK_KARAKTER - 300_000)).toBe(v)
    expect(() => kodlamaSec(v, () => JPEG, RESIM_TOPLAM_EN_COK_KARAKTER - 299_999)).toThrow(RESIM_TOPLAM_SINIR_MESAJI)
    expect(RESIM_TOPLAM_SINIR_MESAJI).toBe('Şablondaki resimler toplam sınırı aşıyor.')
  })

  it('toplam yalnız resim öğelerinin veri uzunluğunu sayar', () => {
    expect(resimToplami([resim(), resim({ veri: JPEG }), { tur: 'metin', veri: 'xxxx' }])).toBe(PNG.length + JPEG.length)
  })

  it('uzun kenarı 1000 pikseli aşan resim oranıyla küçültülür', () => {
    expect(kucultmeOlcusu(800, 600)).toEqual({ w: 800, h: 600 })
    expect(kucultmeOlcusu(4000, 3000)).toEqual({ w: 1000, h: 750 })
    expect(kucultmeOlcusu(500, 2000)).toEqual({ w: 250, h: 1000 })
  })
})

describe('resim öğesi — yeni öğe ve çizim', () => {
  it('yeni öğe 40 mm genişlikte, resmin oranıyla; alana sığmazsa küçülür', () => {
    expect(yeniResimKutusu(200, 100, 190, 47)).toEqual({ x: 2, y: 2, w: 40, h: 20 })
    expect(yeniResimKutusu(100, 100, 70, 36)).toEqual({ x: 2, y: 0, w: 36, h: 36 })
    expect(yeniResimKutusu(400, 100, 30, 20)).toEqual({ x: 0, y: 2, w: 30, h: 7.5 })
  })

  it('HTML: oran → contain, uzat → fill; geçersiz veri boş kalır', () => {
    expect(resimHtml(resim())).toContain(`<img src="${PNG}" alt=""`)
    expect(resimHtml(resim())).toContain('object-fit:contain')
    expect(resimHtml(resim({ sigdir: 'uzat' }))).toContain('object-fit:fill')
    expect(resimHtml(resim({ veri: 'data:image/png;base64,"><script>' }))).toBe('')
    expect(bantIcHtml([resim() as never], {})).toContain('left:1mm;top:2mm;width:40mm;height:15mm')
  })
})
