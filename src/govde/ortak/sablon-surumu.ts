/**
 * ŞABLON DÜZEN SÜRÜMÜ — koruyucu istemci kuralı.
 *
 * `report_template.layout` JSON'u dört programın ortak sözleşmesidir. Yeni
 * sürümler düzene `layout_version` yazar (A4/A5 evrak: 3 — resim öğesi,
 * evrak şablonu kılavuzu "Resim öğesi"; alanı taşımayan eski kayıt 1
 * sayılır). Rulo şablonunun `layout_version` değeri (bugün 4) ayrı ailedir
 * (`sayfaTipi` rulo58/rulo80, govde/fis/cizim/rulo-belge RULO_DUZEN_SURUMU)
 * ve bu sabite bağlı değildir. Etiket ailesi HizliPOS'ta yoktur (Y10). Bu
 * programın tanımadığı bir değer taşıyan şablon — kendi bildiğinden büyük
 * `layout_version` ya da tanınmayan sayfa tipi — BASILMAZ ve bilinen bir
 * değere (A4) indirgenmez: eski çizici yeni şablonu yanlış ölçüde basardı.
 */

/** Bu programın tanıdığı en yüksek A4/A5 evrak düzen sürümü. */
export const DUZEN_SURUMU = 3

/** Düzen sürümünün JSON anahtarı (veri sözleşmesi adı, G1). */
export const DUZEN_SURUMU_ANAHTARI = 'layout_version'

export const YENI_SURUM_MESAJI =
  'Bu şablon programın daha yeni bir sürümüyle tasarlanmış. Düzenlemek ve basmak için programı güncelleyin.'

/** Tanınmayan şablon: çağıran mesajı gösterir, şablonu basmaz. */
export class SablonSurumHatasi extends Error {
  constructor() {
    super(YENI_SURUM_MESAJI)
    this.name = 'SablonSurumHatasi'
  }
}

/**
 * Düzenin `layout_version` değeri bu programca tanınıyor mu? Alan yoksa 1
 * (eski kayıt). Tam sayı olmayan ya da 1'den küçük değer de tanınmaz.
 * `enYuksek` ailenin tanınan en yüksek sürümüdür (evrak 3).
 */
export function duzenSurumuTaniniyorMu(duzen: Record<string, unknown>, enYuksek: number = DUZEN_SURUMU): boolean {
  const v = duzen[DUZEN_SURUMU_ANAHTARI]
  if (v === undefined || v === null) return true
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= enYuksek
}

/** Değer verilmemişse (eski kayıt) ya da listedeyse tanınır. */
export function degerTaniniyorMu(v: unknown, liste: readonly string[]): boolean {
  return v === undefined || v === null || (typeof v === 'string' && liste.includes(v))
}
