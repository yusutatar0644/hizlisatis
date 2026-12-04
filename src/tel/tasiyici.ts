// Ekranın Core taşıyıcısı (docs/kilavuz/mimari.md §Core taşıyıcısı): connect'in gRPC protokolü burada
// çerçeveyi ve hata zarfını kurar; ham HTTP/2 isteği köprüyle ana sürece
// gider. Adres ve belirteç ana süreçtedir; ekran bunları bilmez.
import { Code, ConnectError, type Interceptor, type Transport } from '@connectrpc/connect'
import { createTransport } from '@connectrpc/connect/protocol-grpc'
import type { UniversalClientFn } from '@connectrpc/connect/protocol'
import type { HamRpcIstegi, HamRpcSonucu } from '@/kopru-tipi'

/** Köprü yerine testte verilebilen iletici. */
export type Iletici = (istek: HamRpcIstegi) => Promise<HamRpcSonucu>

async function govdeTopla(govde: AsyncIterable<Uint8Array> | undefined): Promise<Uint8Array> {
  if (!govde) return new Uint8Array()
  const parcalar: Uint8Array[] = []
  let boy = 0
  for await (const p of govde) {
    parcalar.push(p)
    boy += p.length
  }
  const sonuc = new Uint8Array(boy)
  let i = 0
  for (const p of parcalar) {
    sonuc.set(p, i)
    i += p.length
  }
  return sonuc
}

async function* tekParca(b: Uint8Array): AsyncIterable<Uint8Array> {
  if (b.length) yield b
}

export function kopruIstemcisi(ilet: Iletici, anonim: boolean): UniversalClientFn {
  return async (istek) => {
    const yol = new URL(istek.url).pathname
    const basliklar: Array<[string, string]> = []
    istek.header.forEach((v, k) => basliklar.push([k, v]))
    const govde = await govdeTopla(istek.body)
    if (istek.signal?.aborted) throw istek.signal.reason ?? new DOMException('iptal', 'AbortError')
    const s = await ilet({ yol, basliklar, govde, anonim })
    // Sunucuya ulaşılamadı: hata çevirisi Unavailable'ı "ağ" sayar (Y1).
    if (s.tur === 'ag') throw new ConnectError('sunucuya ulaşılamadı: ' + s.mesaj, Code.Unavailable)
    return {
      status: s.durum,
      header: new Headers(s.basliklar),
      body: tekParca(s.govde),
      trailer: new Headers(s.sonBasliklar),
    }
  }
}

/**
 * gRPC taşıyıcısı. `baseUrl` yalnız yol kurmak içindir; gerçek adres ana
 * süreçteki kayıtlı firma origin'idir.
 */
export function kopruTasiyicisi(ilet: Iletici, anonim: boolean, interceptors: Interceptor[] = []): Transport {
  return createTransport({
    httpClient: kopruIstemcisi(ilet, anonim),
    baseUrl: 'https://firma.invalid',
    useBinaryFormat: true,
    interceptors,
    acceptCompression: [],
    sendCompression: null,
    compressMinBytes: 1024,
    readMaxBytes: 0xffffffff,
    writeMaxBytes: 0xffffffff,
  })
}
