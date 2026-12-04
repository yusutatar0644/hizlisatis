// EVRAK TASARIMCISININ GÖVDESİ (Hızlı Satış `EvrakTasarimcisi`). Pencere yalnız çizer ve olayı buraya
// iletir; bant/öğe/kolon seçimi, taşıma, tutamaçla boyutlandırma, ok tuşuyla itme, çoğaltma, kolon
// ekle/taşı/sil ve geri al/yinele burada, başsız test edilir.
//
// Öğe bir BANDA aittir ve sürükleme o bandın sınırına kıskaçlıdır; yapışma yalnız 0,5 mm ızgaradır;
// kalem tablosu öğe değil kolon listesidir. Geri al yığını ortak `TasarimGecmisi`dir.
import {
  BANT_ADLARI,
  EVRAK_TIPLERI,
  icerikGenisligi,
  kalemAlanlari,
  tumEvrakElemanlari,
  varsayilanEvrakTasarim,
  yeniEvrakElemanId,
  type BantAd,
  type EvrakElemani,
  type EvrakResimElemani,
  type EvrakTasarim,
  type EvrakTip,
  type KolonTanimi,
} from '../evrak/tasarim'
import { ornekEvrakVerisi } from '../evrak/ornek'
import type { EvrakVerisi } from '../evrak/render'
import {
  ResimHatasi,
  resimToplami,
  RESIM_COK_BUYUK_MESAJI,
  RESIM_EN_COK_KARAKTER,
  RESIM_TOPLAM_EN_COK_KARAKTER,
  RESIM_TOPLAM_SINIR_MESAJI,
  yeniResimKutusu,
  type KodlanmisResim,
} from '../ortak/sablon-resim'
import { DUZEN_SURUMU, DUZEN_SURUMU_ANAHTARI } from '../ortak/sablon-surumu'
import { TasarimGecmisi } from './tasarim-gecmisi'

/** Kalem tablosunun seçim adı. */
export const TABLO = 'tablo'

/** Seçilebilir bant: elemanlı üç bant ya da kalem tablosu. */
export type EvrakSecimi = BantAd | typeof TABLO

/** Ok tuşunun itme adımı (mm); Shift ile büyük adım. */
export const KUCUK_ADIM = 0.5
export const BUYUK_ADIM = 2

/** Araç kutusunun sırası (resim ayrı düğmedir: dosya seçtirir). */
export const EVRAK_ARACLARI = ['alan', 'metin', 'kutu', 'cizgi'] as const
export type EvrakAraci = (typeof EVRAK_ARACLARI)[number]

/** Elemanlı bantlar, tuvaldeki sırasıyla. */
export const EVRAK_BANTLARI: readonly BantAd[] = BANT_ADLARI.map((b) => b.bant)

/** Sürükleme kipi: taşı ya da tutamaçla boyutlandır. */
export type SuruklemeKipi = 'tasi' | 'boyut'

/** Tasarımcının tanıdığı tuşlar. */
export type EvrakTusu = 'Z' | 'Y' | 'D' | 'Sil' | 'Esc' | 'Sol' | 'Sag' | 'Yukari' | 'Asagi'

/** Dikdörtgen (mm). */
export interface Kutu {
  x: number
  y: number
  w: number
  h: number
}

/** JS `Math.round(v * 2) / 2`: yarım YUKARI 0,5 mm ızgara. */
export function izgara(v: number): number {
  return Math.round(v * 2) / 2
}

/** Taşıma: 0,5 mm ızgaraya oturur; yatayda içerik, dikeyde bant dışına tutacak yer kalacak kadar taşabilir. */
export function tasi(bas: Kutu, icerik: number, bantYuk: number, dx: number, dy: number): { x: number; y: number } {
  return {
    x: Math.min(Math.max(izgara(bas.x + dx), -bas.w + 2), icerik - 2),
    y: Math.min(Math.max(izgara(bas.y + dy), -bas.h + 2), bantYuk - 1),
  }
}

