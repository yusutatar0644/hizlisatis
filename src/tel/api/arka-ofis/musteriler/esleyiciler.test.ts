import { create } from '@bufbuild/protobuf'
import { timestampFromDate } from '@bufbuild/protobuf/wkt'
import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { devirMi } from '@/govde/arka-ofis/hesaplar/hesap-defteri'
import { PartnerListItemSchema, PartnerSchema } from '@/tel/rpc/ticari/v1/cari/ortak_cari_pb'
import {
  MovementReportLocalMatchReportSchema,
  MovementReportStatementCurrencyTotalSchema,
  MovementReportStatementEntrySchema,
} from '@/tel/rpc/ticari/v1/rapor/hareket_raporu_pb'
import { defterKur } from './defter'
import { bakiyeMetni, cariDetayBilgisi, cariOzeti, dovizAdi, musteriListeSatiri } from './liste'

const toplam = (ek: Record<string, unknown> = {}) =>
  create(MovementReportStatementCurrencyTotalSchema, {
    curCode: 1,
    currencyCode: 'TRY',
    minorUnits: 2,
    openingBalance: '0',
    debit: '150',
    credit: '50',
    closingBalance: '100',
    ...ek,
  })

const giris = (ek: Record<string, unknown> = {}) =>
  create(MovementReportStatementEntrySchema, {
    docNum: 'SF-1',
    partnerName: 'Ayşe',
    debit: '150',
    credit: '0',
    runningBalance: '150',
    transUid: 't1',
    transType: 1019,
    movementUid: 'm1',
    movementDate: timestampFromDate(new Date('2026-12-01T09:00:00Z')),
    documentRevision: 2n,
    ...ek,
  })

describe('defterKur', () => {
  it('satırları eşler; açıklama yoksa cari adı', () => {
    const d = defterKur([giris()], [toplam()], undefined, '2026-12-01')
    expect(d.satirlar).toHaveLength(1)
    expect(d.satirlar[0]).toMatchObject({ belgeNo: 'SF-1', aciklama: 'Ayşe', tur: 1019, transUid: 't1', paraKodu: 'TRY', kucukBirim: 2, hamAciklama: '' })
    expect(d.satirlar[0].borc.esit(Para.oku('150'))).toBe(true)
    expect(d.toplamlar[0].kapanis.esit(Para.oku('100'))).toBe(true)
    expect(d.yerelKapama).toBeNull()
  })

  it('trans_uid boşsa kaynak belge kullanılır', () => {
    const d = defterKur([giris({ transUid: '', sourceTransUid: 's9' })], [toplam()], undefined, '2026-12-01')
    expect(d.satirlar[0].transUid).toBe('s9')
  })

  it('devir sıfır değilse başa devir satırı eklenir', () => {
    const d = defterKur([giris()], [toplam({ openingBalance: '25.5' })], undefined, '2026-12-01')
    expect(d.satirlar).toHaveLength(2)
    expect(devirMi(d.satirlar[0])).toBe(true)
    expect(d.satirlar[0].bakiye.esit(Para.oku('25.5'))).toBe(true)
    expect(d.satirlar[0].tarih).toBe('2026-12-01T00:00:00')
  })

  it('birden çok para toplamı ya da eksik para bilgisi reddedilir', () => {
    expect(() => defterKur([], [toplam(), toplam({ curCode: 2, currencyCode: 'USD' })], undefined, '2026-12-01')).toThrow()
    expect(() => defterKur([], [], undefined, '2026-12-01')).toThrow()
    expect(() => defterKur([], [toplam({ currencyCode: ' ' })], undefined, '2026-12-01')).toThrow()
  })

  it('yerel kapama özeti doğrulanır', () => {
    const t = toplam({ curCode: 2, currencyCode: 'USD' })
    const satir = {
      matchUid: 'k1',
      matchDate: timestampFromDate(new Date('2026-12-01T00:00:00Z')),
      debitMovementUid: 'a',
      creditMovementUid: 'b',
      debitSourceUid: 'c',
      creditSourceUid: 'd',
      curCode: 2,
      currencyCode: 'USD',
      minorUnits: 2,
      amount: '10',
      debitLocalShare: '350',
      creditLocalShare: '340',
      localDifference: '10',
    }
    const rapor = create(MovementReportLocalMatchReportSchema, { entries: [satir], localDifference: '10', openLocalDebit: '100', openLocalCredit: '40', openLocalBalance: '60' })
    const d = defterKur([], [t], rapor, '2026-12-01')
    expect(d.yerelKapama?.yerelFark.esit(Para.oku('10'))).toBe(true)
    expect(d.yerelKapama?.acikYerelBakiye.esit(Para.oku('60'))).toBe(true)

    const tutarsiz = create(MovementReportLocalMatchReportSchema, { entries: [satir], localDifference: '11', openLocalDebit: '100', openLocalCredit: '40', openLocalBalance: '60' })
    expect(() => defterKur([], [t], tutarsiz, '2026-12-01')).toThrow()
  })
})

describe('müşteri listesi eşleyicisi', () => {
  const kalem = (ek: Record<string, unknown> = {}) =>
    create(PartnerListItemSchema, {
      uid: 'c1',
      code: 'M001',
      name: 'Ayşe Tekstil',
      gsm: '0555',
      phones: [{ phone: '0532', note: 'Cep Tel' }],
      curCode: 2,
      status: true,
      balance: '-12.5',
      dataJson: JSON.stringify({ siniflandirma: 'B Sınıfı', risk_limiti: '1000' }),
      ...ek,
    })

  it('satırı görünüm modeline çevirir', () => {
    const s = musteriListeSatiri(kalem())
    expect(s).toMatchObject({ uid: 'c1', kod: 'M001', unvan: 'Ayşe Tekstil', cepTel: '0532', telefon: '0555', siniflandirma: 'B Sınıfı', doviz: dovizAdi(2), aktif: true })
    expect(s.bakiye?.esit(Para.oku('-12.5'))).toBe(true)
    expect(s.riskLimiti?.esit(Para.oku('1000'))).toBe(true)
  })

  it('okunamayan bakiye "—" gösterilir (G32)', () => {
    const s = musteriListeSatiri(kalem({ balance: '' }))
    expect(s.bakiye).toBeNull()
    expect(bakiyeMetni(s.bakiye, s.doviz)).toBe('—')
    expect(bakiyeMetni(Para.oku('1234.5'), 'TL')).toBe('1.234,50 TL')
  })

  it('cari özeti', () => {
    const o = cariOzeti(musteriListeSatiri(kalem({ curCode: 1 })))
    expect(o).toMatchObject({ uid: 'c1', kod: 'M001', ad: 'Ayşe Tekstil', telefon: '0555', paraKodu: 1, tedarikci: false })
    expect(dovizAdi(1)).toBe('TL')
  })

  it('detay bilgisi tam karttan', () => {
    const b = cariDetayBilgisi(create(PartnerSchema, { code: 'M1', name: 'X', taxOffice: 'Kadıköy', phones: [{ phone: '0212', note: 'Telefon' }], status: false, curCode: 1 }))
    expect(b).toMatchObject({ kod: 'M1', unvan: 'X', vergiDairesi: 'Kadıköy', telefon: '0212', aktif: false, doviz: 'TL', bakiye: null })
  })
})
