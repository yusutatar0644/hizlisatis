/// <reference types="node" />
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { fisOlcusu, fisYerlestir, mmYukari, ruloBelgeEngeli, ruloSinirNokta, ruloUzunlukEngeli, RULO_DPILERI } from './fis'
import { fisSablonHatalari, sablonCoz, fisSablonYaz, type FisCiktiSatiri, type FisKolon, type FisSatir } from './fis-sablon'
import { karekodModulleri, modulMetni } from './karekod'
import { ruloResimleriniHazirla, ruloResimOnbeleginiBosalt, tekRenkPaketi } from './rulo-resim'
import { pngCoz } from './png-test-araci'
import {
  bosRuloVerisi,
  ruloBelgeCiz,
  ruloBelgeHatalari,
  ruloBelgeOku,
  ruloBelgeYaz,
  ruloBilinmeyenler,
  ruloOkumaGecerli,
  ruloPalet,
  ruloVerisiOku,
  toplamYaziyla,
  varsayilanRuloSablonu,
  RULO_BELGE_TURLERI,
  RULO_DUZEN_SURUMU,
  RULO_YENI_SURUM_MESAJI,
  RuloBelgeHatasi,
  type RuloBelgeSablonu,
  type RuloBelgeVerisi,
  type RuloSayfaTipi,
} from './rulo-belge'

/**
 * RULO BELGE (fiş satır modeli) — etiket kılavuzu "Rulo belge (fiş satır
 * modeli)". Kurulu kasanın çekirdeği (hizlisatis Tests/RuloBelgeTesti.cs)
 * referanstır; bu testler aynı davranışları ve ortak örnekleri
 * (ticaricore/docs/kilavuz/rulo-belge/) birebir doğrular.
 */

const M = (sol: string, sag = '', bos = false, buyuk = false): FisSatir => ({ tip: 'Metin', sol, sag, hizalama: 'Sol', kalin: false, buyuk, ...(bos ? { bosIseGizle: true } : {}) })
const K = (metin: string, genislik: number, hizalama: FisKolon['hizalama'] = 'Sol'): FisKolon => ({ metin, genislik, hizalama })
const Kol = (bos: boolean, buyuk: boolean, ...kolonlar: FisKolon[]): FisSatir => ({ tip: 'Kolonlar', sol: '', sag: '', hizalama: 'Sol', kalin: false, buyuk, kolonlar, ...(bos ? { bosIseGizle: true } : {}) })
const T = (tip: FisSatir['tip'], ek: Partial<FisSatir> = {}): FisSatir => ({ tip, sol: '', sag: '', hizalama: 'Sol', kalin: false, buyuk: false, ...ek })

function sablon(sayfaTipi: RuloSayfaTipi, b: { ust?: FisSatir[]; icerik?: FisSatir[]; alt?: FisSatir[] } = {}): RuloBelgeSablonu {
  return { layout_version: RULO_DUZEN_SURUMU, sayfaTipi, header: { satirlar: b.ust ?? [] }, content: { satirlar: b.icerik ?? [] }, footer: { satirlar: b.alt ?? [] } }
}

function veri(
  v: Partial<Omit<RuloBelgeVerisi, 'belge' | 'cari' | 'hesap'>> & { belge?: Partial<RuloBelgeVerisi['belge']>; cari?: Partial<RuloBelgeVerisi['cari']>; hesap?: Partial<RuloBelgeVerisi['hesap']> } = {},
): RuloBelgeVerisi {
  const b = bosRuloVerisi(v.tur ?? 'TahsilatMakbuzu')
  return {
    ...b,
    ...v,
    belge: { ...b.belge, ...v.belge },
    cari: { ...b.cari, ...v.cari },
    odemeSatirlari: (v.odemeSatirlari ?? []).map((o) => ({ ...{ odemeTuru: '', aciklama: '', vade: '', tutar: '', doviz: '' }, ...o })),
    kalemler: (v.kalemler ?? []).map((k) => ({ ...{ urunKodu: '', urunAdi: '', barkod: '', adet: '', birim: '', birimFiyat: '', satirIskonto: '', kdvOrani: '', kdvTutari: '', satirToplam: '' }, ...k })),
    vergiKirilimi: v.vergiKirilimi ?? [],
    hesap: { ...b.hesap, ...v.hesap },
    odemeDokumu: v.odemeDokumu ?? [],
  }
}

