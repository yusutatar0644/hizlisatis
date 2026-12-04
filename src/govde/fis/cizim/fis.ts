import type { Raster } from '../raster'
import type { TamponSayaci } from '../tampon-sayaci'
import { barkodModulleri, cubuklar } from './barkod'
import { cizimiUygula, platformTuvali, type Cizim, type CizimOgesi, type TuvalUretici } from './cizim'
import type { FisCiktiSatiri, FisCiktisi, FisKarekodSatiri, FisResimSatiri } from './fis-sablon'
import { karekodModulleri } from './karekod'
import { fontMetni } from './olcu'
import { ruloBasilabilirMm } from './rulo-belge'
import { hizaX, kaynakOlcekle, resimSigdir, ruloResimKaynagi, type TekRenkKaynak } from './rulo-resim'
import { glifYazisi, type GlifYazisi } from './yazi-tipi'

/**
 * FİŞİN GÖRÜNTÜSÜ — fiş çizicisinin (fis-sablon.ts / rulo-belge.ts) ürettiği
 * satırlar yazıcının dpi'sinde 1 bit görüntüye çizilir. Ölçüler kurulu
 * kasanın FisRaster.cs kuralıyla AYNI tam sayı hesabıdır (etiket kılavuzu
 * "Rulo belge (fiş satır modeli)" → "Ortak çizim kuralı"):
 *
 *   ölçek k     : 203 dpi → 8000, diğer dpi → yarımYukarı(dpi·10000 / 254)  (300 → 11811, 600 → 23622)
 *   nokta(mm)   : yarımYukarı(mm₁₀₀ · k / 100000)        (mm₁₀₀ = mm × 100, tam sayı)
 *   sütun       : şablondan — 58 mm → 32, 80 mm → 48 (satırlardan TÜRETİLMEZ)
 *   basılabilir : nokta(48 mm) / nokta(72 mm)
 *   hücre       : basılabilir div sütun          görüntü eni W = sütun × hücre (8'in katı), sol kenardan
 *   satır boyu  : 2 × hücre; büyük satır 2 kat en ve 2 kat boy
 *   barkod      : CODE128, çubuk boyu nokta(10 mm), altında verisi bir satır boyu; modül nokta(0,25 mm),
 *                 sığmazsa sığan en büyük tam nokta; 1 noktayla da sığmayan ya da kodlanamayan
 *                 (ASCII 32–126 dışı) veri düz metin satırıdır
 *   resim       : kutu en = en küçük(nokta(genislikMm), W), boy = nokta(yukseklikMm); 1 bit kaynak
 *                 oran korunarak en yakın komşuyla sığar (rulo-resim.ts); satır boyu çizim boyudur,
 *                 okunamayan ya da hazırlanmamış resim 0 boyludur
 *   karekod     : ISO/IEC 18004 M (karekod.ts); kenar Q = n + 8 modül, modül m = en küçük(nokta(boyutMm), W)
 *                 div Q; m < 1 ya da kodlanamayan içerik düz metin satırıdır; satır boyu Q·m
 *   yatay hiza  : Sol → 0, Orta → (W − en) div 2, Sag → W − en (resim, karekod)
 *   pay         : üst 0, alt 0 — besleme/kesme kodlayıcının işidir
 *
 * Her karakter kendi hücresinin ortasına eş aralıklı yazı tipiyle çizilir:
 * uygulamaya gömülü DejaVu Sans Mono ya da Noto Sans Mono (Fiş / Rulo
 * yazıcısının profilinden, Normal/Kalın; varsayılan DejaVu Sans Mono Kalın —
 * yazi-tipi.ts), yüklenemediyse sistem eş aralıklı yazı tipi. Yerleşim yazı
 * tipinden bağımsızdır: yazı tipi ve kalınlık yalnız glifin görünüşüdür;
 * sütun, hücre, satır ve yükseklik değişmez (glif pikselleri istemciler
 * arasında birebir sayılmaz). BELLEK: yerleşim ve uzunluk denetimi çizimden önce
 * yapılır; görüntü en çok 1024 satırlık dilimlerle TEK dilim tuvaline çizilip
 * 1 bit tampona eşiklenir (dev tuval açılmaz).
 */

