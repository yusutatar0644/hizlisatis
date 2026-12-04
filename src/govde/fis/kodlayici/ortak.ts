/** Kodlayıcıların ortak parçaları — etiket kılavuzu "Kodlama sözleşmesi" bölümünün yardımcıları. */

/**
 * Desteklenen görüntü dili. Kaynakta ZPL, CPCL ve TSPL de vardı; onlar yalnız
 * etiket içindir ve HizliPOS'ta etiket yoktur (Y10).
 */
export type YaziciDili = 'escpos'

/** Ortam türü: fiş (sürekli rulo, değişken boy) ya da etiket (sabit boy). */
export type Ortam = 'fis' | 'etiket'

export interface KodlamaSecenekleri {
  /** Kopya sayısı (varsayılan 1). */
  kopya?: number
  ortam: Ortam
  /** TSPL `SIZE` — etiket (ya da fiş görüntüsü) eni ve boyu, mm. */
  genislikMm?: number
  yukseklikMm?: number
  /** Etiketler arası boşluk (TSPL `GAP`), mm. */
  boslukMm?: number
  /** Siyah işaret yüksekliği (TSPL `BLINE`), mm; verilirse boşluk yerine kullanılır. */
  siyahIsaretMm?: number
  /**
   * Sürekli kâğıt (yalnız etiket ortamında): etiketler şablon boyunda arka
   * arkaya basılır — ZPL `^MNN`, CPCL'de `FORM` yok, TSPL `GAP 0 mm,0 mm`;
   * ESC/POS'ta etkisizdir (etiket kılavuzu "Kodlama sözleşmesi").
   */
  surekli?: boolean
}

/** Etiket ortamı sürekli kâğıtta mı (fişte bayrak anlamsızdır). */
export function surekliEtiket(s: KodlamaSecenekleri): boolean {
  return s.ortam === 'etiket' && s.surekli === true
}

/**
 * Kâğıt kipi (ZPL `^MN{k}`; her işte yazılır, Zebra önceki işin kipini
 * yeniden başlatılana kadar tutar): boşluklu etiket `Y`, siyah işaretli
 * etiket `M`, sürekli kâğıtta etiket ve fiş `N`.
 */
export function kagitKipi(s: KodlamaSecenekleri): 'Y' | 'M' | 'N' {
  if (s.ortam === 'fis' || surekliEtiket(s)) return 'N'
  return s.siyahIsaretMm != null ? 'M' : 'Y'
}

/** Kopya sayısı: tam sayı, en az 1. */
export function kopyaSayisi(n: number | undefined): number {
  return Number.isFinite(n) && (n as number) >= 1 ? Math.floor(n as number) : 1
}

/** Komut metni yalnız ASCII'dir; bayta birebir çevrilir. */
export function ascii(s: string): Uint8Array {
  const b = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) {
    const k = s.charCodeAt(i)
    if (k > 0x7f) throw new Error('Yazıcı komutu ASCII dışı karakter içeremez.')
    b[i] = k
  }
  return b
}

/**
 * Önceden boyu bilinen çıktıya doğrudan bayt yazan yazıcı: kodlayıcı ara
 * metin üretmez (JS'de UTF-16 metin onaltılık veriyi bellekte ikiye
 * katlardı); boy aşılırsa ya da eksik kalırsa hata verir.
 */
export class BaytYazici {
  private readonly b: Uint8Array
  private i = 0
  constructor(boyut: number) {
    this.b = new Uint8Array(boyut)
  }
  /** ASCII komut metni. */
  ascii(s: string): void {
    for (let j = 0; j < s.length; j++) {
      const k = s.charCodeAt(j)
      if (k > 0x7f) throw new Error('Yazıcı komutu ASCII dışı karakter içeremez.')
      this.b[this.i++] = k
    }
  }
  bayt(...d: number[]): void {
    for (const x of d) this.b[this.i++] = x
  }
  /** Ham bayt dizisi. */
  kopyala(d: Uint8Array): void {
    this.b.set(d, this.i)
    this.i += d.length
  }
  /** Baytın iki onaltılık hanesi (büyük harf). */
  hex(x: number): void {
    this.b[this.i++] = HEX_KOD[(x >> 4) & 15]
    this.b[this.i++] = HEX_KOD[x & 15]
  }
  /** Tek onaltılık hane. */
  hane(n: number): void {
    this.b[this.i++] = HEX_KOD[n & 15]
  }
  sonuc(): Uint8Array {
    if (this.i !== this.b.length) throw new Error('Kodlayıcı çıktı boyu tutmadı.')
    return this.b
  }
}

const HEX_KOD = Uint8Array.from('0123456789ABCDEF', (c) => c.charCodeAt(0))

/** Bayt parçalarını tek diziye birleştirir. */
export function birlestir(parcalar: readonly Uint8Array[]): Uint8Array {
  const toplam = parcalar.reduce((a, p) => a + p.length, 0)
  const cikti = new Uint8Array(toplam)
  let i = 0
  for (const p of parcalar) {
    cikti.set(p, i)
    i += p.length
  }
  return cikti
}

/**
 * mm değeri: ondalık ayırıcı nokta, sondaki sıfırlar atılır (50 → "50",
 * 2.5 → "2.5", 2.50 → "2.5"). İki haneden fazla ondalık yuvarlanır.
 */
export function mmMetni(n: number): string {
  if (!Number.isFinite(n) || n < 0) throw new Error('Geçersiz mm değeri.')
  const s = (Math.round(n * 100) / 100).toFixed(2)
  return s.replace(/\.?0+$/, '') || '0'
}
