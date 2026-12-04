import { create, type MessageInitShape } from '@bufbuild/protobuf'
import { describe, expect, it, vi } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { AccountPaymentDetailSchema, PaymentMethod } from '@/tel/rpc/ticari/v1/finans/ortak_finans_pb'
import { VoucherSchema } from '@/tel/rpc/ticari/v1/finans/dekont_pb'
import type { EkstreSatiri } from '@/tel/api/arka-ofis/ortak-modeller'
import { belgeTarihi, duzeltilenCari, duzeltmeHedefiCoz, faturaKarari, gomuluOdemeMi, odemeGuncelleme, odemeKarari, type DuzeltmeOkuyuculari } from './hareket-duzeltme'
import { DuzeltmeHatasi } from './girdi-hatasi'
import { islemTuruAdi } from './islem-turu-adlari'

const p = (s: string) => Para.oku(s)

function satir(ek: Partial<EkstreSatiri>): EkstreSatiri {
  return {
    tarih: '2026-12-01T10:00:00Z',
    belgeNo: 'M-001',
    aciklama: '',
    borc: p('0'),
    alacak: p('0'),
    bakiye: p('0'),
    tur: 1047,
    transUid: 't1',
    belgeRevizyonu: 1n,
    paraKodu: 'TRY',
    kucukBirim: 2,
    movementUid: 'm1',
    manuelKapamaBekliyor: false,
    grupUid: '',
    unvan: '',
    hamAciklama: '',
    ...ek,
  }
}

const odeme = (ek: MessageInitShape<typeof AccountPaymentDetailSchema> = {}) =>
  create(AccountPaymentDetailSchema, { uid: 'o1', transType: 1047, partnerUid: 'c1', partnerName: 'Ali', curCode: 1, documentRevision: 3n, payments: [{}], ...ek })

function okuyucular(ek: Partial<DuzeltmeOkuyuculari> = {}): DuzeltmeOkuyuculari {
  return {
    fatura: vi.fn(async () => null),
    odeme: vi.fn(async () => null),
    dekont: vi.fn(async () => null),
    kapida: vi.fn(async () => null),
    ...ek,
  }
}

describe('duzeltmeHedefiCoz', () => {
  it('belgesiz satır engeldir', async () => {
    expect((await duzeltmeHedefiCoz(satir({ transUid: '' }), okuyucular())).tur).toBe('engel')
  })

  it('bağımsız tahsilat cari hareket formunda açılır', async () => {
    const o = odeme()
    const ok = okuyucular({ odeme: vi.fn(async () => o) })
    const h = await duzeltmeHedefiCoz(satir({}), ok)
    expect(h).toEqual({ tur: 'odeme', odeme: o })
    expect(ok.fatura).not.toHaveBeenCalled()
  })

  it('gömülü ödeme önce faturayı okur; satış faturası formunda açılır', async () => {
    const ok = okuyucular({ fatura: vi.fn(async () => ({ uid: 'f1', belgeNo: 'F-1', tur: 1019, cariUid: 'c1' })) })
    const h = await duzeltmeHedefiCoz(satir({ grupUid: 'F1', transUid: 't1' }), ok)
    expect(ok.fatura).toHaveBeenCalledWith('F1')
    expect(h).toEqual({ tur: 'satisFaturasi', faturaUid: 'f1', faturaTuru: 1019, belgeNo: 'F-1' })
    expect(ok.odeme).not.toHaveBeenCalled()
  })

  it('gömülü ödemenin faturası bulunamazsa ödeme okunur', async () => {
    const o = odeme()
    const ok = okuyucular({ odeme: vi.fn(async () => o) })
    expect((await duzeltmeHedefiCoz(satir({ grupUid: 'g9' }), ok)).tur).toBe('odeme')
    expect(ok.fatura).toHaveBeenCalledWith('g9')
  })

  it('grup kendisiyse (büyük/küçük harf farkıyla) gömülü sayılmaz', () => {
    expect(gomuluOdemeMi(satir({ grupUid: 'T1', transUid: 't1' }))).toBe(false)
    expect(gomuluOdemeMi(satir({ grupUid: 'x', transUid: 't1' }))).toBe(true)
  })

  it('ödeme bulunamazsa belge numarasıyla söylenir', async () => {
    const h = await duzeltmeHedefiCoz(satir({ belgeNo: 'TH-7' }), okuyucular())
    expect(h.tur).toBe('engel')
    if (h.tur === 'engel') expect(h.mesaj).toContain('"TH-7"')
  })

  it('kasa dekontu dekont formunda açılır', async () => {
    const d = create(VoucherSchema, { transUid: 'd1' })
    const h = await duzeltmeHedefiCoz(satir({ tur: 1060 }), okuyucular({ dekont: vi.fn(async () => d) }))
    expect(h).toEqual({ tur: 'dekont', dekont: d })
  })

  it('virman düzeltilemez', async () => {
    const h = await duzeltmeHedefiCoz(satir({ tur: 1064 }), okuyucular())
    expect(h.tur).toBe('engel')
  })

  it('kapıda ödeme bağlı belgeyi fatura formunda açar', async () => {
    const ok = okuyucular({
      kapida: vi.fn(async () => ({ belgeUid: 'b1' })),
      fatura: vi.fn(async () => ({ uid: 'b1', belgeNo: 'P-1', tur: 1021, cariUid: '' })),
    })
    expect(await duzeltmeHedefiCoz(satir({ tur: 1058 }), ok)).toEqual({ tur: 'posFisi', faturaUid: 'b1', faturaTuru: 1021, belgeNo: 'P-1' })
  })

  it('kapıda ödemenin bağlı belgesi boşsa yeri söylenir', async () => {
    const h = await duzeltmeHedefiCoz(satir({ tur: 1058 }), okuyucular({ kapida: vi.fn(async () => ({ belgeUid: '' })) }))
    expect(h.tur).toBe('engel')
  })

  it('fatura satırı faturayı okur; öteki türde yeri söylenir', async () => {
    const ok = okuyucular({ fatura: vi.fn(async () => ({ uid: 'f2', belgeNo: 'F-2', tur: 1020, cariUid: 'c1' })) })
    expect((await duzeltmeHedefiCoz(satir({ tur: 1020 }), ok)).tur).toBe('satisFaturasi')
    const h = await duzeltmeHedefiCoz(satir({ tur: 1234 }), okuyucular())
    expect(h.tur).toBe('engel')
  })
})

