/**
 * TicariCore gRPC istemcisi — tel katmanı. Taşıyıcı köprüyle ana sürece gider
 * (tasiyici.ts); firma adresi ve belirteç ana süreçtedir (Y2). Oturum reddi
 * istemci çekirdeğindeki (istemci.ts) kancayı düşürür.
 *
 * HATA SÖZLEŞMESİ (anayasa md. 6): hata KODDAN okunur, mesaj metni koklanmaz.
 *   Code.Unauthenticated → YetkiHatasi (+ oturum kancası) — TanStack retry'ı durdurur
 *   Code.Unavailable / ağ → AgHatasi ("Sunucuya ulaşılamıyor")
 *   Code.Unavailable + neden kodu → ErisilemezHatasi (AgHatasi alt sınıfı; kod korunur)
 *   diğer kodlar         → Error(sunucunun Türkçe mesajı)
 */
import type { DescService } from '@bufbuild/protobuf'
import {
  Code,
  ConnectError,
  createClient,
  type Client,
  type Interceptor,
  type Transport,
} from '@connectrpc/connect'
import { kopruTasiyicisi } from '../tasiyici'

import { AgHatasi, YetkiHatasi, yetkisizOturumBildir } from './istemci'
import type { Iletici } from '../tasiyici'
import { MAGAZA_ODAK_BASLIGI, magazaOdak } from './magaza-odak'
import { etiketHataMetni } from './etiket-hatasi'
import { onayDetayi, onayKancasi } from './onay-kanca'
import { ErrorReasonDetailSchema, FieldViolationDetailSchema } from '../rpc/ticari/v1/ortak/ortak_pb'

/**
 * Her isteğe (seçiliyse) Admin mağaza odağını ekler. Odak başlığını sunucu
 * yalnız Admin için okur; öteki rollerde zararsızdır.
 */
const kimlikEkle: Interceptor = (next) => async (req) => {
  // Belirteci ana süreç ekler (Y2); burada yalnız mağaza odağı eklenir.
  const odak = magazaOdak()
  if (odak) req.header.set(MAGAZA_ODAK_BASLIGI, odak)
  return next(req)
}

/**
 * Sunucu servis hatası — Connect kodu KORUNARAK taşınır (anayasa md. 6: hata
 * koddan okunur). Mesaj, servis katmanının ürettiği Türkçe metindir; kullanıcıya
 * aynen gösterilebilir. Kod denetimi için isRpcBulunamadi gibi yardımcılar
 * kullanılır, mesaj metni koklanmaz.
 */
export class RpcHatasi extends Error {
  readonly kod: Code
  /** Sabit neden kodu (ErrorReasonDetail.reason, G35); tipli detay yoksa boş. */
  readonly neden: string
  /** Sunucunun alan ihlalleri (FieldViolationDetail); tipli detay yoksa boş. */
  readonly ihlaller: readonly AlanIhlali[]
  constructor(kod: Code, mesaj: string, neden = '', ihlaller: readonly AlanIhlali[] = []) {
    super(mesaj)
    this.kod = kod
    this.neden = neden
    this.ihlaller = ihlaller
  }
}

let epostaKapisiKancasi: ((neden: string) => void) | null = null

/** E-posta kapısı retlerinde (EMAIL_ENTRY_REQUIRED / EMAIL_VERIFICATION_REQUIRED) çağrılacak kancayı kaydeder. */
export function epostaKapisiKancasiBagla(fn: ((neden: string) => void) | null): void {
  epostaKapisiKancasi = fn
}

/** Sunucunun alan ihlali: alan yolu, Türkçe mesaj, sabit kod. */
export interface AlanIhlali {
  alan: string
  mesaj: string
  kod: string
}

/** Hata verilen koda sahip bir alan ihlali taşıyor mu? (G35: koddan okunur.) */
export function alanIhlaliVar(e: unknown, kod: string): boolean {
  return e instanceof RpcHatasi && e.ihlaller.some((i) => i.kod === kod)
}

/**
 * Sunucuya ulaşıldı, ama sunucu sabit neden koduyla "şu an hizmet veremiyorum"
 * dedi (Code.Unavailable + ErrorReasonDetail; ör. DRIVE_STORAGE_UNAVAILABLE).
 * AgHatasi'nın alt sınıfıdır: yeniden deneme ve çevrimdışı kuyruk davranışı
 * değişmez; yalnız neden kodu ve sunucunun mesajı kaybolmaz (G35). Neden kodu
 * taşımayan Unavailable ve gerçek ağ hatası düz AgHatasi kalır.
 */
export class ErisilemezHatasi extends AgHatasi {
  readonly neden: string
  constructor(mesaj: string, neden: string) {
    super(mesaj)
    this.neden = neden
  }
}

