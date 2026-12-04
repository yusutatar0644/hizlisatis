import { Para } from '@/govde/ortak/para'
import { timestampDate, type Timestamp } from '@bufbuild/protobuf/wkt'

import { rpcIstemci } from './connect'
import { HareketRaporuServisi } from '../rpc/ticari/v1/rapor/hareket_raporu_pb'
import type {
  MovementReportStatementEntry as LedgerEntry,
  MovementReportLocalMatchReport as RpcLocalMatchReport,
  MovementReportStatementCurrencyTotal,
} from '../rpc/ticari/v1/rapor/hareket_raporu_pb'
import { CariKapamaServisi } from '../rpc/ticari/v1/muhasebe/cari_kapama_pb'
import { DonemKilidiServisi } from '../rpc/ticari/v1/muhasebe/donem_kilidi_pb'

/** Ekstre yanıtının ortak şekli (cari ve hesap ekstresi). */
interface LedgerResponse {
  entries: LedgerEntry[]
  totals: MovementReportStatementCurrencyTotal[]
  localMatch?: RpcLocalMatchReport
}
import { etiketleriOku, type BelgeEtiketi } from './belge-etiketi'

/**
 * Muhasebe rapor katmanı — Connect teli (ticari.v1.MuhasebeServisi; kaynak:
 * trans_line, yalnız aktif ticari hareketler). Parasal alanlar telde string
 * gelir ve görünüm modelinde Para olarak taşınır.
 */

/** Proto Timestamp → ISO string (boşsa ''). */
const zamanStr = (ts?: Timestamp) => (ts ? timestampDate(ts).toISOString() : '')

/** Ekstre satırı (yürüyen bakiyeli). */
export interface LedgerRow {
  documentRevision: bigint
  movementUid: string
  movementDate: string
  manualMatchPending: boolean
  sourceTransUid: string
  transGroupUid: string
  curCode: number
  movementRole: number
  localDebit: Para
  localCredit: Para
  openingBalance: Para
  issueDate: string
  docNum: string
  description: string
  partnerName: string
  debit: Para
  credit: Para
  runningBalance: Para
  transUid: string
  transType: number
  remainingAmount: Para
  /** Etiket boyutu atamaları (G65) — ticari hareket satırındaki kaynak belge kopyası (istemci taraflı boyut gösterimi/süzgeci). */
  etiketler: BelgeEtiketi[]
}

/** Cari ekstre — from/to "YYYY-MM-DD" (boş = sınırsız). Connect teli. */
export interface LedgerCurrencyTotal {
 currencyCode: string
 minorUnits: number
 curCode: number
 openingBalance: Para
 debit: Para
 credit: Para
 closingBalance: Para
}
export interface LocalMatchEntry {
  matchUid: string; matchDate: string
  debitMovementUid: string; creditMovementUid: string
  debitSourceUid: string; creditSourceUid: string
  curCode: number; currencyCode: string; minorUnits: number
  amount: Para; debitLocalShare: Para; creditLocalShare: Para; localDifference: Para
}
export interface LocalMatchReport {
  entries: LocalMatchEntry[]; localDifference: Para
  openLocalDebit: Para; openLocalCredit: Para; openLocalBalance: Para
}
export interface LedgerReport { entries: LedgerRow[]; totals: LedgerCurrencyTotal[]; localMatch?: LocalMatchReport }
function raporParasi(tutar: string): Para {
  if (!tutar.trim()) throw new Error('Ekstre parasal özeti eksik')
  return Para.oku(tutar)
}

function localMatchReport(r: RpcLocalMatchReport, curCode: number, code: string, units: number): LocalMatchReport {
  const money = (text: string, hane = 2) => {
    const value = raporParasi(text)
    if (!value.esit(value.yuvarla(hane))) throw new Error('Yerel kapama para hassasiyeti geçersiz')
    return value
  }
  const entries = r.entries.map((e): LocalMatchEntry => {
    if (e.curCode !== curCode || e.currencyCode !== code || e.minorUnits !== units) throw new Error('Yerel kapama para damgası uyuşmuyor')
    if (!e.matchUid || !e.debitMovementUid || !e.creditMovementUid || !e.debitSourceUid || !e.creditSourceUid || !e.matchDate) throw new Error('Yerel kapama kimliği veya tarihi eksik')
    const amount = money(e.amount, units)
    const debitLocalShare = money(e.debitLocalShare), creditLocalShare = money(e.creditLocalShare), localDifference = money(e.localDifference)
    if (!amount.pozitifMi() || debitLocalShare.negatifMi() || creditLocalShare.negatifMi() || !debitLocalShare.cikar(creditLocalShare).esit(localDifference)) throw new Error('Yerel kapama payları tutarsız')
    return { ...e, matchDate: zamanStr(e.matchDate), amount, debitLocalShare, creditLocalShare, localDifference }
  })
  const localDifference = money(r.localDifference), openLocalDebit = money(r.openLocalDebit), openLocalCredit = money(r.openLocalCredit), openLocalBalance = money(r.openLocalBalance)
  if (openLocalDebit.negatifMi() || openLocalCredit.negatifMi() || !openLocalDebit.cikar(openLocalCredit).esit(openLocalBalance) || !entries.reduce((sum,e) => sum.topla(e.localDifference),Para.SIFIR).esit(localDifference)) throw new Error('Yerel kapama özeti tutarsız')
  return { entries, localDifference, openLocalDebit, openLocalCredit, openLocalBalance }
}