/** Nokta/mm × 1000: 203 → 8000 (203 dpi yazıcının gerçek çözünürlüğü 8 nokta/mm), 300 → 11811, 600 → 23622. */
export function noktaOlcegi(dpi: number): number {
  if (!(dpi > 0) || !Number.isInteger(dpi)) throw new Error('Çözünürlük sıfırdan büyük tam sayı olmalı.')
  return dpi === 203 ? 8000 : Math.floor((2 * dpi * 10000 + 254) / 508)
}

/** yarımYukarı(mm₁₀₀ · k / 100000) — mm₁₀₀ milimetrenin yüzde biridir (negatif olmaz). */
export function nokta(mm100: number, olcek: number): number {
  return Math.floor((mm100 * olcek + 50000) / 100000)
}

/** Noktanın mm karşılığı, yukarı yuvarlanmış tam mm (uzunluk mesajı). */
export function mmYukari(n: number, olcek: number): number {
  return Math.floor((n * 1000 + olcek - 1) / olcek)
}

/** Noktanın mm karşılığı, aşağı yuvarlanmış tam mm (sınır mesajı). */
export function mmAsagi(n: number, olcek: number): number {
  return Math.floor((n * 1000) / olcek)
}

/** Bir fişin yazıcı dpi'sindeki ölçüleri (bkz. dosya başı). */
export interface FisOlcusu {
  dpi: number
  olcek: number
  sutun: number
  basilabilirNokta: number
  hucre: number
  satirBoyu: number
  barkodBoyu: number
  modulNoktasi: number
  /** Görüntünün eni (nokta): sütun × hücre — her zaman 8'in katı. */
  genislik: number
}

/** Şablonun kâğıdı (58/80 mm) ve yazıcının dpi'si için ölçüler. */
export function fisOlcusu(kagitMm: number, dpi: number): FisOlcusu {
  const k = noktaOlcegi(dpi)
  const sutun = kagitMm <= 58 ? 32 : 48
  const basilabilir = nokta(ruloBasilabilirMm(kagitMm <= 58 ? 58 : 80) * 100, k)
  const hucre = Math.max(1, Math.floor(basilabilir / sutun))
  return {
    dpi,
    olcek: k,
    sutun,
    basilabilirNokta: basilabilir,
    hucre,
    satirBoyu: 2 * hucre,
    barkodBoyu: nokta(1000, k),
    modulNoktasi: Math.max(1, nokta(25, k)),
    genislik: sutun * hucre,
  }
}

/**
 * Satırın görüntüdeki yeri. `moduller` doluysa barkod satırıdır (çubuk +
 * altında veri). `nesne` resim/karekod satırının nokta ızgarasındaki 1 bit
 * görüntüsüdür (`nesneX` sol kenardan uzaklığı; karekodda `modul` modülün
 * nokta sayısı); okunamayan resimde nesne yoktur ve boy 0'dır.
 */
export interface FisSatirYeri {
  satir: FisCiktiSatiri
  moduller: string | null
  modul: number
  y: number
  boy: number
  nesne?: TekRenkKaynak
  nesneX?: number
}

/** Satırların yerleşimi: çizimden ÖNCE hesaplanır (uzunluk denetimi çizimsiz yapılır). */
export interface FisYerlesimi {
  olcu: FisOlcusu
  satirlar: FisSatirYeri[]
  yukseklik: number
}

/** Barkod çizilebilir mi: CODE128 modül dizisi ve sığan modül noktası; değilse null. */
function barkodSigar(veri: string, o: FisOlcusu): { moduller: string; modul: number } | null {
  if (!/^[\x20-\x7e]+$/.test(veri)) return null
  const moduller = barkodModulleri('CODE128', veri)
  if (!moduller) return null
  let m = o.modulNoktasi
  while (m > 1 && moduller.length * m > o.genislik) m--
  return moduller.length * m <= o.genislik ? { moduller, modul: m } : null
}

/** Resim satırının nokta görüntüsü ve x'i; okunamayan ya da hazırlanmamış resimde null. */
export function resimYerlestir(r: FisResimSatiri, o: FisOlcusu): { nesne: TekRenkKaynak; x: number } | null {
  const k = ruloResimKaynagi(r.veri)
  if (!k) return null
  const kutuEn = Math.min(nokta(r.genislikMm * 100, o.olcek), o.genislik)
  const kutuBoy = nokta(r.yukseklikMm * 100, o.olcek)
  const [en, boy] = resimSigdir(k.genislik, k.yukseklik, kutuEn, kutuBoy)
  if (en <= 0 || boy <= 0) return null
  return { nesne: kaynakOlcekle(k, en, boy), x: hizaX(r.hizalama, o.genislik, en) }
}

