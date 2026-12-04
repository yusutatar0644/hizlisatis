import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { alanMetin, alanSayi, alanSayiYaDaMetin, alanTam, jsonOku, jsonYaz, JsonSayi, nesneMi } from './json-sayi'
import { etkinKur, kucukBirimHanesi, kurMetni, KurTanimi, muhtelifDovizUygula, paraKoduAdtan, PARA_KODU_TL, tlKarsiligi } from './kur-tanimi'
import { satirKur } from './tipler'

const p = (v: string | number) => Para.oku(String(v))
const kurlar = () =>
  new KurTanimi([
    { kod: 'TL', kurKodu: 1, alis: '', satis: '', secili: true },
    { kod: 'usd', kurKodu: 2, alis: '41.20', satis: '41.6234', secili: true },
    { kod: 'EUR', kurKodu: 3, alis: '', satis: '', secili: true },
    { kod: 'GBP', kurKodu: 4, alis: 'bozuk', satis: '-3', secili: false },
    { kod: 'CHF', kurKodu: 0, alis: '', satis: '', secili: false },
    { kod: '', kurKodu: 9, alis: '1', satis: '1', secili: true },
  ])

describe('kur tanımı (G3)', () => {
  it('satış ve alış kuru; TL ve tanımsız döviz 1; sıfır ya da bozuk kur 1', () => {
    const k = kurlar()
    expect([k.satisKuru('USD').metin(), k.alisKuru('usd').metin(), k.satisKuru(' TL ').metin(), k.satisKuru('EUR').metin(), k.satisKuru('JPY').metin()]).toEqual([
      '41.6234',
      '41.2',
      '1',
      '1',
      '1',
    ])
    expect([k.satisKuru('GBP').metin(), k.alisKuru('GBP').metin(), k.satisKuru(null).metin()]).toEqual(['1', '1', '1'])
    expect([k.tanimKuru('USD', false)?.metin(), k.tanimKuru('EUR', false), k.tanimKuru('JPY', true), k.tanimKuru('TL', true)?.metin()]).toEqual(['41.6234', null, null, '1'])
    expect([k.kurKodu('usd'), k.kurKodu('TL'), k.kurKodu(''), k.kurKodu('CHF'), k.kurKodu('XYZ')]).toEqual([2, 1, 1, paraKoduAdtan('CHF'), PARA_KODU_TL])
  })

  it('satış imzası tanımı izler; tanımlı ya da seçili sıfır kur 1 yazılır', () => {
    const k = kurlar()
    expect(k.satisImzasi()).toBe('EUR=1;GBP=1;TL=1;USD=41.6234')
    expect(KurTanimi.Bos.satisImzasi()).toBe('TL=1')
    expect(KurTanimi.satisKurlariDegisti(k, kurlar())).toBe(false)
    expect(KurTanimi.satisKurlariDegisti(k, KurTanimi.Bos)).toBe(true)
  })

  it('kur yardımcıları ve para kataloğu', () => {
    expect([etkinKur(Para.SIFIR).metin(), etkinKur(p(-1)).metin(), etkinKur(p('2.5')).metin(), kurMetni(Para.SIFIR)]).toEqual(['1', '1', '2.5', '1'])
    expect(tlKarsiligi(p('24.03'), p('41.62')).metin()).toBe('1000.13')
    expect(tlKarsiligi(p(10), Para.SIFIR).metin()).toBe('10')
    expect([paraKoduAdtan('usd'), paraKoduAdtan('TL'), paraKoduAdtan('XYZ')]).toEqual([2, 1, 1])
    expect([kucukBirimHanesi(1), kucukBirimHanesi(999)]).toEqual([2, 2])
  })

  it('muhtelif dövizli beyan: TL fiyata çevrilir, TL ya da boş beyan kaldırır; kartlı satırda yoktur', () => {
    const m = satirKur({ ad: 'Muhtelif', fiyat: p(10), miktar: p(1), kdvOrani: 20 })
    const u = muhtelifDovizUygula(m, ' usd ', kurlar())
    expect([u.dovizKodu, u.dovizParaKodu, u.dovizFiyati?.metin(), u.kur?.metin(), u.fiyat.metin()]).toEqual(['USD', 2, '10', '41.6234', '416.23'])
    const geri = muhtelifDovizUygula(u, 'TL', kurlar())
    expect([geri.dovizKodu, geri.kur, geri.fiyat.metin()]).toEqual([undefined, undefined, '416.23'])
    expect(() => muhtelifDovizUygula({ ...m, urunUid: 'u1' }, 'USD', kurlar())).toThrow()
  })
})

describe('kesin JSON sayısı (G5)', () => {
  it('okurken sayı kaynak metniyle tutulur, yazarken aynen çıkar', () => {
    const o = jsonOku('{"a":0.1000000000000000055511,"b":129.90,"c":"x","d":[1,2],"e":-3}') as Record<string, unknown>
    expect((o.a as JsonSayi).ham).toBe('0.1000000000000000055511')
    expect(jsonYaz(o)).toBe('{"a":0.1000000000000000055511,"b":129.90,"c":"x","d":[1,2],"e":-3}')
    expect(jsonYaz({ t: p('41.6234'), n: null })).toBe('{"t":41.6234,"n":null}')
    expect(() => jsonOku('{')).toThrow(SyntaxError)
  })

  it('alan okuyucuları', () => {
    const o = jsonOku('{"m":"x","s":12.5,"t":"7.25","k":"abc","b":1e2}') as Record<string, unknown>
    expect([alanMetin(o, 'm'), alanMetin(o, 's')]).toEqual(['x', null])
    expect([alanSayi(o, 's').metin(), alanSayi(o, 'm').metin(), alanSayi(o, 'yok').metin(), alanSayi(o, 'b').metin()]).toEqual(['12.5', '0', '0', '100'])
    expect([alanSayiYaDaMetin(o, 't').metin(), alanSayiYaDaMetin(o, 's').metin(), alanSayiYaDaMetin(o, 'k').metin()]).toEqual(['7.25', '12.5', '0'])
    expect([alanTam(o, 's'), alanTam(o, 'yok')]).toEqual([12, 0])
    expect([nesneMi(o), nesneMi([]), nesneMi(null), nesneMi(new JsonSayi('1'))]).toEqual([true, false, false, false])
  })
})
