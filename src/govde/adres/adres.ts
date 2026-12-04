// Firma adresi biçimi (G44, Y2). Kullanıcı tam adresi yazar; kısa ad
// tamamlanmaz, adres rehberi yoktur. Tek biçim kuralı: https (yalnız loopback
// için http), kullanıcı bilgisi, sorgu ve parça yok. Yapıştırılan yol atılır,
// adres origin'e indirilir.

export const ADRES_GECERSIZ = 'Firma adresi geçersiz — https:// ile başlayan tam adresi yazın.'

function loopbackMi(host: string): boolean {
  const h = host.replace(/^\[|\]$/g, '')
  return h === 'localhost' || h === '::1' || /^127(\.\d{1,3}){3}$/.test(h)
}

/** Girdiyi firma origin'ine indirir; geçersizse hata fırlatır. */
export function originCoz(girdi: string | null | undefined): string {
  const a = (girdi ?? '').trim()
  let u: URL
  try {
    u = new URL(a)
  } catch {
    throw new Error(ADRES_GECERSIZ)
  }
  // Kısa ad ("firmaniz") URL olarak çözülmez; "firmaniz:1" gibi şemasız
  // girdiler de burada düşer.
  if (!/^https?:\/\//i.test(a)) throw new Error(ADRES_GECERSIZ)
  if (u.username || u.password || u.search || u.hash) throw new Error(ADRES_GECERSIZ)
  if (u.protocol === 'http:' && !loopbackMi(u.hostname)) throw new Error(ADRES_GECERSIZ)
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error(ADRES_GECERSIZ)
  if (!u.hostname) throw new Error(ADRES_GECERSIZ)
  return u.origin.toLowerCase()
}

export function adresGecerli(girdi: string | null | undefined): boolean {
  try {
    originCoz(girdi)
    return true
  } catch {
    return false
  }
}

/** İki adres aynı firma origin'i mi (sondaki eğik çizgi, yol, büyük harf fark sayılmaz). */
export function ayniOrigin(a: string | null | undefined, b: string | null | undefined): boolean {
  return adresGecerli(a) && adresGecerli(b) && originCoz(a) === originCoz(b)
}

/** Firma kimliği küçük harf UUID olmalıdır. */
export function firmaUidGecerli(uid: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(uid)
}

/**
 * gRPC yolu `/<paket>.<Servis>/<Metot>` biçiminde mi. Ana süreç yalnız
 * sözleşmenin `ticari.v1` yollarını iletir.
 */
export function rpcYoluGecerli(yol: string): boolean {
  return /^\/ticari\.v1\.[a-z]+\.[A-Z][A-Za-z0-9]*\/[A-Z][A-Za-z0-9]*$/.test(yol)
}
