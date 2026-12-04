// Pencere güvenliği ve adres denetimi (Y2). Ekran yalnız `app://` özel
// protokolünden yüklenir; ekranın ağ isteği kayıtlı firma origin'i dışında
// reddedilir ve günlüğe yazılır. Yeni pencere, dış gezinme ve izin istekleri
// kapalıdır.
import { app, protocol, session, type BrowserWindow, type WebContents } from 'electron'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, relative } from 'node:path'

export const SEMA = 'app'
export const KOK_ADRES = `${SEMA}://hizlipos`

export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "media-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-src 'self' blob:",
  "form-action 'none'",
].join('; ')

/** `app.whenReady` öncesi çağrılır. */
export function semaKaydet(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: SEMA, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
  ])
}

const TURLER: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wav': 'audio/wav',
}

/** `app://hizlipos/...` isteklerini derlenmiş ekran dizininden sunar. */
export function protokolKur(ekranDizini: string): void {
  protocol.handle(SEMA, async (istek) => {
    const u = new URL(istek.url)
    if (u.host !== 'hizlipos') return new Response('bulunamadı', { status: 404 })
    const yol = decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname)
    const tam = normalize(join(ekranDizini, yol))
    const goreli = relative(ekranDizini, tam)
    if (goreli.startsWith('..') || goreli.includes(':')) return new Response('yasak', { status: 403 })
    // Dosya doğrudan okunur: file:// isteği adres denetimine takılırdı.
    let icerik: Buffer
    try {
      icerik = await readFile(tam)
    } catch {
      return new Response('bulunamadı', { status: 404 })
    }
    const basliklar = new Headers({ 'content-type': TURLER[extname(tam)] ?? 'application/octet-stream' })
    if (extname(tam) === '.html') basliklar.set('content-security-policy', CSP)
    return new Response(new Uint8Array(icerik), { status: 200, headers: basliklar })
  })
}

export interface AdresDenetimi {
  /** Kayıtlı firma origin'i (yoksa null). */
  origin: () => string | null
  /** Geliştirme kipinde ekran sunucusunun origin'i. */
  gelistirmeOrigin: string | null
  reddedildi: (adres: string) => void
}

/** İsteğin izinli olup olmadığına karar verir; saf işlev, testlidir. */
export function izinliMi(adres: string, kayitli: string | null, gelistirme: string | null): boolean {
  let u: URL
  try {
    u = new URL(adres)
  } catch {
    return false
  }
  if (u.protocol === `${SEMA}:`) return u.host === 'hizlipos'
  if (u.protocol === 'data:' || u.protocol === 'blob:' || u.protocol === 'devtools:') return true
  if (gelistirme) {
    const g = new URL(gelistirme)
    if (u.host === g.host && (u.protocol === g.protocol || u.protocol === 'ws:' || u.protocol === 'wss:')) return true
  }
  if (kayitli && u.origin === kayitli) return true
  return false
}

export function adresDenetimiKur(d: AdresDenetimi): void {
  const s = session.defaultSession
  s.webRequest.onBeforeRequest((ayrinti, geri) => {
    const izin = izinliMi(ayrinti.url, d.origin(), d.gelistirmeOrigin)
    if (!izin) d.reddedildi(ayrinti.url)
    geri({ cancel: !izin })
  })
  s.setPermissionRequestHandler((_wc, _izin, geri) => geri(false))
  s.setPermissionCheckHandler(() => false)
  // Uzak yazı tipi, yazım denetimi sözlüğü gibi arka plan indirmeleri kapalı.
  s.setSpellCheckerEnabled(false)
}

/** Her pencereye: yeni pencere ve dış gezinme yasak. */
export function pencereKoru(w: BrowserWindow, gelistirmeOrigin: string | null): void {
  const wc: WebContents = w.webContents
  wc.setWindowOpenHandler(() => ({ action: 'deny' }))
  wc.on('will-navigate', (olay, adres) => {
    const u = new URL(adres)
    const izinli = u.protocol === `${SEMA}:` || (gelistirmeOrigin !== null && u.origin === gelistirmeOrigin)
    if (!izinli) olay.preventDefault()
  })
  wc.on('will-attach-webview', (olay) => olay.preventDefault())
}

export const PENCERE_TERCIHLERI = (kopru: string) => ({
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
  webSecurity: true,
  allowRunningInsecureContent: false,
  spellcheck: false,
  preload: kopru,
})

export function ekranDizini(): string {
  return join(app.getAppPath(), 'out', 'ekran')
}
