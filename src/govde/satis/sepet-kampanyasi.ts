// Sepet kampanyası (G17): tek promosyon motoru sunucudadır
// (`satispolitikalari.FiyatCozucuServisi/SepetPromosyonuCoz`). Kasa aday
// satırları gönderir, dönen payları satırlara kampanya indirimi olarak yazar.
import type { MessageInitShape } from '@bufbuild/protobuf'
import { Para } from '@/govde/ortak/para'
import type {
  PriceResolverBasketPromotionResolveRequestSchema,
  PriceResolverBasketPromotionResolveResponse,
} from '@/tel/rpc/ticari/v1/satispolitikalari/fiyat_cozucu_pb'
import { kdvHaric, satirBrut, yuvarla } from './sepet-hesap'
import { dovizliMuhtelif, IndirimKaynak, IndirimTip, type Sepet, type SepetPromosyonu, type SepetSatiri } from './tipler'

export type KampanyaIstegi = MessageInitShape<typeof PriceResolverBasketPromotionResolveRequestSchema>

/** Kampanya adayı: dövizli muhtelif değil, miktar ve fiyat pozitif, elle indirimsiz (ya da kampanya indirimli). */
export function kampanyaAdayi(s: SepetSatiri): boolean {
  return (
    !dovizliMuhtelif(s) &&
    s.miktar.pozitifMi() &&
    s.fiyat.pozitifMi() &&
    (s.indirimTip === IndirimTip.Yok || s.indirimKaynak === IndirimKaynak.Kampanya)
  )
}

export function kampanyaIstegi(c: Pick<Sepet, 'satirlar' | 'kuponKod'>, kanalUid: string, cariUid: string): KampanyaIstegi {
  return {
    salesChannelUid: kanalUid,
    partnerUid: cariUid,
    curCode: 0,
    shippingFee: '0',
    couponCode: c.kuponKod,
    lines: c.satirlar.filter(kampanyaAdayi).map((s) => {
      const brut = yuvarla(satirBrut(s))
      return { key: s.kimlik, net: kdvHaric(brut, s.kdvOrani).metin(), gross: brut.metin(), vatRate: String(s.kdvOrani), quantity: s.miktar.metin() }
    }),
  }
}

/** Kampanyayı yeniden sormayı gerektiren durumun imzası (satırlar, kupon, iade, cari). */
export function kampanyaImzasi(c: Pick<Sepet, 'satirlar' | 'kuponKod' | 'iade'>, cariUid: string): string {
  const satirlar = c.satirlar.map(
    (s) =>
      `${s.kimlik}:${s.miktar.metin()}:${s.fiyat.metin()}:` +
      (s.indirimKaynak !== IndirimKaynak.Kampanya && s.indirimTip !== IndirimTip.Yok ? `${s.indirimKaynak}/${s.indirimTip}/${s.indirimDeger.metin()}` : ''),
  )
  return `${satirlar.join('|')}#${c.kuponKod}#${c.iade ? 'True' : 'False'}#${cariUid}`
}

/** Satır başına indirim payları (aynı anahtarın payları toplanır). */
export function kampanyaPaylari(y: Pick<PriceResolverBasketPromotionResolveResponse, 'shares'>): Map<string, Para> {
  const paylar = new Map<string, Para>()
  for (const p of y.shares) paylar.set(p.key, (paylar.get(p.key) ?? Para.SIFIR).topla(Para.oku(p.discount)))
  return paylar
}

export function kampanyaPromosyonu(y: Pick<PriceResolverBasketPromotionResolveResponse, 'promotionUid' | 'promotionName' | 'discount'>): SepetPromosyonu | null {
  return y.promotionUid.length === 0 ? null : { uid: y.promotionUid, ad: y.promotionName, indirim: Para.oku(y.discount) }
}