/** Karekod satırının nokta görüntüsü (sessiz bölge dahil), modülü ve x'i; kodlanamıyor ya da sığmıyorsa null. */
export function karekodYerlestir(icerik: string, k: FisKarekodSatiri, o: FisOlcusu): { nesne: TekRenkKaynak; modul: number; x: number } | null {
  const m = karekodModulleri(icerik)
  if (!m) return null
  const n = m.length
  const q = n + 8
  const hedef = Math.min(nokta(k.boyutMm * 100, o.olcek), o.genislik)
  const modul = Math.floor(hedef / q)
  if (modul < 1) return null
  const kenar = q * modul
  const siyah = new Uint8Array(kenar * kenar)
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!m[r][c]) continue
      for (let dy = 0; dy < modul; dy++) {
        const satir = ((r + 4) * modul + dy) * kenar + (c + 4) * modul
        siyah.fill(1, satir, satir + modul)
      }
    }
  }
  return { nesne: { genislik: kenar, yukseklik: kenar, siyah }, modul, x: hizaX(k.hizalama, o.genislik, kenar) }
}

/** Satırların yerleşimi; toplam yükseklik `yukseklik` (boş fişte 0). */
export function fisYerlestir(satirlar: readonly FisCiktiSatiri[], o: FisOlcusu): FisYerlesimi {
  const yerler: FisSatirYeri[] = []
  let y = 0
  for (const s of satirlar) {
    if (s.resim) {
      // Okunamayan resim basılmaz (boy 0): logo yuvası baskıyı durdurmaz.
      const r = resimYerlestir(s.resim, o)
      const boy = r ? r.nesne.yukseklik : 0
      yerler.push(r ? { satir: s, moduller: null, modul: 0, y, boy, nesne: r.nesne, nesneX: r.x } : { satir: s, moduller: null, modul: 0, y, boy })
      y += boy
      continue
    }
    if (s.karekod) {
      const q = karekodYerlestir(s.metin, s.karekod, o)
      if (q) {
        const boy = q.nesne.yukseklik
        yerler.push({ satir: s, moduller: null, modul: q.modul, y, boy, nesne: q.nesne, nesneX: q.x })
        y += boy
        continue
      }
      // Kodlanamayan ya da sığmayan karekod içeriği düz metin satırıdır (barkod kuralı).
      const { karekod: _k, ...metin } = s
      yerler.push({ satir: metin, moduller: null, modul: 0, y, boy: o.satirBoyu })
      y += o.satirBoyu
      continue
    }
    const b = s.barkod ? barkodSigar(s.metin, o) : null
    if (b) {
      const boy = o.barkodBoyu + o.satirBoyu
      yerler.push({ satir: s, moduller: b.moduller, modul: b.modul, y, boy })
      y += boy
      continue
    }
    // Barkod çizilemiyorsa (geçersiz veri, sığmayan uzunluk) veri düz metin basılır.
    const boy = s.buyuk && !s.barkod ? 2 * o.satirBoyu : o.satirBoyu
    yerler.push({ satir: s.barkod ? { ...s, barkod: false } : s, moduller: null, modul: 0, y, boy })
    y += boy
  }
  return { olcu: o, satirlar: yerler, yukseklik: y }
}

/** Toplam yükseklik (nokta) — çizmeden. */
export function fisYuksekligi(satirlar: readonly FisCiktiSatiri[], kagitMm: number, dpi: number): number {
  return fisYerlestir(satirlar, fisOlcusu(kagitMm, dpi)).yukseklik
}

/** Dilim boyu (satır): tepe bellek yalnız bir dilimin tuvalidir. */
export const DILIM_SATIRI = 1024

/** Eş aralıklı yazının em oranları (yaklaşık; yerleşim bunlardan bağımsızdır). */
const MONO_AVANS = 0.6
const MONO_UST = 0.93
const MONO_ALT = 0.24

/** Hücreye sığan yazı boyu (genişlikte %95, boyda %90). */
function yaziPx(o: FisOlcusu): number {
  return Math.min((o.hucre * 0.95) / MONO_AVANS, (o.satirBoyu * 0.9) / (MONO_UST + MONO_ALT))
}

