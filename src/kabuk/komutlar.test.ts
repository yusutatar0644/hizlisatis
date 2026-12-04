import { describe, expect, it } from 'vitest'
import { metinVarMi } from '@/metin'
import { CEKMECE, KOMUTLAR, type CekmeceOgesi, kisayolKomutu, kisayolMetni, komut, komutGorunur, ogeGorunur } from './komutlar'

function ogeler(liste: readonly CekmeceOgesi[]): CekmeceOgesi[] {
  return liste.flatMap((o) => [o, ...ogeler(o.cocuklar ?? [])])
}

describe('komut defteri (Y5)', () => {
  it('bir tuş tek komuttur', () => {
    const goruldu = new Map<string, string>()
    for (const k of KOMUTLAR) {
      if (!k.kisayol) continue
      expect(goruldu.get(k.kisayol), `${k.kisayol}: ${goruldu.get(k.kisayol)} ve ${k.id}`).toBeUndefined()
      goruldu.set(k.kisayol, k.id)
    }
  })

  it('kimlikler tekildir, metinler vardır', () => {
    expect(new Set(KOMUTLAR.map((k) => k.id)).size).toBe(KOMUTLAR.length)
    for (const k of KOMUTLAR) expect(metinVarMi(k.metin), k.metin).toBe(true)
  })

  it('çekmece öğeleri defterdeki komutlara bağlıdır', () => {
    const hepsi = CEKMECE.flatMap((g) => ogeler(g.ogeler))
    expect(new Set(hepsi.map((o) => o.id)).size).toBe(hepsi.length)
    for (const o of hepsi) {
      expect(metinVarMi(o.metin), o.metin).toBe(true)
      if (o.komut) expect(() => komut(o.komut!)).not.toThrow()
      else expect(o.cocuklar?.length).toBeGreaterThan(0)
    }
    for (const g of CEKMECE) for (const m of [g.metin, g.bolum]) expect(metinVarMi(m)).toBe(true)
  })

  it('kapsam dışı komut yoktur (Y10)', () => {
    const yasak = /vardiya|sayim|etiket|drive|aktar|senkron|^ayar\.cihaz$|posEvraki|eBelgeGonder|urunResmi|^rapor\.(?!gunlukKasa$)/i
    for (const k of KOMUTLAR) expect(k.id).not.toMatch(yasak)
  })

  it('görünürlük rol ve modülle süzülür', () => {
    const personel = { rol: 3, dovizAcik: false, promosyonAcik: false }
    expect(komutGorunur(komut('ayar.sayaclar'), personel)).toBe(false)
    expect(komutGorunur(komut('ayar.sayaclar'), { ...personel, rol: 1 })).toBe(true)
    expect(komutGorunur(komut('ayar.hizliTus'), { ...personel, rol: 2 })).toBe(true)
    expect(komutGorunur(komut('ayar.dovizKurlari'), personel)).toBe(false)
    expect(komutGorunur(komut('satis.kupon'), { ...personel, promosyonAcik: true })).toBe(true)
    const tanimlar = CEKMECE.find((g) => g.id === 'ayarlar')!.ogeler.find((o) => o.id === 'tanimlar')!
    expect(ogeGorunur(tanimlar, personel)).toBe(false)
    expect(ogeGorunur(tanimlar, { ...personel, rol: 1 })).toBe(true)
  })

  it('klavye olayı kısayola çevrilir', () => {
    expect(kisayolMetni({ key: 'F9', ctrlKey: false, altKey: false, shiftKey: true })).toBe('Shift+F9')
    expect(kisayolMetni({ key: 'f', ctrlKey: true, altKey: false, shiftKey: false })).toBe('Ctrl+F')
    expect(kisayolMetni({ key: 'Shift', ctrlKey: false, altKey: false, shiftKey: true })).toBeNull()
    expect(kisayolKomutu('Shift+F9')?.id).toBe('satis.askidanCagir')
  })
})

import { simgeVarMi } from '@/bilesen/simge'

it('komut ve çekmece simgeleri kayıtlıdır', () => {
  const adlar = [...KOMUTLAR.map((k) => k.simge), ...CEKMECE.flatMap((g) => [g.simge, ...ogeler(g.ogeler).map((o) => o.simge)])]
  expect([...new Set(adlar)].filter((a) => !simgeVarMi(a))).toEqual([])
})

import { PENCERELER } from './pencereler'

it('pencere kaydı yalnız defterdeki komutlara bağlıdır', () => {
  for (const id of Object.keys(PENCERELER)) expect(() => komut(id)).not.toThrow()
})