const metinler = (s: RuloBelgeSablonu, v: RuloBelgeVerisi) => ruloBelgeCiz(s, v).satirlar.map((x) => x.metin)

describe('Kolonlar', () => {
  it('her kolon kendi genişliğinde kayar, kırpılmaz; satır en uzun kolon kadar', () => {
    const v = veri({ odemeSatirlari: [{ odemeTuru: 'Çek', aciklama: 'Ziraat Bankası Göztepe Şubesi keşide', vade: '', tutar: '8.000,00', doviz: 'TL' }] })
    const s = sablon('rulo58', { icerik: [Kol(false, false, K('[SATIR_NO]', 3), K('[ACIKLAMA]', 15), K('[TUTAR] [DOVIZ]', 14, 'Sag'))] })
    expect(metinler(s, v)).toEqual(['1  Ziraat Bankası    8.000,00 TL', '   Göztepe Şubesi', '   keşide'])
    // Kelime kolondan uzunsa harf sınırından bölünür.
    expect(metinler(sablon('rulo58', { alt: [Kol(false, false, K('ABCDEFGHIJKL', 5), K('x', 1))] }), veri())).toEqual(['ABCDEx', 'FGHIJ', 'KL'])
  })

  it('genişlik toplamı satır sütununu aşarsa reddedilir; büyük satırda yarısı', () => {
    expect(ruloBelgeHatalari(sablon('rulo80', { ust: [Kol(false, false, K('a', 24), K('b', 24))] }))).toEqual([])
    const asan = sablon('rulo80', { ust: [Kol(false, false, K('a', 24), K('b', 25))] })
    expect(ruloBelgeHatalari(asan)).toEqual(['Üst bilgi 1. satır: kolon genişlikleri toplamı 49 sütun; bu satır en çok 48 sütun alır.'])
    const buyuk = sablon('rulo58', { alt: [M(''), Kol(false, true, K('a', 10), K('b', 7))] })
    expect(ruloBelgeHatalari(buyuk)).toEqual(['Alt bilgi 2. satır: kolon genişlikleri toplamı 17 sütun; bu satır en çok 16 sütun alır (büyük satır yarı sütundur).'])
    // Kayıt reddeder, çizim reddeder, okuma açık hata döner (sessiz varsayılan yok).
    expect(() => ruloBelgeYaz(asan)).toThrow(RuloBelgeHatasi)
    expect(() => ruloBelgeCiz(asan, veri())).toThrow(RuloBelgeHatasi)
    const ham = JSON.stringify({ ...asan, header: { satirlar: asan.header.satirlar } })
    const o = ruloBelgeOku(ham)
    expect(ruloOkumaGecerli(o)).toBe(false)
    expect(o.sablon).toBeNull()
    expect(o.hatalar).toHaveLength(1)
    // Sıfır genişlik ve boş kolon listesi de hatadır.
    expect(ruloBelgeHatalari(sablon('rulo80', { ust: [Kol(false, false, K('a', 0))] }))).not.toEqual([])
    expect(ruloBelgeHatalari(sablon('rulo80', { ust: [T('Kolonlar')] }))).not.toEqual([])
    // Satış fişi okuyucusu bozuk sayar (varsayılana düşer).
    expect(sablonCoz(fisSablonYaz({ genislikMm: 58, header: { satirlar: [Kol(false, false, K('a', 33))] }, content: { satirlar: [] }, footer: { satirlar: [] } }))).toBeNull()
  })
})

