// CARİ / HESAP DEFTERİ EŞLEYİCİSİ — açık modül (Hızlı Satış `SunucuIslemleri.CariDefterAsync`/`HesapDefterAsync`,
// `EkstreSatiri.Coz`/`Devirli`, `YerelKapamaEsleyici`). Sunucunun `HareketRaporuServisi/CariEkstre` ve
// `HesapEkstre` yanıtını ortak `EkstreSatiri` modeline çevirir (G34). Defter TEK para birimindedir; toplamlar
// sunucunundur, satırlardan yeniden kurulmaz (G41) ve farklı dövizler toplanmaz (G27).
import { timestampDate } from '@bufbuild/protobuf/wkt'
import { Para } from '@/govde/ortak/para'
import { DEVIR_ACIKLAMASI, type DefterToplami } from '@/govde/arka-ofis/hesaplar/hesap-defteri'
import type { EkstreSatiri } from '@/tel/api/arka-ofis/ortak-modeller'
import { rpcIstemci } from '@/tel/api/connect'
import {
  HareketRaporuServisi,
  type MovementReportLocalMatchReport,
  type MovementReportStatementCurrencyTotal,
  type MovementReportStatementEntry,
} from '@/tel/rpc/ticari/v1/rapor/hareket_raporu_pb'

/** Yabancı paralı caride kapamaların TL payı özeti (sunucunun yerel kapama raporu). */
export interface YerelKapamaOzeti {
  /** Seçili dönemdeki kapamaların TL farkı. */
  yerelFark: Para
  /** Güncel açık kalemlerin TL karşılıkları. */
  acikYerelBorc: Para
  acikYerelAlacak: Para
  acikYerelBakiye: Para
}

/** Bir defter dönemi: satırlar (devir sıfır değilse başta bilgi satırı) ve sunucu toplamları. */
export interface CariDefteri {
  satirlar: EkstreSatiri[]
  toplamlar: DefterToplami[]
  /** Defterin kur kodu (1 = TL). */
  paraKodu: number
  /** Yalnız cari defterinde ve sunucu gönderdiyse. */
  yerelKapama: YerelKapamaOzeti | null
}

/** Sunucu satırı → ekstre satırı; para damgası defterin toplamından gelir. */
export function ekstreSatiriCoz(e: MovementReportStatementEntry, t: MovementReportStatementCurrencyTotal): EkstreSatiri {
  return {
    tarih: e.movementDate ? timestampDate(e.movementDate).toISOString() : null,
    belgeNo: e.docNum,
    aciklama: e.description ?? e.partnerName ?? '',
    borc: Para.oku(e.debit),
    alacak: Para.oku(e.credit),
    bakiye: Para.oku(e.runningBalance),
    tur: e.transType,
    // Belgenin kimliği trans_uid'dir (bordro detayında üst belge); source_trans_uid yalnız boş gelirse.
    transUid: e.transUid.length > 0 ? e.transUid : e.sourceTransUid,
    belgeRevizyonu: e.documentRevision,
    paraKodu: t.currencyCode,
    kucukBirim: t.minorUnits,
    movementUid: e.movementUid,
    manuelKapamaBekliyor: e.manualMatchPending,
    grupUid: e.transGroupUid,
    unvan: e.partnerName ?? '',
    hamAciklama: e.description ?? '',
  }
}

/** Sunucunun para toplamı → defter toplamı. */
export function defterToplamiCoz(t: MovementReportStatementCurrencyTotal): DefterToplami {
  return {
    paraKodu: t.curCode,
    dovizKodu: t.currencyCode,
    kucukBirim: t.minorUnits,
    devir: Para.oku(t.openingBalance),
    borc: Para.oku(t.debit),
    alacak: Para.oku(t.credit),
    kapanis: Para.oku(t.closingBalance),
  }
}

/** Devir bilgi satırı: belgesi yoktur, açılmaz/silinmez. */
export function devirSatiri(devir: Para, baslangic: string, t: MovementReportStatementCurrencyTotal): EkstreSatiri {
  return {
    tarih: `${baslangic}T00:00:00`,
    belgeNo: '',
    aciklama: DEVIR_ACIKLAMASI,
    borc: Para.SIFIR,
    alacak: Para.SIFIR,
    bakiye: devir,
    tur: 0,
    transUid: '',
    belgeRevizyonu: 0n,
    paraKodu: t.currencyCode,
    kucukBirim: t.minorUnits,
    movementUid: '',
    manuelKapamaBekliyor: false,
    grupUid: '',
    unvan: '',
    hamAciklama: null,
  }
}