/** Tutamaçla boyutlandırma (pusula yönü): genişlik en az 1 mm, yükseklik en az 0,2 mm (çizgi). */
export function boyutla(bas: Kutu, tutamac: string, dx: number, dy: number): Kutu {
  let { x, y, w, h } = bas
  if (tutamac.includes('e')) w = Math.max(1, izgara(bas.w + dx))
  if (tutamac.includes('s')) h = Math.max(0.2, izgara(bas.h + dy))
  if (tutamac.includes('w')) {
    const yeniX = Math.min(izgara(bas.x + dx), bas.x + bas.w - 1)
    w = bas.w + (bas.x - yeniX)
    x = yeniX
  }
  if (tutamac.includes('n')) {
    const yeniY = Math.min(izgara(bas.y + dy), bas.y + bas.h - 0.2)
    h = bas.h + (bas.y - yeniY)
    y = yeniY
  }
  return { x, y, w, h }
}

/** mm sayısının ekran yazımı (tr-TR, en çok iki ondalık). */
export function mmSayi(v: number): string {
  return v.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
}

/** Evrak tipinin görünen adı. */
export function evrakTipAdi(tip: EvrakTip): string {
  return EVRAK_TIPLERI.find((x) => x.tip === tip)?.ad ?? tip
}

/** Üst çubuktaki özet: "Fatura · A4 · içerik 190 mm". */
export function evrakOzeti(tip: EvrakTip, t: EvrakTasarim): string {
  return `${evrakTipAdi(tip)} · ${t.sayfaTipi} · içerik ${mmSayi(icerikGenisligi(t))} mm`
}

/** Kolon genişlikleri toplamı. */
export function kolonToplami(t: EvrakTasarim): number {
  return t.tablo.kolonlar.reduce((a, k) => a + k.genislikMm, 0)
}

/** "169 / 190 mm" (kolon başlığının yanındaki sayaç). */
export function kolonOzeti(t: EvrakTasarim): string {
  return `${mmSayi(kolonToplami(t))} / ${mmSayi(icerikGenisligi(t))} mm`
}

/** Kolon listesinin satırı: "Ürün / Açıklama · 61 mm"; başlık boşsa alanın adı (tahsilat makbuzunda başlık olduğu gibi). */
export function kolonSatiri(tip: EvrakTip, k: KolonTanimi, baslikOlduguGibi = false): string {
  const alan = kalemAlanlari(tip).find((a) => a.key === k.alan)?.ad ?? k.alan
  const baslik = baslikOlduguGibi || k.baslik.length > 0 ? k.baslik : alan
  return `${baslik} · ${mmSayi(k.genislikMm)} mm`
}

/**
 * Şablon seçicisinin satırı (Hızlı Satış `EvrakSablonu.Etiket`): eski HTML ekstre şablonu ve
 * varsayılan şablon adın yanında işaretlenir.
 */
export function evrakSablonEtiketi(k: { ad: string; varsayilan: boolean; eskiHtml?: string }): string {
  return (k.eskiHtml ? k.ad + ' · eski şablon (HTML)' : k.ad) + (k.varsayilan ? ' · varsayılan' : '')
}

/** Tuvaldeki örnek belge: türün örneği, "Sayfa X / Y" alanı tek sayfalık (Hızlı Satış `EvrakYuzeyi.Ornek`). */
export function evrakTuvalOrnegi(tip: EvrakTip): EvrakVerisi {
  const o = ornekEvrakVerisi(tip)
  return { ...o, alanlar: { ...o.alanlar, sayfa: 'Sayfa 1 / 1' } }
}

/** Sayfa Boyutu seçicisinin A4/A5 satırları (Hızlı Satış `EvrakOzellikNesneleri.Sayfalar`). */
export const EVRAK_SAYFA_SECENEKLERI: readonly { deger: 'A4' | 'A5'; metin: string }[] = [
  { deger: 'A4', metin: 'A4 (210×297 mm)' },
  { deger: 'A5', metin: 'A5 (148×210 mm)' },
]