describe('bosIseGizle', () => {
  it('yalnız bütün değişkenleri boş satırı gizler', () => {
    const v = veri({ belge: { belgeNo: 'B-1', belgeNotu: '', vade: '  ' }, cari: { unvan: 'Ali' } })
    const s = sablon('rulo80', {
      ust: [
        M('Not: [BELGE_NOTU]', '', true), // tek değişken boş → gizlenir
        M('Vade: [VADE]', '', true), // yalnız boşluk → boş sayılır
        M('[BELGE_NOTU] [CARI_UNVAN]', '', true), // biri dolu → basılır
        M('Teşekkürler', '', true), // değişkensiz → gizlenmez
        M('[BILINMEYEN]', '', true), // bilinmeyen belirteç olduğu gibi basılır = dolu
        M('Not: [BELGE_NOTU]'), // bayrak yok → basılır
        Kol(true, false, K('[BELGE_NOTU]', 10), K('[VADE]', 10)), // kolonlar: hepsi boş → gizlenir
        T('Ayrac', { bosIseGizle: true }), // değişkensiz → basılır
      ],
    })
    expect(metinler(s, v)).toEqual([' Ali', 'Teşekkürler', '[BILINMEYEN]', 'Not: ', '-'.repeat(48)])
  })
})

describe('VergiKirilimi', () => {
  it('her vergi/oran için bir satır, sunucunun tutarıyla; istemci hesaplamaz', () => {
    const v = veri({
      tur: 'Fatura',
      vergiKirilimi: [
        { ad: 'KDV', oran: '10', tutar: '45,00' },
        { ad: 'KDV', oran: '20', tutar: '377,50' },
        { ad: 'Özel İletişim Vergisi', oran: '7,5', tutar: '12,50' },
        { ad: 'ÖTV Tevkifatı (petrol ve doğalgaz)', oran: '', tutar: '-150,00' },
      ],
      kalemler: [{ urunKodu: '', urunAdi: 'x', barkod: '', adet: '', birim: '', birimFiyat: '', satirIskonto: '', kdvOrani: '', kdvTutari: '', satirToplam: '' }],
    })
    const c = ruloBelgeCiz(sablon('rulo58', { alt: [T('VergiKirilimi', { kalin: true })] }), v).satirlar
    const iki = (sol: string, sag: string) => sol + ' '.repeat(32 - sol.length - sag.length) + sag
    expect(c.map((x) => x.metin)).toEqual([iki('KDV %10', '45,00'), iki('KDV %20', '377,50'), 'Özel İletişim Vergisi %7,5 12,50', 'ÖTV Tevkifatı (petrol ve -150,00'])
    expect(c.every((x) => x.kalin)).toBe(true)
    expect(metinler(sablon('rulo58', { alt: [T('VergiKirilimi')] }), veri())).toEqual([])
    expect(ruloBelgeHatalari(sablon('rulo58', { icerik: [T('VergiKirilimi')] }))).toEqual(['Satırlar 1. satır: vergi kırılımı yalnız üst ya da alt bilgide basılır.'])
  })
})

describe('içerik kaynağı', () => {
  it('makbuzda ödeme satırı, evrakta kalem için tekrarlanır; ayrı kaynak alanı yok', () => {
    const s = sablon('rulo80', { icerik: [M('[SATIR_NO] [ODEME_TURU][URUN_ADI] [TUTAR][SATIR_TOPLAM] [BELGE_NO]')] })
    const ortak = veri({
      belge: { belgeNo: 'B-7' },
      odemeSatirlari: [
        { odemeTuru: 'Nakit', aciklama: '', vade: '', tutar: '10,00', doviz: '' },
        { odemeTuru: 'Kart', aciklama: '', vade: '', tutar: '5,00', doviz: '' },
      ],
      kalemler: [{ urunKodu: '', urunAdi: 'Çay', barkod: '', adet: '', birim: '', birimFiyat: '', satirIskonto: '', kdvOrani: '', kdvTutari: '', satirToplam: '3,00' }],
    })
    expect(metinler(s, { ...ortak, tur: 'OdemeMakbuzu' })).toEqual(['1 Nakit[URUN_ADI] 10,00[SATIR_TOPLAM] B-7', '2 Kart[URUN_ADI] 5,00[SATIR_TOPLAM] B-7'])
    for (const tur of ['Fatura', 'Irsaliye', 'Siparis', 'Teklif'] as const) expect(metinler(s, { ...ortak, tur })).toEqual(['1 [ODEME_TURU]Çay [TUTAR]3,00 B-7'])
    // Tasarımcının bilinmeyen belirteç uyarısı türün paletinden.
    expect(ruloBilinmeyenler(s, 'TahsilatMakbuzu')).toEqual(['Satırlar 1. satır: [URUN_ADI]', 'Satırlar 1. satır: [SATIR_TOPLAM]'])
    expect(ruloPalet(true, 'Teklif').some((p) => p.belirtec === 'URUN_ADI')).toBe(true)
    expect(ruloPalet(false, 'Teklif').some((p) => p.belirtec === 'URUN_ADI')).toBe(false)
  })
})

