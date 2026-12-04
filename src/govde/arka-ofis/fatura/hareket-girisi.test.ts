import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { HareketGirisi, girisFiyatiCoz, kipCevir, kutuDegeri } from './hareket-girisi'
import { yeniSatir, type EvrakSatiri } from './belge-tipleri'

const p = (s: string) => Para.oku(s)

function urunSatiri(fiyat: string): EvrakSatiri {
  const s = yeniSatir(1)
  s.urunUid = 'u1'
  s.ad = 'Kalem'
  s.birim = 'Adet'
  s.fiyat = p(fiyat)
  s.birimSecenekleri = [{ birim: 'Adet', carpan: 1 }, { birim: 'Koli', carpan: 12 }]
  return s
}

describe('hareket giriş hesabı', () => {
  it('kutu değeri: F birim fiyatı, T miktar × birim fiyatı (kuruşa)', () => {
    expect(kutuDegeri('fiyat', p('2.5'), p('3'), 12).metin()).toBe('30')
    expect(kutuDegeri('tutar', p('2.5'), p('3'), 12).metin()).toBe('90')
  })

  it('dokunulmamış değerde çözücünün fiyatı aynen kalır', () => {
    const s = girisFiyatiCoz('fiyat', p('30'), p('3'), 12, p('2.5'), false)
    expect(s.fiyat.metin()).toBe('2.5')
    expect(s.sapma).toBe(false)
  })

  it('elle T: tutar ÷ taban miktar 4 haneye; kuruşa dönmezse sapma', () => {
    const s = girisFiyatiCoz('tutar', p('100'), p('3'), 1, p('0'), true)
    expect(s.fiyat.metin()).toBe('33.3333')
    expect(s.tutar.metin()).toBe('100')
    const s2 = girisFiyatiCoz('tutar', p('1000'), p('7'), 1, p('0'), true)
    expect(s2.fiyat.metin()).toBe('142.8571')
    expect(s2.tutar.metin()).toBe('1000')
    const s3 = girisFiyatiCoz('tutar', p('10'), p('3'), 3, p('0'), true)
    expect(s3.fiyat.metin()).toBe('1.1111')
    expect(s3.tutar.metin()).toBe('10')
    const s4 = girisFiyatiCoz('tutar', p('100'), p('300'), 1, p('0'), true)
    expect(s4.fiyat.metin()).toBe('0.3333')
    expect(s4.sapma).toBe(true)
  })

  it('kip çevirisi: F→T çarpar, T→F böler; sıfır miktarda F 0', () => {
    expect(kipCevir('tutar', p('20.5'), p('2')).metin()).toBe('41')
    expect(kipCevir('fiyat', p('100'), p('3')).metin()).toBe('33.3333')
    expect(kipCevir('fiyat', p('100'), p('0')).metin()).toBe('0')
  })
})

describe('HareketGirisi', () => {
  it('koy → miktar 1, birim satırın; Koli seçilince F değeri çarpanla türer', () => {
    const g = new HareketGirisi()
    g.koy(urunSatiri('2.5'))
    expect(g.miktarMetni).toBe('1')
    expect(g.degerMetni).toBe('2,5')
    g.birimSec('koli')
    expect(g.birim).toBe('Koli')
    expect(g.carpim).toBe(12)
    expect(g.degerMetni).toBe('30')
  })

  it('ekle: satır kutudaki miktar/birim/fiyatla eklenir, kutular boşalır, F/T korunur', () => {
    const g = new HareketGirisi()
    const eklenen: EvrakSatiri[] = []
    g.koy(urunSatiri('10'))
    g.kipDegistir()
    expect(g.kip).toBe('tutar')
    g.miktarYaz('4')
    expect(g.degerMetni).toBe('40')
    g.degerYaz('50')
    const s = g.ekle({ satirEkle: x => eklenen.push(x) })
    expect(s.hata).toBeUndefined()
    expect(eklenen).toHaveLength(1)
    expect(eklenen[0].miktar).toBe(4)
    expect(eklenen[0].fiyat.metin()).toBe('12.5')
    expect(eklenen[0].otoFiyat).toBeNull()
    expect(g.bekleyen).toBeNull()
    expect(g.kip).toBe('tutar')
  })

  it('ekle: miktar sıfır ya da fiyat negatifse hata, satır eklenmez', () => {
    const g = new HareketGirisi()
    g.koy(urunSatiri('10'))
    g.miktarYaz('0')
    expect(g.ekle({ satirEkle: () => {} }).hata).toBe('Miktar sıfırdan büyük olmalı.')
    g.miktarYaz('1')
    g.degerYaz('-5')
    expect(g.ekle({ satirEkle: () => {} }).hata).toBe('Fiyat negatif olamaz.')
  })

  it('ekle: sapmada uyarı döner, satır yine eklenir', () => {
    const g = new HareketGirisi()
    g.koy(urunSatiri('1'))
    g.kipDegistir()
    g.miktarYaz('300')
    g.degerYaz('100')
    const s = g.ekle({ satirEkle: () => {} })
    expect(s.satir).not.toBeNull()
    expect(s.uyari).toBe('Fiyat 4 haneye yuvarlandı: satır tutarı 100,00 yerine 99,99 oldu.')
  })
})
