/**
 * SEPET KAMPANYASI — tel katmanı (B11, G17; kurulu kasanın
 * `SunucuIslemleri.SepetPromosyonCozAsync` karşılığı).
 *
 * `FiyatCozucuServisi.SepetPromosyonuCoz` sepete uygulanacak EN AVANTAJLI tek
 * kampanyayı seçer ve indirimi satırlara DAĞITIR — tek çağrıda. Mobil aday
 * seçmez, kampanya hesaplamaz (G2): sepetin özetini gönderir, dönen payları
 * satırlara yazar. Satış yolundadır (M12): sorgu önbelleğine konmaz.
 *
 * Para telde string gider ve gelir (G5); görünüm modeli `Para` taşır.
 */
import { Para } from '@/govde/ortak/para'
import { rpcIstemci } from './connect'
import { FiyatCozucuServisi } from '../rpc/ticari/v1/satispolitikalari/fiyat_cozucu_pb'

/** Sepet satırının kampanya tabanı — kampanya payı DÜŞÜLMEMİŞ değerler. */
export interface KampanyaSatirOzeti {
  /** Sepet satırının kimliği; pay bu anahtarla geri döner. */
  anahtar: string
  /** KDV hariç tutar (brütten türer, 2 hane). */
  net: Para
  /** KDV dahil tutar (2 hane). */
  brut: Para
  /** KDV oranı, ondalık metin ("20"). */
  kdvOrani: string
  /** Satırın adedi — asgari adet koşullu kampanyalar toplamına bakar. */
  miktar: number
}

export interface KampanyaIstegi {
  /** 0 = kanal seçilmedi (yalnız bütün kanallara açık kampanyalar aday olur). */
  kanalUid: string
  /** 0 = müşterisiz. */
  cariUid: string
  /** '' = kuponsuz. */
  kuponKod: string
  satirlar: KampanyaSatirOzeti[]
}

/** Sunucunun çözdüğü kampanya. */
export interface SepetKampanyasi {
  uid: string
  ad: string
  /** Toplam NET (KDV hariç) indirim. */
  indirim: Para
}

export interface KampanyaSonucu {
  /** null = uygulanacak kampanya yok (hata değil). */
  kampanya: SepetKampanyasi | null
  /** Satır anahtarı → NET (KDV hariç) indirim payı. */
  paylar: ReadonlyMap<string, Para>
  /** Kupon girilmiş ve tutmamışsa kasiyere söylenir; hak edilen kampanya yine durur. */
  kuponGirildi: boolean
  kuponGecerli: boolean
}

export async function sepetKampanyasiCoz(istek: KampanyaIstegi): Promise<KampanyaSonucu> {
  const y = await rpcIstemci(FiyatCozucuServisi).sepetPromosyonuCoz({
    salesChannelUid: istek.kanalUid,
    partnerUid: istek.cariUid,
    // Mobil satış TL'dir; kargo kasada yoktur.
    curCode: 0,
    shippingFee: '0',
    couponCode: istek.kuponKod,
    lines: istek.satirlar.map((s) => ({
      key: s.anahtar,
      net: s.net.metin(),
      gross: s.brut.metin(),
      vatRate: String(s.kdvOrani),
      quantity: String(s.miktar),
    })),
  })
  const paylar = new Map<string, Para>()
  for (const p of y.shares) paylar.set(p.key, (paylar.get(p.key) ?? Para.SIFIR).topla(Para.oku(p.discount)))
  return {
    kampanya: y.promotionUid ? { uid: y.promotionUid, ad: y.promotionName, indirim: Para.oku(y.discount) } : null,
    paylar,
    kuponGirildi: y.couponEntered,
    kuponGecerli: y.couponValid,
  }
}