describe('TOPLAM_YAZIYLA', () => {
  it.each([
    ['12.345,67', 'TL', 'OnİkiBinÜçYüzKırkBeş TL AltmışYedi Kr'],
    ['1.234,56', '', 'BinİkiYüzOtuzDört TL ElliAltı Kr'],
    ['1000', 'TRY', 'Bin TL'],
    ['0,29', 'TL', 'Sıfır TL YirmiDokuz Kr'],
    ['-5,005', 'TL', 'Eksi Beş TL Bir Kr'],
    ['150,00', 'USD', '150,00 USD'],
    ['1,234.56', 'TL', ''],
    ['', 'TL', ''],
  ])('%s %s → %s', (toplam, pb, beklenen) => {
    expect(toplamYaziyla(toplam, pb)).toBe(beklenen)
  })
})

describe('rulo düzeni okuma/yazma', () => {
  it('layout_version 4 tam sayı ve ilk alan; bilinmeyen alanlar korunur; 3 okunur, 4 yazılır', () => {
    const s = sablon('rulo58', { ust: [M('[BELGE_ADI]')], icerik: [Kol(true, false, K('[URUN_ADI]', 20), K('[SATIR_TOPLAM]', 12, 'Sag'))], alt: [T('VergiKirilimi')] })
    const json = ruloBelgeYaz(s)
    const n = JSON.parse(json) as Record<string, unknown> & { content: { satirlar: Record<string, unknown>[] }; header: { satirlar: Record<string, unknown>[] } }
    expect(Object.keys(n)).toEqual(['layout_version', 'sayfaTipi', 'header', 'content', 'footer'])
    expect(json.startsWith('{"layout_version":4,')).toBe(true)
    expect(n.sayfaTipi).toBe('rulo58')
    const kol = n.content.satirlar[0]
    expect(Object.keys(kol)).toEqual(['tip', 'sol', 'sag', 'hizalama', 'kalin', 'buyuk', 'kolonlar', 'bosIseGizle'])
    expect(kol.tip).toBe('Kolonlar')
    expect(Object.keys((kol.kolonlar as Record<string, unknown>[])[0])).toEqual(['metin', 'genislik', 'hizalama'])
    expect((kol.kolonlar as Record<string, unknown>[])[1].hizalama).toBe('Sag')
    // Kolonsuz/bayraksız satır bugünkü altı anahtarla yazılır.
    expect(Object.keys(n.header.satirlar[0])).toEqual(['tip', 'sol', 'sag', 'hizalama', 'kalin', 'buyuk'])
    const geri = ruloBelgeOku(json)
    expect(geri.hatalar).toEqual([])
    expect(ruloBelgeYaz(geri.sablon!)).toBe(json)
    // Bilinmeyen alanlar (kök, bant, satır, kolon) aynen geri yazılır.
    const ekli = JSON.parse(json) as Record<string, unknown> & { content: { satirlar: Record<string, unknown>[] }; footer: Record<string, unknown> }
    ekli.gelecekAlani = { x: 1 }
    ekli.content.satirlar[0].yeniBayrak = true
    ;(ekli.content.satirlar[0].kolonlar as Record<string, unknown>[])[0].dolgu = '-'
    ekli.footer.renk = 'siyah'
    const o = ruloBelgeOku(JSON.stringify(ekli))
    expect(ruloOkumaGecerli(o)).toBe(true)
    expect(JSON.parse(ruloBelgeYaz(o.sablon!))).toEqual(ekli)
    // Sürüm 3 (yeni satır tiplerinden önceki düzen) aynı kurallarla okunur, 4 olarak yazılır.
    const eski = ruloBelgeOku(JSON.stringify({ ...ekli, layout_version: 3 }))
    expect(eski.hatalar).toEqual([])
    expect((JSON.parse(ruloBelgeYaz(eski.sablon!)) as { layout_version: unknown }).layout_version).toBe(4)
  })

  it('resim ve karekod alanları yalnız doluyken ve kendi satırında yazılır', () => {
    const s = sablon('rulo80', {
      ust: [T('Resim', { hizalama: 'Orta', resim: '', genislikMm: 40, yukseklikMm: 20 })],
      alt: [T('Karekod', { sol: '[PAYLASIM_BAGLANTISI]', boyutMm: 30 }), T('OdemeDokumu')],
    })
    const n = JSON.parse(ruloBelgeYaz(s)) as { header: { satirlar: Record<string, unknown>[] }; footer: { satirlar: Record<string, unknown>[] } }
    expect(Object.keys(n.header.satirlar[0])).toEqual(['tip', 'sol', 'sag', 'hizalama', 'kalin', 'buyuk', 'resim', 'genislikMm', 'yukseklikMm'])
    expect(Object.keys(n.footer.satirlar[0])).toEqual(['tip', 'sol', 'sag', 'hizalama', 'kalin', 'buyuk', 'boyutMm'])
    expect(Object.keys(n.footer.satirlar[1])).toEqual(['tip', 'sol', 'sag', 'hizalama', 'kalin', 'buyuk'])
    expect(n.footer.satirlar[1].tip).toBe('OdemeDokumu')
    expect(ruloOkumaGecerli(ruloBelgeOku(JSON.stringify(n)))).toBe(true)
    // Satış fişi bu satır tiplerini taşıyamaz (satış fişi okuyucusu varsayılana düşer).
    expect(sablonCoz(fisSablonYaz({ genislikMm: 80, header: { satirlar: [T('Karekod', { sol: 'x', boyutMm: 30 })] }, content: { satirlar: [] }, footer: { satirlar: [] } }))).toBeNull()
    expect(fisSablonHatalari({ satirlar: [T('OdemeDokumu')] }, { satirlar: [] }, { satirlar: [] }, 48, false)).toEqual(['Üst bilgi 1. satır: bu satır tipi yalnız rulo belgede kullanılır.'])
  })

  it.each([
    ['{"layout_version":3.0,"sayfaTipi":"rulo80"}', 'tam sayı'],
    ['{"layout_version":"3","sayfaTipi":"rulo80"}', 'tam sayı'],
    ['{"sayfaTipi":"rulo80"}', 'layout_version 3 ya da 4'],
    ['{"layout_version":2,"sayfaTipi":"rulo80"}', '(2 geldi)'],
    ['{"layout_version":3,"sayfaTipi":"A4"}', "Sayfa tipi tanınmıyor: 'A4'"],
    ['{"layout_version":3,"sayfaTipi":"Rulo80"}', 'Sayfa tipi tanınmıyor'],
    ['{"layout_version":4,"sayfaTipi":"rulo80","header":{"satirlar":[{"tip":"Logo"}]}}', 'Üst bilgi 1. satır: satır tipi tanınmıyor: "Logo"'],
    ['{"layout_version":4,"sayfaTipi":"rulo80","header":{"satirlar":[{"tip":"Resim","resim":""}]}}', 'Üst bilgi 1. satır: resim genişliği 5–72 mm arasında tam sayı olmalı.'],
    ['{"layout_version":4,"sayfaTipi":"rulo58","header":{"satirlar":[{"tip":"Resim","genislikMm":49,"yukseklikMm":10}]}}', 'resim genişliği 5–48 mm'],
    ['{"layout_version":4,"sayfaTipi":"rulo80","header":{"satirlar":[{"tip":"Resim","genislikMm":40,"yukseklikMm":61}]}}', 'resim yüksekliği 5–60 mm'],
    ['{"layout_version":4,"sayfaTipi":"rulo80","header":{"satirlar":[{"tip":"Resim","genislikMm":40.5,"yukseklikMm":20}]}}', 'alan tipi hatalı'],
    ['{"layout_version":4,"sayfaTipi":"rulo80","header":{"satirlar":[{"tip":"Resim","genislikMm":40,"yukseklikMm":20,"resim":"data:image/gif;base64,AAAA"}]}}', 'png ya da jpeg data URI'],
    ['{"layout_version":4,"sayfaTipi":"rulo80","content":{"satirlar":[{"tip":"Resim","genislikMm":40,"yukseklikMm":20}]}}', 'Satırlar 1. satır: resim yalnız üst ya da alt bilgide basılır.'],
    ['{"layout_version":4,"sayfaTipi":"rulo80","content":{"satirlar":[{"tip":"Karekod","boyutMm":30}]}}', 'karekod yalnız üst ya da alt bilgide'],
    ['{"layout_version":4,"sayfaTipi":"rulo80","content":{"satirlar":[{"tip":"OdemeDokumu"}]}}', 'ödeme dökümü yalnız üst ya da alt bilgide'],
    ['{"layout_version":4,"sayfaTipi":"rulo80","footer":{"satirlar":[{"tip":"Karekod","boyutMm":9}]}}', 'karekod boyutu 10–72 mm'],
    ['{"layout_version":4,"sayfaTipi":"rulo80","footer":{"satirlar":[{"tip":"Karekod"}]}}', 'karekod boyutu 10–72 mm'],
    ['{"layout_version":4,"sayfaTipi":"rulo80","footer":{"satirlar":[{"tip":"Metin","boyutMm":30}]}}', 'karekod boyutu yalnız Karekod satırında'],
    ['{"layout_version":4,"sayfaTipi":"rulo80","footer":{"satirlar":[{"tip":"Metin","resim":""}]}}', 'resim alanları yalnız Resim satırında'],
    ['{"layout_version":3,"sayfaTipi":"rulo80","footer":{"satirlar":[{"tip":4}]}}', 'Alt bilgi 1. satır: satır tipi tanınmıyor: 4'],
    ['{"layout_version":3,"sayfaTipi":"rulo80","content":{"satirlar":[{"hizalama":"Yasla"}]}}', 'Satırlar 1. satır: hizalama tanınmıyor'],
    ['{"layout_version":3,"sayfaTipi":"rulo80","content":{"satirlar":[{"kalin":"evet"}]}}', 'alan tipi hatalı'],
    ['{"layout_version":3,"sayfaTipi":"rulo80","content":{"satirlar":[{"tip":"Metin","kolonlar":[]}]}}', 'kolon listesi yalnız Kolonlar'],
    ['[1,2]', 'JSON nesnesi'],
    ['{bozuk', 'JSON bozuk'],
  ])('tanınmayan ya da bozuk düzen açık hata: %s', (ham, beklenen) => {
    const o = ruloBelgeOku(ham)
    expect(ruloOkumaGecerli(o)).toBe(false)
    expect(o.sablon).toBeNull()
    expect(o.yeniSurum).toBe(false)
    expect(o.hatalar.some((h) => h.includes(beklenen))).toBe(true)
  })

  it('alan tipi hatası System.Text.Json yoluyla bildirilir', () => {
    expect(ruloBelgeOku('{"layout_version":3,"sayfaTipi":"rulo80","content":{"satirlar":[{"kalin":"evet"}]}}').hatalar).toEqual([
      'Rulo düzeni okunamadı: alan tipi hatalı ($.content.satirlar[0].kalin).',
    ])
  })

  it('daha yeni sürüm salt okunur mesajıyla döner', () => {
    const o = ruloBelgeOku('{"layout_version":5,"sayfaTipi":"rulo99","yeni":{}}')
    expect(o.yeniSurum).toBe(true)
    expect(o.sablon).toBeNull()
    expect(o.hatalar).toEqual([RULO_YENI_SURUM_MESAJI])
  })

  it('varsayılan rulo şablonları her tür ve kâğıtta geçerli, layout_version 4; fiş düzeni kasayla aynı', () => {
    for (const tur of RULO_BELGE_TURLERI) {
      for (const sayfa of ['rulo58', 'rulo80'] as const) {
        const s = varsayilanRuloSablonu(tur, sayfa)
        expect(s.sayfaTipi).toBe(sayfa)
        expect(ruloBelgeHatalari(s)).toEqual([])
        expect(ruloBilinmeyenler(s, tur)).toEqual([])
        const json = ruloBelgeYaz(s)
        expect((JSON.parse(json) as { layout_version: unknown }).layout_version).toBe(4)
        const o = ruloBelgeOku(json)
        expect(ruloOkumaGecerli(o)).toBe(true)
        expect(ruloBelgeYaz(o.sablon!)).toBe(json)
        // Fiş düzeni: logo yuvası başta, karekod sonda; hesap durumu türe göre; ödeme dökümü faturada.
        expect(s.header.satirlar[0].tip).toBe('Resim')
        expect(s.footer.satirlar.some((x) => x.tip === 'Karekod' && x.sol === '[PAYLASIM_BAGLANTISI]')).toBe(true)
        expect(json.includes('[ONCEKI_BAKIYE]')).toBe(tur === 'Fatura' || tur === 'TahsilatMakbuzu' || tur === 'OdemeMakbuzu')
        expect(json.includes('[CARI_BAKIYE]')).toBe(tur === 'Siparis' || tur === 'Teklif' || tur === 'Irsaliye')
        expect(s.footer.satirlar.some((x) => x.tip === 'OdemeDokumu')).toBe(tur === 'Fatura')
      }
    }
    // İçerik bandı türden: makbuzda ödeme satırı, evrakta kalem değişkenleri; irsaliyede fiyat yok.
    expect(ruloBelgeYaz(varsayilanRuloSablonu('TahsilatMakbuzu', 'rulo80'))).toContain('[ODEME_TURU]')
    expect(ruloBelgeYaz(varsayilanRuloSablonu('Fatura', 'rulo58'))).toContain('[BIRIM_FIYAT]')
    expect(ruloBelgeYaz(varsayilanRuloSablonu('Irsaliye', 'rulo80'))).not.toContain('FIYAT')
    expect(varsayilanRuloSablonu('Fatura', 'rulo80').footer.satirlar.some((x) => x.tip === 'VergiKirilimi')).toBe(true)
  })
})

