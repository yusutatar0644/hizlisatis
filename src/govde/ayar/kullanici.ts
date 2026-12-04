// Kullanıcı kartının görünüm modeli ve girdi kurucuları (G34, Y3): ekran tel girdisini kendisi
// kurmaz. Hızlı Satış Programı'nın `KullaniciKarti` kurallarıyla aynıdır.
import { AyarHatasi } from './hata'
import { erisimKisitiGirdisi, ipListesiHatasi, takvimHatasi, type ErisimAraligi } from './erisim-kisiti'

export const ROL_ADMIN = 1
export const ROL_MAGAZA_YONETICISI = 2
export const ROL_PERSONEL = 3
export const SIFRE_EN_AZ_UZUNLUK = 8
/** Yönetici şifre sıfırlamasının atadığı geçici şifre (ilk girişte değiştirmesi istenir). */
export const GECICI_KULLANICI_SIFRESI = 'Hesap123!'

export function rolAdi(rol: number): string {
  return rol === ROL_ADMIN ? 'Admin' : rol === ROL_MAGAZA_YONETICISI ? 'Mağaza Yöneticisi' : rol === ROL_PERSONEL ? 'Personel' : String(rol)
}

export type GirisGuvenligi = 'standart' | 'dogrulama-zorunlu' | 'giriste-kod'
/** Seçicinin sırası (indeks = tel sırası). */
export const GIRIS_GUVENLIGI_SIRASI: readonly GirisGuvenligi[] = ['standart', 'dogrulama-zorunlu', 'giriste-kod']

/** Bir kullanıcı kaydı (liste satırı + form modeli). */
export interface KullaniciItem {
  uid: string
  username: string
  fullName: string
  email: string
  cepTel: string
  telegramChatId: string
  /** Kartın ham data JSON'u: bilinmeyen anahtarlar kayıtta korunur. */
  dataJson: string
  roleType: number
  subeUid: string
  personelUid: string
  /** Yetki kodları JSON dizisi. */
  permissions: string
  reasonPermissions: string
  varsayilanKasaUid: string
  status: boolean
  lastLogin: string
  epostaDogrulandi: boolean
  epostaDogrulamaZamani: string
  girisGuvenligi: GirisGuvenligi
  guvenilirCihazIzni: boolean
  erisimIpListesi: string[]
  erisimTakvimi: ErisimAraligi[]
}

/** Create/update girişi. */
export interface KullaniciInput {
  fullName: string
  email: string
  cepTel: string
  telegramChatId: string
  dataJson: string
  roleType: number
  subeUid: string
  personelUid: string
  permissions: string
  reasonPermissions: string
  varsayilanKasaUid: string
  status: boolean
  /** PATCH: undefined = gönderilmez. */
  girisGuvenligi?: GirisGuvenligi
  guvenilirCihazIzni?: boolean
  erisimIpListesi?: string[]
  erisimTakvimi?: ErisimAraligi[]
}

/** Yetki dizisi — "x.y" biçimli metinler; bozuk JSON boş küme. */
export function yetkileriOku(ham: string | null | undefined): string[] {
  if (!ham || !ham.trimStart().startsWith('[')) return []
  try {
    const d: unknown = JSON.parse(ham)
    if (!Array.isArray(d)) return []
    return [...new Set(d.filter((k): k is string => typeof k === 'string' && k.includes('.')))]
  } catch {
    return []
  }
}

/** Kayıt biçimi: Personel rolünde sıralı kod dizisi, öteki rollerde boş dizi. */
export function yetkiJson(rol: number, yetkiler: Iterable<string>): string {
  return rol === ROL_PERSONEL ? JSON.stringify([...new Set(yetkiler)].sort()) : '[]'
}

/** "Gerekçe sor": Personel'de yetki listesiyle kesişim, yönetici rollerinde aynen; sıralı. */
export function gerekceJson(rol: number, gerekce: Iterable<string>, yetkiler: Iterable<string>): string {
  let kodlar = [...new Set(gerekce)]
  if (rol === ROL_PERSONEL) {
    const y = new Set(yetkiler)
    kodlar = kodlar.filter((k) => y.has(k))
  }
  return JSON.stringify(kodlar.sort())
}

/** data_json: bilinmeyen anahtarlar korunur, formun iki anahtarı (cepTel, telegramChatId) yazılır. */
export function veriJson(mevcut: string, cepTel: string, telegramChatId: string): string {
  let kok: Record<string, unknown> = {}
  try {
    const d: unknown = JSON.parse(mevcut || '{}')
    if (d && typeof d === 'object' && !Array.isArray(d)) kok = d as Record<string, unknown>
  } catch {
    /* bozuk içerik boş sayılır */
  }
  return JSON.stringify({ ...kok, cepTel: cepTel.trim(), telegramChatId: telegramChatId.trim() })
}

export function veriCoz(dataJson: string): { cepTel: string; telegramChatId: string } {
  try {
    const d = JSON.parse(dataJson || '{}') as Record<string, unknown>
    return {
      cepTel: typeof d.cepTel === 'string' ? d.cepTel : '',
      telegramChatId: typeof d.telegramChatId === 'string' ? d.telegramChatId : '',
    }
  } catch {
    return { cepTel: '', telegramChatId: '' }
  }
}