/** Resim öğesinin sığdırma seçenekleri (Hızlı Satış `EtiketOzellikNesneleri.Sigdirmalar`). */
export const SIGDIR_SECENEKLERI: readonly { deger: 'oran' | 'uzat'; metin: string }[] = [
  { deger: 'oran', metin: 'Oranı koru' },
  { deger: 'uzat', metin: 'Kutuyu doldur' },
]

/** Önizleme penceresinin başlığı: "Fatura Önizleme". */
export function evrakOnizlemeBasligi(tip: EvrakTip): string {
  return evrakTipAdi(tip) + ' Önizleme'
}

/** Önizlemeden kaydedilen PDF'in önerilen adı: `evrak-sablonu-<tip>-<yyyyMMdd-HHmm>.pdf`. */
export function evrakPdfAdi(tip: EvrakTip, an: Date): string {
  const iki = (n: number) => String(n).padStart(2, '0')
  const damga = `${an.getFullYear()}${iki(an.getMonth() + 1)}${iki(an.getDate())}-${iki(an.getHours())}${iki(an.getMinutes())}`
  return `evrak-sablonu-${tip}-${damga}.pdf`
}

/** Araç kutusundan eklenen öğenin ön değerleri. */
export function yeniEvrakElemani(tur: EvrakAraci): EvrakElemani {
  const id = yeniEvrakElemanId()
  const koyu = '#0f172a'
  switch (tur) {
    case 'alan':
      return { id, tur: 'alan', alan: 'firmaAdi', onEk: '', sonEk: '', x: 2, y: 2, w: 45, h: 5, fontPt: 8, kalin: false, italik: false, hiza: 'sol', renk: koyu }
    case 'metin':
      return { id, tur: 'metin', metin: 'Metin', x: 2, y: 2, w: 30, h: 5, fontPt: 8, kalin: false, italik: false, hiza: 'sol', renk: koyu }
    case 'kutu':
      return { id, tur: 'kutu', x: 2, y: 2, w: 40, h: 15, kalinlikMm: 0.3, renk: '#94a3b8', dolgu: '', koseMm: 1 }
    case 'cizgi':
      return { id, tur: 'cizgi', x: 2, y: 2, w: 50, h: 0.4, renk: koyu }
  }
}

function kopyala<T>(o: T): T {
  return JSON.parse(JSON.stringify(o)) as T
}

/**
 * EVRAK TASARIMCISI DURUMU: evrak tipi, açık tasarım, seçili bant / öğe / kolon, geri al / yinele,
 * süren sürükleme. Her değişiklik `degisti`yi çağırır; pencere yalnız yeniden çizer.
 */
export class EvrakTasarimcisi {
  private _tip: EvrakTip
  private _tasarim: EvrakTasarim
  private readonly gecmis: TasarimGecmisi
  private _seciliBant: EvrakSecimi | null = null
  private _seciliId: string | null = null
  private _seciliKolonId: string | null = null
  // Sürükleme
  private surukleBant: BantAd | null = null
  private surukleId: string | null = null
  private surukleKipi: SuruklemeKipi = 'tasi'
  private tutamac = ''
  private surukleBas: Kutu = { x: 0, y: 0, w: 0, h: 0 }
  private surukleOncesi: string | null = null

  /** Herhangi bir değişiklikte (tasarım, seçim, geçmiş). */
  degisti: (() => void) | null = null
  /** Bir işlem gerekçeyle yapılmadı (ör. resim kopyası toplam sınırı aşıyor). */
  uyari: ((mesaj: string) => void) | null = null

  constructor(tip: EvrakTip = 'invoice', tasarim?: EvrakTasarim, saat?: () => number) {
    this._tip = tip
    this._tasarim = tasarim ?? varsayilanEvrakTasarim(tip)
    this.gecmis = new TasarimGecmisi(
      () => JSON.stringify(this._tasarim),
      (j) => {
        this._tasarim = JSON.parse(j) as EvrakTasarim
      },
      () => this.bildir(),
      saat,
    )
  }

