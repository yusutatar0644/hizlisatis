import fontkit from '@pdf-lib/fontkit'
import {
  clip,
  degrees,
  endPath,
  PDFDocument,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
  type RGB,
} from 'pdf-lib'

import type {
  EvrakBarkodElemani,
  EvrakElemani,
  EvrakKutuElemani,
  EvrakResimElemani,
} from '@/govde/evrak/tasarim'
import { resimVerisiGecerliMi, sigdirCoz } from '@/govde/ortak/sablon-resim'
import { CODE128_CUBUK_YUK, CODE128_YAZI_BOYU, code128Cizimi, karekodCizimi, sigdir } from './barkod'
import { glifleriHizala, yaziOlculeri, type YaziOlculeri, type YaziTipiBaytlari } from './yazi-tipi'
import {
  evrakYerlesimi,
  hizaliX,
  kolonKonumlari,
  metniSar,
  ogeMetni,
  SATIR_AYRACI_MM,
  satirTabanlari,
  TABLO_BASLIK_KENARI_MM,
  type Kutu,
  type YerlesikSayfa,
  type YerlesimTasarimi,
  type YerlesimVerisi,
} from './yerlesim'

/**
 * VEKTÖREL BELGE PDF'İ — evrak/makbuz/ekstre tasarımı + veri → PDF baytları
 * (pdf-lib, Inter gömülü alt küme). Ekranda gösterilen, indirilen, e-postayla
 * giden ve yazdırılan aynı PDF'tir (belge önizleme penceresi).
 *
 * Çizim kuralları masaüstü `Cikti/Evrak/EvrakCizici.cs`'in aynısıdır: öğe
 * metni satır yüksekliği 1,25 ile sarılır ve kutudan taşanı kırpılır; hücre
 * metni dikeyde ortalanır (satır 1,15), satır hücresi kırpılır, başlık hücresi
 * kırpılmaz; tablo başlığının üst/alt kenarı (0,3 mm) kutunun dışındadır; kutu
 * çerçevesi kutunun içine çizilir. Metinler önceden biçimlenmiş gelir; para ve
 * tarih burada yeniden biçimlenmez (G5).
 */

/** 1 punto = 25,4/72 mm. */
export const PT_MM = 25.4 / 72
/** mm → PDF noktası. */
export const MM_PT = 72 / 25.4
/** Öğe metninin satır yüksekliği (CSS line-height 1,25). */
export const OGE_SATIR_ORANI = 1.25
/** Hücre metninin satır yüksekliği. */
export const HUCRE_SATIR_ORANI = 1.15
/** Hücrenin yatay iç boşluğu (mm). */
export const HUCRE_BOSLUGU = 1
/** Karekod altındaki değer yazısının boyu (pt). */
export const KAREKOD_YAZI_PT = 7
/** İtalik yazının eğimi (derece; Inter'in italik yüzü gömülmez). */
const ITALIK_EGIM = 10

const BASLIK_KENARI = '#cbd5e1'
const BASLIK_YAZISI = '#334155'
const SATIR_YAZISI = '#0f172a'
const SATIR_AYRACI = '#e2e8f0'

/** `#rgb` / `#rrggbb` → PDF rengi; tanınmayan (boş, `transparent`) null. */
export function renkCoz(renk: string | undefined | null): RGB | null {
  const s = (renk ?? '').trim()
  let m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(s)
  if (m) return rgb(parseInt(m[1] + m[1], 16) / 255, parseInt(m[2] + m[2], 16) / 255, parseInt(m[3] + m[3], 16) / 255)
  m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})(?:[0-9a-f]{2})?$/i.exec(s)
  if (m) return rgb(parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255)
  return null
}

const SIYAH = rgb(0, 0, 0)
const BEYAZ = rgb(1, 1, 1)

/** Resmi PNG baytına çeviren tarayıcı yardımcısı (PNG/JPEG dışı biçimler için). */
export type ResimCevirici = (veri: string) => Promise<Uint8Array | null>

export interface PdfSecenekleri {
  yaziTipleri: YaziTipiBaytlari
  /** PDF başlığı (belge özelliklerinde görünür). */
  baslik?: string
  /** PNG/JPEG dışındaki resimleri PNG'ye çevirir; verilmezse o resimler boş kalır. */
  resimCevir?: ResimCevirici
}