describe('uzunluk sınırı', () => {
  it('nokta(2000 mm); mesaj N yukarı, L aşağı yuvarlanır', () => {
    expect(ruloSinirNokta(203)).toBe(16000)
    expect(ruloSinirNokta(300)).toBe(23622)
    expect(ruloSinirNokta(600)).toBe(47244)
    expect(ruloUzunlukEngeli(47245, 600)).toBe('Belge rulo için çok uzun (2001 mm; bu yazıcıda en çok 2000 mm). A4 şablonla basın.')
    expect(ruloUzunlukEngeli(47244, 600)).toBeNull()
    const satirlar = Array.from({ length: 700 }, () => ({ metin: 'x', kalin: false, buyuk: false })) // 700 × 24 = 16800 > 16000
    expect(ruloBelgeEngeli({ kagitMm: 80, ruloBelge: true, satirlar }, 203)).toBe('Belge rulo için çok uzun (2100 mm; bu yazıcıda en çok 2000 mm). A4 şablonla basın.')
    // Satış fişi (rulo belge değil) aynı uzunlukta engellenmez; rulo belge yalnız 203/300/600 dpi.
    expect(ruloBelgeEngeli({ kagitMm: 80, ruloBelge: false, satirlar }, 203)).toBeNull()
    expect(ruloBelgeEngeli({ kagitMm: 80, ruloBelge: true, satirlar: [satirlar[0]] }, 180)).toContain('203, 300 ya da 600 dpi')
  })
})