  get tip(): EvrakTip {
    return this._tip
  }
  /** Açık tasarım. Geri al/yinele onu YENİ bir nesneyle değiştirir — referans saklanmaz. */
  get tasarim(): EvrakTasarim {
    return this._tasarim
  }
  get seciliBant(): EvrakSecimi | null {
    return this._seciliBant
  }
  get seciliId(): string | null {
    return this._seciliId
  }
  get seciliKolonId(): string | null {
    return this._seciliKolonId
  }
  get secili(): EvrakElemani | null {
    return this.eleman(this._seciliBant, this._seciliId)
  }
  get seciliKolon(): KolonTanimi | null {
    return this._seciliBant === TABLO ? this.kolon(this._seciliKolonId) : null
  }
  get geriAlinabilir(): boolean {
    return this.gecmis.geriAlinabilir
  }
  get yinelenebilir(): boolean {
    return this.gecmis.yinelenebilir
  }
  get gecmisSayisi(): number {
    return this.gecmis.sayi
  }
  get surukleniyor(): boolean {
    return this.surukleId !== null
  }
  get icerikGenisligi(): number {
    return icerikGenisligi(this._tasarim)
  }
  /** Kolon genişlikleri içerik alanını aşıyor mu (taşan kolonlar sayfada kesilir). */
  get kolonlarTasiyor(): boolean {
    return kolonToplami(this._tasarim) > this.icerikGenisligi
  }

  private bildir(): void {
    this.degisti?.()
  }

  /** Başka bir şablonu ya da tipi açar: seçim ve geçmiş sıfırlanır. */
  yukle(tip: EvrakTip, tasarim: EvrakTasarim): void {
    this._tip = tip
    this._tasarim = tasarim
    this._seciliBant = this._seciliId = this._seciliKolonId = null
    this.surukleId = null
    this.surukleOncesi = null
    this.gecmis.temizle()
    this.bildir()
  }

  /** Değişiklik uygular — önceki hâli geri al yığınına yazar (`gecmiseYaz` false: özellik ızgarası). */
  uygula(degisim: (t: EvrakTasarim) => void, gecmiseYaz = true): void {
    if (gecmiseYaz) this.gecmis.kaydet()
    degisim(this._tasarim)
    this.bildir()
  }

  /** Özellik ızgarasının düzenlemesi — art arda aynı alana yazım tek geri al adımıdır. */
  duzenlemeBaslat(anahtar: string | null = null): { bitir: () => void } {
    return this.gecmis.duzenlemeBaslat(anahtar)
  }

  /** Özellik ızgarasından tek yazım: birleşik düzenleme içinde uygular. */
  ozellikYaz(anahtar: string, degisim: (t: EvrakTasarim) => void): void {
    const d = this.duzenlemeBaslat(anahtar)
    this.uygula(degisim, false)
    d.bitir()
  }

  geriAl(): boolean {
    return this.gecmis.geriAl()
  }
  yinele(): boolean {
    return this.gecmis.yinele()
  }

  // ── Seçim ──

  /** Bandı seçer — öğe ve kolon seçimi kalkar. null = belge. */
  bantSec(bant: EvrakSecimi | null): void {
    if (this._seciliBant === bant && this._seciliId === null && this._seciliKolonId === null) return
    this._seciliBant = bant
    this._seciliId = null
    this._seciliKolonId = null
    this.bildir()
  }

  /** Banttaki öğeyi seçer (bant da seçilir). Tanınmayan öğe seçilmez. */
  elemanSec(bant: BantAd, id: string | null): boolean {
    if (id !== null && !this.eleman(bant, id)) return false
    this._seciliBant = bant
    this._seciliId = id
    this._seciliKolonId = null
    this.bildir()
    return true
  }

  /** Kalem tablosunun kolonunu seçer (tablo da seçilir); null = tablonun kendisi. */
  kolonSec(id: string | null): void {
    if (id !== null && !this.kolon(id)) return
    this._seciliBant = TABLO
    this._seciliId = null
    this._seciliKolonId = id
    this.bildir()
  }

  /** Öğe seçimini bırakır (Esc) — bant seçili kalır. */
  secimiBirak(): void {
    if (this._seciliId === null) return
    this._seciliId = null
    this.bildir()
  }