function yerelPara(tel: string, hane = 2): Para {
  if (!tel || !tel.trim()) throw new Error('Yerel kapama parasal alanı eksik.')
  const p = Para.oku(tel)
  if (!p.yuvarla(hane).esit(p)) throw new Error('Yerel kapama para hassasiyeti geçersiz.')
  return p
}

/** Yerel kapama raporunun özeti; payları ve özeti tutarsız rapor reddedilir (sessizce gösterilmez). */
export function yerelKapamaCoz(r: MovementReportLocalMatchReport, t: MovementReportStatementCurrencyTotal): YerelKapamaOzeti {
  let farkToplami = Para.SIFIR
  for (const e of r.entries) {
    if (e.curCode !== t.curCode || e.currencyCode !== t.currencyCode || e.minorUnits !== t.minorUnits)
      throw new Error('Yerel kapama para damgası uyuşmuyor.')
    if ([e.matchUid, e.debitMovementUid, e.creditMovementUid, e.debitSourceUid, e.creditSourceUid].some(u => !u.trim()) || !e.matchDate)
      throw new Error('Yerel kapama kimliği veya tarihi eksik.')
    const tutar = yerelPara(e.amount, e.minorUnits)
    const borc = yerelPara(e.debitLocalShare)
    const alacak = yerelPara(e.creditLocalShare)
    const fark = yerelPara(e.localDifference)
    if (!tutar.pozitifMi() || borc.negatifMi() || alacak.negatifMi() || !borc.cikar(alacak).esit(fark))
      throw new Error('Yerel kapama payları tutarsız.')
    farkToplami = farkToplami.topla(fark)
  }
  const yerelFark = yerelPara(r.localDifference)
  const acikYerelBorc = yerelPara(r.openLocalDebit)
  const acikYerelAlacak = yerelPara(r.openLocalCredit)
  const acikYerelBakiye = yerelPara(r.openLocalBalance)
  if (acikYerelBorc.negatifMi() || acikYerelAlacak.negatifMi() || !acikYerelBorc.cikar(acikYerelAlacak).esit(acikYerelBakiye) || !farkToplami.esit(yerelFark))
    throw new Error('Yerel kapama özeti tutarsız.')
  return { yerelFark, acikYerelBorc, acikYerelAlacak, acikYerelBakiye }
}

/** Yanıtı deftere çevirir: tek para toplamı zorunludur; devir sıfır değilse başa devir satırı eklenir. */
export function defterKur(
  girisler: readonly MovementReportStatementEntry[],
  toplamlar: readonly MovementReportStatementCurrencyTotal[],
  yerelKapama: MovementReportLocalMatchReport | undefined,
  baslangic: string,
): CariDefteri {
  if (toplamlar.length !== 1) throw new Error('Ekstre tek para biriminde hazırlanmalıdır.')
  const t = toplamlar[0]
  if (!t.currencyCode.trim() || t.minorUnits < 0 || t.minorUnits > 8) throw new Error('Ekstre para bilgisi eksik veya geçersiz.')
  const satirlar = girisler.map(e => ekstreSatiriCoz(e, t))
  const devir = Para.oku(t.openingBalance)
  if (!devir.sifirMi()) satirlar.unshift(devirSatiri(devir, baslangic, t))
  return {
    satirlar,
    toplamlar: toplamlar.map(defterToplamiCoz),
    paraKodu: t.curCode,
    yerelKapama: yerelKapama ? yerelKapamaCoz(yerelKapama, t) : null,
  }
}

/** Carinin dönem defteri (`YYYY-MM-DD` uçları dahil). */
export async function cariDefteriGetir(cariUid: string, baslangic: string, bitis: string): Promise<CariDefteri> {
  const y = await rpcIstemci(HareketRaporuServisi).cariEkstre({ partnerUid: cariUid, fromDate: baslangic, toDate: bitis })
  return defterKur(y.entries, y.totals, y.localMatch, baslangic)
}

/** Kasa ya da banka hesabının dönem defteri (aynı eşleyici; yerel kapama yoktur). */
export async function hesapDefteriGetir(hesapUid: string, baslangic: string, bitis: string): Promise<CariDefteri> {
  const y = await rpcIstemci(HareketRaporuServisi).hesapEkstre({ payAccountUid: hesapUid, fromDate: baslangic, toDate: bitis })
  return defterKur(y.entries, y.totals, undefined, baslangic)
}