interface Yazi {
  font: PDFFont
  olcu: YaziOlculeri
}

function base64Bayt(b64: string): Uint8Array {
  const ikili = atob(b64)
  const out = new Uint8Array(ikili.length)
  for (let i = 0; i < ikili.length; i++) out[i] = ikili.charCodeAt(i)
  return out
}

/** Bir sayfanın çizim bağlamı (mm → nokta, y ekseni çevrilir). */
class SayfaCizimi {
  private readonly sayfa: PDFPage
  private readonly sayfaH: number
  private readonly normal: Yazi
  private readonly kalin: Yazi
  private readonly resimler: Map<string, PDFImage>

  constructor(sayfa: PDFPage, sayfaH: number, normal: Yazi, kalin: Yazi, resimler: Map<string, PDFImage>) {
    this.sayfa = sayfa
    this.sayfaH = sayfaH
    this.normal = normal
    this.kalin = kalin
    this.resimler = resimler
  }

  private py(yMm: number) {
    return (this.sayfaH - yMm) * MM_PT
  }

  /** Kutuya kırpılmış çizim. */
  kirp(k: Kutu, ciz: () => void) {
    this.sayfa.pushOperators(pushGraphicsState(), rectangle(k.x * MM_PT, this.py(k.y + k.h), k.w * MM_PT, k.h * MM_PT), clip(), endPath())
    try {
      ciz()
    } finally {
      this.sayfa.pushOperators(popGraphicsState())
    }
  }

  dikdortgen(x: number, y: number, w: number, h: number, renk: RGB) {
    if (w <= 0 || h <= 0) return
    this.sayfa.drawRectangle({ x: x * MM_PT, y: this.py(y + h), width: w * MM_PT, height: h * MM_PT, color: renk })
  }

  /** Metin genişliği (mm). */
  olc(metin: string, yazi: Yazi, boyPt: number): number {
    return yazi.font.widthOfTextAtSize(metin, boyPt) * PT_MM
  }

  yaz(metin: string, xMm: number, tabanMm: number, yazi: Yazi, boyPt: number, renk: RGB, italik = false) {
    if (!metin) return
    this.sayfa.drawText(metin, {
      x: xMm * MM_PT,
      y: this.py(tabanMm),
      size: boyPt,
      font: yazi.font,
      color: renk,
      ...(italik ? { ySkew: degrees(ITALIK_EGIM) } : {}),
    })
  }

  /**
   * Satırları hizasıyla yazar (yarım aralık modeli); üst kenarı `alt`'ı geçen
   * satır yazılmaz.
   */
  satirlar(satirlar: string[], yazi: Yazi, boyPt: number, renk: RGB, sol: number, genislik: number, ust: number, satirH: number, hiza: 'sol' | 'orta' | 'sag', alt: number, italik = false) {
    const tabanlar = satirTabanlari(satirlar.length, boyPt * PT_MM, yazi.olcu, ust, satirH, alt)
    tabanlar.forEach((taban, i) => {
      const s = satirlar[i]
      this.yaz(s, hizaliX(hiza, sol, genislik, this.olc(s, yazi, boyPt)), taban, yazi, boyPt, renk, italik)
    })
  }

  yaziSec(kalin: boolean) {
    return kalin ? this.kalin : this.normal
  }

  // ── Öğeler ──

  eleman(el: EvrakElemani, k: Kutu, alanlar: Record<string, string>) {
    switch (el.tur) {
      case 'alan':
      case 'metin': {
        const metin = ogeMetni(el, alanlar)
        if (metin == null || metin === '' || k.w <= 0 || k.h <= 0) return
        const yazi = this.yaziSec(el.kalin)
        const boyMm = el.fontPt * PT_MM
        const renk = renkCoz(el.renk) ?? SIYAH
        this.kirp(k, () => {
          const satirlar = metniSar(temizle(metin), (s) => this.olc(s, yazi, el.fontPt), k.w)
          this.satirlar(satirlar, yazi, el.fontPt, renk, k.x, k.w, k.y, boyMm * OGE_SATIR_ORANI, el.hiza, k.y + k.h, el.italik)
        })
        return
      }
      case 'kutu':
        this.kutu(el, k)
        return
      case 'cizgi':
        this.dikdortgen(k.x, k.y, k.w, k.h, renkCoz(el.renk) ?? SIYAH)
        return
      case 'resim':
        this.resim(el, k)
        return
      case 'barkod':
        this.barkod(el, k, alanlar)
        return
    }
  }

