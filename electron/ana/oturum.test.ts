// Core taşıyıcısı (plan 1.4): sahte gRPC sunucusuyla ana süreç oturumu ve
// ekranın köprü taşıyıcısı birlikte sınanır. Belirteç ekrana inmez.
import { create } from '@bufbuild/protobuf'
import { Code, ConnectError, type ConnectRouter } from '@connectrpc/connect'
import { connectNodeAdapter } from '@connectrpc/connect-node'
import http2 from 'node:http2'
import { mkdtempSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { FirmaServisi } from '@/tel/rpc/ticari/v1/kimlik/firma_pb'
import { OturumServisi } from '@/tel/rpc/ticari/v1/kimlik/oturum_pb'
import { DogrulamaServisi } from '@/tel/rpc/ticari/v1/kimlik/dogrulama_pb'
import { LoginResultSchema, UserSchema } from '@/tel/rpc/ticari/v1/kimlik/ortak_kimlik_pb'
import { ErrorReasonDetailSchema } from '@/tel/rpc/ticari/v1/ortak/ortak_pb'
import { ErisimReddiHatasi, ileticiAyarla, rpcIstemci } from '@/tel/api/connect'
import { AgHatasi } from '@/tel/api/istemci'
import { YerelDepo } from './depo'
import { OturumYoneticisi, type SifreKasasi } from './oturum'

const UID = '0f8fad5b-d9cb-469f-a165-70867728950e'
// İmzasız deneme belirteci: yalnız bitiş anı okunur.
const govde = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')
const BELIRTEC = `eyJhbGciOiJub25lIn0.${govde}.imza`

const gorulen: { yetki: string[]; guvenilir: string[]; uygulama: string[]; sifre: string[] } = { yetki: [], guvenilir: [], uygulama: [], sifre: [] }
let erisimReddi = false

function yollar(r: ConnectRouter) {
  r.service(FirmaServisi, {
    kimlikGetir: () => ({ tenantUid: UID }),
  })
  r.service(OturumServisi, {
    baslat: (istek, ctx) => {
      gorulen.guvenilir.push(istek.trustedDeviceToken)
      gorulen.uygulama.push(ctx.requestHeader.get('x-application-uid') ?? '')
      gorulen.sifre.push(istek.password)
      if (istek.password !== 'dogru') throw new ConnectError('Kullanıcı adı veya şifre hatalı.', Code.Unauthenticated)
      return {
        login: create(LoginResultSchema, { token: BELIRTEC, user: create(UserSchema, { uid: 'u1', fullName: 'Kasiyer' }) }),
      }
    },
    getir: (_i, ctx) => {
      gorulen.yetki.push(ctx.requestHeader.get('authorization') ?? '')
      if (erisimReddi) {
        throw new ConnectError('izinli: bugün 08:00–18:00', Code.PermissionDenied, undefined, [
          { desc: ErrorReasonDetailSchema, value: { reason: 'ACCESS_TIME_DENIED', resource: '' } },
        ])
      }
      if (!ctx.requestHeader.get('authorization')) throw new ConnectError('oturum yok', Code.Unauthenticated)
      return { user: create(UserSchema, { uid: 'u1', fullName: 'Kasiyer' }) }
    },
    kapat: () => ({}),
    yenile: () => ({ token: BELIRTEC }),
  })
  r.service(DogrulamaServisi, {
    girisKoduDogrula: () => ({ login: create(LoginResultSchema, { token: BELIRTEC, trustedDeviceToken: 'guvenilir-1' }) }),
  })
}

let sunucu: http2.Http2Server
let adres = ''

beforeAll(async () => {
  sunucu = http2.createServer(connectNodeAdapter({ routes: yollar, grpc: true, connect: false, grpcWeb: false }))
  await new Promise<void>((coz) => sunucu.listen(0, '127.0.0.1', coz))
  adres = `http://127.0.0.1:${(sunucu.address() as AddressInfo).port}`
})

afterAll(() => {
  ileticiAyarla(null)
  sunucu.close()
})

let oturum: OturumYoneticisi
let olaylar: string[]
let depo: YerelDepo

/** Sınamalık kasa: ters çevirip base64 yazar; düz şifre depoda görünmez. */
const kasa: SifreKasasi = {
  kullanilabilir: () => true,
  sifrele: (d) => Buffer.from([...d].reverse().join(''), 'utf8').toString('base64'),
  coz: (s) => [...Buffer.from(s, 'base64').toString('utf8')].reverse().join(''),
}

beforeEach(() => {
  depo = new YerelDepo(join(mkdtempSync(join(tmpdir(), 'hizlipos-oturum-')), 'hizlipos.db'))
  olaylar = []
  oturum = new OturumYoneticisi(depo, () => {}, (o) => olaylar.push(o.tur), undefined, kasa)
  ileticiAyarla((i) => oturum.ilet(i))
  gorulen.yetki = []
  gorulen.guvenilir = []
  gorulen.uygulama = []
  gorulen.sifre = []
  erisimReddi = false
})

describe('Core taşıyıcısı', () => {
  it('firma adresini kimlik işlemiyle doğrular ve kaydeder', async () => {
    const s = await oturum.adresAyarla(adres + '/ticari/')
    expect(s).toEqual({ durum: 'dogrulandi', origin: adres, firmaUid: UID, degisti: true })
    expect(oturum.kayitliOrigin()).toBe(adres)
    expect(olaylar).toContain('adres-degisti')
  })

  it('kısa adı ve http uzak adresi reddeder', async () => {
    expect((await oturum.adresAyarla('firmaniz')).durum).toBe('bicim')
    expect((await oturum.adresAyarla('http://ornek.com')).durum).toBe('bicim')
  })

  it('giriş belirteci ana süreçte kalır, sonraki isteğe eklenir', async () => {
    await oturum.adresAyarla(adres)
    const g = await rpcIstemci(OturumServisi, { anonim: true }).baslat({ username: 'k', password: 'dogru' })
    expect(g.login?.token).toBe('*')
    expect(JSON.stringify(g)).not.toContain(BELIRTEC)
    expect(gorulen.uygulama).toEqual(['hizlipos'])
    const b = await rpcIstemci(OturumServisi).getir({})
    expect(b.user?.fullName).toBe('Kasiyer')
    expect(gorulen.yetki).toEqual(['Bearer ' + BELIRTEC])
    expect(oturum.bilgi().acik).toBe(true)
  })

  it('anonim çağrıya belirteç eklenmez; yanlış parola sunucunun mesajıyla döner', async () => {
    await oturum.adresAyarla(adres)
    await expect(rpcIstemci(OturumServisi, { anonim: true }).baslat({ username: 'k', password: 'yanlis' })).rejects.toThrow(
      'Kullanıcı adı veya şifre hatalı.',
    )
    expect(oturum.bilgi().acik).toBe(false)
  })

  it('erişim kısıtı reddi neden koduyla ayrılır (G70, G35)', async () => {
    await oturum.adresAyarla(adres)
    await rpcIstemci(OturumServisi, { anonim: true }).baslat({ username: 'k', password: 'dogru' })
    erisimReddi = true
    const e = await rpcIstemci(OturumServisi).getir({}).catch((x) => x)
    expect(e).toBeInstanceOf(ErisimReddiHatasi)
    expect((e as ErisimReddiHatasi).tur).toBe('saat')
  })

  it('güvenilir cihaz kaydı saklanır ve sonraki girişe eklenir; ekrana inmez', async () => {
    await oturum.adresAyarla(adres)
    const k = await rpcIstemci(DogrulamaServisi, { anonim: true }).girisKoduDogrula({ loginChallenge: 'b', code: '123456', rememberDevice: true })
    expect(k.login?.trustedDeviceToken).toBe('')
    await rpcIstemci(OturumServisi, { anonim: true }).baslat({ username: 'k', password: 'dogru' })
    expect(gorulen.guvenilir).toEqual(['guvenilir-1'])
  })

  it('sunucu reddi oturumu düşürür; çıkış belirteci unutur', async () => {
    await oturum.adresAyarla(adres)
    await rpcIstemci(OturumServisi, { anonim: true }).baslat({ username: 'k', password: 'dogru' })
    await oturum.kapat()
    expect(oturum.bilgi().acik).toBe(false)
    await expect(rpcIstemci(OturumServisi).getir({})).rejects.toThrow()
  })

  it('sunucuya ulaşılamazsa ağ hatası verir (Y1)', async () => {
    await oturum.adresAyarla(adres)
    const kapali = new OturumYoneticisi(new YerelDepo(join(mkdtempSync(join(tmpdir(), 'hizlipos-k-')), 'h.db')), () => {}, () => {})
    // Kapalı bir porta yönlendir.
    ;(kapali as unknown as { origin: string }).origin = 'http://127.0.0.1:1'
    ileticiAyarla((i) => kapali.ilet(i))
    const e = await rpcIstemci(OturumServisi).getir({}).catch((x) => x)
    expect(e).toBeInstanceOf(AgHatasi)
  })
})

describe('kayıtlı şifre (Y1)', () => {
  const baslat = (username: string, password: string) => rpcIstemci(OturumServisi, { anonim: true }).baslat({ username, password })

  it('işaretli girişte doğrulanan şifre şifreli saklanır; sonraki boş şifreli girişe ana süreç koyar', async () => {
    await oturum.adresAyarla(adres)
    expect(oturum.sifreKaydiDurumu('kasiyer')).toEqual({ kullanilabilir: true, kayitli: false })
    oturum.sifreKaydiIstegi(true)
    await baslat('kasiyer', 'dogru')
    expect(oturum.sifreKaydiDurumu('Kasiyer').kayitli).toBe(true)
    expect(oturum.sifreKaydiDurumu('baska').kayitli).toBe(false)
    expect(depo.ayarOku('_sifreKaydi')).not.toContain('dogru')
    await oturum.kapat()
    const g = await baslat('kasiyer', '')
    expect(g.login?.token).toBe('*')
    expect(gorulen.sifre).toEqual(['dogru', 'dogru'])
  })

  it('kutu kapalı girişte kayıt silinir; yanlış yazılan şifre kaydedilmez', async () => {
    await oturum.adresAyarla(adres)
    oturum.sifreKaydiIstegi(true)
    await expect(baslat('kasiyer', 'yanlis')).rejects.toThrow()
    expect(oturum.sifreKaydiDurumu('kasiyer').kayitli).toBe(false)
    oturum.sifreKaydiIstegi(true)
    await baslat('kasiyer', 'dogru')
    oturum.sifreKaydiIstegi(false)
    await baslat('kasiyer', 'dogru')
    expect(oturum.sifreKaydiDurumu('kasiyer').kayitli).toBe(false)
  })

  it('sunucunun reddettiği kayıtlı şifre silinir', async () => {
    await oturum.adresAyarla(adres)
    depo.ayarYaz('_sifreKaydi', JSON.stringify({ origin: adres, firmaUid: UID, kullanici: 'kasiyer', sifre: kasa.sifrele('eski') }))
    expect(oturum.sifreKaydiDurumu('kasiyer').kayitli).toBe(true)
    await expect(baslat('kasiyer', '')).rejects.toThrow()
    expect(gorulen.sifre).toEqual(['eski'])
    expect(oturum.sifreKaydiDurumu('kasiyer').kayitli).toBe(false)
  })

  it('başka firma adresinin kaydı ve yönetici hesabı kullanılmaz; kasa yoksa kayıt kapalıdır', async () => {
    await oturum.adresAyarla(adres)
    depo.ayarYaz('_sifreKaydi', JSON.stringify({ origin: 'https://baska.ornek.com', firmaUid: UID, kullanici: 'kasiyer', sifre: kasa.sifrele('dogru') }))
    expect(oturum.sifreKaydiDurumu('kasiyer').kayitli).toBe(false)
    await expect(baslat('kasiyer', '')).rejects.toThrow()
    expect(gorulen.sifre).toEqual([''])
    oturum.sifreKaydiIstegi(true)
    await baslat('Admin', 'dogru')
    expect(oturum.sifreKaydiDurumu('Admin').kayitli).toBe(false)
    const kasasiz = new OturumYoneticisi(depo, () => {}, () => {})
    expect(kasasiz.sifreKaydiDurumu('kasiyer')).toEqual({ kullanilabilir: false, kayitli: false })
  })
})
