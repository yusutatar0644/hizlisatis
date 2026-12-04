/**
 * TAMPON SAYACI — rulo baskısının büyük tamponları (1 bit tampon, dilim
 * tuvali, kodlanmış çıktı) buradan ayrılır ve bırakılır. Belirleyici bellek
 * kabulü bu sayacın tepe değeridir (etiket kılavuzu "Rulo belge" bellek
 * kuralı; bütçe: bir rulo baskısının ek tepe belleği en çok 32 MB). Sayaç
 * yalnız sayar; tamponu ayıran kod onu kendisi oluşturur.
 */
export type TamponTuru = 'raster' | 'dilim' | 'kodlanmis'

export interface TamponKaydi {
  tur: TamponTuru
  bayt: number
}

export interface TamponSayaci {
  /** Tamponu kaydeder; dönen kimlikle bırakılır. */
  ayir(tur: TamponTuru, bayt: number): number
  birak(kimlik: number): void
  /** İş bitti: canlı bütün tamponları bırakır (tepe korunur). */
  birakHepsi(): void
  /** Şu an canlı tamponların toplamı (bayt). */
  readonly canli: number
  /** İş boyunca görülen en yüksek canlı toplam (bayt). */
  readonly tepe: number
  /** Ayrılan bütün tamponlar (sırasıyla). */
  readonly kayitlar: readonly TamponKaydi[]
}

export function tamponSayaci(): TamponSayaci {
  const canlilar = new Map<number, number>()
  const kayitlar: TamponKaydi[] = []
  let canli = 0
  let tepe = 0
  let sira = 0
  return {
    ayir(tur, bayt) {
      sira += 1
      canlilar.set(sira, bayt)
      kayitlar.push({ tur, bayt })
      canli += bayt
      tepe = Math.max(tepe, canli)
      return sira
    },
    birak(kimlik) {
      const b = canlilar.get(kimlik)
      if (b === undefined) return
      canlilar.delete(kimlik)
      canli -= b
    },
    birakHepsi() {
      canlilar.clear()
      canli = 0
    },
    get canli() {
      return canli
    },
    get tepe() {
      return tepe
    },
    get kayitlar() {
      return kayitlar
    },
  }
}

/** Rulo baskısının ek tepe bellek bütçesi (bayt): 32 MB. */
export const RULO_BELLEK_BUTCESI = 32 * 1024 * 1024
