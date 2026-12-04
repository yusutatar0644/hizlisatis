import { afterEach, describe, expect, it, vi } from 'vitest'
import { Para } from '../ortak/para'
import { ekstreParaBicimi, ekstreRender, ekstreVerisiGetir, VARSAYILAN_EKSTRE_SABLONU, type EkstreVeri } from './ekstre-render'
import type { LedgerRow } from '@/tel/api/muhasebe'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { getPartnerLedgerReport } from '@/tel/api/muhasebe'

vi.mock('@/tel/api/muhasebe', () => ({ getPartnerLedgerReport: vi.fn() }))

describe('ticari ekstre sunucu özeti ve para gösterimi', () => {
  it('KWD üç hane, JPY sıfır hane ve büyük tutarı kayıpsız gösterir', () => {
    expect(ekstreParaBicimi(Para.oku('1.005'), 3)).toBe('1,005')
    expect(ekstreParaBicimi(Para.oku('2500'), 0)).toBe('2.500')
    expect(ekstreParaBicimi(Para.oku('99999999999999999999.99'), 2)).toBe('99.999.999.999.999.999.999,99')
    expect(() => ekstreParaBicimi(Para.oku('1.005'), 2)).toThrow('hassasiyetini')
  })
  it('hareketsiz dönemin açılışını tek sunucu yanıtından alır', async () => {
    vi.mocked(getPartnerLedgerReport).mockResolvedValue({ entries: [], totals: [{ curCode: 2, currencyCode: 'USD', minorUnits: 2, openingBalance: Para.oku('25'), debit: Para.SIFIR, credit: Para.SIFIR, closingBalance: Para.oku('25') }] })
    const veri = await ekstreVerisiGetir({ uid: 'cari-7', kod: 'C7', unvan: 'Cari' }, 'Firma', '2026-08-03', '2026-08-04')
    expect(veri.devir.metin()).toBe('25')
    expect(veri.kapanis.metin()).toBe('25')
    expect(veri.currencyCode).toBe('USD')
    expect(getPartnerLedgerReport).toHaveBeenCalledTimes(1)
    expect(getPartnerLedgerReport).toHaveBeenCalledWith('cari-7', '2026-08-03', '2026-08-04')
  })
})


// Bu veri iki .NET çizicinin HTML sözleşmesiyle aynı uç durumları taşır.
// Altın yalnız etkin Web'in gerçek ekstreRender çıktısından üretilir.
function altinVerisi(): EkstreVeri {
  const satir = (gun: string, no: string, aciklama: string, cari: string, borc: string, alacak: string, bakiye: string): LedgerRow => ({
    documentRevision: 1n, movementUid: `hareket-${gun}`, movementDate: gun, manualMatchPending: false,
    sourceTransUid: `kaynak-${gun}`, transGroupUid: `grup-${gun}`, curCode: 1, movementRole: 1,
    localDebit: Para.oku(borc), localCredit: Para.oku(alacak), openingBalance: Para.oku('1250'),
    issueDate: gun, docNum: no, description: aciklama, partnerName: cari,
    debit: Para.oku(borc), credit: Para.oku(alacak), runningBalance: Para.oku(bakiye),
    transUid: `kaynak-${gun}`, transType: 1021, remainingAmount: Para.SIFIR,
    etiketler: [],
  })
  return {
    firmaAdi: 'Örnek Ticaret A.Ş.', cari: { uid: '', kod: 'MUS-001', unvan: 'Yıldız Market Ltd.', vergiNo: '1234567890', adres: 'Atatürk Cad. No:45 Kadıköy/İstanbul' },
    baslangic: '2026-07-01', bitis: '2026-07-24', devir: Para.oku('1250'), curCode: 1, currencyCode: 'TL', minorUnits: 2,
    toplamBorc: Para.oku('1236367.89'), toplamAlacak: Para.oku('3002000'), kapanis: Para.oku('-1764382.11'),
    hareketler: [
      satir('2026-07-05', 'FT-2026-0004', 'Satış Faturası', '', '1800', '0', '3050'),
      satir('2026-07-12', 'THS-2026-0002', 'Nakit Tahsilat', '', '0', '2000', '1050'),
      satir('2026-07-20', '', '', 'A & B <Özel>', '1234567.89', '0', '1235617.89'),
      satir('2026-07-22', 'X-1', '', '', '0', '3000000', '-1764382.11'),
    ],
  }
}

afterEach(() => vi.useRealTimers())
it('ekstre çıktısı yalnız kaynak belge numarasını ve açık para birimini taşır', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-07-24T12:00:00Z'))
  const html = ekstreRender(VARSAYILAN_EKSTRE_SABLONU, altinVerisi())
  expect(html).toContain('FT-2026-0004')
  expect(html).toContain('<caption>TL</caption>')
  expect(html).toContain('1.800,00 TL')
  expect(html).toContain('1.764.382,11 TL (A)')
  expect(html).toContain('A &amp; B &lt;Özel&gt;')
  expect(html).toContain('20.07.2026</td><td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;"></td>')
})

// Altın dosyalar Hızlı Satış Programı ve masaüstü Ticari'nin ekstre çizicisiyle ortaktır
// (test/altin). Firma adı her iki tarafta da nötr örnek addır.
const ALTIN = (ad: string) => readFileSync(fileURLToPath(new URL(`../../../test/altin/${ad}`, import.meta.url)), 'utf8')

it('varsayılan ekstre şablonu altın dosyayla birebir aynıdır', () => {
  expect(VARSAYILAN_EKSTRE_SABLONU).toBe(ALTIN('ekstre-varsayilan-sablon.html'))
})

it('örnek ekstre çıktısı altın dosyayla birebir aynıdır', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-07-24T12:00:00Z'))
  expect(ekstreRender(VARSAYILAN_EKSTRE_SABLONU, altinVerisi())).toBe(ALTIN('ekstre-ornek-cikti.html'))
})

it('baskı aynı yanıttaki yerel bilgiyi kapsamı ve TL hanesiyle taşır', async () => {
  const localMatch = { entries: [], localDifference: Para.oku('-1.25'), openLocalDebit: Para.oku('100'), openLocalCredit: Para.oku('40'), openLocalBalance: Para.oku('60') }
  vi.mocked(getPartnerLedgerReport).mockResolvedValue({ entries: [], totals: [{ curCode: 10, currencyCode: 'KWD', minorUnits: 3, openingBalance: Para.oku('1.005'), debit: Para.SIFIR, credit: Para.SIFIR, closingBalance: Para.oku('1.005') }], localMatch })
  const veri = await ekstreVerisiGetir({ uid: 'cari-7', kod: 'C7', unvan: 'Cari' }, 'Firma', '2026-08-03', '2026-08-04')
  expect(veri.localMatch).toBe(localMatch)
  const html = ekstreRender('{HareketTablosu}', veri)
  expect(html).toContain('1,005 KWD')
  expect(html).toContain('Seçili dönemdeki kapamaların kayıtlı TL farkı: -1,25 TL')
  expect(html).toContain('Borç: 100,00 TL; Alacak: 40,00 TL; Bakiye: 60,00 TL')
  expect(html).toContain('değerleme hareketi değildir')
  expect(ekstreRender('{HareketTablosu}', { ...veri, localMatch: undefined })).not.toContain('Yerel kapama bilgisi')
  expect(ekstreRender('{HareketTablosu}', { ...veri, curCode: 1 })).not.toContain('Yerel kapama bilgisi')
})
