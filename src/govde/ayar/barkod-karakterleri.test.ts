import { describe, expect, it } from 'vitest'
import { VARSAYILAN_EKSPRES } from '@/govde/satis/barkod-cozumleyici'
import { barkodKarakterleriOku, barkodKarakterleriYaz } from './barkod-karakterleri'
import { demetAc, demetHarmanla } from './demet'

describe('barkod karakterleri', () => {
  it('küme yoksa varsayılanlar gelir', () => {
    expect(barkodKarakterleriOku({})).toEqual(VARSAYILAN_EKSPRES)
  })

  it('eksik ya da bozuk karakter varsayılana düşer, dolu olan okunur', () => {
    const k = demetAc('{"posBarkodKarakterleri":{"carpim":{"karakter":"x","aktif":false},"askiyaAl":"bozuk"}}')
    const a = barkodKarakterleriOku(k)
    expect(a.carpim).toEqual({ karakter: 'x', aktif: false })
    expect(a.askiyaAl).toEqual(VARSAYILAN_EKSPRES.askiyaAl)
    expect(a.fisCagir).toEqual(VARSAYILAN_EKSPRES.fisCagir)
  })

  it('yazım bilinmeyen anahtarları ve demetin kalanını korur (Y4)', async () => {
    let yazilan = ''
    const onceki = JSON.stringify({
      baska: { a: 1 },
      posBarkodKarakterleri: { carpim: { karakter: '*', aktif: true }, gelecekteki: { karakter: '@' }, ozelAlan: 7 },
    })
    await demetHarmanla(
      async () => onceki,
      async (json) => {
        yazilan = json
      },
      (kok) => barkodKarakterleriYaz(kok, { ...VARSAYILAN_EKSPRES, carpim: { karakter: ' x ', aktif: false } }),
    )
    const s = JSON.parse(yazilan)
    expect(s.baska).toEqual({ a: 1 })
    expect(s.posBarkodKarakterleri.gelecekteki).toEqual({ karakter: '@' })
    expect(s.posBarkodKarakterleri.ozelAlan).toBe(7)
    expect(s.posBarkodKarakterleri.carpim).toEqual({ karakter: 'x', aktif: false })
    expect(Object.keys(s.posBarkodKarakterleri)).toEqual(expect.arrayContaining(['carpim', 'musteriCagir', 'urunKoduCagir', 'askiyaAl', 'askidanCagir', 'fisCagir']))
  })

  it('tek karakter olmayan ve çakışan karakter reddedilir; demet değişmez', () => {
    const kok = {}
    expect(() => barkodKarakterleriYaz(kok, { ...VARSAYILAN_EKSPRES, carpim: { karakter: '', aktif: true } })).toThrow('carpim: tek karakter olmalı.')
    expect(() => barkodKarakterleriYaz(kok, { ...VARSAYILAN_EKSPRES, carpim: { karakter: 'ab', aktif: true } })).toThrow('tek karakter')
    expect(() => barkodKarakterleriYaz(kok, { ...VARSAYILAN_EKSPRES, carpim: { karakter: '+', aktif: true } })).toThrow('Aynı karakter iki işe verilemez.')
    expect(kok).toEqual({})
  })

  it('pasif karakter de çakışma sayılır', () => {
    expect(() => barkodKarakterleriYaz({}, { ...VARSAYILAN_EKSPRES, fisCagir: { karakter: '!', aktif: false } })).toThrow('Aynı karakter')
  })
})
