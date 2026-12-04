/// <reference types="node" />
import { beforeEach, describe, expect, it } from 'vitest'

import { fisOlcusu, fisRasteri, fisYerlestir, karekodYerlestir } from './fis'
import { fisHtml } from './fis-html'
import type { FisSatir } from './fis-sablon'
import { karekodModulleri } from './karekod'
import { pngCoz, pngYaz } from './png-test-araci'
import { baskiBilgisiniUygula, bakiyeMetni, baskiParaMetni, odemeTipiEtiketi, type SunucuBaskiBilgisi } from './rulo-baski-bilgisi'
import { belgeDegerleri, bosRuloVerisi, ruloBelgeCiz, RULO_DUZEN_SURUMU, type RuloBelgeSablonu, type RuloBelgeVerisi } from './rulo-belge'
import {
  duzlestir,
  goruntuKaynagi,
  hizaX,
  kaynakOlcekle,
  resimSigdir,
  ruloResimKaynagi,
  ruloResimleriniHazirla,
  ruloResimOnbeleginiBosalt,
  tekRenkPaketi,
} from './rulo-resim'
import { sahteTuval } from '../test-araclari'

/**
 * RULO BELGE — Resim, Karekod ve Ödeme dökümü satırları ile sunucunun baskı
 * bilgisi (etiket kılavuzu "Rulo belge": "Ortak çizim kuralı", "Belge baskı
 * bilgisi", "Uyarlayıcı biçim kuralları"). Kurulu kasanın
 * Tests/RuloResimKarekodTesti.cs vakalarının aynası.
 */

const SIYAH: [number, number, number, number] = [0, 0, 0, 255]
const BEYAZ: [number, number, number, number] = [255, 255, 255, 255]
const T = (tip: FisSatir['tip'], ek: Partial<FisSatir> = {}): FisSatir => ({ tip, sol: '', sag: '', hizalama: 'Sol', kalin: false, buyuk: false, ...ek })

function sablon(sayfaTipi: RuloBelgeSablonu['sayfaTipi'], b: { ust?: FisSatir[]; alt?: FisSatir[] } = {}): RuloBelgeSablonu {
  return { layout_version: RULO_DUZEN_SURUMU, sayfaTipi, header: { satirlar: b.ust ?? [] }, content: { satirlar: [] }, footer: { satirlar: b.alt ?? [] } }
}

const cozucu = async (v: string) => pngCoz(v)

beforeEach(() => ruloResimOnbeleginiBosalt())

