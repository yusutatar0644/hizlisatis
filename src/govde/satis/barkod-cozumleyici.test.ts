import { describe, expect, it } from 'vitest'
import { GS } from '@/govde/ortak/gs1/ayristir'
import {
  aramaAdaylari,
  barkodAyarlariOku,
  barkodCoz,
  BarkodTipi,
  ekspresKarakterleriOku,
  miktarCoz,
  teraziTanimlariOku,
  VARSAYILAN_BARKOD_AYARLARI,
  VARSAYILAN_EKSPRES,
  type BarkodAyarlari,
  type EkspresKarakterleri,
} from './barkod-cozumleyici'

const ayarla = (d: (e: EkspresKarakterleri) => EkspresKarakterleri = (e) => e): BarkodAyarlari => ({
  ...VARSAYILAN_BARKOD_AYARLARI,
  ekspres: d(VARSAYILAN_EKSPRES),
})
const coz = (metin: string, a: BarkodAyarlari = ayarla(), bugun?: Date) => barkodCoz(metin, a, bugun)
const ozet = (metin: string, a?: BarkodAyarlari) => {
  const s = coz(metin, a)
  return { tip: s.tip, arama: s.arama, kodIle: s.kodIle, miktar: s.miktar.metin(), no: s.no }
}

describe('barkod çözümleyici', () => {
  it('varsayılan ekspres karakterler', () => {
    expect(ozet('+CARI1')).toEqual({ tip: BarkodTipi.Musteri, arama: 'CARI1', kodIle: false, miktar: '1', no: '' })
    expect(ozet('-K42')).toEqual({ tip: BarkodTipi.UrunKodu, arama: 'K42', kodIle: true, miktar: '1', no: '' })
    expect([coz('/').tip, coz('/').no]).toEqual([BarkodTipi.AskidanCagir, ''])
    expect([coz('!').tip, coz('!').no]).toEqual([BarkodTipi.AskiyaEkle, ''])
    expect([coz('/7').tip, coz('/7').no]).toEqual([BarkodTipi.AskidanCagir, '7'])
    expect([coz('!42').tip, coz('!42').no]).toEqual([BarkodTipi.AskiyaEkle, '42'])
    expect(ozet('3*869001')).toEqual({ tip: BarkodTipi.Carpim, arama: '869001', kodIle: false, miktar: '3', no: '' })
    expect(coz('2,5*869001').miktar.metin()).toBe('2.5')
    expect(coz('*869001').tip).toBe(BarkodTipi.YokSay)
    expect(coz('  ').tip).toBe(BarkodTipi.YokSay)
    expect(coz('').tip).toBe(BarkodTipi.YokSay)
    expect(ozet('8690001234567')).toEqual({ tip: BarkodTipi.Normal, arama: '8690001234567', kodIle: false, miktar: '1', no: '' })
  })

  it('çarpımda sıfır ya da geçersiz miktar normal barkoddur; sondaki çarpım karakteri barkod değildir', () => {
    expect(coz('0*869001').tip).toBe(BarkodTipi.Normal)
    expect(coz('a*869001').tip).toBe(BarkodTipi.Normal)
    expect(coz('3*').tip).toBe(BarkodTipi.Normal)
  })

  it('fiş çağır: diyez önekli barkod belge numarasıdır, pasifse sıradan girdidir', () => {
    const s = coz('#MRK-POS-2026-000042 ', VARSAYILAN_BARKOD_AYARLARI)
    expect([s.tip, s.no]).toEqual([BarkodTipi.FisCagir, 'MRK-POS-2026-000042'])
    const pasif = ayarla((e) => ({ ...e, fisCagir: { karakter: '#', aktif: false } }))
    expect(coz('#123', pasif).tip).toBe(BarkodTipi.Normal)
  })

  it('özel karakter ataması ve pasif bayrak', () => {
    const a = ayarla((e) => ({ ...e, musteriCagir: { karakter: '@', aktif: true } }))
    expect(coz('@CARI1', a).tip).toBe(BarkodTipi.Musteri)
    expect(ozet('+CARI1', a)).toMatchObject({ tip: BarkodTipi.Normal, arama: '+CARI1' })
    const c = ayarla((e) => ({ ...e, carpim: { karakter: 'x', aktif: true } }))
    expect(coz('4x869001', c).miktar.metin()).toBe('4')
    expect(coz('4*869001', c).tip).toBe(BarkodTipi.Normal)
    const p = ayarla((e) => ({
      ...e,
      musteriCagir: { karakter: '+', aktif: false },
      carpim: { karakter: '*', aktif: false },
      askidanCagir: { karakter: '/', aktif: false },
      askiyaAl: { karakter: '!', aktif: false },
    }))
    expect(ozet('+CARI1', p)).toMatchObject({ tip: BarkodTipi.Normal, arama: '+CARI1' })
    expect(ozet('3*869001', p)).toMatchObject({ tip: BarkodTipi.Normal, arama: '3*869001' })
    expect(coz('/X', p).tip).toBe(BarkodTipi.Normal)
    expect(coz('!X', p).tip).toBe(BarkodTipi.Normal)
  })

  it('ekspres küme yokken cihazın çarpım karakteri kullanılır', () => {
    const a = { ...VARSAYILAN_BARKOD_AYARLARI, carpimKarakter: 'x' }
    expect(coz('3x869001', a).miktar.metin()).toBe('3')
    expect(coz('+CARI1', a).tip).toBe(BarkodTipi.Musteri)
  })

  it('terazi barkodu ağırlığı çözer; bayrak barkoda dahil istisnası; tanımsız bayrak normal', () => {
    const a = { ...VARSAYILAN_BARKOD_AYARLARI, teraziTanimlar: [{ bayrak: '28', barkodHane: 5, tamHane: 2, ondalikHane: 3 }] }
    const s = coz('2812345012509', a)
    expect([s.tip, s.arama, s.miktar.metin()]).toEqual([BarkodTipi.Tarti, '12345', '1.25'])
    expect(coz('2812345012509', { ...a, bayrakBarkod: true }).arama).toBe('2812345')
    expect(coz('2912345012509', a).tip).toBe(BarkodTipi.Normal)
  })

  it('GS1 karekod ekspres karakterlerden önce çözülür; GTIN adayları ve adet', () => {
    const s = coz(']d2' + '0108699546010101' + '21SN0001234' + GS + '17270131' + '10LOT-2026A', ayarla(), new Date(2026, 8, 15))
    expect([s.tip, s.arama, s.miktar.metin()]).toEqual([BarkodTipi.Normal, '08699546010101', '1'])
    expect(aramaAdaylari(s)).toEqual(['08699546010101', '8699546010101'])
    expect([s.gs1?.lot, s.gs1?.skt, s.gs1?.seri]).toEqual(['LOT-2026A', '2027-01-31', 'SN0001234'])
    expect(coz('0108699546010101' + '3012' + GS + '10LOT-B').miktar.metin()).toBe('12')
    expect(aramaAdaylari(coz('8690001234567'))).toEqual(['8690001234567'])
  })

  it('miktar metni', () => {
    expect(miktarCoz('1,5')?.metin()).toBe('1.5')
    expect(miktarCoz(' 0.250 ')?.metin()).toBe('0.25')
    expect(miktarCoz('.5')?.metin()).toBe('0.5')
    expect(miktarCoz('1,2,3')).toBeNull()
    expect(miktarCoz('')).toBeNull()
    expect(miktarCoz(null)).toBeNull()
  })
})

