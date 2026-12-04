import type { SunucuBaskiBilgisi } from '@/govde/fis/cizim/rulo-baski-bilgisi'
import { rpcIstemci } from './connect'
import type { EvrakTip } from './evrak-sablon'
import { FaturaServisi } from '../rpc/ticari/v1/evrak/fatura_pb'
import { MakbuzServisi } from '../rpc/ticari/v1/evrak/makbuz_pb'
import { IrsaliyeServisi } from '../rpc/ticari/v1/evrak/irsaliye_pb'
import { SiparisServisi } from '../rpc/ticari/v1/evrak/siparis_pb'
import { TeklifServisi } from '../rpc/ticari/v1/evrak/teklif_pb'
import { OdemeServisi } from '../rpc/ticari/v1/finans/odeme_pb'
import { TahsilatServisi } from '../rpc/ticari/v1/finans/tahsilat_pb'

/** Baskı bilgisi yanıtının ortak (yapısal) şekli: belge, sipariş ve tahsilat/ödeme yanıtları aynı alanları taşır. */
interface BaskiBilgisiTeli {
  salespersonName: string
  paymentType: string
  payments: readonly { method: string; amount: string; curCode: number }[]
  remainingAmount?: string
  totalQuantity?: string
  balanceCurCode: number
  previousBalance?: string
  documentEffect?: string
  balanceAfter?: string
  currentBalance?: string
  shareUrl: string
}

/**
 * BELGE BASKI BİLGİSİ — rulo/A4 baskının sunucudan gelen kısmı (etiket
 * kılavuzu "Belge baskı bilgisi (sunucu)"): tür servislerinin BaskiBilgisiGetir ucu (fatura/makbuz, irsaliye,
 * sipariş, teklif; tahsilat ve ödeme makbuzu kendi servisinde). Salt okumadır. Yanıt alınamazsa (ağ, eski Core,
 * izin) baskı durmaz: sonuç null'dır ve ilgili satırlar `bosIseGizle` ile
 * düşer.
 */

/** Tel tipi → taşıyıcıdan bağımsız baskı bilgisi (optional alanlar yokluğu korur — G32). */
export function baskiBilgisiTeldenCevir(i: BaskiBilgisiTeli): SunucuBaskiBilgisi {
  return {
    satisciAdi: i.salespersonName,
    odemeTipi: i.paymentType,
    odemeler: i.payments.map((p) => ({ yontem: p.method, tutar: p.amount, paraKodu: p.curCode })),
    kalanTutar: i.remainingAmount,
    toplamMiktar: i.totalQuantity ?? '',
    bakiyeParaKodu: i.balanceCurCode,
    oncekiBakiye: i.previousBalance,
    belgeEtkisi: i.documentEffect,
    belgeSonrasiBakiye: i.balanceAfter,
    cariBakiye: i.currentBalance,
    paylasimBaglantisi: i.shareUrl,
  }
}

/**
 * Belgenin baskı bilgisi; alınamazsa null (baskı sürer). `makbuz` faturasız
 * makbuz türünde (MakbuzServisi) true verilir.
 */
export async function baskiBilgisiGetir(tip: EvrakTip, uid: string, makbuz = false): Promise<SunucuBaskiBilgisi | null> {
  try {
    let y: { info?: BaskiBilgisiTeli }
    switch (tip) {
      case 'invoice':
        y = makbuz ? await rpcIstemci(MakbuzServisi).baskiBilgisiGetir({ uid }) : await rpcIstemci(FaturaServisi).baskiBilgisiGetir({ uid })
        break
      case 'despatch': y = await rpcIstemci(IrsaliyeServisi).baskiBilgisiGetir({ uid }); break
      case 'order': y = await rpcIstemci(SiparisServisi).baskiBilgisiGetir({ uid }); break
      case 'offer': y = await rpcIstemci(TeklifServisi).baskiBilgisiGetir({ uid }); break
      case 'collection_receipt': y = await rpcIstemci(TahsilatServisi).baskiBilgisiGetir({ uid }); break
      default: y = await rpcIstemci(OdemeServisi).baskiBilgisiGetir({ uid })
    }
    return y.info ? baskiBilgisiTeldenCevir(y.info) : null
  } catch {
    return null
  }
}