describe('resim', () => {
  it.each([
    [0, 255, 0],
    [0, 0, 255],
    [0, 128, 127],
    [100, 128, 177],
    [200, 1, 255],
  ])('beyaz zemine düzleştirme tam sayı, yarım yukarı: c=%i a=%i → %i', (c, a, beklenen) => expect(duzlestir(c, a)).toBe(beklenen))

  it('oran korunur; kutu eni ya da boyu sınırlar (tam sayı); hiza', () => {
    expect(resimSigdir(148, 30, 320, 160)).toEqual([320, 64])
    expect(resimSigdir(148, 30, 384, 64)).toEqual([315, 64])
    expect(resimSigdir(40, 40, 160, 160)).toEqual([160, 160])
    expect(resimSigdir(1, 1000, 100, 50)).toEqual([1, 50])
    expect(resimSigdir(0, 10, 100, 50)).toEqual([0, 0])
    expect([hizaX('Sol', 384, 160), hizaX('Orta', 384, 160), hizaX('Sag', 384, 160)]).toEqual([0, 112, 224])
  })

  it('eşik ölçeklemeden önce; en yakın komşu merkez örnekleme', async () => {
    // 2×2: sol üst siyah, sağ üst koyu gri (siyah), sol alt açık gri (beyaz), sağ alt saydam siyah (beyaz).
    const veri = pngYaz(2, 2, (x, y) => (x === 0 && y === 0 ? SIYAH : x === 1 && y === 0 ? [100, 100, 100, 255] : x === 0 ? [200, 200, 200, 255] : [0, 0, 0, 0]))
    const k = goruntuKaynagi(pngCoz(veri)!)
    expect(Array.from(k.siyah)).toEqual([1, 1, 0, 0])
    const o = kaynakOlcekle(k, 5, 3)
    // x: (2x+1)·2 div 10 → 0,0,1,1,1 ; y: (2y+1)·2 div 6 → 0,1,1
    expect(Array.from(o.siyah)).toEqual([1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    expect(Array.from(tekRenkPaketi(o))).toEqual([0b1111_1000, 0, 0])
    await ruloResimleriniHazirla([{ metin: '', kalin: false, buyuk: false, resim: { veri: 'data:image/png;base64,AAAA', genislikMm: 5, yukseklikMm: 5, hizalama: 'Sol' } }], cozucu)
    expect(ruloResimKaynagi('data:image/png;base64,AAAA')).toBeNull() // biçim doğru, resim değil
  })

  it('boş yuva basılmaz; okunamayan ya da hazırlanmamış resim 0 boylu; raster bitleri birebir', async () => {
    const logo = pngYaz(4, 2, (x) => (x < 2 ? SIYAH : BEYAZ))
    const s = sablon('rulo58', {
      ust: [
        T('Resim', { resim: '', genislikMm: 20, yukseklikMm: 10 }),
        T('Resim', { resim: 'data:image/png;base64,AAAA', genislikMm: 20, yukseklikMm: 10 }),
        T('Resim', { resim: logo, genislikMm: 10, yukseklikMm: 10, hizalama: 'Sag' }),
      ],
    })
    const c = ruloBelgeCiz(s, bosRuloVerisi())
    expect(c.satirlar).toHaveLength(2) // boş yuva çiziciden düşer
    const o = fisOlcusu(58, 203)
    // Hazırlanmadan önce resimler 0 boyludur (yerleşim eşzamanlıdır).
    expect(fisYerlestir(c.satirlar, o).yukseklik).toBe(0)
    await ruloResimleriniHazirla(c.satirlar, cozucu)
    const yer = fisYerlestir(c.satirlar, o)
    expect(yer.satirlar[0].boy).toBe(0) // okunamayan resim: boy 0
    const r = yer.satirlar[1]
    expect([r.nesne!.genislik, r.nesne!.yukseklik, r.nesneX]).toEqual([80, 40, 304]) // 10 mm = 80 nokta, oran 2:1
    const g = fisRasteri(c.satirlar, 58, 203, { tuval: sahteTuval })
    expect(g.yukseklik).toBe(40)
    // Sağa yaslı: x 304..343 siyah, 344..383 beyaz.
    expect([g.veri[37], g.veri[38], g.veri[42], g.veri[43]]).toEqual([0, 0xff, 0xff, 0])
  })
})

describe('karekod', () => {
  it('sessiz bölge, modül ve hiza; boş içerik basılmaz; kodlanamayan içerik düz metin', () => {
    const s = sablon('rulo80', { alt: [T('Karekod', { sol: '[PAYLASIM_BAGLANTISI]', boyutMm: 30, hizalama: 'Orta' }), T('Karekod', { sol: '[BELGE_NOTU]', boyutMm: 30 })] })
    const adres = 'https://firma.nhohesap.com/api/belge/firma/0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
    const v = bosRuloVerisi('Fatura')
    v.belge = { ...v.belge, paylasimBaglantisi: adres }
    const c = ruloBelgeCiz(s, v)
    expect(c.satirlar).toHaveLength(1)
    expect(c.satirlar[0].metin).toBe(adres)
    const n = karekodModulleri(adres)!.length
    const yer = fisYerlestir(c.satirlar, fisOlcusu(80, 203)).satirlar[0]
    const modul = Math.floor(240 / (n + 8)) // nokta(30 mm) = 240
    expect([yer.modul, yer.boy]).toEqual([modul, (n + 8) * modul])
    expect(yer.nesneX).toBe(Math.floor((576 - (n + 8) * modul) / 2))
    // Sessiz bölge beyaz, ilk modül (bulucu deseni köşesi) siyah.
    const nes = yer.nesne!
    expect(nes.siyah[(4 * modul - 1) * nes.genislik + 4 * modul]).toBe(0)
    expect(nes.siyah[4 * modul * nes.genislik + 4 * modul]).toBe(1)
    expect(karekodYerlestir('Öztürk Gıda — ğüşıöçİ', { boyutMm: 40, hizalama: 'Sol' }, fisOlcusu(80, 203))).not.toBeNull()
    const uzun = fisYerlestir([{ metin: 'a'.repeat(3000), kalin: false, buyuk: false, karekod: { boyutMm: 30, hizalama: 'Orta' } }], fisOlcusu(80, 203)).satirlar[0]
    expect(uzun.nesne).toBeUndefined()
    expect(uzun.boy).toBe(24)
    expect(uzun.satir.karekod).toBeUndefined()
  })

  it('sistem yazdırması: karekod modül SVG’si, hazırlanmış resim <img>, okunamayan resim yok', async () => {
    const logo = pngYaz(4, 2, (x) => (x < 2 ? SIYAH : BEYAZ))
    const satirlar = ruloBelgeCiz(
      sablon('rulo58', { ust: [T('Resim', { resim: logo, genislikMm: 10, yukseklikMm: 10, hizalama: 'Orta' }), T('Resim', { resim: 'data:image/png;base64,AAAA', genislikMm: 10, yukseklikMm: 10 })], alt: [T('Karekod', { sol: 'ABC', boyutMm: 20 })] }),
      bosRuloVerisi(),
    ).satirlar
    await ruloResimleriniHazirla(satirlar, cozucu)
    const html = fisHtml(satirlar, 58, 32)
    expect(html.match(/<img /g)).toHaveLength(1)
    expect(html).toContain('width:10.00mm;height:5.00mm')
    expect(html).toContain('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29"')
    expect(html).toContain('width:20mm;height:20mm')
  })
})

describe('ödeme dökümü', () => {
  it('her kalem iki alanlı metin satırı; döküm boşsa basılmaz', () => {
    const s = sablon('rulo58', { alt: [T('OdemeDokumu', { kalin: true })] })
    const v: RuloBelgeVerisi = { ...bosRuloVerisi(), odemeDokumu: [{ ad: 'Nakit', tutar: '1.500,00', doviz: 'TL' }, { ad: 'Kredi Kartı', tutar: '500,00', doviz: 'USD' }] }
    const c = ruloBelgeCiz(s, v).satirlar
    expect(c.map((x) => x.metin)).toEqual(['Nakit' + ' '.repeat(32 - 5 - 11) + '1.500,00 TL', 'Kredi Kartı' + ' '.repeat(32 - 11 - 10) + '500,00 USD'])
    expect(c.every((x) => x.kalin)).toBe(true)
    expect(ruloBelgeCiz(s, bosRuloVerisi()).satirlar).toEqual([])
  })
})

describe('sunucunun baskı bilgisi', () => {
  it.each([
    ['-1234.50', '-1.234,50'],
    ['1234567.891', '1.234.567,891'],
    ['12', '12'],
    ['0.00', '0,00'],
    ['-0.00', '0,00'],
    ['1,5', ''],
    ['', ''],
  ])('para metni hane korunur: %s → %s', (d, b) => expect(baskiParaMetni(d)).toBe(b))

  it.each([
    ['1250.00', '1.250,00 (B)'],
    ['-549.25', '549,25 (A)'],
    ['0.00', '0,00'],
    ['-0.000', '0,000'],
    [undefined, ''],
  ])('bakiye yönü borç (B), alacak (A): %s → %s', (d, b) => expect(bakiyeMetni(d)).toBe(b))

  it('rulo verisine uygulanır; yok alan boş kalır', () => {
    const ad = (k: number) => (k <= 1 ? 'TL' : k === 2 ? 'USD' : String(k))
    const b: SunucuBaskiBilgisi = {
      satisciAdi: 'Murat Çelik',
      odemeTipi: 'mixed',
      toplamMiktar: '142.5',
      kalanTutar: '772.50',
      bakiyeParaKodu: 1,
      oncekiBakiye: '1250.00',
      belgeEtkisi: '772.50',
      belgeSonrasiBakiye: '2022.50',
      cariBakiye: '2022.50',
      odemeler: [
        { yontem: 'cash', tutar: '1500.00', paraKodu: 1 },
        { yontem: 'card', tutar: '10.00', paraKodu: 2 },
      ],
      paylasimBaglantisi: ' https://x/belge ',
    }
    const v = baskiBilgisiniUygula(bosRuloVerisi('Fatura'), b, ad)
    expect([v.belge.odemeTipi, v.belge.satisci, v.belge.toplamMiktar, v.belge.kalanTutar, v.belge.paylasimBaglantisi]).toEqual(['Karma', 'Murat Çelik', '142,5', '772,50 TL', 'https://x/belge'])
    expect(v.hesap).toEqual({ paraBirimi: 'TL', oncekiBakiye: '1.250,00 (B)', belgeEtkisi: '772,50 (B)', belgeSonrasiBakiye: '2.022,50 (B)', cariBakiye: '2.022,50 (B)' })
    expect(v.odemeDokumu).toEqual([
      { ad: 'Nakit', tutar: '1.500,00', doviz: 'TL' },
      { ad: 'Kredi Kartı', tutar: '10,00', doviz: 'USD' },
    ])
    const d = belgeDegerleri(v)
    expect([d.CARI_PARA_BIRIMI, d.CARI_BAKIYE, d.KALEM_SAYISI]).toEqual(['TL', '2.022,50 (B)', '0'])

    // Bakiye izni yok (alanlar telde yok): hesap durumu tümüyle boş; kalan sıfırsa boş.
    const izinsiz = baskiBilgisiniUygula(
      bosRuloVerisi(),
      { ...b, oncekiBakiye: undefined, belgeEtkisi: undefined, belgeSonrasiBakiye: undefined, cariBakiye: undefined, kalanTutar: '0.00', odemeTipi: 'bilinmeyen' },
      ad,
    )
    expect(izinsiz.hesap).toEqual(bosRuloVerisi().hesap)
    expect([izinsiz.belge.kalanTutar, izinsiz.belge.odemeTipi]).toEqual(['', ''])
    expect(baskiBilgisiniUygula(izinsiz, null, ad)).toBe(izinsiz)
    expect(['cash', 'card', 'transfer', 'cash_on_delivery', 'check', 'other', 'open_account', 'mixed'].map(odemeTipiEtiketi)).toEqual(['Nakit', 'Kredi Kartı', 'Havale/EFT', 'Kapıda Ödeme', 'Çek/Senet', 'Diğer', 'Açık Hesap', 'Karma'])
  })
})
