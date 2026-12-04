/**
 * Cari alt kayıtlarının (adres, not, telefon, banka hesabı, ödeme kartı) kart
 * içi anahtarı: telde `row_key` (int64), görünüm modelinde metin `uid`
 * (boş = yeni satır). Alt tabloda gerçek uid kolonu yoktur.
 */
export const satirAnahtariOku = (k: bigint): string => (k ? String(k) : '')
export const satirAnahtariYaz = (uid: string | undefined): bigint => (uid ? BigInt(uid) : 0n)