describe('barkod ayar demetleri', () => {
  it('firma kümesi okunur; eksik alan varsayılandan, bozuk demet null', () => {
    const e = ekspresKarakterleriOku(JSON.stringify({ posBarkodKarakterleri: { musteriCagir: { karakter: '@', aktif: true }, carpim: { aktif: false } } }))
    expect(e?.musteriCagir).toEqual({ karakter: '@', aktif: true })
    expect(e?.carpim).toEqual({ karakter: '*', aktif: false })
    expect(e?.fisCagir).toEqual(VARSAYILAN_EKSPRES.fisCagir)
    expect(ekspresKarakterleriOku('{bozuk')).toBeNull()
    expect(ekspresKarakterleriOku('{}')).toBeNull()
    expect(ekspresKarakterleriOku('')).toBeNull()
  })

  it('terazi tanımları yeni ve eski adla okunur; iki haneli olmayan bayrak atlanır', () => {
    const t = teraziTanimlariOku(
      JSON.stringify({
        scaleBarcodeDefs: [
          { flag: '28', barcodeDigits: 6, integerDigits: 3, decimalDigits: 2 },
          { bayrak: ' 27 ', barkodHane: 4 },
          { flag: '2' },
          'x',
        ],
      }),
    )
    expect(t).toEqual([
      { bayrak: '28', barkodHane: 6, tamHane: 3, ondalikHane: 2 },
      { bayrak: '27', barkodHane: 4, tamHane: 2, ondalikHane: 3 },
    ])
    expect(teraziTanimlariOku(null)).toEqual([])
    const a = barkodAyarlariOku(null, JSON.stringify({ scaleBarcodeDefs: [{ flag: '28' }] }))
    expect([a.ekspres, a.teraziTanimlar.length, a.kodArama]).toEqual([null, 1, true])
  })
})
