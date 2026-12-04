import { describe, expect, it } from 'vitest'

import { Para, bolYuvarla, carp, cikar, round2, topla, yuvarla } from './para'

/**
 * `Para` opak tipinin sözleşmesi (G5, karar 4). Sayı tabanlı yardımcıların
 * ortak örnek kümesi `pos/yuvarlama.test.ts`'tedir; burada opak tipin
 * KENDİ davranışı çivilenir: tel okuma/yazma, kanonik metin, ondalık işlem,
 * sıfırdan uzağa yuvarlama, karşılaştırma ve JSON.
 *
 * Bu dosya üç head'de KOPYADIR (G57) — biri kuralı değiştirirse kendi
 * testi kızarır.
 */
describe('Para — tel', () => {
  it('telden okur, tele kanonik yazar', () => {
    expect(Para.oku('1234.50').metin()).toBe('1234.5')
    expect(Para.oku('0.10').metin()).toBe('0.1')
    expect(Para.oku('-3.100').metin()).toBe('-3.1')
    expect(Para.oku('100').metin()).toBe('100')
    expect(Para.oku('1e2').metin()).toBe('100')
    expect(Para.oku('1.5e-3').metin()).toBe('0.0015')
    expect(Para.oku('.5').metin()).toBe('0.5')
    expect(Para.oku('+7').metin()).toBe('7')
  })

  it('yokluk sıfırdır, bozuk metin hatadır', () => {
    expect(Para.oku('').sifirMi()).toBe(true)
    expect(Para.oku(undefined).sifirMi()).toBe(true)
    expect(Para.oku(null).sifirMi()).toBe(true)
    expect(() => Para.oku('abc')).toThrow()
    expect(() => Para.oku('1,5')).toThrow() // tel Türkçe ayraç taşımaz
    expect(() => Para.oku('NaN')).toThrow()
    expect(() => Para.oku('Infinity')).toThrow()
  })

  it('16+ anlamlı haneyi kayıpsız taşır (R1: sayıya çevrilseydi kaybolurdu)', () => {
    expect(Para.oku('99999999999999.99').metin()).toBe('99999999999999.99')
    expect(Para.oku('9007199254740993').metin()).toBe('9007199254740993')
    expect(Para.oku('99999999999999999999.99999999').metin()).toBe('99999999999999999999.99999999')
  })

  it('negatif sıfır normalize edilir', () => {
    expect(Para.oku('-0').metin()).toBe('0')
    expect(Para.oku('-0.00').metin()).toBe('0')
    expect(Para.sayidan(-0).metin()).toBe('0')
    expect(Object.is(Para.oku('-0.00').sayi(), 0)).toBe(true)
    expect(Para.oku('0.5').cikar(Para.oku('0.5')).metin()).toBe('0')
  })

  it('sayıdan en kısa ondalık gösterimle üretir', () => {
    expect(Para.sayidan(10.075).metin()).toBe('10.075')
    expect(Para.sayidan(0.1).topla(Para.sayidan(0.2)).metin()).toBe('0.3')
    expect(() => Para.sayidan(Number.NaN)).toThrow()
    expect(() => Para.sayidan(Number.POSITIVE_INFINITY)).toThrow()
  })
})

describe('Para — ondalık işlem', () => {
  it('çarpma ikili artık üretmez: 0,29 × 1,5 = 0,435 → 0,44', () => {
    const p = Para.oku('0.29').carp(1.5)
    expect(p.metin()).toBe('0.435')
    expect(p.yuvarla(2).metin()).toBe('0.44')
  })

  it('toplama birikmez', () => {
    const on = Array.from({ length: 10 }, () => Para.oku('0.1'))
    expect(Para.topla(on).metin()).toBe('1')
    expect(Para.topla([]).sifirMi()).toBe(true)
  })

  it('yarım sıfırdan uzağa yuvarlanır (negatifte de)', () => {
    expect(Para.oku('2.345').yuvarla(2).metin()).toBe('2.35')
    expect(Para.oku('-2.345').yuvarla(2).metin()).toBe('-2.35')
    expect(Para.oku('-0.5').yuvarla(0).metin()).toBe('-1')
    expect(Para.oku('10.075').yuvarla(2).metin()).toBe('10.08')
    expect(Para.oku('1.2').yuvarla(4).metin()).toBe('1.2') // kanonik: sondaki sıfırlar yok
  })

  it('bölme açık hassasiyetle yuvarlar (G5: DivRound)', () => {
    expect(Para.oku('100').bolYuvarla(1.2).metin()).toBe('83.33')
    expect(Para.oku('100').bolYuvarla(1.2, 4).metin()).toBe('83.3333')
    expect(Para.oku('1').bolYuvarla(3).metin()).toBe('0.33')
    expect(Para.oku('2').bolYuvarla(3).metin()).toBe('0.67')
    expect(Para.oku('-2').bolYuvarla(3).metin()).toBe('-0.67')
    expect(Para.oku('5').bolYuvarla(0).sifirMi()).toBe(true)
    expect(Para.oku('5').bolYuvarla(Para.oku('2')).metin()).toBe('2.5')
  })

  it('pay önce çarpar sonra böler (tek yuvarlama)', () => {
    // net 1,25 × fiş indirimi 3 ÷ ara 7,5 = 0,5 (tam)
    expect(Para.oku('1.25').carpBolYuvarla(Para.oku('3'), Para.oku('7.5')).metin()).toBe('0.5')
    // 33,33 × 10 ÷ 100 = 3,333 → 3,33
    expect(Para.oku('33.33').carpBolYuvarla(10, 100).metin()).toBe('3.33')
  })

  it('işaret ve mutlak', () => {
    expect(Para.oku('5').eksi().metin()).toBe('-5')
    expect(Para.oku('-5').mutlak().metin()).toBe('5')
    expect(Para.oku('-5').isaret()).toBe(-1)
    expect(Para.SIFIR.isaret()).toBe(0)
    expect(Para.oku('5').isaret()).toBe(1)
    expect(Para.oku('-5').negatifMi()).toBe(true)
    expect(Para.oku('5').pozitifMi()).toBe(true)
  })
})

