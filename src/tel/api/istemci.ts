/**
 * TicariCore API istemci çekirdeği — üç head'in paylaştığı taşıyıcı ayarları.
 *
 * Bu dosya PLATFORMDAN BAĞIMSIZDIR: `localStorage`, `window` ve `import.meta`
 * gibi tarayıcıya özgü hiçbir şeye doğrudan dokunmaz. Böylece aynı kaynak üç
 * head tarafından da tüketilir — TicariApp, HizliSatis ve MobileApp. Platforma
 * özgü iki şey host uygulamadan enjekte edilir:
 *
 *   apiYapilandir({
 *     baseUrl: 'http://192.168.1.20:6210',   // mobilde mutlak; web'de '' (same-origin)
 *     getToken: async () => (await loadTokens())?.token ?? null,
 *   })
 *
 * Web geriye uyumluluğu: hiçbir şey yapılandırılmazsa istemci eskisi gibi
 * davranır — baseUrl '' (Vite dev sunucusu backend yollarını proxy'ler) ve
 * token `localStorage`'tan `apiTokenDeposu()` ile verilen anahtardan okunur.
 *
 * Tel katmanları bu çekirdeğin ÜSTÜNDE yaşar: Connect istemcisi (api/connect.ts)
 * baseUrl + token + 401 kancasını buradan alır; REST uçları (POST /api/upload gibi)
 * apiBaseUrl + authToken ile başlık kurar. Firma kuralı (G44; TicariCore
 * interceptor/tenant.go): firma isteğin Host'undan çözülür, istemci firma
 * başlığı göndermez; oturumlu istekte token'ın firması host'unkiyle eşleşmelidir.
 */

export type TokenGetter = () => string | null | undefined | Promise<string | null | undefined>

export interface IstemciAyar {
  /**
   * Backend kökü. Web'de '' bırakılır (same-origin, dev'de Vite proxy'ler).
   * Mobil/uzak bağlamda mutlak adres zorunludur; cihazda `localhost` telefonun
   * kendisidir.
   */
  baseUrl?: string
  /** Oturum token'ını döndürür. Senkron veya asenkron olabilir. */
  getToken?: TokenGetter
  /**
   * Sunucu oturumu reddettiğinde çağrılır (Unauthenticated / HTTP 401). Host
   * burada oturumu temizleyip giriş ekranına düşebilir.
   */
  onUnauthorized?: () => void
}

let baseUrl = ''
let getToken: TokenGetter | null = null
let onUnauthorized: (() => void) | null = null

/** Host uygulamanın taşıyıcısını tanıtır (açılışta bir kez çağrılır). */
export function apiYapilandir(cfg: IstemciAyar): void {
  if (cfg.baseUrl !== undefined) baseUrl = cfg.baseUrl.replace(/\/+$/, '')
  if (cfg.getToken !== undefined) getToken = cfg.getToken
  if (cfg.onUnauthorized !== undefined) onUnauthorized = cfg.onUnauthorized
}

/**
 * Yalnız web için kısayol: token'ı `localStorage`'taki verilen anahtardan okur.
 * Anahtarı head verir (Ticari markanın `depoOneki`'nden türetir); varsayılanı
 * yoktur. (localStorage olmayan ortamda `apiYapilandir({ getToken })`.)
 */
export function apiTokenDeposu(storageKey: string): void {
  getToken = () => {
    if (typeof localStorage === 'undefined') return null
    try {
      const raw = localStorage.getItem(storageKey)
      return raw ? ((JSON.parse(raw)?.token as string | undefined) ?? null) : null
    } catch {
      return null
    }
  }
}

/**
 * Backend kökü — REST uçları (POST /api/upload gibi) için. Web'de ''
 * (same-origin; dev'de Vite proxy'ler), mobilde apiYapilandir'daki mutlak adres.
 */
export function apiBaseUrl(): string {
  return baseUrl
}

/**
 * Oturum reddi kancasını tetikler. Connect istemcisi (api/connect.ts) 401
 * karşılığı `Unauthenticated` kodunu görünce bu kancayı çağırır — tüm tel
 * katmanları tek oturum-düşürme davranışını paylaşır.
 */
export function yetkisizOturumBildir(): void {
  onUnauthorized?.()
}

/** Mevcut oturum token'ı — REST uçlarının Authorization başlığı için. */
export async function authToken(): Promise<string | null> {
  if (!getToken) return null
  try {
    return (await getToken()) ?? null
  } catch {
    return null
  }
}

/**
 * Ağ katmanı hatası — sunucuya hiç ulaşılamadı. Mesajdaki "network" imzası
 * çevrimdışı algılamanın (HizliSatis isNetworkError → outbox) SÖZLEŞMESİDİR,
 * sınıf eklenmiş olması imzayı kaldırmaz.
 */
export class AgHatasi extends Error {}

/**
 * Oturum/yetki hatası — yeniden denenmemeli (401 kancası zaten oturumu
 * düşürür; retry yalnız gecikme üretir). TanStack Query retry politikası
 * `isYetkiHatasi` ile bu sınıfa bakar.
 */
export class YetkiHatasi extends Error {}

export function isYetkiHatasi(e: unknown): boolean {
  return e instanceof YetkiHatasi
}
