/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { hataDuzeltmeBaytlari, karekodKipi, karekodKodla, karekodModulleri, karekodSurumu, modulMetni } from './karekod'

/**
 * KAREKOD — etiket kılavuzu "Ortak çizim kuralı" → "Karekod satırı". Kurulu
 * kasa (hizlisatis `RuloKarekod`, ZXing.Net) referanstır; ortak örneklerdeki
 * (ticaricore/docs/kilavuz/rulo-belge/) modül matrisleri birebir tutmalıdır.
 */

describe('kip seçimi (ZXing chooseMode)', () => {
  it('yalnız rakam → Numeric', () => expect(karekodKipi('1234567890')).toBe('Numeric'))
  it('alfanümerik tablo → Alphanumeric', () => {
    expect(karekodKipi('HTTPS://NHO.COM/A-1')).toBe('Alphanumeric')
    expect(karekodKipi('AB $%*+-./:')).toBe('Alphanumeric')
    expect(karekodKipi(' ')).toBe('Alphanumeric')
  })
  it('küçük harf, Türkçe ya da tablo dışı karakter → Byte', () => {
    expect(karekodKipi('https://a.com')).toBe('Byte')
    expect(karekodKipi('ÇAY')).toBe('Byte')
    expect(karekodKipi('A#1')).toBe('Byte')
    expect(karekodKipi('')).toBe('Byte')
  })
})

describe('Reed–Solomon (GF(256), 0x11D)', () => {
  it('"HELLO WORLD" 1-M bilinen vektörü', () => {
    const veri = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17]
    expect(hataDuzeltmeBaytlari(veri, 10)).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23])
  })
  it('ZXing EncoderTestCase.testGenerateECBytes vektörü', () => {
    expect(hataDuzeltmeBaytlari([32, 65, 205, 69, 41, 220, 46, 128, 236], 17)).toEqual([
      42, 159, 74, 221, 244, 169, 239, 150, 138, 70, 237, 85, 224, 96, 74, 219, 61,
    ])
  })
})

describe('sürüm tablosu (M)', () => {
  it('toplam kod sözcükleri ISO/IEC 18004 tablosuyla aynı', () => {
    const toplam = [
      26, 44, 70, 100, 134, 172, 196, 242, 292, 346, 404, 466, 532, 581, 655, 733, 815, 901, 991, 1085, 1156, 1258, 1364, 1474, 1588,
      1706, 1828, 1921, 2051, 2185, 2323, 2465, 2611, 2761, 2876, 3034, 3196, 3362, 3532, 3706,
    ]
    expect(Array.from({ length: 40 }, (_, i) => karekodSurumu(i + 1).toplamBayt)).toEqual(toplam)
    expect(karekodSurumu(40).veriBayti).toBe(2334)
  })
})

describe('kodlama sınırları', () => {
  it('boş içerik → null', () => expect(karekodModulleri('')).toBeNull())
  it('kapasite aşımı → null (sürüm 40-M Byte 2331 bayt)', () => {
    expect(karekodModulleri('a'.repeat(3000))).toBeNull()
    expect(karekodModulleri('a'.repeat(2332))).toBeNull()
    expect(karekodKodla('a'.repeat(2331))?.surum).toBe(40)
  })
  it('içeriğin sığdığı en küçük sürüm; matris 17 + 4·sürüm', () => {
    const k = karekodKodla('1234567890')!
    expect(k.surum).toBe(1)
    expect(k.moduller.length).toBe(21)
    expect(k.moduller.every((s) => s.length === 21)).toBe(true)
  })
  it('önbellekten dönen matris çağıranın değişikliğinden etkilenmez', () => {
    const a = karekodModulleri('ABC')!
    a[0][0] = !a[0][0]
    expect(karekodModulleri('ABC')![0][0]).toBe(!a[0][0])
  })
  it('modulMetni satırları 0/1 metnidir', () => expect(modulMetni([[true, false], [false, true]])).toEqual(['10', '01']))
})

/* ---------- Ortak örnekler (dört istemcinin test sözleşmesi) ---------- */

const ORNEK_DIZINI = fileURLToPath(new URL('../../../../../ticaricore/docs/kilavuz/rulo-belge/', import.meta.url))
const ornekVar = existsSync(ORNEK_DIZINI + 'beklenen-resim-karekod.json')

interface KarekodSatiri {
  tip: string
  metin: string
  moduller: string[]
}

function karekodSatirlari(ad: string): KarekodSatiri[] {
  const beklenen = JSON.parse(readFileSync(`${ORNEK_DIZINI}beklenen-${ad}.json`, 'utf8')) as { satirlar: KarekodSatiri[] }
  return beklenen.satirlar.filter((s) => s.tip === 'Karekod')
}

describe.skipIf(!ornekVar)('ortak örnekler (ticaricore yan klonu; yoksa G37 gereği atlanır)', () => {
  it('beş karekod satırı bulunur', () => {
    expect(karekodSatirlari('fatura-odeme').length + karekodSatirlari('resim-karekod').length).toBe(5)
  })
  it.each(['fatura-odeme', 'resim-karekod'])('%s: modüller kasanın ZXing çıktısıyla birebir', (ad) => {
    for (const s of karekodSatirlari(ad)) {
      const m = karekodModulleri(s.metin)
      expect(m, s.metin).not.toBeNull()
      expect(modulMetni(m!), s.metin).toEqual(s.moduller)
    }
  })
})
