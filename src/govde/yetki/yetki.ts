// Oturum kullanıcısının yetkisi — HizliPOS kapılarının ortak sorusu (Hızlı
// Satış KullaniciYetkisi aynası). Admin ve mağaza yöneticisi her koda
// sahiptir; Personel yalnız kartındaki listeye. Mod süzgeci (G55) role
// bakmadan uygulanır. Ticari vade dolmuşsa (salt okunur) yazma kodları
// herkese kapalı görünür. Bağlayıcı kapı sunucudadır; burası kasiyerin kapalı
// kapıya boşuna yürümemesi içindir.
import { modYetkiGecerli } from './mod'
import { okumaYetkisiMi } from './salt-okunur'
import { YENI_YETKI_KODLARI, YETKI_SECENEKLERI } from './yetki-secenekleri'
import { parseYetkiler } from './yetkiler'

export const ROL = { Admin: 1, MagazaYoneticisi: 2, Personel: 3 } as const

export const KULLANICI_YETKISI = {
  /** Sepetten satır silme ve miktar azaltma. */
  PosSatirSil: 'pos.delete',
  /** Kesilmiş kasa fişini iptal etme. */
  PosFisIptal: 'pos.void',
  /** Normal satış faturası (1019). */
  SatisFaturasi: 'invoice.sales',
  /** Satış iade faturası (1020). */
  SatisIadeFaturasi: 'invoice.sales_return',
  /** Kayıtlı faturayı e-belge kuyruğuna verme. */
  EBelgeGonder: 'einvoice.send',
  /** Satış ekranında fiyat listesi seçme. */
  PosFiyatListesiSec: 'pos.price_list.select',
} as const

/** Yetki sorusunun gördüğü kullanıcı alanları (tel `User` yapısıyla uyumlu). */
export interface YetkiKullanicisi {
  roleType: number
  permissions?: string | null
  reasonPermissions?: string | null
}

/** Oturumun güncel bağlamı (G55): yetenekten türeyen bitler, modüller, salt okuma. */
export interface YetkiBaglami {
  programlar: number
  moduller: readonly string[]
  saltOkunur: boolean
}

export function yetkili(kullanici: YetkiKullanicisi | null | undefined, kod: string, baglam?: YetkiBaglami | null): boolean {
  if (!kod.trim()) throw new Error('yetki kodu boş')
  if (!kullanici) return false
  if (baglam?.saltOkunur) {
    if (kod.includes('|')) return kod.split('|').some((tek) => tek.length > 0 && yetkili(kullanici, tek, baglam))
    if (!okumaYetkisiMi(kod)) return false
  }
  if (!modYetkiGecerli(baglam?.programlar, kod, baglam?.moduller)) return false
  if (kullanici.roleType === ROL.Admin || kullanici.roleType === ROL.MagazaYoneticisi) return true
  const izinler = parseYetkiler(kullanici.permissions)
  return kod
    .split('|')
    .some((tek) => (YENI_YETKI_KODLARI.has(tek) ? izinler.has(tek) : (YETKI_SECENEKLERI[tek] ?? []).some((k) => izinler.has(k))))
}

/** Kod için gerekçe zorunlu mu (kullanıcı kartındaki "gerekçe sor" işareti). */
export function gerekceGerekli(kullanici: YetkiKullanicisi | null | undefined, kod: string): boolean {
  if (!kod.trim()) throw new Error('yetki kodu boş')
  if (!kullanici) return false
  return parseYetkiler(kullanici.reasonPermissions).has(kod)
}
