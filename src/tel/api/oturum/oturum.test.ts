import { create, fromBinary, toBinary, type DescMessage, type MessageShape } from '@bufbuild/protobuf'
import { timestampFromDate } from '@bufbuild/protobuf/wkt'
import { Code, ConnectError } from '@connectrpc/connect'
import { setTrailerStatus } from '@connectrpc/connect/protocol-grpc'
import { afterEach, describe, expect, it } from 'vitest'
import type { HamRpcIstegi, HamRpcSonucu } from '@/kopru-tipi'
import { ileticiAyarla, RpcHatasi } from '@/tel/api/connect'
import { ErrorReasonDetailSchema } from '@/tel/rpc/ticari/v1/ortak/ortak_pb'
import { LoginResultSchema, SessionContextSchema, UserEmailStep, UserSchema } from '@/tel/rpc/ticari/v1/kimlik/ortak_kimlik_pb'
import { SessionGetResponseSchema, SessionStartRequestSchema, SessionStartResponseSchema } from '@/tel/rpc/ticari/v1/kimlik/oturum_pb'
import { VerificationEmailCodeSendResponseSchema } from '@/tel/rpc/ticari/v1/kimlik/dogrulama_pb'
import { ProfileUpdateRequestSchema, ProfileUpdateResponseSchema } from '@/tel/rpc/ticari/v1/kimlik/profil_pb'
import { epostaKoduGonder, girisYanitiEsle, girisYap, oturumGetir, profilGuncelle } from './oturum'

function cercevele(b: Uint8Array): Uint8Array {
  const c = new Uint8Array(5 + b.length)
  new DataView(c.buffer).setUint32(1, b.length)
  c.set(b, 5)
  return c
}

function yanit<D extends DescMessage>(sema: D, deger: MessageShape<D>): HamRpcSonucu {
  return {
    tur: 'yanit',
    durum: 200,
    basliklar: [['content-type', 'application/grpc+proto']],
    govde: cercevele(toBinary(sema, deger)),
    sonBasliklar: [['grpc-status', '0']],
  }
}

function hata(kod: Code, mesaj: string, neden = ''): HamRpcSonucu {
  const e = new ConnectError(mesaj, kod)
  if (neden) e.details.push({ desc: ErrorReasonDetailSchema, value: { reason: neden } })
  const t = new Headers()
  setTrailerStatus(t, e)
  const sonBasliklar: Array<[string, string]> = []
  t.forEach((v, k) => sonBasliklar.push([k, v]))
  return { tur: 'yanit', durum: 200, basliklar: [['content-type', 'application/grpc+proto']], govde: new Uint8Array(), sonBasliklar }
}

let son: HamRpcIstegi | null = null
function iletici(f: (i: HamRpcIstegi) => HamRpcSonucu) {
  ileticiAyarla(async (i) => {
    son = i
    return f(i)
  })
}

afterEach(() => {
  ileticiAyarla(null)
  son = null
})

describe('kimlik eşleyicisi', () => {
  it('giriş yanıtı: kod adımı, şifre borcu ve e-posta adımı', () => {
    const y = girisYanitiEsle(
      create(LoginResultSchema, {
        token: '',
        secondFactorRequired: true,
        loginChallenge: 'bilet',
        codeExpiresInSeconds: 600,
        codeRetryAfterSeconds: 60,
        trustedDeviceAllowed: true,
        context: create(SessionContextSchema, { maskedEmail: 'k***@o.com', emailStep: UserEmailStep.VERIFY_REQUIRED }),
      }),
    )
    expect(y).toEqual({
      oturumAcik: false,
      sifreDegismeli: false,
      ikinciAdim: { bilet: 'bilet', maskeliEposta: 'k***@o.com', kodSuresiSn: 600, yenidenGonderSn: 60, cihazHatirlanabilir: true },
      epostaAdimi: 'dogrulama',
      maskeliEposta: 'k***@o.com',
    })
    expect(girisYanitiEsle(create(LoginResultSchema, { token: '*', mustChangePassword: true })).sifreDegismeli).toBe(true)
    expect(() => girisYanitiEsle(undefined)).toThrow()
  })
})

