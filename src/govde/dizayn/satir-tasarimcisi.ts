// SATIR TASARIMCISI — fiş şablonunun ve rulo belgenin (makbuz/evrak, fiş satır modeli) düzenleme
// durumu (Hızlı Satış `FisTasarimcisi`). Pencere yalnız çizer ve olayı buraya iletir; satır ekleme,
// silme, kopyalama, sıralama, özellik yazımı, kolon işlemleri ve değişken ekleme burada, başsız
// test edilir. Kayıt biçimi `FisSablon`dur (yeni alan üretilmez); rulo belgede bilinmeyen kök
// alanları korunur. Kolon genişliği kuralını bozan değişiklik REDDEDİLİR (`sonRet`, `reddedildi`).
import {
  degisken,
  fisCiz,
  fisSablonHatalari,
  fisBantAdi,
  sutunSayisi,
  yalnizRuloTipi,
  type EkAlanlar,
  type FisBant,
  type FisBantTuru,
  type FisCiktisi,
  type FisKolon,
  type FisSablon,
  type FisSatir,
  type FisSatirTipi,
} from '../fis/cizim/fis-sablon'
import {
  ruloBelgeCiz,
  ruloBilinmeyenler,
  ruloKagitMm,
  ruloPalet,
  RULO_DUZEN_SURUMU,
  yeniRuloKarekodSatiri,
  yeniRuloResimSatiri,
  type RuloBelgeSablonu,
  type RuloBelgeTuru,
  type RuloBelgeVerisi,
} from '../fis/cizim/rulo-belge'
import { fisOrnekVerisi, fisPaleti, type FisTasarimTuru } from './fis-yer-tutuculari'
import { ruloOrnekVerisi } from './rulo-ornek'

export const FIS_BANTLARI: readonly FisBantTuru[] = ['ust', 'kalemler', 'alt']

export interface SatirSecimi {
  bant: FisBantTuru
  satir: number
}

/** Paletteki değişken: köşeli parantezsiz belirteç ve Türkçe adı. */
export interface PaletOgesi {
  belirtec: string
  etiket: string
}

/** Metin satırının iki alanı: değişken odaktaki alana eklenir. */
export type FisAlan = 'Sol' | 'Sag'

/** Satış fişi araç kutusunun satır tipleri. */
export const FIS_ARAC_TIPLERI: readonly FisSatirTipi[] = ['Metin', 'Kolonlar', 'Ayrac', 'Bosluk', 'Barkod', 'VergiKirilimi']
/** Rulo belge araç kutusu: satış fişininkiler + Resim, Karekod, Ödeme dökümü. */
export const RULO_ARAC_TIPLERI: readonly FisSatirTipi[] = [...FIS_ARAC_TIPLERI, 'Resim', 'Karekod', 'OdemeDokumu']

const BOS_CIKTI = (kagit: 58 | 80, rulo: boolean): FisCiktisi => ({ kagitMm: kagit, sutun: sutunSayisi(kagit), ruloBelge: rulo, satirlar: [] })

export type SatirTasarimciTuru = { fis: FisTasarimTuru } | { rulo: RuloBelgeTuru }

export class SatirTasarimcisi {
  readonly tur: FisTasarimTuru
  readonly ruloTuru: RuloBelgeTuru | null
  readonly ornek = fisOrnekVerisi()
  readonly ruloOrnek: RuloBelgeVerisi | null
  private _sablon: FisSablon | null = null
  private _ruloEk: EkAlanlar | undefined
  private _secim: SatirSecimi | null = null
  private _seciliKolon: number | null = null
  private _sonRet: string | null = null
  /** Şablon ya da seçim değişti. */
  degisti: (() => void) | null = null
  /** Bir değişiklik reddedildi (gerekçe kullanıcıya gösterilir). */
  reddedildi: ((gerekce: string) => void) | null = null

  constructor(t: SatirTasarimciTuru = { fis: 'satis' }) {
    if ('rulo' in t) {
      this.tur = 'satis'
      this.ruloTuru = t.rulo
      this.ruloOrnek = ruloOrnekVerisi(t.rulo)
    } else {
      this.tur = t.fis
      this.ruloTuru = null
      this.ruloOrnek = null
    }
  }

