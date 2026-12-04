// YENİ ÜRÜN FORM AYARLARI — Hızlı Satış `Uygulama/ArkaOfis/UrunFormVarsayilani.cs`. Firma geneli
// varsayılanlar firma demetinin `urunFormVarsayilan` anahtarındadır (web ve masaüstüyle ortak, camelCase
// alanlar). Demet TAM yazılır: yazan taze okur, yalnız bu anahtarı değiştirir (Y4). Saf işlevlerdir (Y3).
import type { DemetKok } from '@/govde/ayar/demet'
import { AD_BICIMI_KELIME, adBicimiKipi, type AdBicimiKipi } from '@/govde/arka-ofis/ortak/ad-bicimi'
import type { KdvDepartmanOzeti, UrunKarti } from './kart'

export const FORM_VARSAYILANI_ANAHTARI = 'urunFormVarsayilan'

export type KdvDurumuVarsayilani = '' | 'dahil' | 'haric'
export type IlkOdak = 'kod' | 'barkod' | 'ad'

export interface UrunFormVarsayilani {
  /** '' = dokunma. */
  kdvDurumu: KdvDurumuVarsayilani
  kdvDepartmanUid: string
  birim: string
  kategoriUid: string
  uretimYeri: string
  odak: IlkOdak
  marka: string
  model: string
  terazi: boolean
  eksiStok: boolean
  adYazimi: AdBicimiKipi
}

export const BOS_FORM_VARSAYILANI: UrunFormVarsayilani = {
  kdvDurumu: '',
  kdvDepartmanUid: '',
  birim: '',
  kategoriUid: '',
  uretimYeri: '',
  odak: 'ad',
  marka: '',
  model: '',
  terazi: false,
  eksiStok: false,
  adYazimi: AD_BICIMI_KELIME,
}

function metin(v: unknown): string {
  return typeof v === 'string' ? v : ''
}

/** Demetten okur; bölüm yoksa ya da alan tanınmıyorsa varsayılan. */
export function formVarsayilaniOku(kok: DemetKok): UrunFormVarsayilani {
  const o = kok[FORM_VARSAYILANI_ANAHTARI]
  if (o === null || typeof o !== 'object' || Array.isArray(o)) return BOS_FORM_VARSAYILANI
  const b = o as Record<string, unknown>
  const kdv = metin(b.kdvDurumu)
  const odak = metin(b.odak)
  return {
    kdvDurumu: kdv === 'dahil' || kdv === 'haric' ? kdv : '',
    kdvDepartmanUid: metin(b.kdvDeptId),
    birim: metin(b.birim),
    kategoriUid: metin(b.kategoriId),
    uretimYeri: metin(b.uretimYeri),
    odak: odak === 'kod' || odak === 'barkod' || odak === 'ad' ? odak : 'ad',
    marka: metin(b.brandName),
    model: metin(b.modelName),
    terazi: b.isScale === true,
    eksiStok: b.isGoNegative === true,
    adYazimi: adBicimiKipi(metin(b.adBicimi)),
  }
}

/** Demete yazar: yalnız bu anahtar baştan kurulur, öteki anahtarlar aynen kalır. */
export function formVarsayilaniYaz(kok: DemetKok, v: UrunFormVarsayilani): void {
  kok[FORM_VARSAYILANI_ANAHTARI] = {
    kdvDurumu: v.kdvDurumu,
    kdvDeptId: v.kdvDepartmanUid,
    birim: v.birim,
    kategoriId: v.kategoriUid,
    uretimYeri: v.uretimYeri,
    brandName: v.marka,
    modelName: v.model,
    isScale: v.terazi,
    isGoNegative: v.eksiStok,
    odak: v.odak,
    adBicimi: adBicimiKipi(v.adYazimi),
  }
}

/**
 * Varsayılanları YENİ karta uygular (düzenlenen kart değişmez). Terazi ve eksi stok her zaman yazılır;
 * KDV durumu "dokunma" değilse; departman ve kategori yalnız hâlâ varsa; birim, üretim yeri, marka ve
 * model doluysa.
 */
export function formVarsayilaniUygula(
  v: UrunFormVarsayilani,
  kart: UrunKarti,
  deptler: readonly KdvDepartmanOzeti[],
  kategoriUidleri: readonly string[],
): UrunKarti {
  if (kart.uid) return kart
  const f = { ...kart.form, tartili: v.terazi, eksiStokMuaf: v.eksiStok }
  if (v.kdvDurumu) f.fiyatKdvDahil = v.kdvDurumu === 'dahil'
  const d = v.kdvDepartmanUid ? deptler.find(x => x.uid === v.kdvDepartmanUid) : undefined
  if (d) {
    f.kdvDepartmani = d.uid
    f.kdvOrani = d.oran
  }
  if (v.kategoriUid && kategoriUidleri.includes(v.kategoriUid)) f.kategoriUid = v.kategoriUid
  if (v.birim) f.birim = v.birim
  if (v.uretimYeri) f.uretimYeri = v.uretimYeri
  if (v.marka) f.marka = v.marka
  if (v.model) f.model = v.model
  return { ...kart, form: f }
}

/** Form ayarı kutusunun seçenekleri: liste + kayıtlı değer, boşsuz ve birebir tekil (C# `Tekil`). */
export function tekilSecenekler(liste: readonly string[], deger: string): string[] {
  const s = new Set<string>()
  for (const x of [...liste, deger]) if (x.length > 0) s.add(x)
  return [...s]
}
