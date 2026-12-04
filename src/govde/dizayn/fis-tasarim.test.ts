/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { fisSablonYaz } from '../fis/cizim/fis-sablon'
import { fisTasarimOku, fisVarsayilani, fisYeniTasarim } from './fis-tasarim-json'
import { FIS_TASARIM_AILESI, FIS_TASARIM_TURLERI, fisOrnekVerisi, fisPaleti } from './fis-yer-tutuculari'
import { SatirTasarimcisi, satirEtiketi, satirIsareti } from './satir-tasarimcisi'
import { RULO_EVRAK_TIPI, ruloOrnekVerisi } from './rulo-ornek'

const altin = JSON.parse(readFileSync(fileURLToPath(new URL('../../../test/altin/fis-varsayilan-sablonlari.json', import.meta.url)), 'utf8')) as Record<string, unknown>

describe('fiş tasarımı varsayılanları', () => {
  it.each(FIS_TASARIM_TURLERI)('%s: yeni tasarım ortak altınla birebir (askı dahil)', (tur) => {
    expect(JSON.parse(fisSablonYaz(fisYeniTasarim(tur)))).toEqual(altin[tur])
  })

  it('her türün kendi şablon ailesi vardır', () => {
    expect(new Set(Object.values(FIS_TASARIM_AILESI)).size).toBe(3)
  })

  it('askı üst/alt yazı kullanmaz', () => {
    expect(fisVarsayilani('aski', 80, 'X', 'Y')).toEqual(fisVarsayilani('aski', 80))
  })

  it('askı paleti askı alanlarını taşır, öteki türler taşımaz', () => {
    expect(fisPaleti(false, 'aski').some((p) => p.belirtec === 'ASKI_NO')).toBe(true)
    expect(fisPaleti(false, 'satis').some((p) => p.belirtec === 'ASKI_NO')).toBe(false)
    expect(fisPaleti(true, 'satis').some((p) => p.belirtec === 'URUN_ADI')).toBe(true)
  })

  it('örnek veri her palet belirtecini doldurur', () => {
    const v = fisOrnekVerisi()
    for (const p of fisPaleti(false, 'aski')) expect(Object.keys(v.fis)).toContain(p.belirtec)
    for (const p of fisPaleti(true, 'satis').filter((x) => !(x.belirtec in v.fis))) expect(Object.keys(v.urunler[0])).toContain(p.belirtec)
  })
})

describe('fiş tasarım kaydının okunması', () => {
  it('bantlı düzen olduğu gibi okunur', () => {
    const s = fisYeniTasarim('iade')
    expect(fisTasarimOku('iade', fisSablonYaz(s))).toEqual({ sablon: s, yeniSurum: false })
  })

  it('eski üç alanlı düzen türün varsayılanını o değerlerle üretir', () => {
    const o = fisTasarimOku('satis', JSON.stringify({ genislikMm: 58, ustYazi: 'DÜKKAN', altYazi: 'Yine bekleriz' }))
    expect(o.sablon?.genislikMm).toBe(58)
    expect(o.sablon?.header.satirlar[0].sol).toBe('DÜKKAN')
  })

  it('bozuk ya da yabancı düzen null, yeni düzen sürümü salt okunur işaretlidir', () => {
    expect(fisTasarimOku('satis', '{')).toEqual({ sablon: null, yeniSurum: false })
    expect(fisTasarimOku('satis', '')).toEqual({ sablon: null, yeniSurum: false })
    expect(fisTasarimOku('satis', JSON.stringify({ baska: 1 }))).toEqual({ sablon: null, yeniSurum: false })
    expect(fisTasarimOku('satis', JSON.stringify({ layout_version: 2, header: { satirlar: [] } }))).toEqual({ sablon: null, yeniSurum: true })
  })
})