  get ruloMu(): boolean {
    return this.ruloTuru !== null
  }
  get sablon(): FisSablon | null {
    return this._sablon
  }
  get secim(): SatirSecimi | null {
    return this._secim
  }
  get seciliKolon(): number | null {
    return this._seciliKolon
  }
  get sonRet(): string | null {
    return this._sonRet
  }
  /** Kâğıdın sütun sayısı: 58 mm → 32, 80 mm → 48. */
  get sutun(): number {
    return sutunSayisi(this._sablon?.genislikMm ?? 80)
  }
  get araclar(): readonly FisSatirTipi[] {
    return this.ruloMu ? RULO_ARAC_TIPLERI : FIS_ARAC_TIPLERI
  }

  private bildir(): void {
    this.degisti?.()
  }

  private reddet(gerekce: string): false {
    this._sonRet = gerekce
    this.reddedildi?.(gerekce)
    return false
  }

  /** Açık şablonun rulo düzeni (bilinmeyen kök alanlarıyla); rulo tasarımcısı değilse ya da şablon yoksa null. */
  ruloSablonu(): RuloBelgeSablonu | null {
    if (!this.ruloMu || !this._sablon) return null
    const s: RuloBelgeSablonu = {
      layout_version: RULO_DUZEN_SURUMU,
      sayfaTipi: this._sablon.genislikMm === 58 ? 'rulo58' : 'rulo80',
      header: this._sablon.header,
      content: this._sablon.content,
      footer: this._sablon.footer,
    }
    if (this._ruloEk) s.ek = this._ruloEk
    return s
  }

  /** Şablonu açar (kâğıt 58 değilse 80); seçim bırakılır. */
  yukle(sablon: FisSablon | null): void {
    this._sablon = sablon ? { ...sablon, genislikMm: sablon.genislikMm === 58 ? 58 : 80 } : null
    if (!this.ruloMu) this._ruloEk = undefined
    this._secim = null
    this._seciliKolon = null
    this.bildir()
  }

  /** Rulo şablonunu açar; bilinmeyen kök alanları kayıtta geri yazılmak üzere tutulur. */
  ruloYukle(s: RuloBelgeSablonu): void {
    if (!this.ruloMu) throw new Error('Rulo şablonu yalnız rulo belge tasarımcısında açılır.')
    this._ruloEk = s.ek
    this.yukle({ genislikMm: ruloKagitMm(s.sayfaTipi), header: s.header, content: s.content, footer: s.footer })
  }

  /** Canlı önizleme: baskıyla AYNI çizici, örnek veriyle. Rulo belgede geçersiz şablon boş çıktı verir. */
  onizleme(): FisCiktisi {
    if (!this.ruloMu) return this._sablon ? fisCiz(this._sablon, this.ornek) : BOS_CIKTI(80, false)
    const r = this.ruloSablonu()
    if (!r) return BOS_CIKTI(80, true)
    try {
      return ruloBelgeCiz(r, this.ruloOrnek!)
    } catch {
      return BOS_CIKTI(r.sayfaTipi === 'rulo58' ? 58 : 80, true)
    }
  }

  /** Şablonun doğrulama hataları (kayıt ve baskı bunlarla reddedilir). */
  hatalar(): string[] {
    const s = this._sablon
    return s ? fisSablonHatalari(s.header, s.content, s.footer, this.sutun, this.ruloMu) : []
  }

  satirlar(bant: FisBantTuru): readonly FisSatir[] {
    const s = this._sablon
    if (!s) return []
    return (bant === 'kalemler' ? s.content : bant === 'alt' ? s.footer : s.header).satirlar
  }

  private sozluk(bant: FisBantTuru): Record<string, string> {
    if (this.ruloOrnek) {
      // Rulo sözlüğü çizicinin kendisindedir; yalnız kırpılma uyarısı için belge + ilk satır değerleri.
      return {}
    }
    const d: Record<string, string> = { ...this.ornek.fis }
    if (bant === 'kalemler' && this.ornek.urunler.length > 0) Object.assign(d, this.ornek.urunler[0])
    return d
  }

