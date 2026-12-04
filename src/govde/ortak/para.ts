/**
 * PARA — bu head'in ondalık çekirdeği (G5, karar 4).
 *
 * KOPYADIR: üç head'de (`Ticari` · `HizliSatis` · `Mobil`) aynı dosya durur ve
 * öyle KALIR (G57: kopya bilinçlidir; bekçi ortak örnek kümesidir —
 * `para.test.ts` ve `pos/yuvarlama.test.ts`).
 *
 * İki katman vardır:
 *
 *   1. `Para` — OPAK tip. Görünüm modelleri parayı `number` değil `Para` taşır;
 *      `a + b`, `a > b`, `a * 1.2` DERLEME HATASIDIR. İşlemler açık çağrıdır
 *      (`topla` · `cikar` · `carp` · `bolYuvarla` · `yuvarla`), karşılaştırma
 *      da (`esit` · `kucuk` · `buyuk` · `karsilastir`). Tele `metin()` ile
 *      gider, telden `Para.oku()` ile gelir; `sayi()` BİLİNÇLİ kaçıştır — grafik,
 *      giriş kutusu ve sıralama gibi sayı isteyen yerler için — ve o sayıyla
 *      para hesabı YAPILMAZ.
 *
 *   2. Sayı tabanlı yardımcılar (`carp` · `topla` · `cikar` · `bolYuvarla` ·
 *      `carpBolYuvarla` · `yuvarla` · `round2` · `round4`) — POS çekirdeğinin
 *      (`pos/cart.ts`, `pos/satis-hesap.ts`) kırılım aritmetiği. Sayı yalnız
 *      TAŞIYICIDIR: her işlem sayının round-trip eden EN KISA ondalık gösterimi
 *      üzerinden tamsayı (BigInt) mantisle yapılır, sonuç ancak en sonda
 *      double'a döner. Kuruşa oturan her ara değer double'da TAM durur.
 *
 * NEDEN ONDALIK: kurulu kasa `decimal` taşır, web kasa ve Mobil `float64`.
 * Yalnız YUVARLAMAYI düzeltmek yetmez, çünkü hata yuvarlamaya gelmeden
 * ÇARPMADA doğar: 0,29 × 1,5 ondalıkta tam 0,435'tir ve sıfırdan uzağa 0,44
 * olur; JavaScript'te aynı çarpım 0.43499999999999994 verir ve 0,43'e
 * yuvarlanır. Ölçüldü: fiyat 0,01–2000,00 × miktar {0,25 0,5 0,75 1,25 1,5
 * 2,5 3,5} kombinasyonlarının %3,3'ü (1.400.000'de 46.719) kurulu kasadan
 * 1 kuruş ayrılıyordu ve sapma SESSİZDİ.
 *
 * NEDEN OPAK TİP: sayı tabanlı yardımcılar doğru ama GÖNÜLLÜDÜR — `+=` ile
 * toplayan bir sayfa derlenir ve sessizce kayar (ölçüldü: belge formları
 * toplamı float64 ile hesaplayıp deftere yazdırıyordu). `Para` o kapıyı
 * derleyiciye kapatır: nesne tipinde `+` tip hatasıdır, `>` ise çalışma
 * zamanında patlar (`valueOf` fırlatır). Kazayı engeller, kastı değil
 * (`p.sayi()` derlenir) — sınır G5'te yazılıdır.
 *
 * Fiyat ÇÖZÜMÜ sunucudadır (G2); burada yalnız G5'in kasa istisnası olan
 * kırılım aritmetiği ve G7'nin çağırana bıraktığı belge toplamı yapılır.
 */

/** Ondalık sayı: değer = `m / 10^us`. */
interface Ondalik {
  m: bigint
  us: number
}

/** 10^k — tekrar eden üs hesabını tek yerde tutar. */
function us10(k: number): bigint {
  return 10n ** BigInt(k)
}

/**
 * Sayının round-trip eden EN KISA ondalık gösterimi. `String(v)` onu verir
 * (10.075 → "10.075"); üslü gösterim (1e21, 1.5e-7) de taşınır.
 */
function ayristir(v: number): Ondalik {
  const [govde, usStr] = String(v).split('e')
  const usEk = usStr ? Number(usStr) : 0
  const eksi = govde.startsWith('-')
  const mutlak = eksi ? govde.slice(1) : govde
  const [tam, kesir = ''] = mutlak.split('.')
  const m = BigInt(tam + kesir)
  return { m: eksi ? -m : m, us: kesir.length - usEk }
}