describe('kimlik uçları', () => {
  it('giriş anonim gider ve yanıt eşlenir', async () => {
    iletici(() => yanit(SessionStartResponseSchema, create(SessionStartResponseSchema, { login: create(LoginResultSchema, { token: '*' }) })))
    const y = await girisYap('kasiyer', 'gizli')
    expect(y.oturumAcik).toBe(true)
    expect(son?.anonim).toBe(true)
    expect(son?.yol).toBe('/ticari.v1.kimlik.OturumServisi/Baslat')
    const govde = fromBinary(SessionStartRequestSchema, son!.govde.subarray(5))
    expect(govde.username).toBe('kasiyer')
  })

  it('sunucu reddi mesajıyla RpcHatasi olur; e-posta nedeni Türkçe cümleye çevrilir', async () => {
    iletici(() => hata(Code.Unauthenticated, 'Kullanıcı adı veya şifre hatalı'))
    await expect(girisYap('a', 'b')).rejects.toMatchObject({ message: 'Kullanıcı adı veya şifre hatalı', kod: Code.Unauthenticated })
    iletici(() => hata(Code.InvalidArgument, 'invalid', 'EMAIL_CODE_EXPIRED'))
    const e = await epostaKoduGonder('').catch((x: unknown) => x)
    expect(e).toBeInstanceOf(RpcHatasi)
    expect((e as RpcHatasi).neden).toBe('EMAIL_CODE_EXPIRED')
    expect((e as RpcHatasi).message).toBe('Kodun süresi doldu ya da deneme hakkı bitti. Yeni kod isteyin.')
  })

  it('kod gönderimi eşlenir', async () => {
    iletici(() => yanit(VerificationEmailCodeSendResponseSchema, create(VerificationEmailCodeSendResponseSchema, { maskedEmail: 'a***@b.c', retryAfterSeconds: 30, expiresInSeconds: 600 })))
    expect(await epostaKoduGonder('')).toEqual({ maskeliEposta: 'a***@b.c', yenidenGonderSn: 30, sureSn: 600 })
    expect(son?.anonim).toBe(false)
  })

  it('Ben kullanıcıyı, hakkı ve son girişi verir', async () => {
    const t = new Date('2026-12-01T08:00:00Z')
    iletici(() =>
      yanit(
        SessionGetResponseSchema,
        create(SessionGetResponseSchema, {
          user: create(UserSchema, { uid: 'u', username: 'kasiyer', fullName: 'Kasiyer', roleType: 2, lastLogin: timestampFromDate(t) }),
          context: create(SessionContextSchema, { capabilities: ['ops.pos'], accessEndsAt: timestampFromDate(t) }),
        }),
      ),
    )
    const o = await oturumGetir()
    expect(o.kullanici.kullaniciAdi).toBe('kasiyer')
    expect(o.hak.yetenekler).toEqual(['ops.pos'])
    expect(o.hak.erisimBitisi?.getTime()).toBe(t.getTime())
    expect(o.sonGiris?.getTime()).toBe(t.getTime())
    expect(o.eposta.adim).toBe('yok')
  })

  it('profil güncellemesi e-posta göndermez', async () => {
    iletici(() => yanit(ProfileUpdateResponseSchema, create(ProfileUpdateResponseSchema, { user: create(UserSchema, { fullName: 'Yeni' }), cepTel: '1' })))
    const p = await profilGuncelle({ adSoyad: 'Yeni', cepTel: '1' })
    expect(p.adSoyad).toBe('Yeni')
    const g = fromBinary(ProfileUpdateRequestSchema, son!.govde.subarray(5))
    expect(g.email).toBe('')
    expect(g.fullName).toBe('Yeni')
  })
})
