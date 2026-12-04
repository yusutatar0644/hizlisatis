/**
 * Giriş penceresinin "Hatırla" kutusu (Hızlı Satış `KasaAyarlari` KullaniciHatirla /
 * SonKullanici). Burada yalnız kullanıcı adı hatırlanır; "Şifreyi kaydet" ana süreçte,
 * şifreli ayrı kayıttır (Y1). Yönetici hesabı ("Admin") hatırlanmaz, şifresi de kaydedilmez.
 */

/** Yerel depodaki anahtarlar (Hızlı Satış ayar adlarıyla aynı). */
export const HATIRLA_ANAHTARLARI = { hatirla: 'KullaniciHatirla', sonKullanici: 'SonKullanici' } as const

/** Hatırlanmayan yönetici hesabı. */
export const YONETICI_KULLANICI = 'Admin'

export interface Hatirlanan {
  /** Kutu işaretli mi (varsayılan işaretli). */
  hatirla: boolean
  /** Kutuya gelecek kullanıcı adı; hatırlanmıyorsa boş. */
  kullanici: string
}

/** Ad hatırlanabilir mi: yönetici hesabı (büyük/küçük harf duyarsız) hatırlanmaz. */
export function hatirlanabilirMi(kullanici: string | null | undefined): boolean {
  const k = (kullanici ?? '').trim()
  return k.length > 0 && k.toLowerCase() !== YONETICI_KULLANICI.toLowerCase()
}

function mantiksal(v: string | null | undefined, varsayilan: boolean): boolean {
  if (v == null) return varsayilan
  const s = v.trim().toLowerCase()
  return s === 'true' || s === '1' ? true : s === 'false' || s === '0' ? false : varsayilan
}

/** Depodaki kayıtlardan kutunun ilk hâli. */
export function hatirlananiOku(kayitlar: Readonly<Record<string, string | null | undefined>>): Hatirlanan {
  const hatirla = mantiksal(kayitlar[HATIRLA_ANAHTARLARI.hatirla], true)
  const son = (kayitlar[HATIRLA_ANAHTARLARI.sonKullanici] ?? '').trim()
  return { hatirla, kullanici: hatirla && hatirlanabilirMi(son) ? son : '' }
}

/** Başarılı girişten sonra yazılacak kayıtlar: kutu kapalıysa ad silinir. */
export function hatirlaKayitlari(kullanici: string, hatirla: boolean): Record<string, string | null> {
  const k = kullanici.trim()
  return {
    [HATIRLA_ANAHTARLARI.hatirla]: hatirla ? 'True' : 'False',
    [HATIRLA_ANAHTARLARI.sonKullanici]: hatirla && hatirlanabilirMi(k) ? k : null,
  }
}
