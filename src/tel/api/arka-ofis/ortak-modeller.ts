// Arka ofis pencereleri arasında geçen görünüm modelleri (G34). Birden çok pencere ailesinin
// kullandığı modeller burada sabittir; aileye özgü modeller kendi tel klasöründedir.
import type { Para } from '@/govde/ortak/para'

/** Cari özeti (Hızlı Satış `MusteriOzeti`): listeden hareket/ekstre penceresine geçen cari. */
export interface CariOzeti {
  uid: string
  kod: string
  ad: string
  telefon: string
  eposta: string
  /** Görüntülenen bakiye metni (tr-TR biçimli). */
  bakiye: string
  /** Kartın para birimi kodu (0 = TL). */
  paraKodu: number
  /** Tedarikçi kartı mı (ödeme yönü). */
  tedarikci: boolean
}

/** Kasa/banka hesap satırı (Hızlı Satış `HesaplarDialog.HesapSatiri`). */
export interface HesapSatiri {
  uid: string
  kod: string
  ad: string
  grup: string
  aciklama: string
  aktif: boolean
  /** Hesabın para birimi kodu (0 = TL). */
  paraKodu: number
  bakiye: Para | null
  /** Bankanın IBAN'ı; kasada boş. */
  iban: string
}

/** Belgenin bir döviz için alış/satış kuru (Hızlı Satış `EvrakKuru`); anahtar döviz kodu. */
export interface EvrakKuru {
  alis: Para
  satis: Para
}

/**
 * Ekstre / hareket defteri satırı (Hızlı Satış `EkstreSatiri`): cari ve kasa/banka detay panelleri
 * ile satırdan belge açma (`ortak/hareket-satiri-ac`) bu modeli paylaşır.
 */
export interface EkstreSatiri {
  /** ISO tarih-saat; devir satırında null olabilir. */
  tarih: string | null
  belgeNo: string
  /** Açıklama yoksa cari adı (eski ekstre ve çıktı). */
  aciklama: string
  borc: Para
  alacak: Para
  bakiye: Para
  /** İşlem türü (trans_type). */
  tur: number
  /** Hareketin kaynak belgesi; boş = kasanın kurduğu satır (devir). */
  transUid: string
  belgeRevizyonu: bigint
  paraKodu: string
  kucukBirim: number
  movementUid: string
  manuelKapamaBekliyor: boolean
  /** trans_group_uid: gömülü ödemede faturanın uid'i. */
  grupUid: string
  /** Hareketin carisi (kasa/banka defterinin "Ünvanı" sütunu). */
  unvan: string
  /** Satırın kendi açıklaması; null = kasanın kurduğu satır. */
  hamAciklama: string | null
}