/** Ondalığı double'a çevirir — ondalık metinden okunur, ikili artık üretmez. */
function sayi(o: Ondalik): number {
  const v = Number(`${o.m}e${-o.us}`)
  // Sıfır NORMALİZE EDİLİR: -0 telde ve altın kümede 0'dan ayrılır.
  return v === 0 ? 0 : v
}

/** İki ondalığı ORTAK üsse taşır (kayıpsız: yalnız büyüten taraf çarpılır). */
function hizala(a: Ondalik, b: Ondalik): { am: bigint; bm: bigint; us: number } {
  if (a.us === b.us) return { am: a.m, bm: b.m, us: a.us }
  if (a.us > b.us) return { am: a.m, bm: b.m * us10(a.us - b.us), us: a.us }
  return { am: a.m * us10(b.us - a.us), bm: b.m, us: b.us }
}

/** Ondalığı `hane` haneye SIFIRDAN UZAĞA yuvarlar (MidpointRounding.AwayFromZero). */
function yuvarlaOnd(o: Ondalik, hane: number): Ondalik {
  const k = o.us - hane
  if (k <= 0) return { m: o.m * us10(-k), us: hane }
  const taban = us10(k)
  const eksi = o.m < 0n
  const mutlak = eksi ? -o.m : o.m
  // Yarım YUKARI + işaretin ayrılması = sıfırdan uzağa. `Math.round` negatifte
  // yukarı yuvarlar (`Math.round(-0.5) === -0`) ve kurulu kasadan ayrılırdı.
  const q = (mutlak + taban / 2n) / taban
  return { m: eksi ? -q : q, us: hane }
}

/**
 * Ondalık bölme + yuvarlama. Bölme sonsuz ondalık üretebilir (1 ÷ 3), bu
 * yüzden tek adımda `hane` haneye ölçeklenip yuvarlanır: pay `10^(hane+1)`
 * ile büyütülür, tamsayı bölmeden sonra son hane yarım-yukarı atılır.
 * Bölen sıfırsa sonuç sıfırdır (çağıranlar "ara toplam 0 ise pay 0" der).
 */
function bolYuvarlaOnd(pay: Ondalik, bolen: Ondalik, hane: number): Ondalik {
  const { am, bm } = hizala(pay, bolen)
  if (bm === 0n) return { m: 0n, us: hane }
  const eksi = am < 0n !== bm < 0n
  const p = am < 0n ? -am : am
  const b = bm < 0n ? -bm : bm
  const olcek = us10(hane + 1)
  const genis = (p * olcek) / b // hane+1 haneli mutlak değer (aşağı kırpılmış)
  const q = (genis + 5n) / 10n // son hane yarım YUKARI → işaretle birlikte sıfırdan uzağa
  return { m: eksi ? -q : q, us: hane }
}

/** Ondalığın KANONİK metni: üssüz, sondaki sıfırlar atılmış, `-0` yok ("1234.5", "0", "-3.1"). */
function metin(o: Ondalik): string {
  let m = o.m
  let us = o.us
  if (m === 0n) return '0'
  if (us < 0) {
    m *= us10(-us)
    us = 0
  }
  while (us > 0 && m % 10n === 0n) {
    m /= 10n
    us--
  }
  const eksi = m < 0n
  const rakamlar = (eksi ? -m : m).toString().padStart(us + 1, '0')
  const tam = rakamlar.slice(0, rakamlar.length - us)
  const kesir = rakamlar.slice(rakamlar.length - us)
  return `${eksi ? '-' : ''}${tam}${us > 0 ? '.' + kesir : ''}`
}

/** Ondalık metin (tel biçimi: `-?\d+(\.\d+)?`, üslü de kabul) → Ondalik; bozuksa null. */
function metindenOnd(s: string): Ondalik | null {
  const t = s.trim()
  if (!/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(t)) return null
  const [govde, usStr] = t.split(/[eE]/)
  const usEk = usStr ? Number(usStr) : 0
  const eksi = govde.startsWith('-')
  const mutlak = govde.replace(/^[-+]/, '')
  const [tam, kesir = ''] = mutlak.split('.')
  const m = BigInt((tam || '0') + kesir)
  return { m: eksi ? -m : m, us: kesir.length - usEk }
}

// ---------------------------------------------------------------------------
// 1. Opak tip
// ---------------------------------------------------------------------------

