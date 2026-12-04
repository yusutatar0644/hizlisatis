// CARİ HAREKET KURALLARI — gövde (Hızlı Satış `CariHareketTuru` + `CariHareketGirdisi`). Müşteriden
// tahsilat, müşteriye ödeme ya da dekont: tür menüden gelir ve formda değişmez. Nakit kasadan, kart ve
// havale bankadan yazılır; dekont KASASIZDIR (hesap alanı çizilmez, sunucuya boş gider). Çek ve senet bu
// formda yoktur: bordroyla doğarlar (G53). Fişi sunucu keser (G4). Tür servis seçerek belirtilir (G28):
// istekte `trans_type` yoktur, nakit/kart/havale ayrımı `method` alanıdır.
import { PaymentMethod } from '@/tel/rpc/ticari/v1/finans/ortak_finans_pb'
import type { Para } from '@/govde/ortak/para'
import { DuzeltmeHatasi } from '../hareket-duzeltme/girdi-hatasi'

export const NAKIT_TAHSILAT = 1047
export const KART_TAHSILAT = 1048
export const NAKIT_ODEME = 1049
export const KART_ODEME = 1050
export const HAVALE_GONDER = 1051
export const HAVALE_AL = 1052
export const ALACAK_DEKONTU = 1053
export const BORC_DEKONTU = 1054

/** TL'nin kur kodu (formun yazdığı tek para). */
export const PARA_KODU_TL = 1

/** Formun sekiz türü (1047–1054). */
export const cariHareketGecerli = (tur: number): boolean => tur >= NAKIT_TAHSILAT && tur <= BORC_DEKONTU

/** Cariden para alınır mı (tahsilat ailesi; alacak dekontu dahil). */
export const tahsilatMi = (tur: number): boolean => tur === NAKIT_TAHSILAT || tur === KART_TAHSILAT || tur === HAVALE_AL || tur === ALACAK_DEKONTU

export const dekontMu = (tur: number): boolean => tur === ALACAK_DEKONTU || tur === BORC_DEKONTU

/** Hesabın türü: nakit kasadan, kart ve havale bankadan; dekontun hesabı yoktur (null). */
export function cariHareketHesapTipi(tur: number): 'kasa' | 'banka' | null {
  if (tur === NAKIT_TAHSILAT || tur === NAKIT_ODEME) return 'kasa'
  if (dekontMu(tur)) return null
  return 'banka'
}

/** Türü işleyen tür servisi. */
export type CariHareketServisi = 'tahsilat' | 'odeme' | 'alacakDekontu' | 'borcDekontu'

export function cariHareketServisi(tur: number): CariHareketServisi {
  switch (tur) {
    case ALACAK_DEKONTU:
      return 'alacakDekontu'
    case BORC_DEKONTU:
      return 'borcDekontu'
    case NAKIT_TAHSILAT:
    case KART_TAHSILAT:
    case HAVALE_AL:
      return 'tahsilat'
    case NAKIT_ODEME:
    case KART_ODEME:
    case HAVALE_GONDER:
      return 'odeme'
  }
  throw new DuzeltmeHatasi('Geçersiz hareket türü.')
}

/** Nakit/kart/havale ayrımı `method` alanıdır; dekontta yöntem yoktur. */
export function cariHareketYontemi(tur: number): PaymentMethod {
  switch (tur) {
    case NAKIT_TAHSILAT:
    case NAKIT_ODEME:
      return PaymentMethod.CASH
    case KART_TAHSILAT:
    case KART_ODEME:
      return PaymentMethod.CARD
    case HAVALE_AL:
    case HAVALE_GONDER:
      return PaymentMethod.WIRE
  }
  return PaymentMethod.UNSPECIFIED
}

/** Türün simgesi — menüde ve rozette aynı (Material simge adı). */
export function cariHareketSimgesi(tur: number): string {
  switch (tur) {
    case NAKIT_TAHSILAT:
    case NAKIT_ODEME:
      return 'WalletOutline'
    case KART_TAHSILAT:
    case KART_ODEME:
      return 'CreditCardOutline'
    case HAVALE_AL:
      return 'ArrowBottomLeft'
    case HAVALE_GONDER:
      return 'ArrowTopRight'
  }
  return 'ReceiptTextOutline'
}

/** Formun girdisi. */
export interface CariHareketGirdisi {
  musteriUid: string
  evrakTuru: number
  /** Kasa/banka hesabı; dekontta yok sayılır. */
  hesapUid: string
  /** Kutunun değeri; boş = null. */
  tutar: Para | null
  aciklama: string
  /** `YYYY-MM-DD`; null = bugün. */
  tarih: string | null
}

/** Sunucunun `AccountPaymentInput` şekli (tel kurucu bunu tür servisine verir). */
export interface CariHareketTelGirdisi {
  docNum: string
  issueDate: string
  partnerUid: string
  payAccountUid: string
  amount: string
  curCode: number
  exchRate: number
  description: string
  data: string
  tags: { slot: number; valueUid: string }[]
}

/**
 * Doğrulanmış tel girdisi: tür, cari, (dekont dışında) hesap ve sıfırdan büyük tutar zorunludur. Tutar iki
 * haneye yuvarlanır, para TL ve kur 1'dir.
 */
export function cariHareketTelGirdisi(g: CariHareketGirdisi, bugun: string): CariHareketTelGirdisi {
  if (!cariHareketGecerli(g.evrakTuru)) throw new DuzeltmeHatasi('Geçersiz hareket türü.')
  if (!g.musteriUid) throw new DuzeltmeHatasi('Müşteri seçilmeli.')
  const dekont = dekontMu(g.evrakTuru)
  if (!dekont && !g.hesapUid) throw new DuzeltmeHatasi('Kasa/banka hesabı seçilmeli.')
  if (!g.tutar || !g.tutar.pozitifMi()) throw new DuzeltmeHatasi('Tutar sıfırdan büyük olmalı.')
  return {
    docNum: '',
    issueDate: g.tarih ?? bugun,
    partnerUid: g.musteriUid,
    payAccountUid: dekont ? '' : g.hesapUid,
    amount: g.tutar.yuvarla(2).metin(),
    curCode: PARA_KODU_TL,
    exchRate: 1,
    description: g.aciklama ?? '',
    data: '',
    tags: [],
  }
}
