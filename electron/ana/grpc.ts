// Ana süreçteki native gRPC (HTTP/2) istemcisi. Ekran gRPC çerçevesini
// connect'in gRPC protokolüyle kendisi kurar; bu modül ham isteği yalnız
// kayıtlı firma origin'ine iletir (Y2). Origin başına tek HTTP/2 oturumu
// tutulur; 20 sn'de bir canlılık sinyali gönderilir.
import http2 from 'node:http2'
import tls from 'node:tls'

export interface HamIstek {
  origin: string
  yol: string
  basliklar: Array<[string, string]>
  govde: Uint8Array
  /** İsteğin üst süresi (ms); grpc-timeout'tan biraz uzun tutulur. */
  sureMs: number
}

export interface HamYanit {
  durum: number
  basliklar: Array<[string, string]>
  govde: Uint8Array
  sonBasliklar: Array<[string, string]>
}

/** Ağ katmanı hatası: sunucuya ulaşılamadı, TLS, zaman aşımı, kopma. */
export class AgKatmaniHatasi extends Error {}

const CANLILIK_MS = 20_000

let guvenilenler: string[] | null = null
function sertifikalar(): string[] | undefined {
  // Varsayılan Node köklerine işletim sisteminin güvendiği kökler eklenir:
  // kurumsal ağdaki ara sertifika ve yerel geliştirme kökü de geçer.
  if (guvenilenler) return guvenilenler
  try {
    const getir = (tls as unknown as { getCACertificates?: (t: string) => string[] }).getCACertificates
    if (!getir) return undefined
    guvenilenler = [...new Set([...getir('default'), ...getir('system'), ...getir('extra')])]
    return guvenilenler
  } catch {
    return undefined
  }
}

const oturumlar = new Map<string, http2.ClientHttp2Session>()

function oturumAl(origin: string): http2.ClientHttp2Session {
  const var_ = oturumlar.get(origin)
  if (var_ && !var_.closed && !var_.destroyed) return var_
  const ca = sertifikalar()
  const s = http2.connect(origin, ca ? { ca } : {})
  const sinyal = setInterval(() => {
    if (s.closed || s.destroyed) return
    s.ping(() => {})
  }, CANLILIK_MS)
  sinyal.unref()
  const temizle = () => {
    clearInterval(sinyal)
    if (oturumlar.get(origin) === s) oturumlar.delete(origin)
  }
  s.on('close', temizle)
  s.on('goaway', temizle)
  s.on('error', temizle)
  s.unref()
  oturumlar.set(origin, s)
  return s
}

export function oturumlariKapat(): void {
  for (const s of oturumlar.values()) s.close()
  oturumlar.clear()
}

function basliklardan(h: http2.IncomingHttpHeaders): Array<[string, string]> {
  const sonuc: Array<[string, string]> = []
  for (const [k, v] of Object.entries(h)) {
    if (k.startsWith(':') || v === undefined) continue
    if (Array.isArray(v)) for (const t of v) sonuc.push([k, t])
    else sonuc.push([k, String(v)])
  }
  return sonuc
}

/** Ham gRPC isteği gönderir; yanıt gövdesini ve son başlıkları toplar. */
export function hamCagir(istek: HamIstek): Promise<HamYanit> {
  return new Promise((coz, reddet) => {
    let oturum: http2.ClientHttp2Session
    try {
      oturum = oturumAl(istek.origin)
    } catch (e) {
      reddet(new AgKatmaniHatasi(e instanceof Error ? e.message : String(e)))
      return
    }
    const basliklar: http2.OutgoingHttpHeaders = {
      ':method': 'POST',
      ':path': istek.yol,
    }
    for (const [k, v] of istek.basliklar) basliklar[k] = v
    let akim: http2.ClientHttp2Stream
    try {
      akim = oturum.request(basliklar, { endStream: false })
    } catch (e) {
      oturumlar.delete(istek.origin)
      reddet(new AgKatmaniHatasi(e instanceof Error ? e.message : String(e)))
      return
    }
    let durum = 0
    let yanitBasliklari: Array<[string, string]> = []
    let sonBasliklar: Array<[string, string]> = []
    const parcalar: Buffer[] = []
    let bitti = false
    const zaman = setTimeout(() => {
      if (bitti) return
      bitti = true
      akim.close(http2.constants.NGHTTP2_CANCEL)
      reddet(new AgKatmaniHatasi('zaman aşımı'))
    }, istek.sureMs)
    akim.on('response', (h) => {
      durum = Number(h[':status'] ?? 0)
      yanitBasliklari = basliklardan(h)
    })
    akim.on('trailers', (h) => {
      sonBasliklar = basliklardan(h)
    })
    akim.on('data', (p: Buffer) => parcalar.push(p))
    akim.on('end', () => {
      if (bitti) return
      bitti = true
      clearTimeout(zaman)
      coz({ durum, basliklar: yanitBasliklari, govde: new Uint8Array(Buffer.concat(parcalar)), sonBasliklar })
    })
    akim.on('error', (e) => {
      if (bitti) return
      bitti = true
      clearTimeout(zaman)
      oturumlar.delete(istek.origin)
      reddet(new AgKatmaniHatasi(e.message))
    })
    akim.end(Buffer.from(istek.govde))
  })
}

// ── gRPC çerçevesi ──

/** Mesajı gRPC uzunluk önekli çerçeveye koyar (sıkıştırmasız). */
export function cercevele(mesaj: Uint8Array): Uint8Array {
  const c = new Uint8Array(5 + mesaj.length)
  new DataView(c.buffer).setUint32(1, mesaj.length)
  c.set(mesaj, 5)
  return c
}

/** Gövdeyi çerçevelere ayırır; sıkıştırılmış çerçeve varsa hata verir. */
export function cerceveCoz(govde: Uint8Array): Uint8Array[] {
  const sonuc: Uint8Array[] = []
  let i = 0
  const dv = new DataView(govde.buffer, govde.byteOffset, govde.byteLength)
  while (i + 5 <= govde.length) {
    const bayrak = govde[i]
    const boy = dv.getUint32(i + 1)
    if (bayrak & 1) throw new Error('sıkıştırılmış gRPC çerçevesi beklenmiyordu')
    if (i + 5 + boy > govde.length) throw new Error('eksik gRPC çerçevesi')
    sonuc.push(govde.subarray(i + 5, i + 5 + boy))
    i += 5 + boy
  }
  if (i !== govde.length) throw new Error('bozuk gRPC çerçevesi')
  return sonuc
}

/** Yanıtın gRPC durumunu okur (trailers-only yanıtta başlıktadır). */
export function grpcDurumu(y: HamYanit): { kod: number; mesaj: string } {
  const bul = (ad: string) => y.sonBasliklar.find(([k]) => k === ad)?.[1] ?? y.basliklar.find(([k]) => k === ad)?.[1]
  const kod = bul('grpc-status')
  let mesaj = bul('grpc-message') ?? ''
  try {
    mesaj = decodeURIComponent(mesaj)
  } catch {
    /* olduğu gibi */
  }
  return { kod: kod === undefined ? (y.durum === 200 ? 2 : 14) : Number(kod), mesaj }
}
