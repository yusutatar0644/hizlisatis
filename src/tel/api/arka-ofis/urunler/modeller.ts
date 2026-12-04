// ÜRÜNLER penceresi ailesinin görünüm modelleri (G34): sayfalar tel tipini değil bunları tüketir.
import type { Para } from '@/govde/ortak/para'

/** Ürün listesinin satırı (Hızlı Satış `UrunListeSatiri`). */
export interface UrunListeSatiri {
  uid: string
  kartTipi: number
  kod: string
  ad: string
  barkod: string
  kategoriUid: string
  kategori: string
  marka: string
  model: string
  ureticiKodu: string
  uretimYeri: string
  birim: string
  /** '' = departmansız. */
  kdvDepartmani: string
  kdvDepartmanAdi: string
  kdvOrani: number
  satisFiyati: Para
  alisFiyati: Para
  /** Kartın kur kodu (döviz sütunu sözlükten çözülür). */
  kurKodu: number
  doviz: string
  kdvDahil: boolean
  kritikSeviye: Para
  aktif: boolean
  tartili: boolean
  /** ISO damgası ya da null. */
  olusturma: string | null
  duzeltme: string | null
  /** Sayfanın stok toplamı; null = henüz okunmadı. */
  mevcut: Para | null
}

/** Sunucu sayfası. */
export interface UrunSayfasi {
  satirlar: UrunListeSatiri[]
  toplam: number
}

/** Kategori seçeneği. */
export interface KategoriSecenegi {
  uid: string
  ad: string
}

/** Koleksiyon (filtre paneli). */
export interface KoleksiyonOzeti {
  uid: string
  ad: string
  aktif: boolean
}

/** Ürün kodu sayacı (önek kutusu). */
export interface SayacSecenegi {
  uid: string
  onek: string
}

/** Barkod havuzunun sonucu. */
export interface HavuzSonucu {
  bulundu: boolean
  /** Havuz sorgulanamadı (kaynak arızası). */
  sorgulanamadi: boolean
  urunAdi: string
  marka: string
  birim: string
  kdvOrani: number | null
}

/** Ürünün sunucudaki genel bilgileri (detayın Genel sekmesi). */
export interface UrunGenelBilgisi {
  uid: string
  kod: string
  ad: string
  barkod: string
  birim: string
  marka: string
  model: string
  ureticiKodu: string
  uretimYeri: string
  kdvOrani: number
  kdvDahil: boolean
  kurKodu: number
  tartili: boolean
  aktif: boolean
  aciklama: string
  satisFiyati: Para
  alisFiyati: Para
  satisFormulu: string
  alisFormulu: string
}