describe('faturaKarari', () => {
  it('POS evrakı ve carisiz satış faturası POS formunda, carili satış faturası satış formunda', () => {
    expect(faturaKarari({ uid: 'a', belgeNo: '', tur: 1044, cariUid: 'c' }, false).tur).toBe('posFisi')
    expect(faturaKarari({ uid: 'a', belgeNo: '', tur: 1019, cariUid: '' }, false).tur).toBe('posFisi')
    expect(faturaKarari({ uid: 'a', belgeNo: '', tur: 1019, cariUid: 'c' }, false).tur).toBe('satisFaturasi')
  })

  it('öteki türde gömülü ödeme mesajı faturanın parçası olduğunu söyler', () => {
    const h = faturaKarari({ uid: 'a', belgeNo: 'AF-1', tur: 1001, cariUid: 'c' }, true)
    expect(h.tur).toBe('engel')
    if (h.tur === 'engel') expect(h.mesaj).toContain('parçasıdır')
  })
})

describe('odemeKarari', () => {
  it('formun taşımadığı ödemeleri reddeder', () => {
    expect(odemeKarari(odeme({ transType: 1055 })).tur).toBe('engel')
    expect(odemeKarari(odeme({ payments: [{}, {}] })).tur).toBe('engel')
    expect(odemeKarari(odeme({ curCode: 2 })).tur).toBe('engel')
    expect(odemeKarari(odeme({ partnerUid: '' })).tur).toBe('engel')
    expect(odemeKarari(odeme({ curCode: 0 })).tur).toBe('odeme')
  })

  it('düzeltilen cari belgeden kurulur', () => {
    expect(duzeltilenCari(odeme())).toMatchObject({ uid: 'c1', ad: 'Ali', tedarikci: false })
  })
})

describe('odemeGuncelleme', () => {
  const g = { musteriUid: 'c1', evrakTuru: 1047, hesapUid: 'k1', tutar: p('12.345'), aciklama: 'not', tarih: '2026-12-02' }

  it('okunan belgenin revizyonu, etiketleri ve satışçısı geri gider', () => {
    const okunan = odeme({ tags: [{ slot: 2, valueUid: 'e2' }], personnelUid: 'per1' })
    const i = odemeGuncelleme(okunan, g, '2026-12-04')
    expect(i).toMatchObject({
      uid: 'o1',
      issueDate: '2026-12-02',
      payAccountUid: 'k1',
      amount: '12.35',
      curCode: 1,
      exchRate: 1,
      description: 'not',
      documentRevision: 3n,
      tags: [{ slot: 2, valueUid: 'e2' }],
      personnelUid: 'per1',
      replacePayments: false,
    })
    expect(i.method).toBe(PaymentMethod.CASH)
  })

  it('cari ya da tür değişemez; revizyonsuz belge reddedilir', () => {
    expect(() => odemeGuncelleme(odeme(), { ...g, musteriUid: 'c2' }, '2026-12-04')).toThrow(DuzeltmeHatasi)
    expect(() => odemeGuncelleme(odeme(), { ...g, evrakTuru: 1048 }, '2026-12-04')).toThrow(DuzeltmeHatasi)
    expect(() => odemeGuncelleme(odeme({ documentRevision: 0n }), g, '2026-12-04')).toThrow(DuzeltmeHatasi)
  })
})

describe('yardımcılar', () => {
  it('belgeTarihi yalnız geçerli takvim gününü kabul eder', () => {
    expect(belgeTarihi('2026-02-28')).toBe('2026-02-28')
    expect(belgeTarihi('2026-02-30')).toBeNull()
    expect(belgeTarihi('2026-12-01T10:00:00Z')).toBeNull()
    expect(belgeTarihi(undefined)).toBeNull()
  })

  it('işlem türü adı boş kalmaz', () => {
    expect(islemTuruAdi(1047).length).toBeGreaterThan(0)
    expect(islemTuruAdi(99999).length).toBeGreaterThan(0)
  })
})