describe('Para — karşılaştırma', () => {
  it('değeri karşılaştırır, gösterimi değil', () => {
    expect(Para.oku('1.50').esit(Para.oku('1.5'))).toBe(true)
    expect(Para.oku('1.5').kucuk(Para.oku('1.51'))).toBe(true)
    expect(Para.oku('2').buyuk(Para.oku('1.99'))).toBe(true)
    expect(Para.oku('2').buyukEsit(Para.oku('2.0'))).toBe(true)
    expect(Para.oku('2').kucukEsit(Para.oku('2.0'))).toBe(true)
    expect(Para.oku('-1').karsilastir(Para.oku('1'))).toBe(-1)
    expect(Para.oku('3').enBuyuk(Para.oku('7')).metin()).toBe('7')
    expect(Para.oku('3').enKucuk(Para.oku('7')).metin()).toBe('3')
  })

  it('sıralamada karsilastir kullanılır', () => {
    const liste = ['10', '2', '-1', '2.5'].map((s) => Para.oku(s))
    liste.sort((a, b) => a.karsilastir(b))
    expect(liste.map((p) => p.metin())).toEqual(['-1', '2', '2.5', '10'])
  })
})

describe('Para — kaçış ve JSON', () => {
  it('sayi() bilinçli kaçıştır ve en kısa gösterimi verir', () => {
    expect(Para.oku('1234.5').sayi()).toBe(1234.5)
    expect(Para.oku('0.1').topla(Para.oku('0.2')).sayi()).toBe(0.3)
  })

  it('yapısal eşitlik değeri karşılaştırır (gösterim normalize)', () => {
    // İç gösterim kanoniktir: 1,50 ile 1,5 aynı nesne şeklidir; toEqual bunu
    // görür. Özel alanla saklansaydı bütün Para'lar birbirine "eşit" çıkardı.
    expect(Para.oku('1.50')).toEqual(Para.oku('1.5'))
    expect(Para.oku('1.50')).not.toEqual(Para.oku('1.51'))
    expect(Para.oku('100')).toEqual(Para.sayidan(100))
    expect(Para.oku('-0')).toEqual(Para.SIFIR)
  })

  it('JSON kanonik metindir; geri okuma Para.oku', () => {
    const j = JSON.stringify({ tutar: Para.oku('12.50') })
    expect(j).toBe('{"tutar":"12.5"}')
    expect(Para.oku(JSON.parse(j).tutar).metin()).toBe('12.5')
    expect(`${Para.oku('7.10')}`).toBe('7.1')
  })

  it('nesne tipidir: `+` derlenmez, `>` ve Number() çalışma zamanında patlar', () => {
    // @ts-expect-error — Para + Para derleme hatasıdır; karar 4'ün özü
    expect(() => Para.oku('1') + Para.oku('2')).toThrow()
    // @ts-expect-error — Para < number da derlenmez
    expect(() => Para.oku('1') < 2).toThrow()
    // Aynı tipin iki nesnesinde `>` DERLENİR (TypeScript izin verir) — bu yüzden
    // valueOf fırlatır: sessiz "[object Object]" karşılaştırması yerine hata.
    expect(() => Para.oku('1') > Para.oku('2')).toThrow()
    expect(() => Number(Para.oku('1'))).toThrow()
    expect(() => +Para.oku('1')).toThrow()
    // Metne zorlama serbesttir (gösterim yolu, kayıp yok).
    expect(String(Para.oku('1.50'))).toBe('1.5')
  })

  it('birleşik tipte de Number() derlenmez: Para | null, Para | 0', () => {
    // İlk bekçi yalnız saf Para'yı yakalıyordu; `Para | null` yerleşik
    // imzaya düşüp derleniyordu (Ticari'de ürün hareketleri böyle çöktü).
    const bosOlabilir = Para.oku('1') as Para | null
    const sifirOlabilir = Para.oku('1') as Para | 0
    const birlesik = () => {
      // @ts-expect-error — Para | null sayı değildir
      const a: number = Number(bosOlabilir)
      // @ts-expect-error — Para | 0 sayı değildir
      const b: number = Number(sifirOlabilir)
      return a + b
    }
    expect(birlesik).toThrow()
    const metin: number = Number('12' as string | null)
    expect(metin).toBe(12)
  })
})

describe('sayı tabanlı yardımcılar opak tiple aynı çekirdektir', () => {
  it('aynı girdiye aynı sonucu verir', () => {
    expect(carp(0.29, 1.5)).toBe(Para.oku('0.29').carp(1.5).sayi())
    expect(round2(carp(0.29, 1.5))).toBe(Para.oku('0.29').carp(1.5).yuvarla(2).sayi())
    expect(topla([0.1, 0.2, 0.3])).toBe(Para.topla(['0.1', '0.2', '0.3'].map((s) => Para.oku(s))).sayi())
    expect(cikar(1, 0.9)).toBe(Para.oku('1').cikar(Para.oku('0.9')).sayi())
    expect(bolYuvarla(100, 1.2)).toBe(Para.oku('100').bolYuvarla(1.2).sayi())
    expect(yuvarla(-2.345, 2)).toBe(Para.oku('-2.345').yuvarla(2).sayi())
  })
})
