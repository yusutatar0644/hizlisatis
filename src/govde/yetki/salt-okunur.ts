/**
 * Ticari vadesi dolmuş tenant'ın görünümü (G55 hak durumu tablosu).
 *
 * Sunucu `readOnly` bildirdiğinde yetkili insan sınırlı okur; yeni ticari
 * yazma, dış API/MCP ve yeni cihaz belgesi kapalıdır. Kapı sunucudadır ve
 * yazma isteğini sabit neden koduyla reddeder (G35); istemci yalnız
 * görünümü uyarlar: yazma yetkisi isteyen menü ve düğmeler kapalı görünür,
 * kabuk üst bantta durumu söyler.
 */

/** Kabuğun üst bandındaki metin. */
export const SALT_OKUNUR_BANT_METNI = 'Ticari vade doldu: yalnız okuma'

/**
 * Okuma sayılan yetki son ekleri (`invoice.read`, `customer.list`,
 * `cash.statement` …). Listede olmayan her kod yazma sayılır: bilinmeyen kod
 * salt okumada görünüm açmaz.
 */
const OKUMA_SONEKLERI = new Set(['read', 'list', 'balance', 'statement', 'movement', 'cost', 'daily_report'])

/** Tek yetki kodu okuma mı (son segment okuma son ekidir). */
export function okumaYetkisiMi(kod: string): boolean {
  const son = kod.slice(kod.lastIndexOf('.') + 1)
  return kod.includes('.') && OKUMA_SONEKLERI.has(son)
}

/**
 * Yetki değerlendiricisini salt okuma durumuna göre daraltır. Salt okumada
 * `a|b` biçimli koddan yalnız okuma kodları kalır; hiçbiri kalmazsa kapalıdır.
 * Salt okuma yoksa değerlendirici aynen döner.
 */
export function saltOkunurYetki(can: (kod: string) => boolean, saltOkunur: boolean): (kod: string) => boolean {
  if (!saltOkunur) return can
  return (kod: string) => {
    const okumalar = kod.split('|').filter(okumaYetkisiMi)
    return okumalar.length > 0 && can(okumalar.join('|'))
  }
}