/** Tel'den ya da sayıdan `Para` üretebilen her şey — çarpan/bölen argümanı için. */
export type ParaGibi = Para | number

function ond(v: ParaGibi): Ondalik {
  return v instanceof Para ? v.ondalik() : ayristir(v)
}

/**
 * Parasal değer — opak. `number` DEĞİLDİR: `+`, `-`, `*`, `/`, `<`, `>`
 * derlenmez; işlemler aşağıdaki yöntemlerdir ve hepsi ondalık yürür.
 *
 * Değişmezdir (immutable): her işlem yeni bir `Para` döner.
 */
export class Para {
  /**
   * Kanonik iç gösterim — SALT OKUNUR ve NORMALİZE: sondaki sıfırlar atılmış,
   * `us >= 0`, sıfırın ölçeği 0. Aynı değerin tek gösterimi olması iki şeyi
   * sağlar: `toEqual`/`toMatchObject` gibi yapısal karşılaştırmalar değeri
   * karşılaştırır (özel `#alan` olsaydı bütün Para'lar birbirine eşit görünürdü)
   * ve `metin()` ile `karsilastir()` aynı temeli okur. Çağıran bu alanlarla
   * hesap yapmaz; yöntemleri kullanır.
   */
  readonly m: bigint
  readonly us: number

  private constructor(o: Ondalik) {
    let m = o.m
    let us = o.us
    if (m === 0n) {
      us = 0
    } else {
      if (us < 0) {
        m *= us10(-us)
        us = 0
      }
      while (us > 0 && m % 10n === 0n) {
        m /= 10n
        us--
      }
    }
    this.m = m
    this.us = us
  }

  /** 0 — tek örnek; `Para.oku('')` ve `Para.sayidan(0)` da buna denk düşer. */
  static readonly SIFIR: Para = new Para({ m: 0n, us: 0 })

  /**
   * TELDEN okur (`"1234.5"`). Boş/undefined SIFIR'dır — proto3'te string
   * alanın yokluğu boş metindir. Bozuk metin HATADIR, sıfır değil: sunucu
   * bozuk para göndermez; gönderdiyse "hesaplanamadı"yı "bedava" diye
   * göstermek sessiz bir zarardır (G16'nın gerekçesi).
   */
  static oku(tel: string | null | undefined): Para {
    if (tel === null || tel === undefined || tel === '') return Para.SIFIR
    const o = metindenOnd(tel)
    if (o === null) throw new Error(`Para.oku: bozuk parasal metin: ${JSON.stringify(tel)}`)
    return new Para(o)
  }

  /**
   * SAYIDAN üretir — sayının round-trip eden en kısa ondalık gösterimiyle
   * (10.075 → 10.075, ikili artık yok). Giriş kutusu ve eski kodun sayı
   * taşıyan uçları için; sonlu olmayan sayı hatadır.
   */
  static sayidan(v: number): Para {
    if (!Number.isFinite(v)) throw new Error(`Para.sayidan: sonlu değil: ${v}`)
    return new Para(ayristir(v))
  }

  /** Listeyi ondalık toplar (kayan nokta birikimi yok). Boş liste SIFIR'dır. */
  static topla(degerler: readonly Para[]): Para {
    let toplam: Ondalik = { m: 0n, us: 0 }
    for (const d of degerler) {
      const { am, bm, us } = hizala(toplam, d.ondalik())
      toplam = { m: am + bm, us }
    }
    return new Para(toplam)
  }

  /** İç gösterim — yalnız bu dosyanın yardımcıları için. */
  ondalik(): Ondalik {
    return { m: this.m, us: this.us }
  }

  topla(b: Para): Para {
    const { am, bm, us } = hizala(this.ondalik(), b.ondalik())
    return new Para({ m: am + bm, us })
  }

  cikar(b: Para): Para {
    const { am, bm, us } = hizala(this.ondalik(), b.ondalik())
    return new Para({ m: am - bm, us })
  }

  /** ONDALIK çarpım: 0,29 × 1,5 = 0,435. Çarpan miktar/oran (sayı) ya da para olabilir. */
  carp(b: ParaGibi): Para {
    const y = ond(b)
    return new Para({ m: this.ondalik().m * y.m, us: this.ondalik().us + y.us })
  }

  /** `this ÷ bolen`, `hane` haneye sıfırdan uzağa (bölme AÇIK hassasiyetle — G5). */
  bolYuvarla(bolen: ParaGibi, hane = 2): Para {
    return new Para(bolYuvarlaOnd(this.ondalik(), ond(bolen), hane))
  }