  private kutu(el: EvrakKutuElemani, k: Kutu) {
    const r = Math.max(0, el.koseMm)
    const dolgu = renkCoz(el.dolgu)
    if (dolgu) this.yuvarlakDikdortgen(k, r, { dolgu })
    const kal = Math.max(0, el.kalinlikMm)
    if (kal <= 0) return
    const ic = { x: k.x + kal / 2, y: k.y + kal / 2, w: k.w - kal, h: k.h - kal }
    this.yuvarlakDikdortgen(ic, Math.max(0, r - kal / 2), { cizgi: renkCoz(el.renk) ?? SIYAH, kalinlik: kal })
  }

  /** Köşesi yuvarlatılmış dikdörtgen (mm); yol SVG biçiminde, y aşağı. */
  private yuvarlakDikdortgen(k: Kutu, r: number, s: { dolgu?: RGB; cizgi?: RGB; kalinlik?: number }) {
    if (k.w <= 0 || k.h <= 0) return
    const rr = Math.min(r, k.w / 2, k.h / 2)
    const { w, h } = k
    const yol =
      rr > 0
        ? `M ${rr} 0 L ${w - rr} 0 A ${rr} ${rr} 0 0 1 ${w} ${rr} L ${w} ${h - rr} A ${rr} ${rr} 0 0 1 ${w - rr} ${h} L ${rr} ${h} A ${rr} ${rr} 0 0 1 0 ${h - rr} L 0 ${rr} A ${rr} ${rr} 0 0 1 ${rr} 0 Z`
        : `M 0 0 L ${w} 0 L ${w} ${h} L 0 ${h} Z`
    this.sayfa.drawSvgPath(yol, {
      x: k.x * MM_PT,
      y: this.py(k.y),
      scale: MM_PT,
      color: s.dolgu,
      borderColor: s.cizgi,
      borderWidth: s.cizgi ? s.kalinlik : 0,
    })
  }

  private resim(el: EvrakResimElemani, k: Kutu) {
    const img = this.resimler.get(el.veri)
    if (!img || k.w <= 0 || k.h <= 0) return
    this.kirp(k, () => {
      if (sigdirCoz(el.sigdir) === 'uzat') {
        this.sayfa.drawImage(img, { x: k.x * MM_PT, y: this.py(k.y + k.h), width: k.w * MM_PT, height: k.h * MM_PT })
        return
      }
      const { olcek, dx, dy } = sigdir(k.w, k.h, img.width, img.height)
      const w = img.width * olcek
      const h = img.height * olcek
      this.sayfa.drawImage(img, { x: (k.x + dx) * MM_PT, y: this.py(k.y + dy + h), width: w * MM_PT, height: h * MM_PT })
    })
  }

  /** Kodlanamayan barkodun uyarı kutusu (etiket çizicisinin "geçersiz barkod"u). */
  private hataKutusu(k: Kutu, mesaj: string) {
    this.yuvarlakDikdortgen(k, 0, { dolgu: renkCoz('#fef2f2')!, cizgi: renkCoz('#ef4444')!, kalinlik: 0.2 })
    const boy = Math.min(8, Math.max(4, (k.h / PT_MM) * 0.3))
    this.kirp(k, () => this.satirlar([mesaj], this.normal, boy, renkCoz('#b91c1c')!, k.x, k.w, k.y, k.h, 'orta', Infinity))
  }

