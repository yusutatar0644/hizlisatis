// Müşteri ekranının verisi: etkin sepet (ödeme/tamamlama aşamasında
// sonlandırılan sepet) satırları, toplam ve indirim; satış bitince kapanış
// mesajı. Ekran çizimi kabuktadır.
import { Para } from '@/govde/ortak/para'
import type { SatisSepeti } from './satis-sepeti'
import { SonlandirmaAsamasi, type SepetKumesi } from './sepet-kumesi'

export interface MusteriEkraniSatiri {
  readonly ad: string
  readonly miktar: Para
  readonly birim: string
  readonly tutar: Para
}

export interface MusteriEkraniDurumu {
  readonly satirlar: readonly MusteriEkraniSatiri[]
  readonly toplam: Para
  readonly indirim: Para
  readonly iade: boolean
  readonly mesaj: string | null
}

/** Karşılama: mesaj yok ve sepet boş. */
export function karsilamaMi(d: MusteriEkraniDurumu): boolean {
  return d.mesaj === null && d.satirlar.length === 0
}

export class MusteriEkraniYayini {
  private sepet: SatisSepeti
  private readonly kume: SepetKumesi | null
  private kapanis: string | null = null
  private readonly abonelikler: (() => void)[] = []
  private sepetAboneligi: () => void
  private durumDegeri: MusteriEkraniDurumu
  private readonly dinleyiciler = new Set<(d: MusteriEkraniDurumu) => void>()

  constructor(kaynak: SatisSepeti | SepetKumesi) {
    if ('etkin' in kaynak) {
      this.kume = kaynak
      this.sepet = kaynak.etkin
      this.abonelikler.push(kaynak.etkinDegisti.dinle(() => this.bagla(true)))
      this.abonelikler.push(kaynak.islemDegisti.dinle(() => this.bagla(false)))
    } else {
      this.kume = null
      this.sepet = kaynak
    }
    this.sepetAboneligi = this.sepet.degisti.dinle(() => this.sepetDegisti())
    this.durumDegeri = this.olustur()
  }

  get durum(): MusteriEkraniDurumu {
    return this.durumDegeri
  }

  dinle(d: (durum: MusteriEkraniDurumu) => void): () => void {
    this.dinleyiciler.add(d)
    return () => this.dinleyiciler.delete(d)
  }

  /** Satış bitti: boş sepette kapanış mesajı gösterilir. */
  satisTamamlandi(mesaj: string): void {
    if (!this.sepet.bos) return
    this.kapanis = mesaj.trim() ? mesaj : null
    this.yayinla()
  }

  kapat(): void {
    this.sepetAboneligi()
    for (const a of this.abonelikler) a()
    this.dinleyiciler.clear()
  }

  private hedef(): SatisSepeti {
    const kume = this.kume!
    const i = kume.islem
    return i && (i.asama === SonlandirmaAsamasi.Odeme || i.asama === SonlandirmaAsamasi.Tamamlama) ? i.sepet : kume.etkin
  }

  private bagla(kasiyerGecti: boolean): void {
    const hedef = this.hedef()
    if (hedef === this.sepet) return
    this.sepetAboneligi()
    this.sepet = hedef
    this.sepetAboneligi = this.sepet.degisti.dinle(() => this.sepetDegisti())
    if (kasiyerGecti || !this.sepet.bos) this.kapanis = null
    this.yayinla()
  }

  private sepetDegisti(): void {
    if (!this.sepet.bos) this.kapanis = null
    this.yayinla()
  }

  private yayinla(): void {
    this.durumDegeri = this.olustur()
    for (const d of [...this.dinleyiciler]) d(this.durumDegeri)
  }

  private olustur(): MusteriEkraniDurumu {
    if (this.kapanis !== null && this.sepet.bos) return { satirlar: [], toplam: Para.SIFIR, indirim: Para.SIFIR, iade: false, mesaj: this.kapanis }
    return {
      satirlar: this.sepet.kalemler.map((k) => ({ ad: k.ad, miktar: k.miktar, birim: k.birim, tutar: k.tutar })),
      toplam: this.sepet.toplam,
      indirim: this.sepet.toplamIndirim,
      iade: this.sepet.iade,
      mesaj: null,
    }
  }
}