/**
 * Paketin kapattığı yetenek (K15: seri / lot, varyant, set ürün, ek depo) —
 * permission_denied sınıfıdır, YetkiHatasi'nın alt sınıfıdır. Modül kapalı
 * (MODULE_DISABLED) DEĞİLDİR: modül açmak sonucu değiştirmez, kullanıcıya
 * modül açma önerilmez; sunucunun hangi paketin gerektiğini söyleyen mesajı
 * aynen gösterilir. Kaynak "modules/<kod>" ya da "stores"tur.
 */
export const NEDEN_PAKETTE_YOK = 'FEATURE_NOT_IN_PLAN'
/** Sunucu mesajı boş gelirse gösterilen cümle. */
export const PAKETTE_YOK_METNI = 'Bu özellik paketinizde yok; Bulut Pro ve Bulut Ultimate paketlerinde açıktır. Paket yükseltmesi için bayinizle görüşün.'

export class PaketteYokHatasi extends YetkiHatasi {
  readonly neden = NEDEN_PAKETTE_YOK
  readonly kaynak: string
  constructor(mesaj: string, kaynak: string) {
    super(mesaj)
    this.kaynak = kaynak
  }
}

/** Hata paketin kapattığı yetenek reddi mi (G35: koddan okunur). */
export function paketteYokMu(e: unknown): boolean {
  return e instanceof PaketteYokHatasi
}

/**
 * Kullanıcı erişim kısıtı retleri (G70; permission_denied). Parola doğruysa
 * girişte, kod adımında ve oturum sırasında HER istekte gelir; sunucu oturumu
 * kapatmıştır — kabuk oturumdan çıkar, giriş ekranı mesajı gösterir.
 */
export const NEDEN_ERISIM_IP = 'ACCESS_IP_DENIED'
export const NEDEN_ERISIM_SAAT = 'ACCESS_TIME_DENIED'

/** Erişim reddinin türü — neden kodundan (G35); erişim reddi değilse null. */
export function erisimReddiTuru(neden: string): 'ip' | 'saat' | null {
  if (neden === NEDEN_ERISIM_SAAT) return 'saat'
  if (neden === NEDEN_ERISIM_IP) return 'ip'
  return null
}

/**
 * Erişim reddinin kullanıcı cümlesi: sunucunun mesajı (izinli saatleri
 * söyler, ör. "izinli: bugün 08:00–18:00") korunur; boşsa türün cümlesi.
 */
export function erisimReddiMetni(tur: 'ip' | 'saat', sunucuMesaji = ''): string {
  if (sunucuMesaji.trim()) return sunucuMesaji
  return tur === 'saat'
    ? 'Hesabınız bu saatte kullanılamaz — yöneticinize başvurun.'
    : 'Hesabınız bu adresten kullanılamaz — yöneticinize başvurun.'
}

/** Erişim kısıtı reddi: YetkiHatasi alt sınıfı (TanStack yeniden denemez). */
export class ErisimReddiHatasi extends YetkiHatasi {
  readonly neden: string
  readonly tur: 'ip' | 'saat'
  constructor(mesaj: string, neden: string, tur: 'ip' | 'saat') {
    super(mesaj)
    this.neden = neden
    this.tur = tur
  }
}

/** Hata kullanıcı erişim kısıtı reddi mi (G35: koddan okunur). */
export function erisimReddiMi(e: unknown): e is ErisimReddiHatasi {
  return e instanceof ErisimReddiHatasi
}

let erisimReddiKancasi: ((mesaj: string) => void) | null = null

/**
 * Erişim reddinde çağrılacak kancayı kaydeder (kabuk oturumdan çıkar ve giriş
 * ekranında mesajı gösterir). Kanca kimliksiz/kancasız çağrılarda da çalışır:
 * Ben tazelemesi kancasızdır ve oturumun kapandığını o da haber verir.
 */
export function erisimReddiKancasiBagla(fn: ((mesaj: string) => void) | null): void {
  erisimReddiKancasi = fn
}

/** Kayıt bulunamadı hatası mı? (GraphQL'deki "null döndü" karşılığı.) */
export function isRpcBulunamadi(e: unknown): boolean {
  return e instanceof RpcHatasi && e.kod === Code.NotFound
}

/**
 * Ağ katmanı hatasını (fetch TypeError) ConnectError(Unavailable) olarak
 * İŞARETLER. Nihai çeviri istemci sarmalayıcısında yapılır — connect-es,
 * istemciden fırlayan ConnectError OLMAYAN her değeri "[unknown]" koduyla
 * yeniden sardığı için RpcHatasi/AgHatasi interceptor'dan sağ çıkamaz;
 * ConnectError örnekleri ise aynen korunur.
 */