  eleman(bant: EvrakSecimi | null, id: string | null): EvrakElemani | null {
    if (id === null || bant === null || bant === TABLO) return null
    return this._tasarim.bantlar[bant].elemanlar.find((e) => e.id === id) ?? null
  }

  kolon(id: string | null): KolonTanimi | null {
    return id === null ? null : (this._tasarim.tablo.kolonlar.find((k) => k.id === id) ?? null)
  }

  private hedefBant(): BantAd {
    return this._seciliBant !== null && this._seciliBant !== TABLO ? this._seciliBant : 'baslik'
  }

  // ── Öğe işlemleri ──

  /** Araç kutusundan öğe ekler: seçili elemanlı banda, yoksa Belge Başlığı'na; eklenen seçilir. */
  elemanEkle(tur: EvrakAraci): EvrakElemani {
    const bant = this.hedefBant()
    const e = yeniEvrakElemani(tur)
    this.uygula((t) => t.bantlar[bant].elemanlar.push(e))
    this.elemanSec(bant, e.id)
    return e
  }

  /**
   * Hazırlanmış resmi ekler: seçili elemanlı banda, yoksa Belge Başlığı'na; 40 mm genişlik, resmin
   * oranıyla, banda sığacak biçimde, `sigdir: oran`. Sınır aşılırsa `ResimHatasi`.
   */
  resimEkle(resim: KodlanmisResim): EvrakResimElemani {
    if (resim.veri.length > RESIM_EN_COK_KARAKTER) throw new ResimHatasi(RESIM_COK_BUYUK_MESAJI)
    if (resimToplami(tumEvrakElemanlari(this._tasarim)) + resim.veri.length > RESIM_TOPLAM_EN_COK_KARAKTER)
      throw new ResimHatasi(RESIM_TOPLAM_SINIR_MESAJI)
    const bant = this.hedefBant()
    const k = yeniResimKutusu(resim.genislikPx, resim.yukseklikPx, this.icerikGenisligi, this._tasarim.bantlar[bant].yukMm)
    const e: EvrakResimElemani = { id: yeniEvrakElemanId(), tur: 'resim', ...k, veri: resim.veri, sigdir: 'oran' }
    this.uygula((t) => t.bantlar[bant].elemanlar.push(e))
    this.elemanSec(bant, e.id)
    return e
  }

  /** Resim öğesinin resmini değiştirir: kutu ve `sigdir` kalır. Öğe resim değilse false. */
  resmiDegistir(bant: BantAd, id: string, resim: KodlanmisResim): boolean {
    const e = this.eleman(bant, id)
    if (!e || e.tur !== 'resim') return false
    if (resim.veri.length > RESIM_EN_COK_KARAKTER) throw new ResimHatasi(RESIM_COK_BUYUK_MESAJI)
    const diger = resimToplami(tumEvrakElemanlari(this._tasarim).filter((x) => x !== e))
    if (diger + resim.veri.length > RESIM_TOPLAM_EN_COK_KARAKTER) throw new ResimHatasi(RESIM_TOPLAM_SINIR_MESAJI)
    this.uygula(() => {
      e.veri = resim.veri
    })
    return true
  }

  /** Şablonun öteki resimlerinin toplam uzunluğu (seçili resim öğesi hariç). */
  digerResimToplami(haric: EvrakElemani | null = null): number {
    return resimToplami(tumEvrakElemanlari(this._tasarim).filter((x) => x !== haric))
  }

  /** Öğeyi siler (Delete) ve seçimi kaldırır. */
  elemanSil(bant: BantAd, id: string): boolean {
    if (!this.eleman(bant, id)) return false
    this._seciliId = null
    this.uygula((t) => {
      t.bantlar[bant].elemanlar = t.bantlar[bant].elemanlar.filter((x) => x.id !== id)
    })
    return true
  }