/* ---------- Ortak örnekler (dört istemcinin test sözleşmesi) ---------- */

const ORNEK_DIZINI = fileURLToPath(new URL('../../../../../ticaricore/docs/kilavuz/rulo-belge/', import.meta.url))
const ornekVar = existsSync(ORNEK_DIZINI + 'ornek-makbuz.json')

interface Nesne {
  satir: number
  tip: 'Resim' | 'Karekod'
  y: number
  yukseklik: number
  x?: number
  genislik?: number
  modul?: number
  bitSha256?: string
}

interface Beklenen {
  sayfaTipi: string
  sutun: number
  satirSayisi: number
  satirlar: Record<string, unknown>[]
  olculer: Record<
    string,
    {
      basilabilirNokta: number
      hucre: number
      genislik: number
      satirBoyu: number
      barkodBoyu: number
      toplamYukseklik: number
      uzunlukMm: number
      engel: Record<'EscPos' | 'Zpl' | 'Cpcl', string | null>
      nesneler?: Nesne[]
    }
  >
}

/** Beklenen dosyanın satır kaydı (kasa RuloBelgeTesti.Beklenen ile aynı alanlar ve sıra). */
function satirKaydi(s: FisCiktiSatiri): Record<string, unknown> {
  const o: Record<string, unknown> = { metin: s.metin, kalin: s.kalin, buyuk: s.buyuk, tip: s.resim ? 'Resim' : s.karekod ? 'Karekod' : s.barkod ? 'Barkod' : 'Metin' }
  if (s.resim) Object.assign(o, { hizalama: s.resim.hizalama, genislikMm: s.resim.genislikMm, yukseklikMm: s.resim.yukseklikMm })
  if (s.karekod) {
    const m = karekodModulleri(s.metin)
    Object.assign(o, { hizalama: s.karekod.hizalama, boyutMm: s.karekod.boyutMm, moduller: m ? modulMetni(m) : null })
  }
  return o
}