  private barkod(el: EvrakBarkodElemani, k: Kutu, alanlar: Record<string, string>) {
    const deger = (alanlar[el.alan] ?? '').trim()
    if (!deger || k.w <= 0 || k.h <= 0) return
    if (el.sembol === 'code128') {
      // Yazı genişliği model biriminde (yazı boyu CODE128_YAZI_BOYU birim).
      const c = code128Cizimi(deger, el.metinGoster, (s) => this.normal.font.widthOfTextAtSize(s, CODE128_YAZI_BOYU))
      if (!c) return this.hataKutusu(k, 'geçersiz barkod')
      const { olcek, dx, dy } = sigdir(k.w, k.h, c.genislik, c.yukseklik)
      const ox = k.x + dx
      const oy = k.y + dy
      this.dikdortgen(ox, oy, c.genislik * olcek, c.yukseklik * olcek, BEYAZ)
      for (const r of c.cubuklar) this.dikdortgen(ox + r.x * olcek, oy, r.w * olcek, CODE128_CUBUK_YUK * olcek, SIYAH)
      if (c.yazi) {
        const boyPt = (CODE128_YAZI_BOYU * olcek) / PT_MM
        const g = this.olc(c.yazi, this.normal, boyPt)
        this.yaz(c.yazi, ox + (c.genislik * olcek - g) / 2, oy + c.yukseklik * olcek, this.normal, boyPt, SIYAH)
      }
      return
    }
    // Karekod: kalan yükseklikte kare; "Metni göster" açıksa altında 7 pt tek satır ortalı değer.
    const yaziH = el.metinGoster ? KAREKOD_YAZI_PT * PT_MM * 1.2 : 0
    const q = karekodCizimi(deger)
    const alan = { x: k.x, y: k.y, w: k.w, h: Math.max(0, k.h - yaziH) }
    if (!q) return this.hataKutusu(alan, 'QR üretilemedi')
    const s = Math.min(alan.w, alan.h) / q.kenar
    const ox = alan.x + (alan.w - q.kenar * s) / 2
    const oy = alan.y + (alan.h - q.kenar * s) / 2
    this.dikdortgen(ox, oy, q.kenar * s, q.kenar * s, BEYAZ)
    for (let y = 0; y < q.modul; y++) {
      let x = 0
      while (x < q.modul) {
        if (!q.koyu(y, x)) {
          x++
          continue
        }
        let son = x
        while (son < q.modul && q.koyu(y, son)) son++
        this.dikdortgen(ox + (x + 4) * s, oy + (y + 4) * s, (son - x) * s, s, SIYAH)
        x = son
      }
    }
    if (yaziH > 0) this.kirp(k, () => this.satirlar([deger], this.normal, KAREKOD_YAZI_PT, SIYAH, k.x, k.w, k.y + k.h - yaziH, yaziH, 'orta', Infinity))
  }

  // ── Kalem tablosu ──

  tabloBaslik(t: YerlesimTasarimi, k: Kutu) {
    const yuk = t.tablo.baslikYukMm
    const zemin = renkCoz(t.tablo.baslikArkaplan)
    if (zemin) this.dikdortgen(k.x, k.y, k.w, k.h, zemin)
    const kenar = renkCoz(BASLIK_KENARI)!
    this.dikdortgen(k.x, k.y, k.w, TABLO_BASLIK_KENARI_MM, kenar)
    this.dikdortgen(k.x, k.y + TABLO_BASLIK_KENARI_MM + yuk, k.w, TABLO_BASLIK_KENARI_MM, kenar)
    const renk = renkCoz(BASLIK_YAZISI)!
    for (const { kolon, x } of kolonKonumlari(t)) {
      this.hucre(kolon.baslik, k.x + x, k.y + TABLO_BASLIK_KENARI_MM, kolon.genislikMm, yuk, kolon.hiza, this.kalin, t.tablo.baslikFontPt, renk, false)
    }
  }

  kalemSatiri(t: YerlesimTasarimi, kalem: Record<string, string>, k: Kutu) {
    if (t.tablo.izgara) this.dikdortgen(k.x, k.y + k.h - SATIR_AYRACI_MM, k.w, SATIR_AYRACI_MM, renkCoz(SATIR_AYRACI)!)
    const renk = renkCoz(SATIR_YAZISI)!
    for (const { kolon, x } of kolonKonumlari(t)) {
      this.hucre(kalem[kolon.alan] ?? '', k.x + x, k.y, kolon.genislikMm, k.h, kolon.hiza, this.normal, t.tablo.satirFontPt, renk, true)
    }
  }

