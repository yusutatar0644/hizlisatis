// Tasarımcıların metin yardımcıları. Hızlı Satış'ın tasarımcıları bazı özellik adlarını etiket
// tasarımcısının anahtarlarından okur (`EtiketTasarim.Oz.*`); etiket kapsam dışı olduğu için (Y10)
// bu anahtarlar metin dosyasında yoktur. Eksik anahtarda düz Türkçe yazılmaz: değerler varsa
// onlar, yoksa anahtarın son parçası görünür (raporda eksik anahtar olarak bildirilir).
import { metinVarMi, t, type MetinAnahtari } from '@/metin'

const TR = 'tr-TR'

/** Çalışma anında kurulan anahtarın metni; anahtar yoksa yedek. */
export function m(anahtar: string, ...degerler: Array<string | number>): string {
  if (metinVarMi(anahtar)) return t(anahtar, ...degerler)
  if (degerler.length > 0) return degerler.map((d) => (typeof d === 'number' ? d.toLocaleString(TR) : d)).join(' · ')
  return anahtar.slice(anahtar.lastIndexOf('.') + 1)
}

/** Türkçe büyük harf (Avalonia `ToUpper(tr-TR)`). */
export function buyuk(s: string): string {
  return s.toLocaleUpperCase(TR)
}

/** RFC 3339 zamanı yerel "gg.aa.yyyy SS:dd"; okunamazsa olduğu gibi. */
export function tarihSaat(ham: string): string {
  const d = new Date(ham)
  if (!ham || Number.isNaN(d.getTime())) return ham
  const iki = (n: number) => String(n).padStart(2, '0')
  return `${iki(d.getDate())}.${iki(d.getMonth() + 1)}.${d.getFullYear()} ${iki(d.getHours())}:${iki(d.getMinutes())}`
}

/** Çalışma anında kurulan, metin dosyasında VAR OLAN anahtar (bilinmeyen anahtar `t` gibi hata verir). */
export function td(anahtar: string, ...degerler: Array<string | number>): string {
  return t(anahtar as MetinAnahtari, ...degerler)
}
