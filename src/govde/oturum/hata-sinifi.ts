/**
 * Hatanın sınıfı (Y1, Y7, G35). Ağ hatası "sunucuya ulaşılamıyor" uyarısıdır;
 * sunucunun oturum, yetki veya parola reddi ağ hatası sayılmaz, nedeniyle ayrı
 * görünür. Erişim kısıtı reddi (G70) oturumu kapatır. Sunucu reddi, ağ
 * kesintisi ve iptal hata kaydına bildirilmez; yalnız beklenmeyen hata gider.
 */
import { Code, ConnectError } from '@connectrpc/connect'
import { ErisilemezHatasi, ErisimReddiHatasi, RpcHatasi } from '@/tel/api/connect'
import { AgHatasi, YetkiHatasi } from '@/tel/api/istemci'
import { epostaNedenMesaji } from './eposta'

export type HataSinifi = 'ag' | 'sunucu' | 'erisim' | 'iptal' | 'beklenmeyen'

export function hataSinifi(e: unknown): HataSinifi {
  if (e instanceof ErisimReddiHatasi) return 'erisim'
  // Sunucuya ulaşıldı ve sabit nedenle "hizmet veremiyorum" dedi: nedeni sunucunundur.
  if (e instanceof ErisilemezHatasi) return 'sunucu'
  if (e instanceof AgHatasi) return 'ag'
  if (e instanceof RpcHatasi || e instanceof YetkiHatasi) return 'sunucu'
  if (e instanceof ConnectError && e.code === Code.Canceled) return 'iptal'
  if (e instanceof Error && e.name === 'AbortError') return 'iptal'
  return 'beklenmeyen'
}

/** Hata kaydına bildirilir mi (Y7): yalnız beklenmeyen hata. */
export function bildirilmeli(e: unknown): boolean {
  return hataSinifi(e) === 'beklenmeyen'
}

/** RpcHatasi'nın neden kodu; yoksa boş. */
export function nedenKodu(e: unknown): string {
  return e instanceof RpcHatasi ? e.neden : ''
}

/**
 * Sunucu reddinin kullanıcı cümlesi: e-posta/giriş kodu ailesinin neden kodu
 * varsa onun Türkçe cümlesi, yoksa sunucunun mesajı.
 */
export function sunucuMesaji(e: unknown): string {
  const n = nedenKodu(e)
  const m = n ? epostaNedenMesaji(n) : null
  if (m) return m
  return e instanceof Error ? e.message : String(e)
}