function metinOgeleri(metin: string, ust: number, kat: number, kalin: boolean, x0: number, o: FisOlcusu, px: number, yazi: GlifYazisi): CizimOgesi[] {
  if (!metin) return []
  const font = fontMetni(px * kat, kalin || yazi.kalin, false, yazi.aile)
  const taban = ust + kat * ((o.satirBoyu - (MONO_UST + MONO_ALT) * px) / 2 + MONO_UST * px)
  const ogeler: CizimOgesi[] = []
  for (let i = 0; i < metin.length; i++) {
    const ch = metin[i]
    if (ch === ' ') continue
    ogeler.push({ tur: 'metin', metin: ch, x: x0 + (i + 0.5) * o.hucre * kat, y: taban, font, hiza: 'orta', siyah: true })
  }
  return ogeler
}

/**
 * Yerleşimin `bas`. satırından başlayan `boy` satırlık diliminin çizimi
 * (koordinatlar dilime göre). Yazıcı görünümü ve doğrudan baskı bunu kullanır.
 * `yazi` yalnız glif yazısıdır (aile + bütün glifler kalın mı); konumlar ondan bağımsızdır.
 */
export function fisDilimCizimi(yer: FisYerlesimi, bas: number, boy: number, yazi: GlifYazisi = glifYazisi()): Cizim {
  const o = yer.olcu
  const px = yaziPx(o)
  const son = bas + boy
  const ogeler: CizimOgesi[] = []
  for (const r of yer.satirlar) {
    if (r.y >= son || r.y + r.boy <= bas) continue
    const y = r.y - bas
    if (r.nesne) {
      // Nesnenin bitleri (1 bit tampona fisRasteri ayrıca doğrudan yazar; tuval eşiği bitleri değiştiremez).
      ogeler.push({ tur: 'maske', x: r.nesneX ?? 0, y, w: r.nesne.genislik, h: r.nesne.yukseklik, bitler: r.nesne.siyah })
    } else if (r.moduller) {
      const w = r.moduller.length * r.modul
      ogeler.push(...cubuklar(r.moduller, Math.round((o.genislik - w) / 2), y, r.modul, o.barkodBoyu))
      const x0 = Math.max(0, Math.trunc((o.genislik - r.satir.metin.length * o.hucre) / 2))
      ogeler.push(...metinOgeleri(r.satir.metin, y + o.barkodBoyu, 1, false, x0, o, px, yazi))
    } else {
      ogeler.push(...metinOgeleri(r.satir.metin, y, r.satir.buyuk ? 2 : 1, r.satir.kalin, 0, o, px, yazi))
    }
  }
  return { genislik: o.genislik, yukseklik: boy, ogeler }
}

/**
 * Raster eşiği (etiketle aynı: parlaklık 160 altı ve yarıdan fazla örtük
 * siyah). İnce glif kaybı eşikle değil gömülü yazı tipi ve Kalın seçimiyle
 * çözülür; eşik değişmez.
 */
const ESIK = 160

/**
 * Satırları şablonun kâğıdında (`kagitMm`) ve yazıcının dpi'sinde 1 bit
 * görüntüye çizer (dilimli). Büyük tamponlar (1 bit tampon, dilim tuvali)
 * `sayac`tan geçer; dilim tuvali dönmeden bırakılır, 1 bit tamponu çağıran
 * kodladıktan sonra `rasterKimligi` ile bırakır. `yazi` glif yazısıdır
 * (yoksa DejaVu Sans Mono Kalın); yerleşimi değiştirmez.
 */
export function fisRasteri(
  satirlar: readonly FisCiktiSatiri[],
  kagitMm: number,
  dpi: number,
  secenek: { tuval?: TuvalUretici; sayac?: TamponSayaci; yazi?: GlifYazisi } = {},
): Raster & { rasterKimligi: number | null } {
  const yer = fisYerlestir(satirlar, fisOlcusu(kagitMm, dpi))
  const W = yer.olcu.genislik
  const H = Math.max(1, yer.yukseklik)
  const R = W / 8
  const veri = new Uint8Array(R * H)
  const rasterKimligi = secenek.sayac ? secenek.sayac.ayir('raster', veri.byteLength) : null
  const dilimBoy = Math.min(DILIM_SATIRI, H)
  const tuval = (secenek.tuval ?? platformTuvali)(W, dilimBoy)
  const dilimKimligi = secenek.sayac ? secenek.sayac.ayir('dilim', W * dilimBoy * 4) : null
  try {
    for (let bas = 0; bas < H; bas += DILIM_SATIRI) {
      const dh = Math.min(DILIM_SATIRI, H - bas)
      const c = fisDilimCizimi(yer, bas, dh, secenek.yazi)
      cizimiUygula(tuval.ctx, { ...c, yukseklik: dilimBoy })
      const g = tuval.goruntu()
      const d = g.data
      for (let y = 0; y < dh; y++) {
        const satir = (bas + y) * R
        const kaynak = y * g.width * 4
        for (let x = 0; x < W; x++) {
          const i = kaynak + x * 4
          if (d[i + 3] < 128) continue
          const l = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000
          if (l < ESIK) veri[satir + (x >> 3)] |= 0x80 >> (x & 7)
        }
      }
      nesneleriYaz(yer, veri, R, bas, dh)
    }
  } finally {
    if (dilimKimligi !== null) secenek.sayac?.birak(dilimKimligi)
  }
  return { genislik: W, yukseklik: H, satirBayt: R, veri, rasterKimligi }
}