  /** Öğeyi çoğaltır (Ctrl+D): 2 mm sağa-aşağı, yeni kimlikle; kopya seçilir. */
  elemanKopyala(bant: BantAd, id: string): EvrakElemani | null {
    const e = this.eleman(bant, id)
    if (!e) return null
    if (e.tur === 'resim' && resimToplami(tumEvrakElemanlari(this._tasarim)) + e.veri.length > RESIM_TOPLAM_EN_COK_KARAKTER) {
      this.uyari?.(RESIM_TOPLAM_SINIR_MESAJI)
      return null
    }
    const k = { ...kopyala(e), id: yeniEvrakElemanId(), x: e.x + 2, y: e.y + 2 }
    this.uygula((t) => t.bantlar[bant].elemanlar.push(k))
    this.elemanSec(bant, k.id)
    return k
  }

  /** Seçili öğeyi iter (ok tuşları). Seçim yoksa false. */
  it(dx: number, dy: number): boolean {
    const e = this.secili
    if (!e) return false
    this.uygula(() => {
      e.x += dx
      e.y += dy
    })
    return true
  }

  // ── Sürükleme ──

  /** Sürükleme başlar: öğe ve bandı seçilir. Geçmişe yazılacak hâl ilk GERÇEK harekette yazılır. */
  surukleBasla(bant: BantAd, id: string, kip: SuruklemeKipi, tutamac = ''): boolean {
    const e = this.eleman(bant, id)
    if (!e) return false
    this.surukleBant = bant
    this.surukleId = id
    this.surukleKipi = kip
    this.tutamac = tutamac
    this.surukleBas = { x: e.x, y: e.y, w: e.w, h: e.h }
    this.surukleOncesi = JSON.stringify(this._tasarim)
    this.gecmis.birlesimiKes()
    this._seciliBant = bant
    this._seciliId = id
    this._seciliKolonId = null
    this.bildir()
    return true
  }

  /** Sürükleme sürer: başlangıçtan bu yana toplam kayma (mm). */
  surukleHareket(dx: number, dy: number): void {
    const e = this.eleman(this.surukleBant, this.surukleId)
    if (!e || this.surukleBant === null) return
    let yeni: Kutu
    if (this.surukleKipi === 'tasi') {
      const p = tasi(this.surukleBas, this.icerikGenisligi, this._tasarim.bantlar[this.surukleBant].yukMm, dx, dy)
      yeni = { ...this.surukleBas, x: p.x, y: p.y }
    } else {
      yeni = boyutla(this.surukleBas, this.tutamac, dx, dy)
    }
    if (this.surukleOncesi !== null && (yeni.x !== e.x || yeni.y !== e.y || yeni.w !== e.w || yeni.h !== e.h)) {
      this.gecmis.ekle(this.surukleOncesi)
      this.surukleOncesi = null
    }
    e.x = yeni.x
    e.y = yeni.y
    e.w = yeni.w
    e.h = yeni.h
    this.bildir()
  }

  surukleBitir(): void {
    if (this.surukleId === null) return
    this.surukleId = null
    this.surukleBant = null
    this.surukleOncesi = null
    this.bildir()
  }

  // ── Klavye ──

  /**
   * Ctrl+Z geri al, Ctrl+Y yinele; seçili öğede Ctrl+D çoğalt, Delete/Backspace sil, Esc seçimi bırak,
   * oklar 0,5 mm (Shift 2 mm) it. İşlenen tuş için true (öğe seçili değilken Esc işlenmez).
   */
  tus(tus: EvrakTusu, ctrl: boolean, shift: boolean): boolean {
    if (ctrl && tus === 'Z') {
      this.geriAl()
      return true
    }
    if (ctrl && tus === 'Y') {
      this.yinele()
      return true
    }
    const id = this._seciliId
    const bant = this._seciliBant
    if (id === null || bant === null || bant === TABLO) return false
    if (ctrl && tus === 'D') {
      this.elemanKopyala(bant, id)
      return true
    }
    if (ctrl) return false
    const adim = shift ? BUYUK_ADIM : KUCUK_ADIM
    switch (tus) {
      case 'Sil':
        this.elemanSil(bant, id)
        return true
      case 'Esc':
        this.secimiBirak()
        return true
      case 'Sol':
        return this.it(-adim, 0)
      case 'Sag':
        return this.it(adim, 0)
      case 'Yukari':
        return this.it(0, -adim)
      case 'Asagi':
        return this.it(0, adim)
      default:
        return false
    }
  }