  /**
   * `(this × b) ÷ bolen`, TEK yuvarlamayla ve ÖNCE ÇARPIP SONRA BÖLEREK (G5).
   * Oranı önce hesaplamak bölmenin son hanesini kaybeder ve pay tam yarım
   * kuruşa oturduğunda bir aşağı yuvarlar (3.000.000 denemede 224.975 sapma).
   */
  carpBolYuvarla(b: ParaGibi, bolen: ParaGibi, hane = 2): Para {
    const y = ond(b)
    return new Para(bolYuvarlaOnd({ m: this.ondalik().m * y.m, us: this.ondalik().us + y.us }, ond(bolen), hane))
  }

  /** `hane` haneye SIFIRDAN UZAĞA yuvarlar. Tutar 2, birim fiyat 4, miktar 3 (G5). */
  yuvarla(hane: number): Para {
    return new Para(yuvarlaOnd(this.ondalik(), hane))
  }

  /** İşaret değiştirir. */
  eksi(): Para {
    return new Para({ m: -this.ondalik().m, us: this.ondalik().us })
  }

  mutlak(): Para {
    return this.ondalik().m < 0n ? this.eksi() : this
  }

  /** −1 · 0 · 1 */
  isaret(): -1 | 0 | 1 {
    return this.ondalik().m < 0n ? -1 : this.ondalik().m > 0n ? 1 : 0
  }

  sifirMi(): boolean {
    return this.ondalik().m === 0n
  }

  pozitifMi(): boolean {
    return this.ondalik().m > 0n
  }

  negatifMi(): boolean {
    return this.ondalik().m < 0n
  }

  /** Sıralama için: −1 (küçük) · 0 · 1 (büyük). Değer karşılaştırılır, gösterim değil (1,50 = 1,5). */
  karsilastir(b: Para): -1 | 0 | 1 {
    const { am, bm } = hizala(this.ondalik(), b.ondalik())
    return am < bm ? -1 : am > bm ? 1 : 0
  }

  esit(b: Para): boolean {
    return this.karsilastir(b) === 0
  }

  kucuk(b: Para): boolean {
    return this.karsilastir(b) < 0
  }

  buyuk(b: Para): boolean {
    return this.karsilastir(b) > 0
  }

  kucukEsit(b: Para): boolean {
    return this.karsilastir(b) <= 0
  }

  buyukEsit(b: Para): boolean {
    return this.karsilastir(b) >= 0
  }

  /** İkisinden büyüğü. */
  enBuyuk(b: Para): Para {
    return this.karsilastir(b) >= 0 ? this : b
  }

  /** İkisinden küçüğü. */
  enKucuk(b: Para): Para {
    return this.karsilastir(b) <= 0 ? this : b
  }

  /**
   * TELE yazılacak kanonik metin: `"1234.5"`, `"0"`, `"-3.1"` — üssüz, sondaki
   * sıfırsız, negatif sıfırsız (sunucu `decimal.NewFromString` ile okur).
   */
  metin(): string {
    return metin(this.ondalik())
  }

  /**
   * BİLİNÇLİ KAÇIŞ: sayı isteyen yerler için (grafik, giriş kutusu, sıralama,
   * miktar × fiyat dışı gösterim). Bu sayıyla para hesabı YAPILMAZ — hesap
   * `Para`'da kalır, sayı yalnız taşınır.
   */
  sayi(): number {
    return sayi(this.ondalik())
  }

  /** JSON'a kanonik metin olarak gider (yerel depo, günlük); geri okuma `Para.oku`. */
  toJSON(): string {
    return this.metin()
  }

  toString(): string {
    return this.metin()
  }

  /**
   * SAYIYA ZORLAMA ÇALIŞMA ZAMANINDA PATLAR. Derleyici `Para + Para`'yı ve
   * `Para < number`'ı reddeder ama AYNI tipin iki nesnesinde `a > b`'ye ses
   * çıkarmaz (TypeScript nesneleri karşılaştırmaya izin verir); JavaScript
   * o karşılaştırmayı `valueOf` ile sayıya zorlar. Sessizce
   * "[object Object]" karşılaştırmak yerine burada hata fırlatılır — `Number(p)`,
   * `+p` ve `a > b` ilk testte görünür. Doğru yol `karsilastir()` ve `sayi()`.
   */
  valueOf(): never {
    throw new Error('Para sayı değildir: karsilastir()/sayi() kullanın')
  }
}