/**
 * Nesnelerin (resim/karekod) bitlerini 1 bit tampona doğrudan yazar (yalnız
 * [bas, bas + boy) satırları): tuvalin yumuşatması ve eşiği nesne bitlerini
 * değiştiremez — kasa FisRaster.NesneleriYaz.
 */
function nesneleriYaz(yer: FisYerlesimi, veri: Uint8Array, R: number, bas: number, boy: number): void {
  for (const r of yer.satirlar) {
    const n = r.nesne
    if (!n || r.y >= bas + boy || r.y + n.yukseklik <= bas) continue
    const x0 = r.nesneX ?? 0
    const y1 = Math.min(bas + boy, r.y + n.yukseklik)
    for (let y = Math.max(bas, r.y); y < y1; y++) {
      const kaynak = (y - r.y) * n.genislik
      const hedef = y * R
      for (let x = 0; x < n.genislik; x++) {
        const gx = x0 + x
        if (n.siyah[kaynak + x] && gx < R * 8) veri[hedef + (gx >> 3)] |= 0x80 >> (gx & 7)
      }
    }
  }
}

/* ---------- Rulo belge uzunluk sınırı (etiket kılavuzu "Uzunluk sınırı") ---------- */

export const RULO_AZAMI_MM = 2000

/** Rulo baskısının desteklendiği çözünürlükler. */
export const RULO_DPILERI: readonly number[] = [203, 300, 600]

/**
 * Bu dpi'de en çok nokta: nokta(2000 mm). Kaynakta etiket dillerinin (ZPL/CPCL)
 * ek uzunluk sınırı da vardı; HizliPOS yalnız ESC/POS ve sistem yazdırması
 * kullandığından (Y10) dil sınırı yoktur.
 */
export function ruloSinirNokta(dpi: number): number {
  return nokta(RULO_AZAMI_MM * 100, noktaOlcegi(dpi))
}

export function ruloUzunlukMesaji(mm: number, sinirMm: number): string {
  return `Belge rulo için çok uzun (${mm} mm; bu yazıcıda en çok ${sinirMm} mm). A4 şablonla basın.`
}

/** Yükseklik sınırı aşıyorsa engel mesajı; değilse null. */
export function ruloUzunlukEngeli(yukseklik: number, dpi: number): string | null {
  const k = noktaOlcegi(dpi)
  const sinir = ruloSinirNokta(dpi)
  return yukseklik > sinir ? ruloUzunlukMesaji(mmYukari(yukseklik, k), mmAsagi(sinir, k)) : null
}

/**
 * Çıktı rulo belgeyse (satış fişi değil) dpi ve uzunluk engeli; değilse null.
 * Rulo belge yalnız 203/300/600 dpi'de basılır; sistem yazdırması 203 dpi
 * ile denetlenir. Uzunluk sınırı her yolda 2000 mm'dir.
 */
export function ruloBelgeEngeli(c: Pick<FisCiktisi, 'kagitMm' | 'ruloBelge' | 'satirlar'>, dpi: number): string | null {
  if (!c.ruloBelge) return null
  if (!RULO_DPILERI.includes(dpi)) return `Rulo belge 203, 300 ya da 600 dpi yazıcıda basılır (bu yazıcı ${dpi} dpi). Yazıcı ayarını düzeltin.`
  return ruloUzunlukEngeli(fisYuksekligi(c.satirlar, c.kagitMm, dpi), dpi)
}
