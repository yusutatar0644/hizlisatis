// Oturum ve Core bağlantısının ana süreç tarafı (Y2): kayıtlı firma adresi,
// firma kimliği, oturum belirteci ve kayıtlı şifre yalnız burada durur. Ekranın gönderdiği
// ham gRPC isteği bu modülden geçer: yol ve başlıklar süzülür, belirteç
// eklenir; giriş ve yenileme yanıtlarındaki belirteç alınıp ekrana inmeden
// silinir.
import { create, fromBinary, toBinary } from '@bufbuild/protobuf'
import {
  CompanyIdentityGetRequestSchema,
  CompanyIdentityGetResponseSchema,
} from '@/tel/rpc/ticari/v1/kimlik/firma_pb'
import {
  SessionCloseRequestSchema,
  SessionRenewRequestSchema,
  SessionRenewResponseSchema,
  SessionStartRequestSchema,
  SessionStartResponseSchema,
} from '@/tel/rpc/ticari/v1/kimlik/oturum_pb'
import { VerificationLoginCodeValidateResponseSchema } from '@/tel/rpc/ticari/v1/kimlik/dogrulama_pb'
import { firmaUidGecerli, originCoz, rpcYoluGecerli } from '@/govde/adres/adres'
import { hatirlanabilirMi } from '@/govde/oturum/hatirla'
import { AgKatmaniHatasi, cercevele, cerceveCoz, grpcDurumu, hamCagir, type HamYanit } from './grpc'
import type { YerelDepo } from './depo'

export const UYGULAMA_KIMLIGI = 'hizlipos'

const YOL_BASLAT = '/ticari.v1.kimlik.OturumServisi/Baslat'
const YOL_YENILE = '/ticari.v1.kimlik.OturumServisi/Yenile'
const YOL_KAPAT = '/ticari.v1.kimlik.OturumServisi/Kapat'
const YOL_KOD_DOGRULA = '/ticari.v1.kimlik.DogrulamaServisi/GirisKoduDogrula'
const YOL_FIRMA = '/ticari.v1.kimlik.FirmaServisi/KimlikGetir'

/** Ekranın gönderebileceği başlıklar; geri kalanı atılır. */
const IZINLI_BASLIKLAR = new Set(['content-type', 'te', 'grpc-timeout', 'grpc-accept-encoding', 'grpc-encoding', 'x-magaza-odak'])

const VARSAYILAN_SURE_MS = 30_000
const YENILEME_KONTROL_MS = 10 * 60_000
const YENILEME_PAYI_MS = 60 * 60_000

export interface RpcIstegi {
  yol: string
  basliklar: Array<[string, string]>
  govde: Uint8Array
  /** Kimliksiz çağrı (firma kimliği, giriş): belirteç eklenmez. */
  anonim: boolean
}

export type RpcSonucu =
  | ({ tur: 'yanit' } & HamYanit)
  | { tur: 'ag'; mesaj: string }

export type AdresSonucu =
  | { durum: 'dogrulandi'; origin: string; firmaUid: string; degisti: boolean }
  | { durum: 'bicim' | 'bilinmeyen' | 'erisilemiyor' | 'gecersiz'; neden: string }

/**
 * Kayıtlı şifrenin şifreleyicisi: üretimde işletim sisteminin anahtar deposu (Electron
 * `safeStorage`; Windows'ta kullanıcı hesabına bağlı DPAPI). Şifre düz metin saklanmaz.
 */
export interface SifreKasasi {
  kullanilabilir(): boolean
  /** Düz şifreyi şifreler; base64 döner. */
  sifrele(duz: string): string
  coz(sifreli: string): string
}

/** Giriş penceresinin "Şifreyi kaydet" durumu; şifrenin kendisi ekrana inmez. */
export interface SifreKaydiDurumu {
  /** Bu bilgisayarda şifreli saklama yapılabilir mi. */
  kullanilabilir: boolean
  /** Bu firma adresi ve kullanıcı için kayıtlı şifre var mı. */
  kayitli: boolean
}

/** Tek kayıt: son kaydedilen kullanıcı; firma adresi ve firma UID'sine bağlıdır (G44). */
interface SifreKaydi {
  origin: string
  firmaUid: string
  kullanici: string
  sifre: string
}

const SIFRE_KAYDI = '_sifreKaydi'

const kullaniciAnahtari = (k: string) => k.trim().toLocaleLowerCase('tr-TR')

/** Oturumun düşme nedeni: sunucu reddetti ya da süre yenilenemedi. */
export type OturumDusmeNedeni = 'reddedildi' | 'yenilenemedi'

