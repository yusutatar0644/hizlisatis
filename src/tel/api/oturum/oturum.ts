// Kimlik uçları (G70): giriş, giriş kodu, e-posta doğrulama, Ben, çıkış,
// şifre ve profil. Sunucu çağrısı yalnız `rpcIstemci` iledir (Y2); belirteç
// ana süreçtedir. Giriş ve kod doğrulaması anonimdir, Ben ve çıkış oturum
// kancasını tetiklemez (kancasiz) — oturum düşmesini ana süreç bildirir.
import { RpcHatasi, rpcIstemci } from '@/tel/api/connect'
import { epostaNedenMesaji } from '@/govde/oturum/eposta'
import type { GirisYaniti } from '@/govde/oturum/giris-akisi'
import type { KodGonderimi } from '@/govde/oturum/eposta'
import type { ProfilGirdisi } from '@/govde/oturum/profil'
import { DogrulamaServisi } from '@/tel/rpc/ticari/v1/kimlik/dogrulama_pb'
import { OturumServisi } from '@/tel/rpc/ticari/v1/kimlik/oturum_pb'
import { ParolaServisi } from '@/tel/rpc/ticari/v1/kimlik/parola_pb'
import { ProfilServisi } from '@/tel/rpc/ticari/v1/kimlik/profil_pb'
import {
  epostaDogrulamaEsle,
  girisYanitiEsle,
  kodGonderimiEsle,
  oturumEsle,
  profilEsle,
  type EpostaDogrulamaSonucu,
  type OturumGoruntusu,
  type ProfilKarti,
} from './esleyici'

export * from './esleyici'

/**
 * E-posta/giriş kodu ailesinin neden kodu Türkçe cümleye çevrilir (G35); sınıf,
 * kod ve neden korunur — ekran dalı yine `neden`den kurulur.
 */
async function nedenli<T>(is: () => Promise<T>): Promise<T> {
  try {
    return await is()
  } catch (e) {
    if (e instanceof RpcHatasi) {
      const m = epostaNedenMesaji(e.neden)
      if (m) throw new RpcHatasi(e.kod, m, e.neden, e.ihlaller)
    }
    throw e
  }
}

/** Parola adımı. İstemci adı ve güvenilir cihaz değerini ana süreç ekler. */
export function girisYap(kullanici: string, sifre: string): Promise<GirisYaniti> {
  return nedenli(async () => {
    const y = await rpcIstemci(OturumServisi, { anonim: true }).baslat({ username: kullanici, password: sifre, client: '', trustedDeviceToken: '' })
    return girisYanitiEsle(y.login)
  })
}

/** "Girişte kod" adımı: doğrulanınca oturum açılır. */
export function girisKoduDogrula(bilet: string, kod: string, cihaziHatirla: boolean): Promise<GirisYaniti> {
  return nedenli(async () => {
    const y = await rpcIstemci(DogrulamaServisi, { anonim: true }).girisKoduDogrula({ loginChallenge: bilet, code: kod, rememberDevice: cihaziHatirla })
    return girisYanitiEsle(y.login)
  })
}

export function girisKoduYenidenGonder(bilet: string): Promise<KodGonderimi> {
  return nedenli(async () => kodGonderimiEsle(await rpcIstemci(DogrulamaServisi, { anonim: true }).girisKoduGonder({ loginChallenge: bilet })))
}

/** Boş adres karttaki adrese gönderir. */
export function epostaKoduGonder(eposta: string): Promise<KodGonderimi> {
  return nedenli(async () => kodGonderimiEsle(await rpcIstemci(DogrulamaServisi, { kancasiz: true }).epostaKoduGonder({ email: eposta })))
}

export function epostaDogrula(kod: string): Promise<EpostaDogrulamaSonucu> {
  return nedenli(async () => epostaDogrulamaEsle(await rpcIstemci(DogrulamaServisi, { kancasiz: true }).epostaDogrula({ code: kod })))
}

/** Ben: güncel kullanıcı kartı ve hak bağlamı. */
export async function oturumGetir(): Promise<OturumGoruntusu> {
  return oturumEsle(await rpcIstemci(OturumServisi, { kancasiz: true }).getir({}))
}

/** Sunucu oturumunu kapatır; ana süreç belirteci unutur. Ağ yoksa yerel unutma çağıranındır. */
export async function oturumKapat(): Promise<void> {
  await rpcIstemci(OturumServisi, { kancasiz: true }).kapat({})
}

export async function sifreDegistir(eski: string, yeni: string): Promise<void> {
  await rpcIstemci(ParolaServisi).degistir({ oldPassword: eski, newPassword: yeni })
}

export async function profilGetir(): Promise<ProfilKarti> {
  return profilEsle(await rpcIstemci(ProfilServisi).getir({}))
}

/**
 * Ad soyad ve cep telefonu yazılır. E-POSTA GÖNDERİLMEZ (G70): adres bu uçtan
 * değişmez, değişiklik kodla doğrulanır (`epostaKoduGonder` / `epostaDogrula`).
 */
export async function profilGuncelle(g: ProfilGirdisi): Promise<ProfilKarti> {
  return profilEsle(await rpcIstemci(ProfilServisi).guncelle({ fullName: g.adSoyad, email: '', cepTel: g.cepTel }))
}