  /** Tanınmayan belirteçler ("Üst bilgi 2. satır: [BELIRTEC]"); baskıda olduğu gibi basılırlar. */
  bilinmeyenler(): string[] {
    if (!this._sablon) return []
    const r = this.ruloSablonu()
    if (r) return ruloBilinmeyenler(r, this.ruloTuru!)
    const sonuc: string[] = []
    for (const bant of FIS_BANTLARI) {
      const bilinen = new Set(Object.keys(this.ornek.fis).map((k) => k.toUpperCase()))
      if (bant === 'kalemler') for (const u of this.ornek.urunler) for (const k of Object.keys(u)) bilinen.add(k.toUpperCase())
      this.satirlar(bant).forEach((x, i) => {
        const metin = [x.sol, x.sag, ...(x.kolonlar ?? []).map((k) => k?.metin ?? '')].join(' ')
        for (const m of metin.matchAll(/\[([A-Za-z0-9_]+)\]/g)) if (!bilinen.has(m[1].toUpperCase())) sonuc.push(`${fisBantAdi(bant)} ${i + 1}. satır: ${m[0]}`)
      })
    }
    return sonuc
  }

  /** Sağ alanı dolu metin satırında örnek veriyle gerçekten kırpılan sol alanlar ("Satırlar 1. satır"). */
  kirpilanlar(): string[] {
    if (!this._sablon || this.ruloMu) return []
    const sonuc: string[] = []
    for (const bant of FIS_BANTLARI) {
      const sozluk = this.sozluk(bant)
      this.satirlar(bant).forEach((x, i) => {
        if (x.tip !== 'Metin' || x.sag.length === 0) return
        const g = x.buyuk ? Math.max(1, Math.floor(this.sutun / 2)) : this.sutun
        const sol = degisken(x.sol, sozluk)
        const sag = degisken(x.sag, sozluk)
        if (sag.length > 0 && sol.length > Math.max(0, g - sag.length - 1)) sonuc.push(`${fisBantAdi(bant)} ${i + 1}. satır`)
      })
    }
    return sonuc
  }

  /** Satırın kolon genişliği sınırı: satır sütunu, büyük satırda yarısı. */
  kolonSiniri(s: FisSatir): number {
    return s.buyuk ? Math.max(1, Math.floor(this.sutun / 2)) : this.sutun
  }

  static kolonToplami(s: FisSatir): number {
    return (s.kolonlar ?? []).reduce((t, k) => t + Math.max(0, k?.genislik ?? 0), 0)
  }

  get seciliSatir(): FisSatir | null {
    const s = this._secim
    if (!this._sablon || !s) return null
    return this.satirlar(s.bant)[s.satir] ?? null
  }

  /** Seçili satırın paleti; rulo belgede belge türünün paleti. */
  palet(): PaletOgesi[] {
    const kalem = this._secim?.bant === 'kalemler'
    if (this.ruloTuru) return ruloPalet(kalem, this.ruloTuru).map((p) => ({ belirtec: p.belirtec, etiket: p.ad }))
    return fisPaleti(kalem, this.tur)
  }

  sec(bant: FisBantTuru, satir: number): void {
    const liste = this.satirlar(bant)
    if (satir < 0 || satir >= liste.length) return
    const ayni = this._secim?.bant === bant && this._secim.satir === satir
    this._secim = { bant, satir }
    if (!ayni) this._seciliKolon = liste[satir].tip === 'Kolonlar' ? 0 : null
    this.bildir()
  }

  secimiBirak(): void {
    if (!this._secim) return
    this._secim = null
    this._seciliKolon = null
    this.bildir()
  }

  /** Kâğıt genişliği: 58 ya da 80 mm (başka değer 80'e iner). */
  genislikAyarla(mm: number): void {
    if (!this._sablon) return
    this._sablon = { ...this._sablon, genislikMm: mm === 58 ? 58 : 80 }
    this.bildir()
  }