export type OturumOlayi =
  | { tur: 'oturum-dustu'; neden: OturumDusmeNedeni }
  | { tur: 'oturum-yenilendi' }
  | { tur: 'adres-degisti' }

function grpcSuresi(basliklar: Array<[string, string]>): number {
  const t = basliklar.find(([k]) => k === 'grpc-timeout')?.[1]
  if (!t) return VARSAYILAN_SURE_MS
  const m = /^(\d{1,8})([HMSmun])$/.exec(t)
  if (!m) return VARSAYILAN_SURE_MS
  const n = Number(m[1])
  const carpan: Record<string, number> = { H: 3_600_000, M: 60_000, S: 1000, m: 1, u: 0.001, n: 0.000001 }
  return Math.max(1000, Math.ceil(n * carpan[m[2]])) + 2000
}

/** JWT'nin bitiş anını (ms) okur; okunamazsa null. İmza denetlenmez, yalnız zamanlama içindir. */
export function jwtBitisi(token: string): number | null {
  const parca = token.split('.')[1]
  if (!parca) return null
  try {
    const json = JSON.parse(Buffer.from(parca.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'))
    return typeof json.exp === 'number' ? json.exp * 1000 : null
  } catch {
    return null
  }
}

interface BaslatIstegi {
  govde: Uint8Array
  kullanici: string
  sifre: string
  /** Şifre kayıttan kondu. */
  kayittan: boolean
}

export class OturumYoneticisi {
  private origin: string | null
  private firmaUid: string | null
  private token: string | null = null
  private bitis: number | null = null
  private zamanlayici: NodeJS.Timeout | null = null
  /** Sonraki girişte şifrenin kaydedilip kaydedilmeyeceği; giriş isteği tüketir. */
  private bekleyenSifreKaydi: boolean | null = null

  private readonly depo: YerelDepo
  private readonly gunluk: (duzey: 'bilgi' | 'uyari' | 'hata', konu: string, metin: string) => void
  private readonly olay: (o: OturumOlayi) => void
  private readonly saat: () => number
  private readonly kasa: SifreKasasi | null

  constructor(
    depo: YerelDepo,
    gunluk: (duzey: 'bilgi' | 'uyari' | 'hata', konu: string, metin: string) => void,
    olay: (o: OturumOlayi) => void,
    saat: () => number = () => Date.now(),
    kasa: SifreKasasi | null = null,
  ) {
    this.depo = depo
    this.gunluk = gunluk
    this.olay = olay
    this.saat = saat
    this.kasa = kasa
    this.origin = depo.durum.saglam ? depo.ayarOku('firma.adres') : null
    this.firmaUid = depo.durum.saglam ? depo.ayarOku('firma.uid') : null
  }

  /** Kayıtlı firma origin'i; adres denetimi bunu kullanır. */
  kayitliOrigin(): string | null {
    return this.origin
  }

  bilgi(): { origin: string | null; firmaUid: string | null; acik: boolean } {
    return { origin: this.origin, firmaUid: this.firmaUid, acik: this.token !== null }
  }

  // ── firma adresi ──

  /**
   * Tanım dosyasındaki adresi firma kimliği işlemiyle doğrular (G44); doğrulanırsa
   * kaydeder. Origin ya da firma kimliği değiştiyse açık oturum kapanır.
   */
  async adresAyarla(girdi: string): Promise<AdresSonucu> {
    const s = await this.adresDene(girdi)
    if (s.durum !== 'dogrulandi' || !s.degisti) return s
    this.oturumuUnut()
    this.origin = s.origin
    this.firmaUid = s.firmaUid
    this.depo.ayarYaz('firma.adres', s.origin)
    this.depo.ayarYaz('firma.uid', s.firmaUid)
    this.gunluk('bilgi', 'adres', 'firma adresi kaydedildi: ' + s.origin)
    this.olay({ tur: 'adres-degisti' })
    return s
  }

  /** Adresi kaydetmeden doğrular. */
  async adresDene(girdi: string): Promise<AdresSonucu> {
    let origin: string
    try {
      origin = originCoz(girdi)
    } catch (e) {
      return { durum: 'bicim', neden: (e as Error).message }
    }
    let y: HamYanit
    try {
      y = await hamCagir({
        origin,
        yol: YOL_FIRMA,
        basliklar: this.temelBasliklar(10_000),
        govde: cercevele(toBinary(CompanyIdentityGetRequestSchema, create(CompanyIdentityGetRequestSchema))),
        sureMs: 12_000,
      })
    } catch (e) {
      return { durum: 'erisilemiyor', neden: 'Sunucuya ulaşılamadı: ' + (e as Error).message }
    }
    const d = grpcDurumu(y)
    if (d.kod === 5 || d.kod === 3) return { durum: 'bilinmeyen', neden: 'Bu adres kayıtlı bir firmaya ait değil ya da firma hizmet dışı.' }
    if (d.kod === 12 || d.kod === 7) return { durum: 'gecersiz', neden: 'Sunucu sürümü bu programı desteklemiyor — sunucu güncellenmeli.' }
    if (d.kod !== 0) return { durum: 'erisilemiyor', neden: 'Sunucuya ulaşılamadı: ' + (d.mesaj || 'durum ' + d.kod) }
    let uid = ''
    try {
      const [c] = cerceveCoz(y.govde)
      uid = fromBinary(CompanyIdentityGetResponseSchema, c ?? new Uint8Array()).tenantUid
    } catch {
      /* aşağıda geçersiz */
    }
    if (!firmaUidGecerli(uid)) return { durum: 'gecersiz', neden: 'Sunucunun firma kimliği yanıtı geçersiz.' }
    const degisti = origin !== this.origin || uid !== this.firmaUid
    return { durum: 'dogrulandi', origin, firmaUid: uid, degisti }
  }

  // ── ekranın gRPC isteği ──

  async ilet(istek: RpcIstegi): Promise<RpcSonucu> {
    if (!this.origin) return { tur: 'ag', mesaj: 'Firma adresi kayıtlı değil.' }
    if (!rpcYoluGecerli(istek.yol)) throw new Error('geçersiz gRPC yolu: ' + istek.yol)
    const belirtecli = istek.yol === YOL_BASLAT || istek.yol === YOL_KOD_DOGRULA || istek.yol === YOL_YENILE
    const basliklar: Array<[string, string]> = []
    for (const [k, v] of istek.basliklar) {
      const ad = k.toLowerCase()
      if (!IZINLI_BASLIKLAR.has(ad)) continue
      // Belirteç taşıyan yanıtın gövdesi burada okunur: sıkıştırma istenmez.
      if (belirtecli && ad === 'grpc-accept-encoding') continue
      basliklar.push([ad, String(v)])
    }
    basliklar.push(['x-application-uid', UYGULAMA_KIMLIGI], ['user-agent', 'hizlipos'])
    if (!istek.anonim && this.token) basliklar.push(['authorization', 'Bearer ' + this.token])

    let govde = istek.govde
    let baslat: BaslatIstegi | null = null
    if (istek.yol === YOL_BASLAT) {
      baslat = this.baslatHazirla(govde)
      govde = baslat.govde
    }
    const sifreKaydi = istek.yol === YOL_BASLAT ? this.bekleyenSifreKaydi : null
    if (istek.yol === YOL_BASLAT) this.bekleyenSifreKaydi = null

    let y: HamYanit
    try {
      y = await hamCagir({ origin: this.origin, yol: istek.yol, basliklar, govde, sureMs: grpcSuresi(basliklar) })
    } catch (e) {
      const mesaj = e instanceof AgKatmaniHatasi ? e.message : String(e)
      return { tur: 'ag', mesaj }
    }
    const d = grpcDurumu(y)
    if (baslat) this.sifreKaydiSonucu(baslat, sifreKaydi, d.kod)
    if (d.kod === 16 && !istek.anonim && this.token && istek.yol !== YOL_KAPAT) {
      // Sunucu oturumu reddetti: belirteç geçersizdir.
      this.oturumuUnut()
      this.olay({ tur: 'oturum-dustu', neden: 'reddedildi' })
    }
    if (d.kod === 0 && belirtecli) y = { ...y, govde: this.belirteciAl(istek.yol, y.govde) }
    if (d.kod === 0 && istek.yol === YOL_KAPAT) this.oturumuUnut()
    return { tur: 'yanit', ...y }
  }

  /**
   * Giriş isteğine istemci adını ve güvenilir cihaz değerini ekler. Şifre boş gelir ve bu
   * firma adresiyle kullanıcı için kayıtlı şifre varsa onu koyar; şifre ekrandan geçmez.
   */
  private baslatHazirla(govde: Uint8Array): BaslatIstegi {
    const kayitli = this.guvenilirCihaz()
    try {
      const [c] = cerceveCoz(govde)
      const m = fromBinary(SessionStartRequestSchema, c)
      m.trustedDeviceToken = kayitli ?? ''
      m.client = UYGULAMA_KIMLIGI
      let kayittan = false
      if (m.password === '') {
        const sifre = this.kayitliSifre(m.username)
        if (sifre !== null) {
          m.password = sifre
          kayittan = true
        }
      }
      return { govde: cercevele(toBinary(SessionStartRequestSchema, m)), kullanici: m.username, sifre: m.password, kayittan }
    } catch {
      return { govde, kullanici: '', sifre: '', kayittan: false }
    }
  }

  // ── kayıtlı şifre ──

  /** Ekranın sorusu: kayıt yapılabilir mi, bu kullanıcı için kayıt var mı. */
  sifreKaydiDurumu(kullanici: string): SifreKaydiDurumu {
    const kullanilabilir = this.kasaHazir()
    const k = this.sifreKaydiOku()
    return { kullanilabilir, kayitli: kullanilabilir && k !== null && this.kayitEslesir(k, kullanici) }
  }

  /** Sonraki girişte şifre kaydedilsin mi (true) ya da kayıt silinsin mi (false). */
  sifreKaydiIstegi(kaydet: boolean): void {
    this.bekleyenSifreKaydi = kaydet
  }

  /** Kayıtlı şifreyi siler. */
  sifreKaydiniSil(): void {
    if (this.depo.durum.saglam) this.depo.ayarYaz(SIFRE_KAYDI, null)
  }

  private kasaHazir(): boolean {
    try {
      return this.kasa !== null && this.depo.durum.saglam && this.kasa.kullanilabilir()
    } catch {
      return false
    }
  }

  private sifreKaydiOku(): SifreKaydi | null {
    if (!this.depo.durum.saglam) return null
    const ham = this.depo.ayarOku(SIFRE_KAYDI)
    if (!ham) return null
    try {
      const o = JSON.parse(ham) as Partial<SifreKaydi>
      if (typeof o.origin !== 'string' || typeof o.firmaUid !== 'string' || typeof o.kullanici !== 'string' || typeof o.sifre !== 'string') return null
      return o as SifreKaydi
    } catch {
      return null
    }
  }

  private kayitEslesir(k: SifreKaydi, kullanici: string): boolean {
    return k.origin === this.origin && k.firmaUid === this.firmaUid && k.kullanici === kullaniciAnahtari(kullanici) && hatirlanabilirMi(kullanici)
  }

  private kayitliSifre(kullanici: string): string | null {
    const k = this.sifreKaydiOku()
    if (!k || !this.kasaHazir() || !this.kayitEslesir(k, kullanici)) return null
    try {
      return this.kasa!.coz(k.sifre)
    } catch {
      // Başka hesapta ya da bilgisayarda şifrelenmiş kayıt çözülemez: silinir.
      this.sifreKaydiniSil()
      this.gunluk('uyari', 'oturum', 'kayıtlı şifre çözülemedi, silindi')
      return null
    }
  }

  /** Giriş sonucu: doğrulanan yazılmış şifre kaydedilir; reddedilen kayıtlı şifre silinir. */
  private sifreKaydiSonucu(b: BaslatIstegi, kaydet: boolean | null, kod: number): void {
    if (kod === 0) {
      if (kaydet === false) this.sifreKaydiniSil()
      else if (kaydet === true && !b.kayittan) this.sifreYaz(b.kullanici, b.sifre)
      return
    }
    if (kod === 16 && b.kayittan) {
      this.sifreKaydiniSil()
      this.gunluk('uyari', 'oturum', 'kayıtlı şifre sunucuda reddedildi, silindi')
    }
  }

  private sifreYaz(kullanici: string, sifre: string): void {
    if (!sifre || !hatirlanabilirMi(kullanici) || !this.origin || !this.firmaUid || !this.kasaHazir()) return
    try {
      const k: SifreKaydi = { origin: this.origin, firmaUid: this.firmaUid, kullanici: kullaniciAnahtari(kullanici), sifre: this.kasa!.sifrele(sifre) }
      this.depo.ayarYaz(SIFRE_KAYDI, JSON.stringify(k))
    } catch {
      this.gunluk('uyari', 'oturum', 'şifre kaydedilemedi')
    }
  }

  private guvenilirCihazAnahtari(): string {
    return `guvenilirCihaz.${this.origin}|${this.firmaUid}`
  }

  private guvenilirCihaz(): string | null {
    return this.depo.durum.saglam ? this.depo.ayarOku(this.guvenilirCihazAnahtari()) : null
  }

  /** Yanıttaki belirteci alır, ekrana inen kopyada siler. */
  private belirteciAl(yol: string, govde: Uint8Array): Uint8Array {
    const [c] = cerceveCoz(govde)
    if (!c) return govde
    if (yol === YOL_YENILE) {
      const m = fromBinary(SessionRenewResponseSchema, c)
      if (m.token) this.belirteciKoy(m.token)
      m.token = ''
      return cercevele(toBinary(SessionRenewResponseSchema, m))
    }
    const sema = yol === YOL_BASLAT ? SessionStartResponseSchema : VerificationLoginCodeValidateResponseSchema
    const m = fromBinary(sema, c)
    const g = m.login
    if (g) {
      if (g.token) this.belirteciKoy(g.token)
      if (g.trustedDeviceToken && this.depo.durum.saglam) this.depo.ayarYaz(this.guvenilirCihazAnahtari(), g.trustedDeviceToken)
      g.token = g.token ? '*' : ''
      g.trustedDeviceToken = ''
    }
    return cercevele(toBinary(sema as typeof SessionStartResponseSchema, m as never))
  }

  private belirteciKoy(token: string): void {
    this.token = token
    this.bitis = jwtBitisi(token)
    this.zamanlayiciKur()
  }

  oturumuUnut(): void {
    this.token = null
    this.bitis = null
    if (this.zamanlayici) clearInterval(this.zamanlayici)
    this.zamanlayici = null
  }

  /** Güvenilir cihaz kaydını siler (cihazları unut). */
  guvenilirCihaziUnut(): void {
    if (this.depo.durum.saglam && this.origin) this.depo.ayarYaz(this.guvenilirCihazAnahtari(), null)
  }

  /** Oturumu sunucuda kapatır (en iyi çaba) ve belirteci unutur. */
  async kapat(): Promise<void> {
    if (this.token && this.origin) {
      try {
        await hamCagir({
          origin: this.origin,
          yol: YOL_KAPAT,
          basliklar: [...this.temelBasliklar(5000), ['authorization', 'Bearer ' + this.token]],
          govde: cercevele(toBinary(SessionCloseRequestSchema, create(SessionCloseRequestSchema))),
          sureMs: 7000,
        })
      } catch {
        /* çıkış yine yapılır */
      }
    }
    this.oturumuUnut()
  }

  // ── kayan yenileme ──

  private zamanlayiciKur(): void {
    if (this.zamanlayici) return
    this.zamanlayici = setInterval(() => void this.yenilemeKontrol(), YENILEME_KONTROL_MS)
    this.zamanlayici.unref()
  }

  /** Bitişe bir saatten az kaldıysa belirteci yeniler; ağ yoksa sonraki kontrole kalır. */
  async yenilemeKontrol(): Promise<void> {
    if (!this.token || !this.origin || this.bitis === null) return
    if (this.bitis - this.saat() > YENILEME_PAYI_MS) return
    try {
      const y = await hamCagir({
        origin: this.origin,
        yol: YOL_YENILE,
        basliklar: [...this.temelBasliklar(10_000), ['authorization', 'Bearer ' + this.token]],
        govde: cercevele(toBinary(SessionRenewRequestSchema, create(SessionRenewRequestSchema))),
        sureMs: 12_000,
      })
      const d = grpcDurumu(y)
      if (d.kod === 0) {
        this.belirteciAl(YOL_YENILE, y.govde)
        this.olay({ tur: 'oturum-yenilendi' })
      } else if (d.kod === 16 || d.kod === 7) {
        this.oturumuUnut()
        this.olay({ tur: 'oturum-dustu', neden: 'yenilenemedi' })
      }
    } catch {
      /* ağ yok: sonraki kontrol */
    }
  }

  private temelBasliklar(sureMs: number): Array<[string, string]> {
    return [
      ['content-type', 'application/grpc+proto'],
      ['te', 'trailers'],
      ['grpc-timeout', `${sureMs}m`],
      ['x-application-uid', UYGULAMA_KIMLIGI],
      ['user-agent', 'hizlipos'],
    ]
  }

  /** Ana sürecin kendi çağrısı (hata bildirimi): tekli, belirteçli. */
  async tekliCagir(yol: string, govde: Uint8Array, sureMs = 10_000): Promise<{ kod: number; mesaj: string; govde: Uint8Array } | null> {
    if (!this.origin || !this.token) return null
    try {
      const y = await hamCagir({
        origin: this.origin,
        yol,
        basliklar: [...this.temelBasliklar(sureMs), ['authorization', 'Bearer ' + this.token]],
        govde: cercevele(govde),
        sureMs: sureMs + 2000,
      })
      const d = grpcDurumu(y)
      const [c] = d.kod === 0 ? cerceveCoz(y.govde) : []
      return { ...d, govde: c ?? new Uint8Array() }
    } catch {
      return null
    }
  }
}
