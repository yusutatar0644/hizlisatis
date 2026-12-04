import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import {
  dovizSatiriKur,
  dovizSecimleri,
  dovizSecimYaz,
  kurAlisYaz,
  kurBicimle,
  kurCoz,
  kurDegisti,
  kurNormallestir,
  kurSatiriKur,
  kurSatisYaz,
  kurTeldenOku,
  tabanKurSatiri,
  tcmbKurlariniIsle,
  tcmbTarihiMetni,
} from './kur-kurali'

const p = (s: string) => Para.oku(s)

describe('kur kuralı (web ve Hızlı Satış ile aynı örnekler)', () => {
  it('pozitif olmayan ya da boş kur 1 olur', () => {
    expect(kurNormallestir(null).metin()).toBe('1')
    expect(kurNormallestir(p('0')).metin()).toBe('1')
    expect(kurNormallestir(p('-5')).metin()).toBe('1')
    expect(kurNormallestir(p('0.0000004')).metin()).toBe('1')
  })

  it('6 haneye sıfırdan uzağa yuvarlanır', () => {
    expect(kurNormallestir(p('41.2345675')).metin()).toBe('41.234568')
    expect(kurNormallestir(p('0.0000005')).metin()).toBe('0.000001')
  })

  it('kullanıcı girişi: virgül de nokta da ondalık', () => {
    expect(kurCoz('41,2345').metin()).toBe('41.2345')
    expect(kurCoz('41.2345').metin()).toBe('41.2345')
    expect(kurCoz('1.234,5').metin()).toBe('1234.5')
    expect(kurCoz('').metin()).toBe('1')
    expect(kurCoz('-5').metin()).toBe('1')
    expect(kurCoz('abc').metin()).toBe('1')
    expect(kurCoz('0').metin()).toBe('1')
  })

  it('telden okuma invariant; boş ya da bozuk 1', () => {
    expect(kurTeldenOku('41.25').metin()).toBe('41.25')
    expect(kurTeldenOku(undefined).metin()).toBe('1')
    expect(kurTeldenOku('x').metin()).toBe('1')
    expect(kurTeldenOku('0').metin()).toBe('1')
  })

  it('gösterim tr-TR, en çok 6 hane, gereksiz sıfır yok', () => {
    expect(kurBicimle(p('1'))).toBe('1')
    expect(kurBicimle(p('41.2345'))).toBe('41,2345')
    expect(kurBicimle(p('41.230000'))).toBe('41,23')
    expect(kurBicimle(p('1234.5'))).toBe('1.234,5')
    expect(kurBicimle(p('0'))).toBe('1')
  })
})

describe('döviz birimleri', () => {
  const tl = dovizSatiriKur({ kod: 1, kodAdi: 'TL', ad: 'Türk Lirası', simge: '₺', secili: false })
  const usd = dovizSatiriKur({ kod: 2, kodAdi: 'USD', ad: 'ABD Doları', secili: false })

  it('TL sunucuda seçimsiz olsa da seçili gösterilir ve yazılır; seçimi kaldırılamaz', () => {
    expect(tl.secili).toBe(true)
    expect(tl.ilkSecili).toBe(false)
    expect(dovizSecimYaz(tl, false)).toBe(tl)
    expect(dovizSecimYaz(usd, true).secili).toBe(true)
  })

  it('bütün satırların seçimi yazılır; taban her hâlükârda seçili', () => {
    expect(dovizSecimleri([{ ...tl, secili: false }, dovizSecimYaz(usd, true)])).toEqual([
      { kod: 1, secili: true },
      { kod: 2, secili: true },
    ])
  })
})

describe('kur satırları', () => {
  const usd = kurSatiriKur({ kod: 2, kodAdi: 'USD', ad: 'ABD Doları' }, undefined)

  it('kayıtlı kuru olmayan döviz 1/1 ile gelir ve kaydedilecektir', () => {
    expect(usd.alis.metin()).toBe('1')
    expect(usd.satis.metin()).toBe('1')
    expect(kurDegisti(usd)).toBe(true)
  })

  it('kayıtlı kur değişmedikçe yazılmaz; hücre kuraldan geçer', () => {
    const k = kurSatiriKur({ kod: 2, kodAdi: 'USD', ad: 'ABD Doları' }, { uid: 'k1', alis: '41.5', satis: '42' })
    expect(kurDegisti(k)).toBe(false)
    expect(kurDegisti(kurAlisYaz(k, '41,6'))).toBe(true)
    expect(kurAlisYaz(k, '0').alis.metin()).toBe('1')
    expect(kurSatisYaz(k, '').satis.metin()).toBe('1')
  })

  it('taban satır hiç yazılmaz ve hücreleri değişmez', () => {
    const t = tabanKurSatiri()
    expect(kurDegisti(t)).toBe(false)
    expect(kurAlisYaz(t, '5')).toBe(t)
    expect(t.kodAdi).toBe('TL')
  })

  it('TCMB kurları satırlara işlenir; eşleşmeyen satır ve TL aynen kalır; 0 kur 1 olur', () => {
    const eur = kurSatiriKur({ kod: 3, kodAdi: 'EUR', ad: 'Euro' }, { uid: 'k2', alis: '44', satis: '45' })
    const sonuc = tcmbKurlariniIsle(
      [tabanKurSatiri(), usd, eur],
      [
        { code: 'usd', buying: '41.5', selling: '41.7' },
        { code: 'GBP', buying: '50', selling: '51' },
      ],
    )
    expect(sonuc[0]!.alis.metin()).toBe('1')
    expect(sonuc[1]!.alis.metin()).toBe('41.5')
    expect(sonuc[1]!.satis.metin()).toBe('41.7')
    expect(sonuc[2]).toBe(eur)
    expect(tcmbKurlariniIsle([usd], [{ code: 'USD', buying: '0', selling: '' }])[0]!.alis.metin()).toBe('1')
  })

  it('TCMB tarihi GG.AA.YYYY gösterilir', () => {
    expect(tcmbTarihiMetni('2026-12-04')).toBe('04.12.2026')
    expect(tcmbTarihiMetni('')).toBe('—')
  })
})