  private yeniSatir(tip: FisSatirTipi): FisSatir {
    const bos: FisSatir = { tip, sol: '', sag: '', hizalama: 'Sol', kalin: false, buyuk: false }
    switch (tip) {
      case 'Kolonlar': {
        const yarim = Math.floor(this.sutun / 2)
        return { ...bos, kolonlar: [{ metin: '', genislik: yarim, hizalama: 'Sol' }, { metin: '', genislik: this.sutun - yarim, hizalama: 'Sag' }] }
      }
      case 'Resim':
        return yeniRuloResimSatiri(this.sutun)
      case 'Karekod':
        return yeniRuloKarekodSatiri()
      default:
        return bos
    }
  }

  /** Yeni satırı bandın sonuna ekler ve seçer; rulo belgede rulo tiplerinin içerik bandı kuralı. */
  satirEkle(bant: FisBantTuru, tip: FisSatirTipi): boolean {
    if (!this._sablon) return false
    if (tip === 'VergiKirilimi' && bant === 'kalemler' && this.ruloMu) return this.reddet('Vergi kırılımı yalnız üst ya da alt bilgide basılır.')
    if (yalnizRuloTipi(tip) && !this.ruloMu) return this.reddet('Bu satır tipi yalnız rulo belgede kullanılır.')
    if (yalnizRuloTipi(tip) && bant === 'kalemler')
      return this.reddet(
        tip === 'Resim' ? 'Resim yalnız üst ya da alt bilgide basılır.' : tip === 'Karekod' ? 'Karekod yalnız üst ya da alt bilgide basılır.' : 'Ödeme dökümü yalnız üst ya da alt bilgide basılır.',
      )
    const liste = [...this.satirlar(bant), this.yeniSatir(tip)]
    this.bantYaz(bant, liste)
    this._secim = { bant, satir: liste.length - 1 }
    this._seciliKolon = tip === 'Kolonlar' ? 0 : null
    this.bildir()
    return true
  }

  /** Araç kutusundan ekleme: seçili bandın sonuna, seçim yoksa Üst Bilgi'ye. */
  aracEkle(tip: FisSatirTipi): boolean {
    return this.satirEkle(this._secim?.bant ?? 'ust', tip)
  }

  private kolonIhlali(eski: FisSatir, yeni: FisSatir): string | null {
    if (yeni.tip !== 'Kolonlar' || !yeni.kolonlar) return null
    if (yeni.kolonlar.length === 0) return 'Kolonlar satırında en az bir kolon olmalı.'
    if (yeni.kolonlar.some((k) => (k?.genislik ?? 0) < 1)) return 'Kolonun genişliği en az 1 sütun olmalı.'
    const toplam = SatirTasarimcisi.kolonToplami(yeni)
    const sinir = this.kolonSiniri(yeni)
    if (toplam <= sinir) return null
    // Önceden aşmış satırda aşımı BÜYÜTMEYEN değişiklik serbesttir — düzeltmenin yolu.
    const eskiAsti = eski.tip === 'Kolonlar' && SatirTasarimcisi.kolonToplami(eski) > this.kolonSiniri(eski)
    if (eskiAsti && toplam <= SatirTasarimcisi.kolonToplami(eski) && sinir >= this.kolonSiniri(eski)) return null
    return `Kolon genişlikleri toplamı ${toplam} sütun; bu satır en çok ${sinir} sütun alır${yeni.buyuk ? ' (büyük satır yarı sütundur)' : ''}.`
  }

  kolonSec(i: number): void {
    const s = this.seciliSatir
    if (s?.tip !== 'Kolonlar' || !s.kolonlar || i < 0 || i >= s.kolonlar.length) return
    this._seciliKolon = i
    this.bildir()
  }

  /** Seçili Kolonlar satırına kalan sütunların tamamı kadar (en çok 12) kolon ekler. */
  kolonEkle(): boolean {
    const s = this.seciliSatir
    if (s?.tip !== 'Kolonlar') return false
    const kalan = this.kolonSiniri(s) - SatirTasarimcisi.kolonToplami(s)
    if (kalan < 1) return this.reddet('Satırda boş sütun kalmadı; önce bir kolonu daraltın.')
    const liste: (FisKolon | null)[] = [...(s.kolonlar ?? []), { metin: '', genislik: Math.min(kalan, 12), hizalama: 'Sol' }]
    if (!this.satirGuncelle((x) => ({ ...x, kolonlar: liste }))) return false
    this._seciliKolon = liste.length - 1
    this.bildir()
    return true
  }

