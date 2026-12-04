import dejavuKalin from '../yazi-tipleri/DejaVuSansMono-Bold.woff2?url'
import dejavuNormal from '../yazi-tipleri/DejaVuSansMono.woff2?url'
import notoKalin from '../yazi-tipleri/NotoSansMono-Bold.woff2?url'
import notoNormal from '../yazi-tipleri/NotoSansMono-Regular.woff2?url'
import { MONO } from './olcu'

/**
 * FİŞ GLİF YAZI TİPİ — fiş ve rulo belgenin harfleri uygulamaya gömülü eş
 * aralıklı yazı tipiyle çizilir (etiket kılavuzu "Ortak çizim kuralı").
 * Seçim Fiş / Rulo yazıcısının profilindedir; profil yoksa varsayılan
 * DejaVu Sans Mono Kalın. Yazı tipi YALNIZ GLİFİN GÖRÜNÜŞÜDÜR: sütun, hücre,
 * satır ve toplam yükseklik fis.ts'nin tam sayı kuralından gelir, burada
 * hiçbir ölçü yoktur.
 *
 * Dosyalar `yazi-tipleri/` klasöründedir (kaynak, sürüm ve lisans:
 * KAYNAK.txt). Tarayıcıya yükleme `yazi-tipi-yukle.ts`'tedir; yüklenmemiş
 * yazı tipi çizimde kullanılmaz, sistem eş aralıklı yazı tipi (MONO) kullanılır.
 */
export type YaziTipi = 'dejavu' | 'noto'
export type Kalinlik = 'normal' | 'kalin'

export interface FisYazisi {
  yaziTipi: YaziTipi
  kalinlik: Kalinlik
}

export const VARSAYILAN_FIS_YAZISI: FisYazisi = { yaziTipi: 'dejavu', kalinlik: 'kalin' }

/** Yazıcılar ekranının seçenekleri. */
export const YAZI_TIPLERI: { yaziTipi: YaziTipi; ad: string }[] = [
  { yaziTipi: 'dejavu', ad: 'DejaVu Sans Mono' },
  { yaziTipi: 'noto', ad: 'Noto Sans Mono' },
]

export const KALINLIKLAR: { kalinlik: Kalinlik; ad: string }[] = [
  { kalinlik: 'normal', ad: 'Normal' },
  { kalinlik: 'kalin', ad: 'Kalın' },
]

/** Yazıcılar ekranındaki kısa açıklama. */
export const YAZI_TIPI_ACIKLAMASI = 'Fiş ve rulo belgede harflerin görünüşü; sütun düzeni değişmez.'

/**
 * Gömülü yazı tipinin CSS aile adı. Bilinçli olarak sistemdeki adlardan
 * farklıdır: cihazda kurulu (sürümü bilinmeyen) bir "DejaVu Sans Mono" ile
 * karışmaz; yüklenmediyse bu ad hiçbir yazı tipine çözülmez.
 */
export const GOMULU_AILE: Record<YaziTipi, string> = {
  dejavu: 'NHO DejaVu Sans Mono',
  noto: 'NHO Noto Sans Mono',
}

export type Agirlik = 400 | 700

/** Ağırlığa göre dosya adresi (Vite içerik özetli varlık; PWA önbelleğine girer). */
export const YAZI_TIPI_DOSYALARI: Record<YaziTipi, Record<Agirlik, string>> = {
  dejavu: { 400: dejavuNormal, 700: dejavuKalin },
  noto: { 400: notoNormal, 700: notoKalin },
}

/** Seçimin gerektirdiği ağırlıklar: Kalın'da her glif 700; Normal'de 400 ve kalın satırlar için 700. */
export function gerekliAgirliklar(y: FisYazisi): Agirlik[] {
  return y.kalinlik === 'kalin' ? [700] : [400, 700]
}

/** "DejaVu Sans Mono Kalın" (asistan tanıtımı ve test fişi). */
export function fisYazisiAdi(y: FisYazisi): string {
  const ad = YAZI_TIPLERI.find((t) => t.yaziTipi === y.yaziTipi)?.ad ?? y.yaziTipi
  const kalinlik = KALINLIKLAR.find((k) => k.kalinlik === y.kalinlik)?.ad ?? y.kalinlik
  return `${ad} ${kalinlik}`
}

/** Çizimin kullandığı yazı: CSS aile dizisi ve bütün gliflerin kalın çizilip çizilmeyeceği. */
export interface GlifYazisi {
  aile: string
  /** Kalın profil: her glif 700 (satırın kendi `kalin` bayrağı zaten 700'dür). */
  kalin: boolean
}

/**
 * Seçimin glif yazısı. `gomulu` false iken (yazı tipi yüklenemedi ya da
 * zamanında hazır olmadı) sistem eş aralıklı yazı tipi kullanılır; kalınlık
 * seçimi yine uygulanır.
 */
export function glifYazisi(y: FisYazisi = VARSAYILAN_FIS_YAZISI, gomulu = true): GlifYazisi {
  return { aile: gomulu ? `"${GOMULU_AILE[y.yaziTipi]}", ${MONO}` : MONO, kalin: y.kalinlik === 'kalin' }
}

/** Sistem yazdırması HTML'inin @font-face kuralları (aynı origin dosyaları; CSP `default-src 'self'`). */
export function yaziTipiCss(y: FisYazisi): string {
  return gerekliAgirliklar(y)
    .map((w) => `@font-face { font-family: "${GOMULU_AILE[y.yaziTipi]}"; src: url("${YAZI_TIPI_DOSYALARI[y.yaziTipi][w]}") format("woff2"); font-weight: ${w}; font-style: normal; font-display: block; }`)
    .join('\n  ')
}
