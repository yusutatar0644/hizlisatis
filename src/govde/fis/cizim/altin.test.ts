/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { Para } from '../../ortak/para'
import { faturaFisVerisi } from '../fis-verisi'
import { fisSablonYaz, sablonCoz, ustYazi, varsayilanSablon, VARSAYILAN_ALT_YAZI } from './fis-sablon'

/**
 * Fiş şablonunun ortak altın dosyaları (test/altin). Aynı dosyalar Hızlı Satış
 * Programı'nın FisTasarimDialogTesti'nde okunur: şablon kaydı dört istemcide
 * aynı JSON'dur.
 */
const altinMetni = (ad: string): string => readFileSync(fileURLToPath(new URL(`../../../../test/altin/${ad}`, import.meta.url)), 'utf8')
const sablonlar = JSON.parse(altinMetni('fis-varsayilan-sablonlari.json')) as Record<'satis' | 'iade' | 'aski' | 'degisim', unknown>

describe('varsayılan fiş şablonları', () => {
  it.each(['satis', 'iade'] as const)('%s: varsayılan şablon altınla birebir', (tur) => {
    const kendi = JSON.parse(fisSablonYaz(varsayilanSablon(tur, 80, ustYazi(tur), VARSAYILAN_ALT_YAZI))) as unknown
    expect(kendi).toEqual(sablonlar[tur])
  })

  // Askı ve değişim fişinin varsayılanı bu çekirdekte yoktur (değişim HizliPOS'ta yok); şablonları okunup
  // yazıldığında kayıpsız kalmalıdır.
  it.each(['satis', 'iade', 'aski', 'degisim'] as const)('%s: altın şablon okunup yazılınca kayıpsız', (tur) => {
    const sablon = sablonCoz(JSON.stringify(sablonlar[tur]))
    expect(sablon).not.toBeNull()
    expect(JSON.parse(fisSablonYaz(sablon!))).toEqual(sablonlar[tur])
  })
})

describe('yer tutucu paleti', () => {
  const palet = (seviye: string): string[] =>
    altinMetni('fis-yer-tutuculari.txt')
      .split('\n')
      .map((s) => s.split('\t'))
      .filter((p) => p.length === 3 && p[0] === seviye)
      .map((p) => p[1])

  it('palet sayıları altınla aynıdır (değişim fişinin kendi alanı yoktur)', () => {
    expect([palet('FIS_SEVIYESI').length, palet('ASKI_SEVIYESI').length, palet('URUN_SEVIYESI').length, palet('DEGISIM_SEVIYESI').length]).toEqual([25, 2, 8, 0])
  })

  it('her belirteç faturadan kurulan fiş verisinde dolar (basılmayan değişken sunulmaz)', () => {
    const p = Para.oku('10')
    const v = faturaFisVerisi(
      {
        docNum: 'A-1', issueDate: '2026-07-24', issueTime: '10:00:00', partnerName: '', partnerCode: '', compName: '', phone: '', email: '',
        invoiceAddress: '', invoiceDistrict: '', invoiceCity: '', taxExcAmount: p, taxAmount: Para.SIFIR, taxIncAmount: p,
        lines: [{ productName: 'Ürün', mfrCode: 'U1', barcode: '1', quantity: 1, unit: 'Adet', vatIncPrice: p, taxInclAmount: p, discountAmount: Para.SIFIR }],
        payments: [],
      },
      { ad: 'Örnek', vergiNo: '', vergiDairesi: '', telefon: '', gsm: '', email: '', adres: '', ilIlce: '' },
      'Kasiyer',
      'TL',
    )
    for (const b of [...palet('FIS_SEVIYESI'), ...palet('ASKI_SEVIYESI')]) expect(Object.keys(v.fis), b).toContain(b)
    for (const b of palet('URUN_SEVIYESI')) expect(Object.keys(v.urunler[0]), b).toContain(b)
  })
})