  /** Kolonu siler; son kolon silinmez. */
  kolonSil(i: number): boolean {
    const s = this.seciliSatir
    const k = s?.tip === 'Kolonlar' ? s.kolonlar : undefined
    if (!k || i < 0 || i >= k.length) return false
    if (k.length === 1) return this.reddet('Kolonlar satırında en az bir kolon olmalı.')
    const liste = k.filter((_, j) => j !== i)
    if (!this.satirGuncelle((x) => ({ ...x, kolonlar: liste }))) return false
    this._seciliKolon = Math.min(i, liste.length - 1)
    this.bildir()
    return true
  }

  /** Kolonu sola (−1) ya da sağa (+1) taşır. */
  kolonTasi(i: number, yon: number): boolean {
    const s = this.seciliSatir
    const k = s?.tip === 'Kolonlar' ? s.kolonlar : undefined
    if (!k) return false
    const hedef = i + Math.sign(yon)
    if (i < 0 || i >= k.length || hedef < 0 || hedef >= k.length) return false
    const liste = [...k]
    ;[liste[i], liste[hedef]] = [liste[hedef], liste[i]]
    if (!this.satirGuncelle((x) => ({ ...x, kolonlar: liste }))) return false
    this._seciliKolon = hedef
    this.bildir()
    return true
  }

  /** Kolonun metnini/genişliğini/hizasını değiştirir; toplam genişlik aşımı reddedilir. */
  kolonGuncelle(i: number, degisim: (k: FisKolon) => FisKolon): boolean {
    const s = this.seciliSatir
    const k = s?.tip === 'Kolonlar' ? s.kolonlar : undefined
    if (!k || i < 0 || i >= k.length) return false
    const liste = [...k]
    liste[i] = degisim(liste[i] ?? { metin: '', genislik: 1, hizalama: 'Sol' })
    return this.satirGuncelle((x) => ({ ...x, kolonlar: liste }))
  }

  satirSil(bant: FisBantTuru, i: number): void {
    const liste = [...this.satirlar(bant)]
    if (i < 0 || i >= liste.length) return
    liste.splice(i, 1)
    this.bantYaz(bant, liste)
    this._secim = null
    this._seciliKolon = null
    this.bildir()
  }

  /** Satırı hemen altına çoğaltır ve kopyayı seçer. */
  satirKopyala(bant: FisBantTuru, i: number): void {
    const liste = [...this.satirlar(bant)]
    if (i < 0 || i >= liste.length) return
    liste.splice(i + 1, 0, structuredClone(liste[i]))
    this.bantYaz(bant, liste)
    this._secim = { bant, satir: i + 1 }
    this.bildir()
  }

  /** Satırı bir yukarı (−1) ya da aşağı (+1) taşır ve seçer; sınırda iş yapmaz. */
  satirTasi(bant: FisBantTuru, i: number, yon: number): void {
    const liste = [...this.satirlar(bant)]
    const hedef = i + Math.sign(yon)
    if (i < 0 || i >= liste.length || hedef < 0 || hedef >= liste.length) return
    ;[liste[i], liste[hedef]] = [liste[hedef], liste[i]]
    this.bantYaz(bant, liste)
    this._secim = { bant, satir: hedef }
    this.bildir()
  }

  /** Seçili satırı değiştirir; kolon genişliği kuralını bozan değişiklik reddedilir. */
  satirGuncelle(degisim: (s: FisSatir) => FisSatir): boolean {
    const sec = this._secim
    const eski = this.seciliSatir
    if (!sec || !eski) return false
    const yeni = degisim(eski)
    const ihlal = this.kolonIhlali(eski, yeni)
    if (ihlal) return this.reddet(ihlal)
    const liste = [...this.satirlar(sec.bant)]
    liste[sec.satir] = yeni
    this.bantYaz(sec.bant, liste)
    this.bildir()
    return true
  }