const agHatasiIsaretle: Interceptor = (next) => async (req) => {
  try {
    return await next(req)
  } catch (e) {
    if (e instanceof ConnectError) throw e
    if (e instanceof Error && e.name === 'AbortError') throw e
    throw new ConnectError('sunucuya ulaşılamadı', Code.Unavailable)
  }
}

/**
 * ConnectError'ı bu katmanın hata sözleşmesine çevirir (istemci sarmalayıcısı çağırır).
 *
 * `kancasiz` çağrılarda Unauthenticated oturum DÜŞÜRMEZ ve sunucunun mesajı
 * korunur — girişte "kullanıcı adı veya şifre hatalı" genel "oturumunuz doldu"
 * metniyle örtülmemelidir, çıkışta ise kanca yeniden logout tetikleyip
 * sonsuz döngü kurar.
 */
function hatayiCevir(e: unknown, kancasiz: boolean): unknown {
  if (e instanceof ConnectError) {
    // E-POSTA KAPISI (G70): sunucu başka bir işlemi e-posta borcu yüzünden
    // reddettiyse (sabit neden kodu, G35) head'in kancası kapı ekranını yeniden
    // açar; hata yine de aynen düşer.
    if (!kancasiz) {
      const kapi = e.findDetails(ErrorReasonDetailSchema)[0]?.reason ?? ''
      if (kapi === 'EMAIL_ENTRY_REQUIRED' || kapi === 'EMAIL_VERIFICATION_REQUIRED') epostaKapisiKancasi?.(kapi)
    }
    if (e.code === Code.Canceled) return e // iptal — TanStack sessizce yutar
    if (e.code === Code.Unauthenticated && !kancasiz) {
      yetkisizOturumBildir()
      return new YetkiHatasi('Oturum geçersiz ya da süresi dolmuş — yeniden giriş yapın.')
    }
    if (e.code === Code.Unavailable) {
      const neden = e.findDetails(ErrorReasonDetailSchema)[0]?.reason ?? ''
      if (neden) return new ErisilemezHatasi(e.rawMessage || 'Hizmet şu an kullanılamıyor. Lütfen tekrar deneyin.', neden)
      return new AgHatasi('Sunucuya bağlanılamadı (network). Lütfen tekrar deneyin.')
    }
    // PermissionDenied de YETKİ hatasıdır: oturum geçerli, kapı kapalı
    // (katalog tenant'ında belge servisi, hızlı satış modunda arka ofis).
    // YetkiHatasi'na çevrilir ki TanStack yeniden denemesin — sunucunun
    // mesajı KORUNUR, çünkü kapının "neden kapalı" cümlesi kullanıcıya
    // söylenecek şeyin kendisidir. Oturum düşürme kancası ÇAĞRILMAZ.
    if (e.code === Code.PermissionDenied) {
      // Erişim kısıtı reddi (G70): sunucu oturumu kapattı; kanca (kabuk)
      // oturumdan çıkar ve giriş ekranında bu cümleyi gösterir.
      const erisim = e.findDetails(ErrorReasonDetailSchema).map((d) => d.reason).find((n) => erisimReddiTuru(n) !== null)
      if (erisim) {
        const tur = erisimReddiTuru(erisim)!
        const mesaj = erisimReddiMetni(tur, e.rawMessage)
        erisimReddiKancasi?.(mesaj)
        return new ErisimReddiHatasi(mesaj, erisim, tur)
      }
      // Paketin kapattığı yetenek (K15) ayrı daldır: mesaj sunucunundur,
      // modül açma çağrısı eklenmez; boşsa paket cümlesi.
      const paket = e.findDetails(ErrorReasonDetailSchema).find((d) => d.reason === NEDEN_PAKETTE_YOK)
      if (paket) return new PaketteYokHatasi(e.rawMessage || PAKETTE_YOK_METNI, paket.resource)
      return new YetkiHatasi(e.rawMessage || 'Bu işlem için yetkiniz yok.')
    }
    // Neden kodu tipli detaydan okunur (mesaj koklanmaz, G35). Etiket boyutu
    // retleri (TAG_*) koddan Türkçe kullanıcı metnine çevrilir; tanınmayan kod
    // sunucunun mesajını korur.
    const neden = e.findDetails(ErrorReasonDetailSchema)[0]?.reason ?? ''
    const ihlaller = e.findDetails(FieldViolationDetailSchema).flatMap((d) => d.violations.map((v) => ({ alan: v.field, mesaj: v.message, kod: v.code })))
    return new RpcHatasi(e.code, etiketHataMetni(neden) ?? (e.rawMessage || 'İstek başarısız oldu.'), neden, ihlaller)
  }
  return e
}

// İki taşıyıcı vardır: oturumlu (kimlikEkle) ve anonim (firma kimliği, giriş).
// Taşıyıcı köprüyle ana sürece gider; belirteç ve firma adresi oradadır.
const transportlar = new Map<string, Transport>()

