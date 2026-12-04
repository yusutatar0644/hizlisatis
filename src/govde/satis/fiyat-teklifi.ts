// Sunucunun sepet fiyat teklifi (`satispolitikalari.FiyatCozucuServisi/
// PosSepetiCoz`) ve uygulama sonucu. Fiyatın tek kapısı sunucu çözücüsüdür
// (G2, G10); kasa yalnız teklifi bütün sepete atomik uygular (G59/6).
import { Para } from '@/govde/ortak/para'
import type { PriceResolverPosBasketResolveResponse } from '@/tel/rpc/ticari/v1/satispolitikalari/fiyat_cozucu_pb'
import type { PosPriceListOptionListResponse } from '@/tel/rpc/ticari/v1/hizlisatis/fiyat_listesi_pb'
import { listeIskontosuOku, type ListeIskontosu } from './tipler'

/** Fiyat kaynağı: liste satırı ya da kart (temel) fiyatı. */
export const FIYAT_KAYNAGI_LISTE = 'liste'
export const FIYAT_KAYNAGI_TEMEL = 'temel'
/** Satır hatalarını özetleyen teklif nedeni. */
export const SATIR_HATALARI = 'LINE_ERRORS'
/** Panelde gösterilen en çok fiyat listesi. */
export const FIYAT_LISTESI_PANEL_SINIRI = 5

export interface SatirFiyati {
  readonly fiyat: Para
  readonly kaynak?: string
  readonly oneri: ListeIskontosu | null
}

export interface FiyatTeklifSatiri {
  readonly anahtar: string
  readonly urunUid: string
  readonly fiyat: Para | null
  readonly kaynak: string
  readonly neden: string
  readonly mesaj: string
  readonly oneri: ListeIskontosu | null
}

export interface FiyatTeklifi {
  readonly sepetAnahtari: string
  readonly revizyon: number
  readonly listeUid: string
  readonly listeAdi: string
  readonly uygulanabilir: boolean
  readonly neden: string
  readonly mesaj: string
  readonly satirlar: readonly FiyatTeklifSatiri[]
  readonly listedenSayisi: number
  readonly temeldenSayisi: number
}

export function teklifSatiri(t: FiyatTeklifi, anahtar: string): FiyatTeklifSatiri | null {
  return t.satirlar.find((s) => s.anahtar === anahtar) ?? null
}

export function ilkHataliSatir(t: FiyatTeklifi): FiyatTeklifSatiri | null {
  return t.satirlar.find((s) => s.neden.length > 0) ?? null
}

export function fiyatTeklifiOku(y: PriceResolverPosBasketResolveResponse): FiyatTeklifi {
  return {
    sepetAnahtari: y.basketKey,
    revizyon: Number(y.revision),
    listeUid: y.priceListUid,
    listeAdi: y.priceListName,
    uygulanabilir: y.applicable,
    neden: y.reason,
    mesaj: y.message,
    satirlar: y.lines.map((l) => ({
      anahtar: l.key,
      urunUid: l.productUid,
      fiyat: l.price ? Para.oku(l.price) : null,
      kaynak: l.source,
      neden: l.reason,
      mesaj: l.message,
      oneri: listeIskontosuOku(l.listDiscountPercent !== undefined, l.listDiscountPercent, l.listDiscountListUid, l.listDiscountRowUid),
    })),
    listedenSayisi: y.fromListCount,
    temeldenSayisi: y.fromBaseCount,
  }
}

export const FiyatHataTuru = {
  Yok: 'yok',
  /** Sunucuya ulaşılamadı; fiyat değişmedi (Y1). */
  AgHatasi: 'agHatasi',
  YetkiYok: 'yetkiYok',
  ListeGecersiz: 'listeGecersiz',
  SatirCozulemedi: 'satirCozulemedi',
  /** Teklif sorulduktan sonra sepet değişti. */
  Bayat: 'bayat',
  /** Tahsilat sürüyor ya da sepet kilitli. */
  Kilitli: 'kilitli',
  IndirimAsimi: 'indirimAsimi',
  IadeKapali: 'iadeKapali',
  SatirEksik: 'satirEksik',
  Vazgecildi: 'vazgecildi',
  Sunucu: 'sunucu',
} as const
export type FiyatHataTuru = (typeof FiyatHataTuru)[keyof typeof FiyatHataTuru]

export interface FiyatUygulamaSonucu {
  readonly tur: FiyatHataTuru
  readonly neden: string
  readonly mesaj: string
  readonly satirAdi?: string
  readonly uygulanan: number
  readonly kapsamDisi: number
}

export function fiyatBasarili(s: FiyatUygulamaSonucu): boolean {
  return s.tur === FiyatHataTuru.Yok
}

export function fiyatTamam(uygulanan = 0, kapsamDisi = 0): FiyatUygulamaSonucu {
  return { tur: FiyatHataTuru.Yok, neden: '', mesaj: '', uygulanan, kapsamDisi }
}

export function fiyatHata(tur: FiyatHataTuru, neden = '', mesaj = '', satirAdi?: string): FiyatUygulamaSonucu {
  return { tur, neden, mesaj, satirAdi, uygulanan: 0, kapsamDisi: 0 }
}

export interface FiyatListesiSecenegi {
  readonly uid: string
  readonly ad: string
  readonly sira: number
  readonly bitisTarihi: string
}

export interface FiyatListesiSecenekleri {
  readonly listeler: readonly FiyatListesiSecenegi[]
  readonly secebilirMi: boolean
}

export const BOS_FIYAT_LISTESI_SECENEKLERI: FiyatListesiSecenekleri = { listeler: [], secebilirMi: false }

/** Panelin listeleri: sıra numarasına göre, en çok beş. */
export function fiyatListesiSecenekleriOku(y: PosPriceListOptionListResponse): FiyatListesiSecenekleri {
  return {
    listeler: [...y.options]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .slice(0, FIYAT_LISTESI_PANEL_SINIRI)
      .map((o) => ({ uid: o.uid, ad: o.name, sira: o.sortOrder, bitisTarihi: o.endsDate })),
    secebilirMi: y.canSelect,
  }
}
