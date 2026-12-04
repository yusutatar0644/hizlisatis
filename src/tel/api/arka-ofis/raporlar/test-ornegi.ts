// Testlerin ortak satış özeti — Hızlı Satış `RaporlarTesti.OrnekSatis` ile aynı veri.
import { create } from '@bufbuild/protobuf'
import { timestampFromDate } from '@bufbuild/protobuf/wkt'
import { SummaryReportSalesResponseSchema, type SummaryReportSalesResponse } from '../../../rpc/ticari/v1/rapor/ozet_raporu_pb'
import { satisOzetiCoz, type SatisOzetiRaporu } from './gunluk-kasa'

const an = (iso: string) => timestampFromDate(new Date(iso))

export function ornekSatisYaniti(): SummaryReportSalesResponse {
  return create(SummaryReportSalesResponseSchema, {
    totalIn: '1500.00',
    totalOut: '200.00',
    netCashFlow: '1300.00',
    revenue: '1400.00',
    paidRevenue: '1300.00',
    onAccountRevenue: '100.00',
    returnsTotal: '50.00',
    netRevenue: '1350.00',
    salesCount: 12n,
    returnCount: 1n,
    averageReceipt: '112.50',
    cashTotal: '900.00',
    cardTotal: '400.00',
    wireTotal: '0',
    receiptTotalCount: 2n,
    accounts: [
      { payAccountUid: 'h5', code: 'KASA', name: 'Ana Kasa', kind: 1, sales: '900.00', collections: '100.00', payments: '200.00', net: '800.00', opening: '250.00', closing: '1050.00' },
      { payAccountUid: 'h6', code: 'POS', name: 'Banka POS', kind: 2, sales: '400.00', collections: '0', payments: '0', net: '400.00', opening: '', closing: '' },
    ],
    accountDetails: [
      { payAccountUid: 'h5', accountName: 'Ana Kasa', kind: 1, transType: 1046, transTypeName: 'Nakit Tahsilat', count: 12n, amount: '900.00' },
      { payAccountUid: 'h6', accountName: 'Banka POS', kind: 2, transType: 1047, transTypeName: 'Kredi K.Tahsilat', count: 4n, amount: '400.00' },
    ],
    revenueByDocType: [
      { transType: 1044, name: 'POS Satış Makbuzu', count: 12n, amount: '1400.00' },
      { transType: 1045, name: 'POS Satış İade Makbuzu', count: 1n, amount: '-50.00' },
    ],
    transactionTypes: [{ transType: 1046, name: 'Nakit Tahsilat', count: 12n, amount: '900.00' }],
    shifts: [
      { uid: 'v1', cashier: 'Ayşe', accountName: 'Ana Kasa', openedAt: an('2026-09-15T09:00:00+03:00'), closedAt: an('2026-09-15T18:00:00+03:00'), status: 1, openingFloat: '250.00', expectedCash: '1150.00', countedCash: '1145.00', difference: '-5.00' },
      { uid: 'v2', cashier: 'Mehmet', accountName: 'Ana Kasa', openedAt: an('2026-09-15T18:05:00+03:00'), status: 0, openingFloat: '100.00', expectedCash: '160.00', countedCash: '', difference: '' },
    ],
    cashDifference: '-5.00',
    suspendedCount: 10n,
    suspendedTotal: '4912.45',
    voidedLineCount: 3n,
    voidedLineTotal: '120.00',
    voidedReceiptCount: 1n,
    voidedReceiptTotal: '60.00',
    cashiers: [{ userUid: 'u3', name: 'Ayşe', salesCount: 12n, revenue: '1350.00', cashTotal: '900.00', cardTotal: '400.00' }],
    receipts: [
      { docNum: 'MRK-POS-1', createdAt: an('2026-09-15T10:00:00+03:00'), cashier: 'Ayşe', amount: '100.00', isReturn: false, paymentSummary: 'Nakit' },
      { docNum: 'MRK-POS-2', createdAt: an('2026-09-15T11:00:00+03:00'), cashier: 'Ayşe', amount: '-50.00', isReturn: true, paymentSummary: 'Nakit' },
    ],
  })
}

export const ornekSatis = (): SatisOzetiRaporu => satisOzetiCoz(ornekSatisYaniti())