/** Formun alanları (ekranın tuttuğu durum). */
export interface KullaniciFormu {
  kullaniciAdi: string
  sifre: string
  adSoyad: string
  email: string
  cepTel: string
  telegramChatId: string
  rol: number
  magazaUid: string
  personelUid: string
  kasaUid: string
  aktif: boolean
  yetkiler: ReadonlySet<string>
  gerekce: ReadonlySet<string>
  girisGuvenligi: GirisGuvenligi
  guvenilirCihazIzni: boolean
  ipSatirlari: string[]
  /** Saat kuralı açıksa 7 gün kutusunun metni; kapalıysa null. */
  gunKutulari: string[] | null
}

/**
 * Kayıt girdisini kurar. Zorunlular ve erişim kısıtı yerelde sınanır (bağlayıcı denetim
 * sunucudadır). `onceki` null ise yeni kart. Giriş güvenliği ve erişim kısıtı yalnız sistem
 * yöneticisinden ve yalnız değişince gider.
 */
export function kullaniciGirdisiKur(
  f: KullaniciFormu,
  onceki: KullaniciItem | null,
  sistemYoneticisi: boolean,
  takvimKur: (kutular: string[]) => ErisimAraligi[],
): KullaniciInput {
  if (!f.kullaniciAdi.trim()) throw new AyarHatasi('Kullanıcı adı zorunludur.')
  if (!f.adSoyad.trim()) throw new AyarHatasi('Ad soyad zorunludur.')
  if (!f.email.trim()) throw new AyarHatasi('E-posta zorunludur.')
  if (!onceki && f.sifre.trim().length < SIFRE_EN_AZ_UZUNLUK) {
    throw new AyarHatasi(`Şifre en az ${SIFRE_EN_AZ_UZUNLUK} karakter olmalıdır.`)
  }
  if (!f.magazaUid) throw new AyarHatasi('Mağaza zorunludur.')
  if (!f.kasaUid) throw new AyarHatasi('Varsayılan kasa zorunludur — kullanıcının mağazasının aktif bir kasasını seçin.')
  let kisit: ReturnType<typeof erisimKisitiGirdisi> = {}
  if (sistemYoneticisi) {
    const ip = f.ipSatirlari
    const takvim = f.gunKutulari ? takvimKur(f.gunKutulari) : []
    const hata = ipListesiHatasi(ip) ?? takvimHatasi(takvim)
    if (hata) throw new AyarHatasi(hata)
    kisit = erisimKisitiGirdisi(
      true,
      onceki ? { ipListesi: onceki.erisimIpListesi, takvim: onceki.erisimTakvimi } : null,
      { ipListesi: ip, takvim },
    )
  }
  return {
    fullName: f.adSoyad.trim(),
    email: f.email.trim(),
    cepTel: f.cepTel.trim(),
    telegramChatId: f.telegramChatId.trim(),
    dataJson: veriJson(onceki?.dataJson ?? '', f.cepTel, f.telegramChatId),
    roleType: f.rol,
    subeUid: f.magazaUid,
    personelUid: f.personelUid,
    permissions: yetkiJson(f.rol, f.yetkiler),
    reasonPermissions: gerekceJson(f.rol, f.gerekce, f.yetkiler),
    varsayilanKasaUid: f.kasaUid,
    status: onceki ? f.aktif : true,
    ...girisGuvenligiGirdisi(sistemYoneticisi, onceki, f),
    ...kisit,
  }
}

/** Yalnız sistem yöneticisi ve yalnız DEĞİŞEN değer gönderilir (PATCH). */
export function girisGuvenligiGirdisi(
  sistemYoneticisi: boolean,
  onceki: Pick<KullaniciItem, 'girisGuvenligi' | 'guvenilirCihazIzni'> | null,
  secim: { girisGuvenligi: GirisGuvenligi; guvenilirCihazIzni: boolean },
): Pick<KullaniciInput, 'girisGuvenligi' | 'guvenilirCihazIzni'> {
  if (!sistemYoneticisi) return {}
  const eskiSeviye = onceki?.girisGuvenligi ?? 'standart'
  const eskiCihaz = onceki?.guvenilirCihazIzni ?? true
  return {
    ...(secim.girisGuvenligi !== eskiSeviye ? { girisGuvenligi: secim.girisGuvenligi } : {}),
    ...(secim.guvenilirCihazIzni !== eskiCihaz ? { guvenilirCihazIzni: secim.guvenilirCihazIzni } : {}),
  }
}

export type KullaniciAramaAlani = 'tumu' | 'adSoyad' | 'kullanici' | 'email' | 'telefon'
export type KullaniciDurumSuzgeci = 'tumu' | 'aktif' | 'pasif'

/** Türkçe büyük/küçük harf ve aksan duyarsız karşılaştırma için normal biçim. */
function normal(m: string): string {
  return m.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i').trim()
}

/** Liste süzgeci: arama alanı + terim + durum. */
export function kullaniciSuz(
  liste: readonly KullaniciItem[],
  alan: KullaniciAramaAlani,
  terim: string,
  durum: KullaniciDurumSuzgeci,
): KullaniciItem[] {
  const a = normal(terim)
  const uyar = (m: string) => normal(m).includes(a)
  const eslesir = (k: KullaniciItem) => {
    switch (alan) {
      case 'adSoyad': return uyar(k.fullName)
      case 'kullanici': return uyar(k.username)
      case 'email': return uyar(k.email)
      case 'telefon': return uyar(k.cepTel)
      default: return uyar(k.fullName) || uyar(k.username) || uyar(k.email) || uyar(k.cepTel)
    }
  }
  return liste.filter((k) => (durum === 'tumu' || k.status === (durum === 'aktif')) && eslesir(k))
}