describe('satır tasarımcısı', () => {
  function fis() {
    const d = new SatirTasarimcisi({ fis: 'satis' })
    d.yukle(fisYeniTasarim('satis'))
    return d
  }

  it('araçtan ekleme seçili banda, seçim yoksa üst bilgiye yapılır ve eklenen seçilir', () => {
    const d = fis()
    const n = d.satirlar('ust').length
    expect(d.aracEkle('Metin')).toBe(true)
    expect(d.satirlar('ust').length).toBe(n + 1)
    expect(d.secim).toEqual({ bant: 'ust', satir: n })
    d.sec('alt', 0)
    d.aracEkle('Ayrac')
    expect(d.satirlar('alt').at(-1)?.tip).toBe('Ayrac')
  })

  it('satış fişinde yalnız rulo tipleri reddedilir', () => {
    const d = fis()
    const retler: string[] = []
    d.reddedildi = (g) => retler.push(g)
    expect(d.satirEkle('ust', 'Resim')).toBe(false)
    expect(retler).toHaveLength(1)
  })

  it('sil, kopyala, taşı ve özellik yazımı', () => {
    const d = fis()
    d.satirEkle('ust', 'Metin')
    const i = d.satirlar('ust').length - 1
    d.satirGuncelle((s) => ({ ...s, sol: 'A' }))
    d.satirKopyala('ust', i)
    expect(d.satirlar('ust')[i + 1].sol).toBe('A')
    expect(d.secim).toEqual({ bant: 'ust', satir: i + 1 })
    d.satirGuncelle((s) => ({ ...s, sol: 'B' }))
    d.satirTasi('ust', i + 1, -1)
    expect(d.satirlar('ust')[i].sol).toBe('B')
    d.satirSil('ust', i)
    expect(d.satirlar('ust')[i].sol).toBe('A')
    expect(d.secim).toBeNull()
  })

  it('kolon genişliği sınırı aşılamaz; kolon ekle kalan sütunu kullanır; son kolon silinmez', () => {
    const d = fis()
    d.satirEkle('ust', 'Kolonlar')
    expect(d.kolonEkle()).toBe(false)
    expect(d.kolonGuncelle(0, (k) => ({ ...k, genislik: 40 }))).toBe(false)
    expect(d.sonRet).toContain('48')
    expect(d.kolonGuncelle(0, (k) => ({ ...k, genislik: 10 }))).toBe(true)
    expect(d.kolonEkle()).toBe(true)
    expect(d.seciliSatir?.kolonlar?.length).toBe(3)
    expect(SatirTasarimcisi.kolonToplami(d.seciliSatir!)).toBeLessThanOrEqual(48)
    d.kolonSil(0)
    d.kolonSil(0)
    expect(d.kolonSil(0)).toBe(false)
  })

  it('değişken odaktaki alana eklenir; kolon satırında seçili kolona', () => {
    const d = fis()
    d.satirEkle('ust', 'Metin')
    d.yerTutucuEkle('TARIH', 'Sag')
    expect(d.seciliSatir?.sag).toBe('[TARIH]')
    d.satirEkle('ust', 'Kolonlar')
    d.kolonSec(1)
    d.yerTutucuEkle('SAAT', 'Sol')
    expect(d.seciliSatir?.kolonlar?.[1]?.metin).toBe('[SAAT]')
  })

  it('kâğıt yalnız 58 ya da 80 mm olur; önizleme sütun sayısını izler', () => {
    const d = fis()
    d.genislikAyarla(58)
    expect(d.onizleme().sutun).toBe(32)
    d.genislikAyarla(70)
    expect(d.sablon?.genislikMm).toBe(80)
    expect(d.onizleme().satirlar.length).toBeGreaterThan(0)
  })

  it('tanınmayan belirteç uyarısı', () => {
    const d = fis()
    d.satirEkle('ust', 'Metin')
    d.satirGuncelle((s) => ({ ...s, sol: '[YOK_BOYLE]' }))
    expect(d.bilinmeyenler().some((x) => x.includes('[YOK_BOYLE]'))).toBe(true)
  })

  it('satır etiketleri ve işaretleri', () => {
    const d = fis()
    d.satirEkle('ust', 'Ayrac')
    expect(satirIsareti(d.seciliSatir!, 0)).toBe('─')
    expect(satirEtiketi({ tip: 'Metin', sol: 'A', sag: 'B', hizalama: 'Sol', kalin: false, buyuk: false })).toBe('A  ⟩  B')
  })
})

describe('rulo belge tasarımcısı', () => {
  it('rulo tipleri yalnız üst/alt bantta; resim satırı resim alır ve kaldırılır', async () => {
    const { varsayilanRuloSablonu } = await import('../fis/cizim/rulo-belge')
    const d = new SatirTasarimcisi({ rulo: 'TahsilatMakbuzu' })
    d.ruloYukle(varsayilanRuloSablonu('TahsilatMakbuzu', 'rulo58'))
    expect(d.sablon?.genislikMm).toBe(58)
    expect(d.satirEkle('kalemler', 'Karekod')).toBe(false)
    expect(d.satirEkle('ust', 'Resim')).toBe(true)
    expect(d.resimAyarla('data:image/png;base64,AAAA')).toBe(true)
    expect(d.seciliSatir?.resim).toBe('data:image/png;base64,AAAA')
    expect(d.resimKaldir()).toBe(true)
    expect(d.seciliSatir?.resim).toBe('')
    expect(d.ruloSablonu()?.sayfaTipi).toBe('rulo58')
    expect(d.onizleme().ruloBelge).toBe(true)
  })

  it('örnek veri her rulo türünde kurulur; tür eşlemesi tektir', () => {
    for (const tur of Object.keys(RULO_EVRAK_TIPI) as (keyof typeof RULO_EVRAK_TIPI)[]) expect(ruloOrnekVerisi(tur)).toBeTruthy()
    expect(new Set(Object.values(RULO_EVRAK_TIPI)).size).toBe(Object.keys(RULO_EVRAK_TIPI).length)
  })
})
