// Kimlik tel tipleri → görünüm modelleri (G34). Sayfalar bu dosyanın
// çıktılarını tüketir; tel tipi sayfa katmanına geçmez.
import { timestampDate, type Timestamp } from '@bufbuild/protobuf/wkt'
import { hakCoz, kullaniciCoz, epostaDurumuCoz, type HakGorunumu, type KullaniciGorunumu, type EpostaDurumu } from '@/govde/oturum/baglam'
import { epostaAdimiCoz, type EpostaAdimi, type IkinciAdim, type KodGonderimi } from '@/govde/oturum/eposta'
import type { GirisYaniti } from '@/govde/oturum/giris-akisi'
import type { LoginResult, SessionContext, User } from '@/tel/rpc/ticari/v1/kimlik/ortak_kimlik_pb'

function tarih(t: Timestamp | undefined): Date | null {
  return t ? timestampDate(t) : null
}

export function kullaniciEsle(u: User): KullaniciGorunumu {
  return kullaniciCoz({
    uid: u.uid,
    storeUid: u.storeUid,
    username: u.username,
    email: u.email,
    fullName: u.fullName,
    roleType: u.roleType,
    permissions: u.permissions,
    defaultPayAccountUid: u.defaultPayAccountUid,
    reasonPermissions: u.reasonPermissions,
    emailConfirmed: u.emailConfirmed,
  })
}

export function hakEsle(c: SessionContext): HakGorunumu {
  return hakCoz({
    capabilities: c.capabilities,
    readOnly: c.readOnly,
    companyModules: c.companyModules,
    emailStep: c.emailStep,
    maskedEmail: c.maskedEmail,
    lisansBitisi: tarih(c.licenseExpiresAt),
    erisimBitisi: tarih(c.accessEndsAt),
  })
}

export function epostaDurumuEsle(c: SessionContext | undefined): EpostaDurumu {
  return c ? epostaDurumuCoz({ emailStep: c.emailStep, maskedEmail: c.maskedEmail }) : { adim: 'yok', maskeliEposta: '' }
}

/** Giriş/kod doğrulama yanıtı. Belirteç ana süreçtedir; ekrana yalnız varlığı ("*") iner. */
export function girisYanitiEsle(y: LoginResult | undefined): GirisYaniti {
  if (!y) throw new Error('Sunucu giriş yanıtı boş döndü.')
  const ikinciAdim: IkinciAdim | null = y.secondFactorRequired
    ? {
        bilet: y.loginChallenge,
        maskeliEposta: y.context?.maskedEmail ?? '',
        kodSuresiSn: y.codeExpiresInSeconds,
        yenidenGonderSn: y.codeRetryAfterSeconds,
        cihazHatirlanabilir: y.trustedDeviceAllowed,
      }
    : null
  const e = epostaDurumuEsle(y.context)
  return {
    oturumAcik: y.token.length > 0,
    sifreDegismeli: y.mustChangePassword,
    ikinciAdim,
    epostaAdimi: e.adim,
    maskeliEposta: e.maskeliEposta,
  }
}

export function kodGonderimiEsle(y: { maskedEmail: string; retryAfterSeconds: number; expiresInSeconds: number }): KodGonderimi {
  return { maskeliEposta: y.maskedEmail, yenidenGonderSn: y.retryAfterSeconds, sureSn: y.expiresInSeconds }
}

/** E-posta doğrulamasının sonucu: güncel kart ve kalan adım. */
export interface EpostaDogrulamaSonucu {
  kullanici: KullaniciGorunumu | null
  adim: EpostaAdimi
  maskeliEposta: string
}

export function epostaDogrulamaEsle(y: { user?: User; emailStep: number; maskedEmail: string }): EpostaDogrulamaSonucu {
  return { kullanici: y.user ? kullaniciEsle(y.user) : null, adim: epostaAdimiCoz(y.emailStep), maskeliEposta: y.maskedEmail }
}

/** Ben yanıtının görünüm modeli. */
export interface OturumGoruntusu {
  kullanici: KullaniciGorunumu
  hak: HakGorunumu
  eposta: EpostaDurumu
  /** Son giriş zamanı (profil). */
  sonGiris: Date | null
}

export function oturumEsle(y: { user?: User; context?: SessionContext }): OturumGoruntusu {
  if (!y.user || !y.context) throw new Error('Sunucu oturum bağlamını göndermedi.')
  return { kullanici: kullaniciEsle(y.user), hak: hakEsle(y.context), eposta: epostaDurumuEsle(y.context), sonGiris: tarih(y.user.lastLogin) }
}

/** Profil kartı (Profilim penceresi). */
export interface ProfilKarti {
  kullaniciAdi: string
  adSoyad: string
  eposta: string
  epostaDogrulandi: boolean
  rolTipi: number
  sonGiris: Date | null
  cepTel: string
}

export function profilEsle(y: { user?: User; cepTel: string }): ProfilKarti {
  const u = y.user
  if (!u) throw new Error('Sunucu profil kartını göndermedi.')
  return {
    kullaniciAdi: u.username ?? '',
    adSoyad: u.fullName,
    eposta: u.email ?? '',
    epostaDogrulandi: u.emailConfirmed,
    rolTipi: u.roleType,
    sonGiris: tarih(u.lastLogin),
    cepTel: y.cepTel,
  }
}
