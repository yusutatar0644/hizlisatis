/**
 * Türkçe sayı biçimleme ve ayrıştırma — saf fonksiyonlar (React/UI bağımlılığı YOK).
 *
 * Ayrı dosyada olmasının sebebi: bu mantık hem NumInput kutusunda hem de serbest
 * metin okuyan yerlerde (fiyat listesi, toplu fiyat, depo transferi) gerekiyor;
 * saf tutulunca doğrudan test edilebiliyor.
 */

import { Para } from './para'

const nf2 = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const nf3 = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })

/** sayiBicimle sayıyı Türkçe biçimde gösterir (0,00 / 0,000). */
export function sayiBicimle(n: number | Para, dec = 2): string {
  if (n instanceof Para) n = n.sayi()
  if (n == null || Number.isNaN(n)) return dec === 3 ? '0,000' : '0,00'
  return (dec === 3 ? nf3 : nf2).format(n)
}

/**
 * sayiDuzenleMetni bir sayıyı DÜZENLEME kutusuna yazılacak metne çevirir.
 *
 * Türkçe ondalık ayracı kullanır ve BİNLİK AYRACI KOYMAZ: kutuya yazılan metin,
 * sayiCoz'un okuduğu metinle aynı dili konuşmak zorundadır. Bu eşleşme
 * bozulduğunda kullanıcı kutuya girip çıkmakla değeri bozuyordu
 * (`String(83.3333333)` → "83.3333333" yazılıyor, çıkışta noktalar binlik
 * sanılıp siliniyor → 833333333).
 */
export function sayiDuzenleMetni(n: number | Para): string {
  if (n instanceof Para) return n.metin().replace('.', ',')
  if (n == null || Number.isNaN(n)) return ''
  return String(n).replace('.', ',')
}

/**
 * sayiCoz kullanıcı metnini sayıya çevirir. Hem "83,33" hem "83.33" hem de
 * binlik ayraçlı "1.234,56" / "1,234.56" kabul edilir.
 *
 * KURAL — ayracın anlamı konumdan çözülür:
 *   • İki ayraç birden varsa SONUNCUSU ondalıktır, diğeri binliktir
 *     ("1.234,56" → 1234.56 · "1,234.56" → 1234.56).
 *   • Tek tür ayraç birden çok kez geçiyorsa binliktir ("1.234.567" → 1234567).
 *   • Tek tür ayraç BİR kez geçiyorsa ONDALIKTIR ("83,33" ve "83.33" → 83.33).
 *
 * Son kural bilinçlidir: tek noktayı binlik saymak, düzenleme sırasında sessizce
 * 1000 kat hata üretir. Ondalık saymak en kötü ihtimalle gözle görülür bir fark
 * bırakır — sessiz veri bozulmasından iyidir.
 */
/** Ayraç kuralını sayı tipine indirmeden uygular. */
function sayiMetniniDuzlestir(ham: string | null | undefined): string {
  const s = (ham ?? '').trim().replace(/\s/g, '')
  if (s === '') return ''

  const virgul = s.lastIndexOf(',')
  const nokta = s.lastIndexOf('.')
  let duz = s

  if (virgul >= 0 && nokta >= 0) {
    const ondalik = virgul > nokta ? ',' : '.'
    const binlik = ondalik === ',' ? '.' : ','
    duz = s.split(binlik).join('').replace(ondalik, '.')
  } else if (virgul >= 0) {
    duz = (s.match(/,/g) ?? []).length > 1 ? s.split(',').join('') : s.replace(',', '.')
  } else if (nokta >= 0 && (s.match(/\./g) ?? []).length > 1) {
    duz = s.split('.').join('')
  }

  return duz
}

/** Kesin ondalık kullanıcı metni; bozuk değer sessizce sıfır olmaz. */
export function sayiMetniniCoz(ham: string): string {
  let s = sayiMetniniDuzlestir(ham)
  if (s.startsWith('.')) s = '0' + s
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(s)) throw new Error('Geçerli bir ondalık sayı yazın.')
  return s
}

export function sayiCoz(ham: string | null | undefined): number {
  const duz = sayiMetniniDuzlestir(ham)

  const v = Number.parseFloat(duz)
  return Number.isFinite(v) ? v : 0
}

/**
 * paraCoz kullanıcı metnini `Para`'ya çevirir — sayiCoz ile AYNI ayraç
 * kuralı (T5/M: tek çözümleyici), ama sayıdan geçmeden: yazılan haneler
 * olduğu gibi ondalığa iner. Boş ya da bozuk metin SIFIR'dır (kullanıcı
 * girdisi; telden gelen bozuk metnin aksine hata değil).
 */
export function paraCoz(ham: string | null | undefined): Para {
  const duz = sayiMetniniDuzlestir(ham)
  if (duz === '') return Para.SIFIR
  try {
    return Para.oku(duz)
  } catch {
    return Para.SIFIR
  }
}