describe.skipIf(!ornekVar)('ortak örnekler (ticaricore yan klonu; yoksa G37 gereği atlanır)', () => {
  // Resimler opak siyah-beyaz PNG'dir: bitleri istemciler arasında birebir sayılır (Node'da test PNG çözücüsüyle).
  it.each(['makbuz', 'fatura', '60-kalem', 'sinir-asimi', 'siparis-fisi', 'fatura-odeme', 'makbuz-hesap', 'resim-karekod'])('%s: kasa çekirdeğinin çıktısıyla birebir', async (ad) => {
    const ornek = JSON.parse(readFileSync(`${ORNEK_DIZINI}ornek-${ad}.json`, 'utf8')) as { sablon: unknown; veri: unknown }
    const beklenen = JSON.parse(readFileSync(`${ORNEK_DIZINI}beklenen-${ad}.json`, 'utf8')) as Beklenen
    const okuma = ruloBelgeOku(JSON.stringify(ornek.sablon))
    expect(okuma.hatalar).toEqual([])
    const c = ruloBelgeCiz(okuma.sablon!, ruloVerisiOku(ornek.veri))
    ruloResimOnbeleginiBosalt()
    await ruloResimleriniHazirla(c.satirlar, async (v) => pngCoz(v))
    expect(okuma.sablon!.sayfaTipi).toBe(beklenen.sayfaTipi)
    expect(c.sutun).toBe(beklenen.sutun)
    expect(c.satirlar.length).toBe(beklenen.satirSayisi)
    expect(c.satirlar.map(satirKaydi)).toEqual(beklenen.satirlar)
    for (const dpi of RULO_DPILERI) {
      const o = fisOlcusu(c.kagitMm, dpi)
      const yer = fisYerlestir(c.satirlar, o)
      const h = yer.yukseklik
      const nesneler: Nesne[] = []
      yer.satirlar.forEach((y, k) => {
        if (!y.satir.resim && !y.satir.karekod) return
        const n: Nesne = { satir: k, tip: y.satir.resim ? 'Resim' : 'Karekod', y: y.y, yukseklik: y.boy }
        if (y.nesne) {
          n.x = y.nesneX
          n.genislik = y.nesne.genislik
          if (y.satir.karekod) n.modul = y.modul
          n.bitSha256 = createHash('sha256').update(tekRenkPaketi(y.nesne)).digest('hex')
        }
        nesneler.push(n)
      })
      // HizliPOS yalnız ESC/POS basar (Y10): etiket dillerinin (Zpl/Cpcl) beklenen engeli
      // örnekten aynen alınır, yalnız ESC/POS engeli bu çekirdekle hesaplanıp karşılaştırılır.
      const engel = { ...beklenen.olculer[String(dpi)].engel, EscPos: ruloBelgeEngeli(c, dpi) }
      expect({
        basilabilirNokta: o.basilabilirNokta,
        hucre: o.hucre,
        genislik: o.genislik,
        satirBoyu: o.satirBoyu,
        barkodBoyu: o.barkodBoyu,
        toplamYukseklik: h,
        uzunlukMm: mmYukari(h, o.olcek),
        engel,
        ...(nesneler.length > 0 ? { nesneler } : {}),
      }).toEqual(beklenen.olculer[String(dpi)])
    }
  })
})
