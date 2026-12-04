/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { Para } from '../ortak/para'
import { ornekEvrakVerisi } from './ornek'
import { evrakTasarimCoz, tutarYaziyla, varsayilanEvrakTasarim, type EvrakTip } from './tasarim'

/**
 * Evrak motorunun ortak altın dosyaları (test/altin). Aynı dosyalar Hızlı Satış
 * Programı'nın ve masaüstü Ticari'nin EvrakMotoruTesti'nde de okunur; bu çekirdek
 * değişirse altınlar yeniden üretilir ve öteki istemcilerin geride kaldığı görünür.
 */
const altin = <T>(ad: string): T => JSON.parse(readFileSync(fileURLToPath(new URL(`../../../test/altin/${ad}`, import.meta.url)), 'utf8')) as T

const TIPLER: EvrakTip[] = ['invoice', 'despatch', 'order', 'offer']

interface KimlikliTasarim {
  bantlar: Record<'baslik' | 'toplam' | 'dipnot', { elemanlar: { id: string }[] }>
  tablo: { kolonlar: { id: string }[] }
}

/** Kimlikler zaman + sayaçtan üretilir; karşılaştırmada sırayla v1…vN yapılır. */
function kimlikSiz(t: unknown): unknown {
  const n = JSON.parse(JSON.stringify(t)) as KimlikliTasarim
  let i = 0
  for (const bant of ['baslik', 'toplam', 'dipnot'] as const) for (const e of n.bantlar[bant].elemanlar) e.id = `v${++i}`
  for (const k of n.tablo.kolonlar) k.id = `v${++i}`
  return n
}

describe('varsayılan evrak tasarımları', () => {
  const tasarimlar = altin<Record<string, unknown>>('evrak-varsayilan-tasarimlar.json')
  it.each(TIPLER)('%s: varsayılan tasarım altınla birebir', (tip) => {
    expect(kimlikSiz(varsayilanEvrakTasarim(tip))).toEqual(kimlikSiz(tasarimlar[tip]))
  })
  it.each(TIPLER)('%s: altın tasarım gidiş-dönüşte kayıpsız', (tip) => {
    expect(kimlikSiz(evrakTasarimCoz(tip, JSON.stringify(tasarimlar[tip])))).toEqual(kimlikSiz(tasarimlar[tip]))
  })
})

describe('örnek evrak verisi', () => {
  const veriler = altin<Record<string, { alanlar: Record<string, string>; kalemler: Record<string, string>[] }>>('evrak-ornek-veri.json')
  it.each(TIPLER)('%s: alanlar ve kalemler altınla birebir', (tip) => {
    const v = ornekEvrakVerisi(tip)
    // Altın dosyada firma KEP alanı yoktur; bu çekirdek önizlemede KEP'i de basar (bilinen fark).
    const { firmaKep: _kep, ...alanlar } = v.alanlar
    expect(alanlar).toEqual(veriler[tip].alanlar)
    expect(v.kalemler).toEqual(veriler[tip].kalemler)
  })
})

describe('tutar yazıyla', () => {
  it('altındaki her tutar aynı metni verir', () => {
    for (const d of altin<{ tutar: number; yazi: string }[]>('evrak-yaziyla.json')) {
      expect(tutarYaziyla(Para.oku(String(d.tutar)))).toBe(d.yazi)
    }
  })
})
