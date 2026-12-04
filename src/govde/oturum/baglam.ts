/**
 * Oturum bağlamının çözümü (G55, G69): sunucunun kullanıcı kartı ve oturum
 * bağlamı → ekranların okuduğu görünüm modeli. Tel tipine bağlı değildir;
 * eşleyici (`@/tel/api/oturum`) zaman damgalarını tarihe çevirip buraya verir.
 */
import { firmaModulleriCoz } from '@/govde/yetki/firma-modulu'
import { yetenekPolitikasiCoz } from '@/govde/yetki/yetenek-politikasi'
import { epostaAdimiCoz, type EpostaAdimi } from './eposta'

/** Sunucu kullanıcı kartının okunan alanları (tel `User`). */
export interface HamKullanici {
  uid: string
  storeUid?: string
  username?: string
  email?: string
  fullName: string
  roleType: number
  permissions?: string
  defaultPayAccountUid?: string
  reasonPermissions?: string
  emailConfirmed: boolean
}

/** Oturum bağlamının okunan alanları (tel `SessionContext`; zamanlar çözülmüş). */
export interface HamBaglam {
  capabilities: readonly unknown[]
  readOnly: boolean
  companyModules: readonly unknown[]
  emailStep: number
  maskedEmail: string
  lisansBitisi: Date | null
  erisimBitisi: Date | null
}

/** Kullanıcının görünüm modeli — `@/kabuk/oturum/baglam` `OturumKullanicisi` ile aynı biçim. */
export interface KullaniciGorunumu {
  uid: string
  kullaniciAdi: string
  adSoyad: string
  eposta: string
  epostaDogrulandi: boolean
  rolTipi: number
  magazaUid: string
  varsayilanKasaUid: string
  izinler: string | null
  gerekceIzinleri: string | null
}

/** Hak bağlamının görünüm modeli — `@/kabuk/oturum/baglam` `OturumHakBaglami` ile aynı biçim. */
export interface HakGorunumu {
  programlar: number
  moduller: string[]
  yetenekler: string[]
  firmaModulleri: string[]
  saltOkunur: boolean
  lisansBitisi: Date | null
  erisimBitisi: Date | null
}

/** Bağlamın oturum kapısına ilişkin kısmı. */
export interface EpostaDurumu {
  adim: EpostaAdimi
  maskeliEposta: string
}

export function kullaniciCoz(u: HamKullanici): KullaniciGorunumu {
  return {
    uid: u.uid,
    kullaniciAdi: u.username ?? '',
    adSoyad: u.fullName,
    eposta: u.email ?? '',
    epostaDogrulandi: u.emailConfirmed,
    rolTipi: u.roleType,
    magazaUid: u.storeUid ?? '',
    varsayilanKasaUid: u.defaultPayAccountUid ?? '',
    izinler: u.permissions ?? null,
    gerekceIzinleri: u.reasonPermissions ?? null,
  }
}

export function hakCoz(b: HamBaglam): HakGorunumu {
  const p = yetenekPolitikasiCoz(b.capabilities, b.readOnly)
  return {
    programlar: p.programlar,
    moduller: p.moduller,
    yetenekler: p.yetenekler,
    firmaModulleri: firmaModulleriCoz(b.companyModules),
    saltOkunur: p.saltOkunur,
    lisansBitisi: b.lisansBitisi,
    erisimBitisi: b.erisimBitisi,
  }
}

export function epostaDurumuCoz(b: Pick<HamBaglam, 'emailStep' | 'maskedEmail'>): EpostaDurumu {
  return { adim: epostaAdimiCoz(b.emailStep), maskeliEposta: b.maskedEmail }
}

function tarihAyni(a: Date | null, b: Date | null): boolean {
  return (a?.getTime() ?? null) === (b?.getTime() ?? null)
}

function listeAyni(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false
  const s = new Set(a)
  return b.every((x) => s.has(x))
}

/** İki hak bağlamı aynı mı (tazeleme gereksiz yeniden çizim yapmasın). */
export function hakAyniMi(a: HakGorunumu, b: HakGorunumu): boolean {
  return (
    a.programlar === b.programlar &&
    a.saltOkunur === b.saltOkunur &&
    listeAyni(a.moduller, b.moduller) &&
    listeAyni(a.yetenekler, b.yetenekler) &&
    listeAyni(a.firmaModulleri, b.firmaModulleri) &&
    tarihAyni(a.lisansBitisi, b.lisansBitisi) &&
    tarihAyni(a.erisimBitisi, b.erisimBitisi)
  )
}

/** İki kullanıcı görünümü aynı mı. */
export function kullaniciAyniMi(a: KullaniciGorunumu, b: KullaniciGorunumu): boolean {
  return (Object.keys(a) as Array<keyof KullaniciGorunumu>).every((k) => a[k] === b[k])
}

/** Kullanıcı adının baş harfi (çekmecedeki yuvarlak); boşsa "?". */
export function basHarf(ad: string): string {
  const a = ad.trim()
  return a.length > 0 ? a.slice(0, 1).toLocaleUpperCase('tr-TR') : '?'
}