  /** Paletteki değişkeni seçili satırın odaktaki alanına (Kolonlar satırında seçili kolona) ekler. */
  yerTutucuEkle(belirtec: string, alan: FisAlan): boolean {
    if (!this._secim) return false
    const ek = '[' + belirtec + ']'
    const s = this.seciliSatir
    if (s?.tip === 'Kolonlar' && (s.kolonlar?.length ?? 0) > 0) {
      const i = Math.min(Math.max(this._seciliKolon ?? 0, 0), s.kolonlar!.length - 1)
      return this.kolonGuncelle(i, (c) => ({ ...c, metin: c.metin + ek }))
    }
    return this.satirGuncelle((x) => (alan === 'Sag' ? { ...x, sag: x.sag + ek } : { ...x, sol: x.sol + ek }))
  }

  /** Seçili Resim satırına hazırlanmış resmi koyar (toplam sınırı çağıran denetler). */
  resimAyarla(veri: string): boolean {
    if (this.seciliSatir?.tip !== 'Resim') return false
    return this.satirGuncelle((x) => ({ ...x, resim: veri }))
  }

  /** Seçili Resim satırının resmini kaldırır (satır logo yuvası olarak kalır, basılmaz). */
  resimKaldir(): boolean {
    return this.seciliSatir?.tip === 'Resim' && this.satirGuncelle((x) => ({ ...x, resim: '' }))
  }

  /** Şablondaki öteki Resim satırlarının verileri (toplam resim sınırı denetimi için). */
  digerResimler(): string[] {
    const sec = this._secim
    const sonuc: string[] = []
    for (const b of FIS_BANTLARI)
      this.satirlar(b).forEach((x, i) => {
        if (x.tip === 'Resim' && x.resim && !(sec && sec.bant === b && sec.satir === i)) sonuc.push(x.resim)
      })
    return sonuc
  }

  private bantYaz(bant: FisBantTuru, liste: FisSatir[]): void {
    const s = this._sablon!
    const eski = bant === 'kalemler' ? s.content : bant === 'alt' ? s.footer : s.header
    const yeni: FisBant = eski.ek ? { satirlar: liste, ek: eski.ek } : { satirlar: liste }
    this._sablon = bant === 'kalemler' ? { ...s, content: yeni } : bant === 'alt' ? { ...s, footer: yeni } : { ...s, header: yeni }
  }
}

/** Banttaki satırın kısa etiketi. */
export function satirEtiketi(s: FisSatir): string {
  const sol = s.sol.length > 0 ? s.sol : '—'
  switch (s.tip) {
    case 'Ayrac':
      return '───────────'
    case 'Bosluk':
      return '(boş satır)'
    case 'Barkod':
      return '▮▯▮ ' + sol
    case 'VergiKirilimi':
      return '(vergi kırılımı)'
    case 'OdemeDokumu':
      return '(ödeme dökümü)'
    case 'Resim':
      return s.resim ? `(resim · ${s.genislikMm}×${s.yukseklikMm} mm)` : `(logo yuvası · ${s.genislikMm}×${s.yukseklikMm} mm)`
    case 'Karekod':
      return `▦ ${sol} · ${s.boyutMm} mm`
    case 'Kolonlar':
      return (s.kolonlar ?? []).map((k) => (k?.metin ? k.metin : '—')).join('  │  ')
    default:
      return s.sag.length > 0 ? `${sol}  ⟩  ${s.sag}` : sol
  }
}

/** Satırın sol kenar işareti (─ ␣ ▮ % ₺ ▣ ▦ ▥ ya da sıra no). */
export function satirIsareti(s: FisSatir, sira: number): string {
  switch (s.tip) {
    case 'Ayrac':
      return '─'
    case 'Bosluk':
      return '␣'
    case 'Barkod':
      return '▮'
    case 'VergiKirilimi':
      return '%'
    case 'OdemeDokumu':
      return '₺'
    case 'Resim':
      return '▣'
    case 'Karekod':
      return '▦'
    case 'Kolonlar':
      return '▥'
    default:
      return String(sira + 1)
  }
}
