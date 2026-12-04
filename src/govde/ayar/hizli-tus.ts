// Hızlı tuş görünümü (HizliTusStili): kategori ile tuşun ORTAK stil alanları. Renkler telde CSS
// "#RRGGBB" metnidir; boş = kabuğun varsayılanı. İkinci satır (detay) yalnız tuşta anlamlıdır.
// Resim alanı HizliPOS'ta düzenlenmez (Y10) ama kayıttan okunduğu gibi geri yazılır — başka
// programın tanımladığı görsel yolu silinmesin. Girdiyi gövde kurar (Y3); DOM ve Electron bilmez.
import { AyarHatasi } from './hata'

export interface HizliTusStili {
  ad: string
  yaziRengi: string
  zeminRengi: string
  /** 0 = varsayılan boy. */
  yaziBoyu: number
  kalin: boolean
  /** Düzenlenmez; kayıttan taşınır. */
  resim: string
  detayMetin: string
  detayRengi: string
  detayBoyu: number
  detayKalin: boolean
}

export function bosTusStili(ad = ''): HizliTusStili {
  return { ad, yaziRengi: '', zeminRengi: '', yaziBoyu: 0, kalin: false, resim: '', detayMetin: '', detayRengi: '', detayBoyu: 0, detayKalin: false }
}

const RENK_DESENI = /^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/

/** Boş ya da #RRGGBB/#AARRGGBB; başka biçim reddedilir (sunucu CSS rengi bekler). */
export function tusRengi(renk: string | null | undefined, alan: string): string {
  const r = (renk ?? '').trim()
  if (r.length === 0) return ''
  if (!RENK_DESENI.test(r)) throw new AyarHatasi(`${alan}: renk #RRGGBB biçiminde olmalı ('${renk}').`)
  return r.toUpperCase()
}

function denetle(s: HizliTusStili): void {
  if (s.ad.trim().length === 0) throw new AyarHatasi('Ad boş olamaz.')
  if (!(s.yaziBoyu >= 0 && s.yaziBoyu <= 72) || !(s.detayBoyu >= 0 && s.detayBoyu <= 72)) throw new AyarHatasi('Yazı boyu 0-72 arasında olmalı.')
}

export interface KategoriGirdisi {
  name: string
  textColor: string
  bgColor: string
  fontSize: number
  isBold: boolean
  imagePath: string
  paletteUid: string
  layoutJson: string
}

export interface TusGirdisi {
  categoryUid: string
  productUid: string
  productName: string
  textColor: string
  bgColor: string
  fontSize: number
  isBold: boolean
  imagePath: string
  detailText: string
  detailColor: string
  detailSize: number
  detailBold: boolean
}

/** Kategori girdisi; `layoutJson` kayıtlı tuş düzenidir (stil düzenlenirken silinmez). */
export function kategoriGirdisi(s: HizliTusStili, paletUid: string, layoutJson = ''): KategoriGirdisi {
  denetle(s)
  return {
    name: s.ad.trim(),
    textColor: tusRengi(s.yaziRengi, 'Yazı rengi'),
    bgColor: tusRengi(s.zeminRengi, 'Zemin rengi'),
    fontSize: s.yaziBoyu,
    isBold: s.kalin,
    imagePath: s.resim.trim(),
    paletteUid: paletUid ?? '',
    layoutJson,
  }
}

export function tusGirdisi(s: HizliTusStili, kategoriUid: string, urunUid: string): TusGirdisi {
  denetle(s)
  if (!kategoriUid) throw new AyarHatasi('Kategori seçilmeli.')
  if (!urunUid) throw new AyarHatasi('Ürün seçilmeli.')
  return {
    categoryUid: kategoriUid,
    productUid: urunUid,
    productName: s.ad.trim(),
    textColor: tusRengi(s.yaziRengi, 'Yazı rengi'),
    bgColor: tusRengi(s.zeminRengi, 'Zemin rengi'),
    fontSize: s.yaziBoyu,
    isBold: s.kalin,
    imagePath: s.resim.trim(),
    detailText: s.detayMetin.trim(),
    detailColor: tusRengi(s.detayRengi, 'Detay rengi'),
    detailSize: s.detayBoyu,
    detailBold: s.detayKalin,
  }
}

/** Boy kutusuna yazılan metin: sayı değilse null (kutu eski değerinde kalır). */
export function tusBoyuCoz(metin: string): number | null {
  const m = metin.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(m)) return null
  return Number(m)
}
