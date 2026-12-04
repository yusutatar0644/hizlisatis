/**
 * Firma ücretsiz modülleri (G69, Core kılavuzu docs/kilavuz/firma-modulleri.md).
 *
 * Modül hak değildir: paketin açtığı işlemler içinde firmanın kullanmadığı
 * işlevi gizler. Durum Core'dadır; giriş ve Ben yanıtının `company_modules`
 * listesi (açık modül kodları) oturuma yazılır; HizliPOS'ta yalnız döviz modülünün
 * anahtarı vardır (G69), form alanları ve seçenekler bu listeyle süzülür; kapalı modülün
 * yeni verisini sunucu MODULE_DISABLED ile reddeder. Görünürlüktür, güvenlik
 * kapısı Core'dur (G67).
 *
 * Paket yeteneği (K15): seri/lot, varyant ve set modülleri paketin
 * yeteneğine bağlıdır (FIRMA_MODULU_YETENEKLERI). Var olan lot/seri seçimi ve varyant/set kartı
 * modül durumuyla görünür kalır. Sunucu yeni veriyi FEATURE_NOT_IN_PLAN ile reddeder.
 */
import { YETENEK, yetenekAcik } from './yetenek-politikasi'

/** Modül kodları — veri sözleşmesi (Core constant/firma_modulu.go). */
export const FIRMA_MODULU = {
  Izleme: 'tracking',
  Varyant: 'variants',
  Set: 'bundles',
  Uretim: 'production',
  KontrolluKapanis: 'verification',
  Bayi: 'dealers',
  Promosyon: 'promotions',
  Koleksiyon: 'collections',
  Doviz: 'foreign_currency',
  Pazaryeri: 'marketplaces',
} as const

export type FirmaModuluKodu = (typeof FIRMA_MODULU)[keyof typeof FIRMA_MODULU]

const KODLAR = new Set<string>(Object.values(FIRMA_MODULU))

/** Teldeki listeyi bilinen kodlara süzer; eksik liste hiçbir modülü açmaz. */
export function firmaModulleriCoz(liste: readonly unknown[] | undefined): string[] {
  if (!liste) return []
  return liste.filter((k): k is string => typeof k === 'string' && KODLAR.has(k))
}

/** Modül açık mı — açık kod listesine göre. */
export function firmaModuluAcik(acikKodlar: readonly string[], kod: FirmaModuluKodu): boolean {
  return acikKodlar.includes(kod)
}


/**
 * Modül → gerektirdiği paket yeteneği (Core core/paket_yetenegi.go
 * modulYetenekleri aynası). Listede olmayan modül paketten bağımsızdır.
 */
export const FIRMA_MODULU_YETENEKLERI: Readonly<Partial<Record<FirmaModuluKodu, string>>> = {
  [FIRMA_MODULU.Izleme]: YETENEK.Lot,
  [FIRMA_MODULU.Varyant]: YETENEK.Varyant,
  [FIRMA_MODULU.Set]: YETENEK.Set,
}

/** Modülün paketi açık mı: bağlı yetenek yoksa her zaman, varsa yetenek açıkken. */
export function firmaModuluPakette(yetenekler: readonly string[], kod: string): boolean {
  const y = FIRMA_MODULU_YETENEKLERI[kod as FirmaModuluKodu]
  return y === undefined || yetenekAcik(yetenekler, y)
}

/**
 * Modülün YENİ verisi açılabilir mi (yeni lotlu / varyantlı / set kart):
 * modül açık ve paket yeteneği açık. Var olan verinin görünürlüğü
 * {@link firmaModuluAcik} ile kalır.
 */
export function firmaModuluYeniVeriAcik(acikKodlar: readonly string[], yetenekler: readonly string[], kod: FirmaModuluKodu): boolean {
  return firmaModuluAcik(acikKodlar, kod) && firmaModuluPakette(yetenekler, kod)
}