function fromReport(r: LedgerResponse): LedgerReport {
  if (r.totals.length !== 1) throw new Error('Ekstre tek kart para özeti taşımalıdır')
  const ozet = r.totals[0]
  if (ozet.curCode <= 0 || !ozet.currencyCode.trim() || !Number.isInteger(ozet.minorUnits) || ozet.minorUnits < 0 || ozet.minorUnits > 8) {
    throw new Error('Ekstre para bilgisi geçersiz')
  }
  if (r.entries.some((satir) => satir.curCode !== ozet.curCode)) {
    throw new Error('Ekstre hareketi ve özeti farklı parada')
  }
  if (r.entries.some((satir) => !satir.movementUid.trim())) {
    throw new Error('Ekstre hareket kimliği eksik')
  }
  return {
    entries: r.entries.map(fromRpc),
    localMatch: r.localMatch ? localMatchReport(r.localMatch,ozet.curCode,ozet.currencyCode,ozet.minorUnits) : undefined,
    totals: [{
      currencyCode: ozet.currencyCode, minorUnits: ozet.minorUnits, curCode: ozet.curCode,
      openingBalance: raporParasi(ozet.openingBalance), debit: raporParasi(ozet.debit),
      credit: raporParasi(ozet.credit), closingBalance: raporParasi(ozet.closingBalance),
    }],
  }
}
export async function getPartnerLedgerReport(partnerUid: string, fromDate: string, toDate: string): Promise<LedgerReport> {
 return fromReport(await rpcIstemci(HareketRaporuServisi).cariEkstre({ partnerUid, fromDate, toDate }) as unknown as LedgerResponse)
}
export async function getPartnerLedger(partnerUid: string, fromDate: string, toDate: string): Promise<LedgerRow[]> {
 return (await getPartnerLedgerReport(partnerUid, fromDate, toDate)).entries
}

function fromRpc(r: LedgerEntry): LedgerRow {
  return {
    documentRevision: r.documentRevision,
    movementUid: r.movementUid,
    movementDate: zamanStr(r.movementDate),
    manualMatchPending: r.manualMatchPending,
    issueDate: zamanStr(r.issueDate),
    sourceTransUid: r.sourceTransUid,
    transGroupUid: r.transGroupUid,
    curCode: r.curCode,
    movementRole: r.movementRole,
    localDebit: Para.oku(r.localDebit),
    localCredit: Para.oku(r.localCredit),
    openingBalance: Para.oku(r.openingBalance),
    docNum: r.docNum,
    description: r.description ?? '',
    partnerName: r.partnerName ?? '',
    debit: Para.oku(r.debit),
    credit: Para.oku(r.credit),
    runningBalance: Para.oku(r.runningBalance),
    transUid: r.transUid,
    transType: r.transType,
    remainingAmount: Para.oku(r.remainingAmount),
    etiketler: etiketleriOku(r.tags),
  }
}

/** Kasa/banka defteri — from/to "YYYY-MM-DD" (boş = sınırsız). Connect teli. */
export async function getPayAccountLedgerReport(payAccountUid: string, fromDate: string, toDate: string): Promise<LedgerReport> {
 return fromReport(await rpcIstemci(HareketRaporuServisi).hesapEkstre({ payAccountUid, fromDate, toDate }) as unknown as LedgerResponse)
}
export async function getPayAccountLedger(payAccountUid: string, fromDate: string, toDate: string): Promise<LedgerRow[]> {
 return (await getPayAccountLedgerReport(payAccountUid, fromDate, toDate)).entries
}

// ── Dönem kilidi ───────────────────────────────────────────────────────
//
// Kilitli aya belge yazılamaz/düzeltilemez: KDV beyannamesi verilmiş ya da
// e-Defter beratı alınmış ay değişirse beyan da değişir. Kilit açma İSTİSNAİ
// bir işlemdir ve denetim izi bırakır.

export interface DonemKilidi {
  uid: string
  year: number
  month: number
  vatDeclared: boolean
  ledgerSealed: boolean
  note: string
  /** Kilit gerekçesinin insan diline çevrilmiş hâli — sunucu türetir. */
  reason: string
  createdAt: string
}

export async function donemKilitleriListele(): Promise<DonemKilidi[]> {
  const y = await rpcIstemci(DonemKilidiServisi).listele({})
  return (y.locks ?? []).map((l) => ({
    uid: l.uid,
    year: l.year,
    month: l.month,
    vatDeclared: l.vatDeclared,
    ledgerSealed: l.ledgerSealed,
    note: l.note,
    reason: l.reason,
    createdAt: zamanStr(l.createdAt),
  }))
}

export async function donemKilitle(input: {
  year: number
  month: number
  vatDeclared: boolean
  ledgerSealed: boolean
  note: string
}): Promise<void> {
  await rpcIstemci(DonemKilidiServisi).kapat(input)
}

export async function donemKilidiAc(year: number, month: number): Promise<void> {
  await rpcIstemci(DonemKilidiServisi).ac({ year, month })
}

/** Manuel tahsis beklemesinden yalnız seçili kalemi otomatik kapamaya alır. */
export async function cariOtomatikKapamayaAl(movementUid: string): Promise<void> {
  await rpcIstemci(CariKapamaServisi).otomatikKapamaBaslat({ movementUid })
}