let iletici: Iletici | null = null
/** Testte köprü yerine sahte iletici verilir. */
export function ileticiAyarla(i: Iletici | null): void {
  iletici = i
  transportlar.clear()
}

function mevcutIletici(): Iletici {
  return iletici ?? ((istek) => window.hizlipos.rpc.ilet(istek))
}

function mevcutTransport(anonim: boolean): Transport {
  const anahtar = anonim ? 'anon' : 'oturum'
  let t = transportlar.get(anahtar)
  if (!t) {
    t = kopruTasiyicisi(mevcutIletici(), anonim, anonim ? [agHatasiIsaretle] : [kimlikEkle, agHatasiIsaretle])
    transportlar.set(anahtar, t)
  }
  return t
}

/** rpcIstemci seçenekleri — yalnız KİMLİK uçları kullanır. */
export interface RpcSecenek {
  /**
   * Anonim (oturumsuz) çağrı — yalnız giriş ucu için: Authorization başlığı
   * EKLENMEZ ve oturum kancası çağrılmaz (aşağıdaki kancasiz'ı ima eder).
   *
   * Başlığın eklenmemesi kozmetik değildir: TenantMiddleware, token'ın firması
   * isteğin host'undaki firmayla uyuşmazsa isteği 403 ile reddeder (G44,
   * tenant.go). Başka firmadan kalmış bayat bir token girişi de reddettirirdi.
   */
  anonim?: boolean
  /**
   * Unauthenticated'te oturum düşürme kancası ÇAĞRILMAZ, sunucunun mesajı korunur.
   * Çıkış ucunda ZORUNLUDUR: kanca host'un logout'unu tetikler, logout yeniden
   * çıkış RPC'sini çağırır — bayat token'la sonsuz döngü olurdu.
   */
  kancasiz?: boolean
}

/**
 * Üretilmiş servis tanımından istemci kurar:
 *   const cari = rpcIstemci(cariServisTanimi)
 *   const yanit = await cari.listele({ kind: PartnerKind.CUSTOMER })
 *
 * Her metot, hata sözleşmesi çevirisiyle sarılır (bkz. hatayiCevir) — çeviri
 * bilerek istemci SEVİYESİNDEDİR, interceptor'da değil.
 */
export function rpcIstemci<T extends DescService>(servis: T, secenek?: RpcSecenek): Client<T> {
  const anonim = secenek?.anonim === true
  const kancasiz = anonim || secenek?.kancasiz === true
  const istemci = createClient(servis, mevcutTransport(anonim))
  const sarili = {} as Record<string, unknown>
  for (const [ad, deger] of Object.entries(istemci)) {
    if (typeof deger !== 'function') {
      sarili[ad] = deger
      continue
    }
    // AKIŞLI METOT AYRI SARILIR. Sunucu akışı Promise DEĞİL AsyncIterable
    // döndürür; `async` bir sarmalayıcıya konursa çağıran `Promise` alır ve
    // `for await` üzerinde patlar (Promise yinelenebilir değildir). Bu yüzden
    // akışta üreteç döndürüp hatayı yineleme SIRASINDA çeviriyoruz.
    const akisli = servis.methods.some(
      (m) => m.localName === ad && m.methodKind === 'server_streaming',
    )
    if (akisli) {
      const akisMetot = deger as (...args: unknown[]) => AsyncIterable<unknown>
      sarili[ad] = (...args: unknown[]) => {
        async function* uret() {
          try {
            for await (const parca of akisMetot(...args)) yield parca
          } catch (e) {
            throw hatayiCevir(e, kancasiz)
          }
        }
        return uret()
      }
      continue
    }
    const metot = deger as (...args: unknown[]) => Promise<unknown>
    sarili[ad] = async (...args: unknown[]) => {
      try {
        return await metot(...args)
      } catch (e) {
        // ONAY KODU KAPISI: sunucu "bu işlem onay kodu ister" dediyse (kod +
        // tipli detay — mesaj koklanmaz) head'in kancası kodu alır/doğrular;
        // onay gelirse AYNI çağrı BİR KEZ yinelenir. Kanca yoksa ya da
        // vazgeçildiyse hata aynen düşer. Tek yerde olduğu için hiçbir
        // sayfa kendi onay akışını kurmaz — üç head aynı kapıdan geçer.
        const detay = onayDetayi(e)
        const kanca = detay ? onayKancasi() : null
        if (detay && kanca && (await kanca(detay))) {
          try {
            return await metot(...args)
          } catch (e2) {
            throw hatayiCevir(e2, kancasiz)
          }
        }
        throw hatayiCevir(e, kancasiz)
      }
    }
  }
  return sarili as Client<T>
}