  private hucre(metin: string, x: number, y: number, w: number, h: number, hiza: 'sol' | 'orta' | 'sag', yazi: Yazi, boyPt: number, renk: RGB, kirpilir: boolean) {
    if (!metin || w <= 0) return
    const icG = Math.max(0, w - 2 * HUCRE_BOSLUGU)
    const satirlar = metniSar(temizle(metin), (s) => this.olc(s, yazi, boyPt), icG)
    const satirH = boyPt * PT_MM * HUCRE_SATIR_ORANI
    const ust = y + (h - satirlar.length * satirH) / 2 // dikeyde ortalı
    const ciz = () => this.satirlar(satirlar, yazi, boyPt, renk, x + HUCRE_BOSLUGU, icG, ust, satirH, hiza, Infinity)
    if (kirpilir) this.kirp({ x, y, w, h }, ciz)
    else ciz()
  }

  sayfaCiz(t: YerlesimTasarimi, s: YerlesikSayfa) {
    for (const o of s.ogeler) {
      if (o.tur === 'eleman') this.eleman(o.eleman, o.kutu, s.alanlar)
      else if (o.tur === 'tabloBaslik') this.tabloBaslik(t, o.kutu)
      else this.kalemSatiri(t, o.kalem, o.kutu)
    }
  }
}

/** Sekme ve denetim karakterleri yazı tipinde glif değildir: boşluğa çevrilir. */
function temizle(metin: string): string {
  return metin.replace(/\t/g, ' ').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '')
}

async function resimleriGom(doc: PDFDocument, t: YerlesimTasarimi, cevir?: ResimCevirici): Promise<Map<string, PDFImage>> {
  const harita = new Map<string, PDFImage>()
  const elemanlar = [...t.bantlar.baslik.elemanlar, ...t.bantlar.toplam.elemanlar, ...t.bantlar.dipnot.elemanlar]
  for (const el of elemanlar) {
    if (el.tur !== 'resim' || typeof el.veri !== 'string' || !el.veri || harita.has(el.veri)) continue
    try {
      if (resimVerisiGecerliMi(el.veri)) {
        const [onek, b64] = el.veri.split(',', 2)
        const bayt = base64Bayt(b64)
        harita.set(el.veri, onek.includes('image/png') ? await doc.embedPng(bayt) : await doc.embedJpg(bayt))
      } else if (cevir && /^data:image\//.test(el.veri)) {
        const png = await cevir(el.veri)
        if (png) harita.set(el.veri, await doc.embedPng(png))
      }
    } catch {
      // Okunamayan resim boş kalır; baskı sürer (şablon resmi kuralı).
    }
  }
  return harita
}

/** Tasarım + veri → PDF baytları. Her sayfa A4/A5'in gerçek mm ölçüsündedir. */
export async function evrakPdf(t: YerlesimTasarimi, veri: YerlesimVerisi, s: PdfSecenekleri): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  if (s.baslik) doc.setTitle(s.baslik)
  doc.setCreator('HizliPOS')
  doc.setProducer('HizliPOS')
  const normalBayt = glifleriHizala(s.yaziTipleri.normal)
  const kalinBayt = glifleriHizala(s.yaziTipleri.kalin)
  const normal: Yazi = { font: await doc.embedFont(normalBayt, { subset: true }), olcu: yaziOlculeri(normalBayt) }
  const kalin: Yazi = { font: await doc.embedFont(kalinBayt, { subset: true }), olcu: yaziOlculeri(kalinBayt) }
  const resimler = await resimleriGom(doc, t, s.resimCevir)
  const y = evrakYerlesimi(t, veri)
  for (const sayfa of y.sayfalar) {
    const p = doc.addPage([y.sayfaW * MM_PT, y.sayfaH * MM_PT])
    new SayfaCizimi(p, y.sayfaH, normal, kalin, resimler).sayfaCiz(t, sayfa)
  }
  return doc.save()
}

/**
 * PNG/JPEG dışındaki resmi (WebP vb.) PNG'ye çeviren platform çeviricisi.
 * Çeviri tuval ister; gövde DOM bilmez (Y3). Kabuk açılışta
 * `pdfResimCeviricisiAyarla` ile tanıtır; tanıtılmamışsa resim `null`
 * (açılamayan resim gibi basılmaz).
 */
let platformCevirici: ResimCevirici | null = null

/** Kabuğun resim çeviricisini tanıtır (null: kaldırır). */
export function pdfResimCeviricisiAyarla(c: ResimCevirici | null): void {
  platformCevirici = c
}

export const platformResimCevirici: ResimCevirici = async (veri) => (platformCevirici ? platformCevirici(veri) : null)
