import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { GS } from '@/govde/ortak/gs1/ayristir'
import { barkodCoz, VARSAYILAN_BARKOD_AYARLARI } from './barkod-cozumleyici'
import { okutulanUrunuCoz, OturumUrunOnbellegi, type BarkodlaBulunan, type UrunSorgulari } from './okutma'
import { IzlemeYontemi } from './seri'
import type { UrunOzeti } from './tipler'

const p = (v: string | number) => Para.oku(String(v))
const urun = (uid: string, takip = 0): UrunOzeti => ({
  uid,
  kod: 'K-' + uid,
  ad: 'Ürün ' + uid,
  barkod: '869' + uid,
  posFiyat: '10',
  kdvOrani: 20,
  kdvDepartmanUid: 'd1',
  birim: 'Adet',
  tartili: false,
  listeIskontosu: null,
  takipYontemi: takip,
})

function sorgular(barkodlar: Record<string, BarkodlaBulunan>, kodlar: Record<string, UrunOzeti> = {}) {
  const sorulan: string[] = []
  const s: UrunSorgulari = {
    barkodla: async (b) => {
      sorulan.push('b:' + b)
      return barkodlar[b] ?? null
    },
    kodla: async (k) => {
      sorulan.push('k:' + k)
      return kodlar[k] ?? null
    },
  }
  return { s, sorulan }
}
const coz = (m: string) => barkodCoz(m, VARSAYILAN_BARKOD_AYARLARI, new Date(2026, 8, 15))

describe('okutulan ürünün çözümü (Y1)', () => {
  it('aynı barkod oturumda ikinci kez sorulmaz; koli barkodu miktarı çarpar', async () => {
    const { s, sorulan } = sorgular({ '8691': { urun: urun('1'), carpan: p(12) } })
    const o = new OturumUrunOnbellegi()
    const a = await okutulanUrunuCoz(coz('2*8691'), s, o, true)
    expect(a.tur === 'urun' && a.miktar.metin()).toBe('24')
    const b = await okutulanUrunuCoz(coz('8691'), s, o, true)
    expect(b.tur === 'urun' && b.miktar.metin()).toBe('12')
    expect(sorulan).toEqual(['b:8691'])
    o.temizle()
    await okutulanUrunuCoz(coz('8691'), s, o, true)
    expect(sorulan).toEqual(['b:8691', 'b:8691'])
  })

  it('bulunamayan barkod kod aramasıyla denenir; kapalıysa bulunamadı, seri denenebilir', async () => {
    const { s, sorulan } = sorgular({}, { ABC: urun('2') })
    const a = await okutulanUrunuCoz(coz('ABC'), s, new OturumUrunOnbellegi(), true)
    expect(a.tur === 'urun' && a.urun.uid).toBe('2')
    expect(sorulan).toEqual(['b:ABC', 'k:ABC'])
    const b = await okutulanUrunuCoz(coz('ABC'), s, new OturumUrunOnbellegi(), false)
    expect(b).toEqual({ tur: 'bulunamadi', arama: 'ABC', seriDenenebilir: true })
  })

  it('ürün kodu çağrısı yalnız kodla arar', async () => {
    const { s, sorulan } = sorgular({}, { K9: urun('9') })
    const a = await okutulanUrunuCoz(coz('-K9'), s, new OturumUrunOnbellegi(), true)
    expect(a.tur).toBe('urun')
    expect(sorulan).toEqual(['k:K9'])
    expect(await okutulanUrunuCoz(coz('-YOK'), s, new OturumUrunOnbellegi(), true)).toEqual({ tur: 'bulunamadi', arama: 'YOK', seriDenenebilir: false })
  })

  it('karekodda GTIN varyantları sırayla denenir; lot yalnız lot takipli üründe, seri yalnız seri takipli üründe', async () => {
    const karekod = '0108699546010101' + '21SN-1' + GS + '17270131' + '10LOT-A'
    const lotlu = sorgular({ '8699546010101': { urun: urun('3', IzlemeYontemi.Lot), carpan: p(1) } })
    const a = await okutulanUrunuCoz(coz(karekod), lotlu.s, new OturumUrunOnbellegi(), true)
    expect(lotlu.sorulan).toEqual(['b:08699546010101', 'b:8699546010101'])
    expect(a).toMatchObject({ tur: 'urun', lot: 'LOT-A', skt: '2027-01-31', seri: null })
    const serili = sorgular({ '08699546010101': { urun: urun('4', IzlemeYontemi.Seri), carpan: p(1) } })
    expect(await okutulanUrunuCoz(coz(karekod), serili.s, new OturumUrunOnbellegi(), true)).toMatchObject({ lot: null, skt: null, seri: 'SN-1' })
    const partili = sorgular({ '08699546010101': { urun: urun('5', IzlemeYontemi.Parti), carpan: p(1) } })
    expect(await okutulanUrunuCoz(coz(karekod), partili.s, new OturumUrunOnbellegi(), true)).toMatchObject({ lot: null, seri: null })
  })

  it('karekod ürünü bulunmazsa kod ve seri aranmaz', async () => {
    const { s, sorulan } = sorgular({})
    const r = await okutulanUrunuCoz(coz(']d20108699546010101'), s, new OturumUrunOnbellegi(), true)
    expect(r).toEqual({ tur: 'bulunamadi', arama: '08699546010101', seriDenenebilir: false })
    expect(sorulan.every((x) => x.startsWith('b:'))).toBe(true)
  })

  it('ağ hatası bulunamadı sayılmaz', async () => {
    const hata = new Error('ağ')
    const s: UrunSorgulari = { barkodla: () => Promise.reject(hata), kodla: () => Promise.reject(hata) }
    expect(await okutulanUrunuCoz(coz('8691'), s, new OturumUrunOnbellegi(), true)).toEqual({ tur: 'hata', hata })
  })
})
