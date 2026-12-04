import { create } from '@bufbuild/protobuf'
import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { PriceResolverBasketPromotionResolveResponseSchema } from '@/tel/rpc/ticari/v1/satispolitikalari/fiyat_cozucu_pb'
import { SatisSepeti } from './satis-sepeti'
import { kampanyaAdayi, kampanyaImzasi, kampanyaIstegi, kampanyaPaylari, kampanyaPromosyonu } from './sepet-kampanyasi'
import { IndirimKaynak, IndirimTip, satirKur } from './tipler'

const p = (v: string | number) => Para.oku(String(v))

function sepet(): SatisSepeti {
  const s = new SatisSepeti()
  s.kalemEkle(satirKur({ urunUid: 'u1', ad: 'Su', fiyat: p(12), miktar: p(5), kdvOrani: 20 }))
  s.kalemEkle(satirKur({ urunUid: 'u2', ad: 'Ekmek', fiyat: p(10), miktar: p(1), kdvOrani: 1 }))
  return s
}

describe('sepet kampanyası (G17)', () => {
  it('istek kampanya payı düşülmemiş tabanı gönderir; elle indirimli satır dışarıda kalır', () => {
    const s = sepet()
    s.kuponKod = 'YAZ10'
    const r = kampanyaIstegi(s.goruntu(), 'k4', '')
    expect([r.salesChannelUid, r.couponCode, r.lines?.length, r.curCode, r.shippingFee]).toEqual(['k4', 'YAZ10', 2, 0, '0'])
    expect([r.lines![0].gross, r.lines![0].net, r.lines![0].vatRate, r.lines![0].quantity, r.lines![0].key]).toEqual(['60', '50', '20', '5', s.kalemler[0].kimlik])
    s.kampanyaUygula(new Map([[s.kalemler[0].kimlik, p(5)]]), { uid: 'p1', ad: '5 al', indirim: p(5) })
    expect(kampanyaIstegi(s.goruntu(), 'k4', '').lines![0].gross).toBe('60')
    s.kalemIndirimi(s.kalemler[1].kimlik, IndirimTip.Yuzde, p(10))
    expect(kampanyaIstegi(s.goruntu(), 'k4', 'c1').lines).toHaveLength(1)
    expect(kampanyaIstegi(s.goruntu(), 'k4', 'c1').partnerUid).toBe('c1')
  })

  it('paylar net gelir, satıra KDV dahil yazılır; kampanya kalkınca yalnız kampanya indirimi temizlenir', () => {
    const s = sepet()
    const [su, ekmek] = s.kalemler
    s.kalemIndirimi(ekmek.kimlik, IndirimTip.Tutar, p(1))
    s.kampanyaUygula(
      new Map([
        [su.kimlik, p(5)],
        [ekmek.kimlik, p(2)],
      ]),
      { uid: 'p1', ad: '5 al 1 öde', indirim: p(7) },
    )
    expect([su.indirimTip, su.indirimDeger.metin(), su.indirimKaynak, su.kampanyaUid]).toEqual([IndirimTip.Tutar, '6', IndirimKaynak.Kampanya, 'p1'])
    expect([ekmek.indirimDeger.metin(), ekmek.indirimKaynak]).toEqual(['1', IndirimKaynak.Manuel])
    expect(s.promosyon?.ad).toBe('5 al 1 öde')
    expect(s.toplam.metin()).toBe('63')
    const imza = kampanyaImzasi(s.goruntu(), '')
    s.kampanyaUygula(new Map(), null)
    expect(kampanyaImzasi(s.goruntu(), '')).toBe(imza)
    expect([su.indirimTip, su.indirimKaynak, su.kampanyaUid]).toEqual([IndirimTip.Yok, IndirimKaynak.Manuel, undefined])
    expect(ekmek.indirimDeger.metin()).toBe('1')
    expect(s.promosyon).toBeUndefined()
  })

  it('imza miktar, fiyat, elle indirim, kupon, iade ve cariyle değişir', () => {
    const s = sepet()
    const imza = kampanyaImzasi(s.goruntu(), '')
    expect(kampanyaImzasi(s.goruntu(), 'c1')).not.toBe(imza)
    expect(kampanyaImzasi({ ...s.goruntu(), iade: true }, '')).not.toBe(imza)
    expect(kampanyaImzasi({ ...s.goruntu(), kuponKod: 'K' }, '')).not.toBe(imza)
    s.miktarYaz(s.kalemler[0].kimlik, p(6))
    const imza2 = kampanyaImzasi(s.goruntu(), '')
    expect(imza2).not.toBe(imza)
    s.kalemIndirimi(s.kalemler[1].kimlik, IndirimTip.Yuzde, p(5))
    expect(kampanyaImzasi(s.goruntu(), '')).not.toBe(imza2)
    expect(imza2.endsWith('##False#')).toBe(true)
  })

  it('aday: sıfır miktar/fiyat ve dövizli muhtelif aday değildir', () => {
    expect(kampanyaAdayi(satirKur({ ad: 'a', fiyat: p(1), miktar: p(1), kdvOrani: 20 }))).toBe(true)
    expect(kampanyaAdayi(satirKur({ ad: 'a', fiyat: Para.SIFIR, miktar: p(1), kdvOrani: 20 }))).toBe(false)
    expect(kampanyaAdayi(satirKur({ ad: 'a', fiyat: p(1), miktar: p(1), kdvOrani: 20, indirimTip: IndirimTip.Bedava }))).toBe(false)
  })

  it('yanıt: aynı anahtarın payları toplanır; promosyonsuz yanıt null', () => {
    const y = create(PriceResolverBasketPromotionResolveResponseSchema, {
      promotionUid: 'p1',
      promotionName: 'Hafta sonu',
      discount: '5',
      shares: [
        { key: 'a', discount: '2.5' },
        { key: 'a', discount: '1' },
        { key: 'b', discount: '1.5' },
      ],
    })
    const paylar = kampanyaPaylari(y)
    expect([...paylar].map(([k, v]) => [k, v.metin()])).toEqual([
      ['a', '3.5'],
      ['b', '1.5'],
    ])
    expect(kampanyaPromosyonu(y)).toEqual({ uid: 'p1', ad: 'Hafta sonu', indirim: p(5) })
    expect(kampanyaPromosyonu(create(PriceResolverBasketPromotionResolveResponseSchema, {}))).toBeNull()
  })
})
