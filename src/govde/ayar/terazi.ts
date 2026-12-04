// Terazi barkodu tanımları (TeraziSatiri): mağaza demetinin `scaleBarcodeDefs` dizisi. Tel
// anahtarları web kasanın ve sunucunun İngilizce adlarıdır (G1): flag, barcodeDigits,
// integerDigits, decimalDigits. Okuma `barkod-cozumleyici`'nin okuyucusuyla ortaktır (eski Türkçe
// anahtarlı kayıtları da okur, yazmaz). Cihaz yerel iki ayar (kod arama, bayrak barkodu) depoda
// kalır. DOM ve Electron bilmez (Y3).
import { teraziTanimlariOku } from '@/govde/satis/barkod-cozumleyici'
import type { DemetKok } from './demet'
import { AyarHatasi } from './hata'

export interface TeraziSatiri {
  bayrak: string
  barkodHane: number
  tamHane: number
  ondalikHane: number
}

export function yeniTeraziSatiri(): TeraziSatiri {
  return { bayrak: '28', barkodHane: 5, tamHane: 2, ondalikHane: 3 }
}

/** Mağaza demeti JSON'undan satırlar. */
export function teraziSatirlariOku(magazaDemetiJson: string | null | undefined): TeraziSatiri[] {
  return teraziTanimlariOku(magazaDemetiJson).map((t) => ({ bayrak: t.bayrak, barkodHane: t.barkodHane, tamHane: t.tamHane, ondalikHane: t.ondalikHane }))
}

/**
 * Örnek barkod: bayrak + ürün haneleri (U) + tam kısım (K) + ondalık kısım (g) + kontrol (C).
 * Negatif hane sayısı sıfır sayılır.
 */
export function teraziOrnegi(t: TeraziSatiri): string {
  const tekrar = (k: string, n: number) => k.repeat(Math.max(0, n))
  return t.bayrak + tekrar('U', t.barkodHane) + tekrar('K', t.tamHane) + tekrar('g', t.ondalikHane) + 'C'
}

/** Hücreye yazılan metin tam sayıysa sayı, değilse null (hücre eski değerinde kalır). */
export function tamSayiCoz(metin: string): number | null {
  const m = metin.trim()
  if (!/^[+-]?\d+$/.test(m)) return null
  const n = Number(m)
  return Number.isSafeInteger(n) && Math.abs(n) <= 2147483647 ? n : null
}

/** Denetler ve mağaza demetine yazar: dizi bütünüyle yenilenir, demetteki öteki anahtarlar kalır. */
export function teraziSatirlariYaz(kok: DemetKok, satirlar: readonly TeraziSatiri[]): void {
  const dizi: DemetKok[] = []
  for (const s of satirlar) {
    const bayrak = s.bayrak.trim()
    // Çözümleyici barkodun İLK İKİ hanesine bakar; başka uzunluk hiç eşleşmezdi.
    if (bayrak.length !== 2 || !/^[0-9]{2}$/.test(bayrak)) throw new AyarHatasi(`Bayrak 2 rakam olmalı: '${s.bayrak}'.`)
    if (s.barkodHane < 3 || s.barkodHane > 8 || s.tamHane < 1 || s.tamHane > 4 || s.ondalikHane < 0 || s.ondalikHane > 4) {
      throw new AyarHatasi(`${bayrak}: hane sayıları aralık dışında.`)
    }
    dizi.push({ flag: bayrak, barcodeDigits: s.barkodHane, integerDigits: s.tamHane, decimalDigits: s.ondalikHane })
  }
  kok.scaleBarcodeDefs = dizi
}

// ── Cihaz yerel ayarları (bu kasaya özgü; sunucuya gitmez) ──

/** Yerel depo anahtarları: Hızlı Satış `KasaAyarlari` özellik adlarıyla (önek yok, Y4). */
export const TERAZI_YEREL_ANAHTARLARI = { kodArama: 'BarkodKodArama', bayrakBarkod: 'TeraziBayrakBarkod' } as const

export interface TeraziYerelAyarlari {
  /** Barkod bulunamazsa ürün koduyla da aransın (varsayılan açık). */
  kodArama: boolean
  /** Terazi barkodunda bayrak ürün barkodunun parçasıdır (varsayılan kapalı). */
  bayrakBarkod: boolean
}

function mantiksal(v: string | null | undefined, varsayilan: boolean): boolean {
  if (v == null) return varsayilan
  const s = v.trim().toLowerCase()
  return s === 'true' || s === '1' ? true : s === 'false' || s === '0' ? false : varsayilan
}

export function teraziYerelOku(kayitlar: Readonly<Record<string, string | null | undefined>>): TeraziYerelAyarlari {
  return {
    kodArama: mantiksal(kayitlar[TERAZI_YEREL_ANAHTARLARI.kodArama], true),
    bayrakBarkod: mantiksal(kayitlar[TERAZI_YEREL_ANAHTARLARI.bayrakBarkod], false),
  }
}

/** Hızlı Satış'ın yazımı (`Convert.ToString(bool)`): "True" / "False". */
export function teraziYerelKayitlari(a: TeraziYerelAyarlari): Record<string, string> {
  return {
    [TERAZI_YEREL_ANAHTARLARI.kodArama]: a.kodArama ? 'True' : 'False',
    [TERAZI_YEREL_ANAHTARLARI.bayrakBarkod]: a.bayrakBarkod ? 'True' : 'False',
  }
}