/**
 * `Number(p)` DERLEME HATASIDIR. `Number` her tipi kabul eder; bu yüzden
 * `Number(para) || 0` derlenir ve çalışma zamanında `valueOf` fırlatana dek
 * görünmezdi. Bu bildirim `Number`'a Para alan bir aşırı yükleme ekler ve
 * dönüşü sayı olmayan bir işaret tipine bağlar: sonucu sayı bekleyen her yer
 * (biçimleyici, karşılaştırma, atama) derlemede kızarır. Doğru yol `p.sayi()`.
 */
type ParaSayiDegildir = { readonly 'Para sayı değildir': 'p.sayi() kullanın' }
/**
 * BİRLEŞİK TİP DE YAKALANIR (Ticari kopyasıyla aynı düzeltme). `Para | null`
 * ya da `Para | 0` saf `(value: Para)` imzasına uymadığı için yerleşik
 * imzaya düşüp derleniyordu; Ticari'de ürün hareketleri böyle çöktü. Genel
 * imza argümanın tipinde Para geçip geçmediğine bakar; `any` eski davranışı
 * korur.
 */
type ParaIcerirMi<T> = 0 extends 1 & T ? false : [Extract<T, Para>] extends [never] ? false : true
declare global {
  interface NumberConstructor {
    <T>(value: T): ParaIcerirMi<T> extends true ? ParaSayiDegildir : number
  }
}

// ---------------------------------------------------------------------------
// 2. Sayı tabanlı yardımcılar — POS çekirdeğinin kırılım aritmetiği
// ---------------------------------------------------------------------------

/** `hane` haneli yuvarlama (ondalık gösterim üzerinden, sıfırdan uzağa). */
export function yuvarla(v: number, hane: number): number {
  if (!Number.isFinite(v)) return v
  return sayi(yuvarlaOnd(ayristir(v), hane))
}

/** 2 haneli parasal yuvarlama. */
export function round2(v: number): number {
  return yuvarla(v, 2)
}

/** 4 haneli yuvarlama — birim fiyat (kuruşun altı, tutarlarda değil). */
export function round4(v: number): number {
  return yuvarla(v, 4)
}

/** ONDALIK çarpım: 0,29 × 1,5 = 0,435 (ikili artık yok). */
export function carp(a: number, b: number): number {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return a * b
  const x = ayristir(a)
  const y = ayristir(b)
  return sayi({ m: x.m * y.m, us: x.us + y.us })
}

/** ONDALIK toplam: kayan nokta birikimi yok (Σ 0,1 on kez = 1, 0,9999… değil). */
export function topla(degerler: readonly number[]): number {
  let toplam: Ondalik = { m: 0n, us: 0 }
  for (const d of degerler) {
    if (!Number.isFinite(d)) return degerler.reduce((s, v) => s + v, 0)
    const { am, bm, us } = hizala(toplam, ayristir(d))
    toplam = { m: am + bm, us }
  }
  return sayi(toplam)
}

/** ONDALIK fark. */
export function cikar(a: number, b: number): number {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return a - b
  const { am, bm, us } = hizala(ayristir(a), ayristir(b))
  return sayi({ m: am - bm, us })
}

/**
 * `(a × b) ÷ bolen`, TEK yuvarlamayla ve ÖNCE ÇARPIP SONRA BÖLEREK (G5).
 *
 * Oranı önce hesaplamak (`b ÷ bolen`) bölmenin son hanesini kaybeder ve pay
 * tam yarım kuruşa oturduğunda bir aşağı yuvarlar — kurulu kasa bir dönem
 * öyle yapıyordu ve 3.000.000 denemede 224.975 sapma ölçüldü.
 */
export function carpBolYuvarla(a: number, b: number, bolen: number, hane = 2): number {
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(bolen) || bolen === 0) return 0
  const x = ayristir(a)
  const y = ayristir(b)
  return sayi(bolYuvarlaOnd({ m: x.m * y.m, us: x.us + y.us }, ayristir(bolen), hane))
}

/** `a ÷ bolen`, `hane` haneye sıfırdan uzağa. */
export function bolYuvarla(a: number, bolen: number, hane = 2): number {
  if (!Number.isFinite(a) || !Number.isFinite(bolen) || bolen === 0) return 0
  return sayi(bolYuvarlaOnd(ayristir(a), ayristir(bolen), hane))
}
