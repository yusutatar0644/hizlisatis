// TASARIMCI GEÇMİŞİ (Hızlı Satış `TasarimGecmisi`) — JSON anlık görüntüsü yığını, en çok 50 adım.
// Tasarımcıdan bağımsızdır: anlık görüntüyü alan ve geri yükleyen iki işlev verilir. Özellik
// ızgarasının düzenlemesi BİRLEŞİKTİR: aynı alana art arda (1,5 sn içinde) yazılanlar tek adımdır;
// Geri Al bir sayıyı harf harf geri almaz.

/** Geri al yığınının derinliği. */
export const GECMIS_SINIRI = 50

/** Art arda aynı alana yazılanların tek adım sayıldığı süre (ms). */
export const BIRLESIM_SURESI_MS = 1500

export class TasarimGecmisi {
  private readonly gecmis: string[] = []
  private readonly ileri: string[] = []
  private birlesimAnahtari: string | null = null
  private birlesimAni = 0

  /**
   * @param anlik Açık tasarımın JSON anlık görüntüsü.
   * @param yukle Anlık görüntüden tasarımı YENİ nesnelerle kurar.
   * @param bildir Değişiklik bildirimi (pencere yeniden çizer).
   * @param saat Birleşim süresi için saat (ms; test sahtesi).
   */
  private readonly anlik: () => string
  private readonly yukle: (json: string) => void
  private readonly bildir: () => void
  private readonly saat: () => number

  constructor(anlik: () => string, yukle: (json: string) => void, bildir: () => void, saat: () => number = Date.now) {
    this.anlik = anlik
    this.yukle = yukle
    this.bildir = bildir
    this.saat = saat
  }

  get geriAlinabilir(): boolean {
    return this.gecmis.length > 0
  }
  get yinelenebilir(): boolean {
    return this.ileri.length > 0
  }
  get sayi(): number {
    return this.gecmis.length
  }

  /** İki yığını boşaltır (başka şablon açılınca). */
  temizle(): void {
    this.gecmis.length = 0
    this.ileri.length = 0
    this.birlesimAnahtari = null
  }

  /** Verilen anlık görüntüyü geri al yığınına yazar; yinele yığını boşalır. */
  ekle(anlik: string): void {
    this.gecmis.push(anlik)
    if (this.gecmis.length > GECMIS_SINIRI) this.gecmis.shift()
    this.ileri.length = 0
  }

  /** Değişiklikten ÖNCE çağrılır: şimdiki hâli yazar ve birleşimi keser. */
  kaydet(): void {
    this.ekle(this.anlik())
    this.birlesimAnahtari = null
  }

  /** Birleşik düzenlemeyi keser (sürükleme, geri al gibi başka bir adım başladığında). */
  birlesimiKes(): void {
    this.birlesimAnahtari = null
  }

  geriAl(): boolean {
    const onceki = this.gecmis.pop()
    if (onceki === undefined) return false
    this.ileri.push(this.anlik())
    this.yukle(onceki)
    this.birlesimAnahtari = null
    this.bildir()
    return true
  }

  yinele(): boolean {
    const sonraki = this.ileri.pop()
    if (sonraki === undefined) return false
    this.gecmis.push(this.anlik())
    this.yukle(sonraki)
    this.birlesimAnahtari = null
    this.bildir()
    return true
  }

  /**
   * Özellik ızgarasının düzenlemesi: başlarken hâl saklanır, `bitir` çağrılınca hâl değişmişse tek
   * adım yazılır. Aynı `anahtar` ile süre içinde art arda gelen yazımlar TEK adımdır.
   */
  duzenlemeBaslat(anahtar: string | null = null): { bitir: () => void } {
    const simdi = this.saat()
    const birlesik =
      anahtar !== null && anahtar === this.birlesimAnahtari && simdi - this.birlesimAni <= BIRLESIM_SURESI_MS && this.gecmis.length > 0
    const once = birlesik ? null : this.anlik()
    let bitti = false
    return {
      bitir: () => {
        if (bitti) return
        bitti = true
        if (once === null) {
          // Birleşik düzenleme: adım zaten yığında, yalnız süre uzar.
          this.birlesimAni = simdi
          this.ileri.length = 0
          this.bildir()
          return
        }
        if (once === this.anlik()) return
        this.ekle(once)
        this.birlesimAnahtari = anahtar
        this.birlesimAni = simdi
        this.bildir()
      },
    }
  }
}
