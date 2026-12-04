/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

import { Para } from '../ortak/para'
import { modernPosHesapla } from './modern-pos-hesap'
import { IndirimTip } from './tipler'

/**
 * Modern POS hesabının ortak örnek kümesi (test/altin/modern-pos-hesap.json):
 * sunucunun hesap paketinden üretilmiş 90 örnek. Aynı dosya Hızlı Satış
 * Programı'nın ModernPosHesabiTesti'nde okunur.
 */
interface Kayit { Yon: number; Bicim: number; Oran: string; Tutar: string }
interface Ornek {
  Girdi: {
    Rejim: number
    Satirlar: { UID: string; Miktar: string; Fiyat: string; Kayitlar: Kayit[] | null; Vergi: { KdvOrani: string } }[]
    BelgeKayitlari: Kayit[] | null
  }
  Sonuc: {
    Satirlar: { Brut: string; HaricBrut: string; Iskonto: string; Vergi: { Matrah: string; KDV: { Tutar: string }; VergiDahil: string } }[]
    BelgeKayitlari: { Paylar: string[] }[] | null
    Toplam: { HaricBrut: string; Iskonto: string; Matrah: string; KDV: string; VergiDahil: string; Odenecek: string }
  }
}

const ornekler = JSON.parse(readFileSync(fileURLToPath(new URL('../../../test/altin/modern-pos-hesap.json', import.meta.url)), 'utf8')) as Ornek[]

/** Tek indirim beyanı (yalnız iskonto yönü; oran ya da tutar). */
function beyan(kayitlar: Kayit[] | null): { indirimTip: IndirimTip; indirimDeger: Para } {
  if (!kayitlar || kayitlar.length === 0) return { indirimTip: IndirimTip.Yok, indirimDeger: Para.SIFIR }
  expect(kayitlar).toHaveLength(1)
  const k = kayitlar[0]
  expect(k.Yon).toBe(1)
  return k.Bicim === 1 ? { indirimTip: IndirimTip.Yuzde, indirimDeger: Para.oku(k.Oran) } : { indirimTip: IndirimTip.Tutar, indirimDeger: Para.oku(k.Tutar) }
}

const esit = (gercek: Para, beklenen: string, ad: string) => expect(gercek.metin(), ad).toBe(Para.oku(beklenen).metin())

it('yerel hesap sunucudan üretilmiş doksan örneğin bütün satır ve toplamlarını tutar', () => {
  expect(ornekler).toHaveLength(90)
  ornekler.forEach((o, no) => {
    expect(o.Girdi.Rejim).toBe(2)
    const y = modernPosHesapla({
      satirlar: o.Girdi.Satirlar.map((s) => ({
        kimlik: s.UID, fiyat: Para.oku(s.Fiyat), miktar: Para.oku(s.Miktar), kdvOrani: Number(s.Vergi.KdvOrani), ...beyan(s.Kayitlar),
      })),
      ...beyan(o.Girdi.BelgeKayitlari),
    })
    const t = o.Sonuc.Toplam
    const ad = `örnek ${no}`
    esit(y.brutMatrah, t.HaricBrut, ad)
    esit(y.iskonto, t.Iskonto, ad)
    esit(y.matrah, t.Matrah, ad)
    esit(y.kdv, t.KDV, ad)
    esit(y.dahil, t.VergiDahil, ad)
    esit(y.dahil, t.Odenecek, ad)
    expect(y.satirlar.length, ad).toBe(o.Sonuc.Satirlar.length)
    const belge = o.Sonuc.BelgeKayitlari
    y.satirlar.forEach((r, i) => {
      const b = o.Sonuc.Satirlar[i]
      const sad = `${ad} satır ${i}`
      esit(r.brutDahil, b.Brut, sad)
      esit(r.brutMatrah, b.HaricBrut, sad)
      esit(r.iskonto, b.Iskonto, sad)
      esit(r.matrah, b.Vergi.Matrah, sad)
      esit(r.kdv, b.Vergi.KDV.Tutar, sad)
      esit(r.dahil, b.Vergi.VergiDahil, sad)
      if (belge && belge.length > 0) esit(r.fisPayi, belge[0].Paylar[i], sad)
    })
  })
})

it('beyan aşımı ve kuruştan ince tutar sessizce kırpılmaz; bedava satır tamamen indirilir', () => {
  const s = { kimlik: 'u1', fiyat: Para.oku('120'), miktar: Para.oku('1'), kdvOrani: 20, indirimTip: IndirimTip.Yok, indirimDeger: Para.SIFIR }
  for (const [tip, deger] of [[IndirimTip.Yuzde, '101'], [IndirimTip.Tutar, '120.01'], [IndirimTip.Tutar, '0.001'], [IndirimTip.Tutar, '-1']] as const) {
    expect(() => modernPosHesapla({ satirlar: [s], indirimTip: tip, indirimDeger: Para.oku(deger) })).toThrow()
  }
  const bedava = modernPosHesapla({ satirlar: [{ ...s, indirimTip: IndirimTip.Bedava }], indirimTip: IndirimTip.Yok, indirimDeger: Para.SIFIR })
  expect(bedava.iskonto.metin()).toBe('100')
  expect(bedava.dahil.sifirMi()).toBe(true)
})
