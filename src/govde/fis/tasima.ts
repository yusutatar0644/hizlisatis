/**
 * Yazıcıya bayt taşıyan bağlantının arayüzü. HizliPOS'ta gerçek taşıma ana
 * süreçtedir (TCP, Windows RAW, seri port — köprüden `yazici.*`); gövde yalnız
 * bu arayüzü bilir (Y3). Kaynaktaki WebUSB/WebBluetooth taşımaları alınmadı.
 */
export interface Tasima {
  gonder(veri: Uint8Array): Promise<void>
  kapat(): Promise<void>
  /**
   * Sorgu gönderir ve yazıcının yanıtını toplar (etiket kılavuzu "Durum sorgusu sözleşmesi"). Yalnız okuma
   * kanalı olan taşımada vardır.
   * Önceden biriken bayt atılır; `tamam` doğrulanınca ya da süre dolunca o
   * ana kadar biriken döner (boş olabilir).
   */
  sorgula?(baytlar: Uint8Array, zamanAsimiMs: number, tamam?: (yanit: Uint8Array) => boolean): Promise<Uint8Array>
}

const herhangiBayt = (y: Uint8Array) => y.length > 0

/**
 * Yazıcıdan gelen parçaları biriktirir.
 * Yanıt birden çok parçada gelebilir; bekleyen, birikmiş tamamlanınca uyanır.
 */
export class GelenTampon {
  private parcalar: Uint8Array[] = []
  private uyan: (() => void) | null = null

  ekle(parca: Uint8Array): void {
    if (parca.length === 0) return
    this.parcalar.push(parca.slice())
    this.uyan?.()
  }

  temizle(): void {
    this.parcalar = []
  }

  birikmis(): Uint8Array {
    const boy = this.parcalar.reduce((t, p) => t + p.length, 0)
    const sonuc = new Uint8Array(boy)
    let i = 0
    for (const p of this.parcalar) {
      sonuc.set(p, i)
      i += p.length
    }
    return sonuc
  }

  /** `tamam` doğrulanınca ya da `ms` dolunca birikmişi döner. */
  bekle(tamam: (y: Uint8Array) => boolean, ms: number): Promise<Uint8Array> {
    return new Promise((coz) => {
      let zamanlayici: ReturnType<typeof setTimeout> | undefined
      const bitir = () => {
        clearTimeout(zamanlayici)
        this.uyan = null
        coz(this.birikmis())
      }
      if (tamam(this.birikmis())) return bitir()
      zamanlayici = setTimeout(bitir, Math.max(0, ms))
      this.uyan = () => {
        if (tamam(this.birikmis())) bitir()
      }
    })
  }
}

/** Ortak sorgu: tamponu boşalt → sorguyu gönder → kalan sürede yanıtı bekle. */
export async function tamponluSorgu(
  tampon: GelenTampon,
  gonder: (veri: Uint8Array) => Promise<void>,
  baytlar: Uint8Array,
  zamanAsimiMs: number,
  tamam: (y: Uint8Array) => boolean = herhangiBayt,
): Promise<Uint8Array> {
  const son = Date.now() + zamanAsimiMs
  tampon.temizle()
  await gonder(baytlar)
  return tampon.bekle(tamam, son - Date.now())
}