  // ── Kolonlar ──

  /** Kolon ekler ("Yeni Kolon", 20 mm, sola yaslı; ekstrede alan Açıklama) ve seçer. */
  kolonEkle(): KolonTanimi {
    const k: KolonTanimi = { id: yeniEvrakElemanId(), alan: this._tip === 'partner_statement' ? 'aciklama' : 'ad', baslik: 'Yeni Kolon', genislikMm: 20, hiza: 'sol' }
    this.uygula((t) => t.tablo.kolonlar.push(k))
    this.kolonSec(k.id)
    return k
  }

  /** Kolonu siler; seçiliyse seçim tabloya döner. */
  kolonSil(id: string): boolean {
    if (!this.kolon(id)) return false
    if (this._seciliKolonId === id) this._seciliKolonId = null
    this.uygula((t) => {
      t.tablo.kolonlar = t.tablo.kolonlar.filter((k) => k.id !== id)
    })
    return true
  }

  /** Kolonu bir sola (-1) ya da sağa (+1) taşır; uçta ise false. */
  kolonTasi(id: string, yon: number): boolean {
    const liste = this._tasarim.tablo.kolonlar
    const i = liste.findIndex((k) => k.id === id)
    const hedef = i + yon
    if (i < 0 || hedef < 0 || hedef >= liste.length) return false
    this.uygula((t) => {
      const l = t.tablo.kolonlar
      ;[l[i], l[hedef]] = [l[hedef], l[i]]
    })
    return true
  }
}

/** Kayıt girdisi hatası: ad boş (pencere "Şablon adı zorunludur." der). */
export class SablonAdiGerekliHatasi extends Error {
  constructor() {
    super('Şablon adı zorunludur.')
    this.name = 'SablonAdiGerekliHatasi'
  }
}

/** Kayda giden A4/A5 düzeni: bu sürümün düzen damgasıyla (`layout_version: 3`). */
export function evrakDuzenJson(t: EvrakTasarim): string {
  return JSON.stringify({ ...t, [DUZEN_SURUMU_ANAHTARI]: DUZEN_SURUMU })
}

/**
 * EVRAK ŞABLONU KAYDI — ad zorunlu (`SablonAdiGerekliHatasi`), "varsayılan" bayrağı mevcut şablondan
 * (yoksa bu türün ilk şablonuysa açık), tasarım düzen damgalı JSON. Resimleri toplam sınırı aşan
 * şablon yazılmaz (`ResimHatasi`).
 */
export function evrakKayitGirdisi(
  ad: string | null | undefined,
  tasarim: EvrakTasarim,
  mevcut: { varsayilan: boolean } | null | undefined,
  sablonSayisi: number,
): { ad: string; varsayilan: boolean; tasarim: string } {
  const temiz = (ad ?? '').trim()
  if (!temiz) throw new SablonAdiGerekliHatasi()
  if (resimToplami(tumEvrakElemanlari(tasarim)) > RESIM_TOPLAM_EN_COK_KARAKTER) throw new ResimHatasi(RESIM_TOPLAM_SINIR_MESAJI)
  return { ad: temiz, varsayilan: mevcut ? mevcut.varsayilan : sablonSayisi === 0, tasarim: evrakDuzenJson(tasarim) }
}

/** Rulo şablonunun kayıt girdisi: ad zorunlu, düzen `duzen()`den (geçersizde onun hatası). */
export function ruloKayitGirdisi(
  ad: string | null | undefined,
  duzen: () => string,
  mevcut: { varsayilan: boolean } | null | undefined,
  sablonSayisi: number,
): { ad: string; varsayilan: boolean; tasarim: string } {
  const temiz = (ad ?? '').trim()
  if (!temiz) throw new SablonAdiGerekliHatasi()
  return { ad: temiz, varsayilan: mevcut ? mevcut.varsayilan : sablonSayisi === 0, tasarim: duzen() }
}
