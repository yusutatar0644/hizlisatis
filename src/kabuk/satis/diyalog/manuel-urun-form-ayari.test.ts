import { describe, expect, it } from 'vitest'
import { demetAc } from '@/govde/ayar/demet'
import {
  BOS_MANUEL_URUN_FORM_AYARI,
  birimCoz,
  dovizCoz,
  manuelUrunFormAyariOku,
  manuelUrunFormAyariYaz,
  varsayilanDepartman,
} from './manuel-urun-form-ayari'

const DEPT = [
  { uid: 'd0', oran: 0 },
  { uid: 'd1', oran: 1 },
  { uid: 'd20', oran: 20 },
]

describe('manuel ürün form ayarı', () => {
  it('bölüm yoksa boş ayar; bozuk imleç ada düşer', () => {
    expect(manuelUrunFormAyariOku(demetAc(''))).toEqual(BOS_MANUEL_URUN_FORM_AYARI)
    expect(manuelUrunFormAyariOku(demetAc('{"Magaza":{"ManuelUrunImlec":"x"}}')).imlec).toBe('ad')
  })

  it('okunan değerler kırpılır; döviz büyük harfe çevrilir', () => {
    const kok = demetAc('{"Magaza":{"ManuelUrunImlec":"fiyat","ManuelUrunDoviz":" usd ","ManuelUrunBirim":" Kg ","VarsayilanKdvDepartmani":"d1"}}')
    expect(manuelUrunFormAyariOku(kok)).toEqual({ imlec: 'fiyat', doviz: 'USD', birim: 'Kg', kdvDepartmanUid: 'd1' })
  })

  it('yazım yalnız dört anahtarı değiştirir, bölümdeki ve dışındaki anahtarlar korunur', () => {
    const kok = demetAc('{"Magaza":{"Baska":"x","ManuelUrunBirim":"eski"},"Terazi":[1]}')
    manuelUrunFormAyariYaz(kok, { imlec: 'fiyat', doviz: 'eur', birim: 'Adet', kdvDepartmanUid: 'd20' })
    expect(kok.Terazi).toEqual([1])
    expect(kok.Magaza).toEqual({ Baska: 'x', ManuelUrunImlec: 'fiyat', ManuelUrunDoviz: 'EUR', ManuelUrunBirim: 'Adet', VarsayilanKdvDepartmani: 'd20' })
    expect(manuelUrunFormAyariOku(kok).doviz).toBe('EUR')
  })

  it('departman: kayıtlı olan; yoksa %20; %0 asla varsayılmaz', () => {
    expect(varsayilanDepartman(DEPT, 'd1')?.uid).toBe('d1')
    expect(varsayilanDepartman(DEPT, 'silinmis')?.uid).toBe('d20')
    expect(varsayilanDepartman(DEPT.slice(0, 2), '')).toBeNull()
  })

  it('birim: büyük/küçük harf duyarsız; yoksa Adet; o da yoksa ilki', () => {
    expect(birimCoz(['Adet', 'Kg'], 'kg')).toBe('Kg')
    expect(birimCoz(['Kg', 'ADET'], 'metre')).toBe('ADET')
    expect(birimCoz(['Kg'], '')).toBe('Kg')
  })

  it('döviz: listede yoksa TL', () => {
    expect(dovizCoz(['USD'], 'USD')).toBe('USD')
    expect(dovizCoz(['USD'], 'EUR')).toBe('')
    expect(dovizCoz([], 'USD')).toBe('')
  })
})
