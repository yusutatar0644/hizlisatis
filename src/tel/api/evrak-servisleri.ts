/**
 * Evrak türü → tür servisi eşlemesi (sözleşme ağacı: ticari.v1.evrak.*).
 *
 * Eski tek `EvrakServisi` belge türünü istekteki `trans_type` ile seçerdi; yeni
 * sözleşmede tür istekte DEĞİL, çağrılan servistedir (G12/G43 türü servis
 * damgalar). Aynı tür ailesinin servisleri yapısal olarak özdeştir (aynı girdi
 * mesajı, aynı fiiller); bu yüzden istemci tek bir temsilci tipiyle çağrılır.
 * Eşlenmemiş tür açık hatadır — sessiz varsayılan yoktur.
 */
import type { Client } from '@connectrpc/connect'

import { TransType } from '@/govde/ortak/evrak-turu-sabitleri'
import { rpcIstemci, type RpcSecenek } from './connect'

import { AlisFaturasiServisi as F_AlisFaturasiServisi } from '../rpc/ticari/v1/evrak/alis_faturasi_pb'
import { AlisIadeFaturasiServisi as F_AlisIadeFaturasiServisi } from '../rpc/ticari/v1/evrak/alis_iade_faturasi_pb'
import { SatisFaturasiServisi as F_SatisFaturasiServisi } from '../rpc/ticari/v1/evrak/satis_faturasi_pb'
import { SatisIadeFaturasiServisi as F_SatisIadeFaturasiServisi } from '../rpc/ticari/v1/evrak/satis_iade_faturasi_pb'
import { HizmetFaturasiServisi as F_HizmetFaturasiServisi } from '../rpc/ticari/v1/evrak/hizmet_faturasi_pb'
import { HizmetIadeFaturasiServisi as F_HizmetIadeFaturasiServisi } from '../rpc/ticari/v1/evrak/hizmet_iade_faturasi_pb'
import { MasrafFaturasiServisi as F_MasrafFaturasiServisi } from '../rpc/ticari/v1/evrak/masraf_faturasi_pb'
import { MasrafIadeFaturasiServisi as F_MasrafIadeFaturasiServisi } from '../rpc/ticari/v1/evrak/masraf_iade_faturasi_pb'
import { ProformaAlisFaturasiServisi as F_ProformaAlisFaturasiServisi } from '../rpc/ticari/v1/evrak/proforma_alis_faturasi_pb'
import { ProformaSatisFaturasiServisi as F_ProformaSatisFaturasiServisi } from '../rpc/ticari/v1/evrak/proforma_satis_faturasi_pb'
import { AlisMakbuzuServisi as F_AlisMakbuzuServisi } from '../rpc/ticari/v1/evrak/alis_makbuzu_pb'
import { AlisIadeMakbuzuServisi as F_AlisIadeMakbuzuServisi } from '../rpc/ticari/v1/evrak/alis_iade_makbuzu_pb'
import { SatisMakbuzuServisi as F_SatisMakbuzuServisi } from '../rpc/ticari/v1/evrak/satis_makbuzu_pb'
import { SatisIadeMakbuzuServisi as F_SatisIadeMakbuzuServisi } from '../rpc/ticari/v1/evrak/satis_iade_makbuzu_pb'
import { HizmetMakbuzuServisi as F_HizmetMakbuzuServisi } from '../rpc/ticari/v1/evrak/hizmet_makbuzu_pb'
import { HizmetIadeMakbuzuServisi as F_HizmetIadeMakbuzuServisi } from '../rpc/ticari/v1/evrak/hizmet_iade_makbuzu_pb'
import { MasrafMakbuzuServisi as F_MasrafMakbuzuServisi } from '../rpc/ticari/v1/evrak/masraf_makbuzu_pb'
import { MasrafIadeMakbuzuServisi as F_MasrafIadeMakbuzuServisi } from '../rpc/ticari/v1/evrak/masraf_iade_makbuzu_pb'
import { MustahsilMakbuzuServisi as F_MustahsilMakbuzuServisi } from '../rpc/ticari/v1/evrak/mustahsil_makbuzu_pb'
import { FiyatFarkiSatisFaturasiServisi as F_FiyatFarkiSatisFaturasiServisi } from '../rpc/ticari/v1/evrak/fiyat_farki_satis_faturasi_pb'
import { FiyatFarkiSatisIadeFaturasiServisi as F_FiyatFarkiSatisIadeFaturasiServisi } from '../rpc/ticari/v1/evrak/fiyat_farki_satis_iade_faturasi_pb'
import { FiyatFarkiAlisFaturasiServisi as F_FiyatFarkiAlisFaturasiServisi } from '../rpc/ticari/v1/evrak/fiyat_farki_alis_faturasi_pb'
import { FiyatFarkiAlisIadeFaturasiServisi as F_FiyatFarkiAlisIadeFaturasiServisi } from '../rpc/ticari/v1/evrak/fiyat_farki_alis_iade_faturasi_pb'
import { AlisIrsaliyesiServisi as I_AlisIrsaliyesiServisi } from '../rpc/ticari/v1/evrak/alis_irsaliyesi_pb'
import { AlisIadeIrsaliyesiServisi as I_AlisIadeIrsaliyesiServisi } from '../rpc/ticari/v1/evrak/alis_iade_irsaliyesi_pb'
import { SatisIrsaliyesiServisi as I_SatisIrsaliyesiServisi } from '../rpc/ticari/v1/evrak/satis_irsaliyesi_pb'
import { SatisIadeIrsaliyesiServisi as I_SatisIadeIrsaliyesiServisi } from '../rpc/ticari/v1/evrak/satis_iade_irsaliyesi_pb'
import { VerilenSiparisServisi as VerilenSiparisServisi } from '../rpc/ticari/v1/evrak/verilen_siparis_pb'
import { AlinanSiparisServisi as AlinanSiparisServisi } from '../rpc/ticari/v1/evrak/alinan_siparis_pb'
import { VerilenTeklifServisi as VerilenTeklifServisi } from '../rpc/ticari/v1/evrak/verilen_teklif_pb'
import { AlinanTeklifServisi as AlinanTeklifServisi } from '../rpc/ticari/v1/evrak/alinan_teklif_pb'
import { SatisFaturasiServisi as PosSatisFaturasi } from '../rpc/ticari/v1/hizlisatis/satis_faturasi_pb'
import { SatisMakbuzuServisi as PosSatisMakbuzu } from '../rpc/ticari/v1/hizlisatis/satis_makbuzu_pb'
import { IadeFaturasiServisi as PosIadeFaturasi } from '../rpc/ticari/v1/hizlisatis/iade_faturasi_pb'
import { IadeMakbuzuServisi as PosIadeMakbuzu } from '../rpc/ticari/v1/hizlisatis/iade_makbuzu_pb'
import { SatisFaturasiServisi as RefFatura } from '../rpc/ticari/v1/evrak/satis_faturasi_pb'
import { SatisIadeFaturasiServisi as RefIade } from '../rpc/ticari/v1/evrak/satis_iade_faturasi_pb'
import { SatisIrsaliyesiServisi as RefIrsaliye } from '../rpc/ticari/v1/evrak/satis_irsaliyesi_pb'
import { AlinanSiparisServisi as RefSiparis } from '../rpc/ticari/v1/evrak/alinan_siparis_pb'
import { AlinanTeklifServisi as RefTeklif } from '../rpc/ticari/v1/evrak/alinan_teklif_pb'

/** Fatura ve makbuz türleri (hepsi aynı `InvoiceInput` girdisini paylaşır). */
const FATURA_SERVISLERI = new Map<number, unknown>([
  // POS (Hızlı Satış) türleri kendi servisindedir: hizlisatis.*
  [TransType.Invoice_PosSales, PosSatisFaturasi],
  [TransType.Invoice_PosReturn, PosIadeFaturasi],
  [TransType.NonInvoice_PosSales, PosSatisMakbuzu],
  [TransType.NonInvoice_PosReturn, PosIadeMakbuzu],
  [TransType.Invoice_Purchase, F_AlisFaturasiServisi],
  [TransType.Invoice_PurchaseReturn, F_AlisIadeFaturasiServisi],
  [TransType.Invoice_Sales, F_SatisFaturasiServisi],
  [TransType.Invoice_SalesReturn, F_SatisIadeFaturasiServisi],
  [TransType.Invoice_Service, F_HizmetFaturasiServisi],
  [TransType.Invoice_ServiceReturn, F_HizmetIadeFaturasiServisi],
  [TransType.Invoice_Expense, F_MasrafFaturasiServisi],
  [TransType.Invoice_ExpenseReturn, F_MasrafIadeFaturasiServisi],
  [TransType.Invoice_ProformaPurchase, F_ProformaAlisFaturasiServisi],
  [TransType.Invoice_ProformaSales, F_ProformaSatisFaturasiServisi],
  [TransType.NonInvoice_Purchase, F_AlisMakbuzuServisi],
  [TransType.NonInvoice_PurchaseReturn, F_AlisIadeMakbuzuServisi],
  [TransType.NonInvoice_Sales, F_SatisMakbuzuServisi],
  [TransType.NonInvoice_SalesReturn, F_SatisIadeMakbuzuServisi],
  [TransType.NonInvoice_Service, F_HizmetMakbuzuServisi],
  [TransType.NonInvoice_ServiceReturn, F_HizmetIadeMakbuzuServisi],
  [TransType.NonInvoice_Expense, F_MasrafMakbuzuServisi],
  [TransType.NonInvoice_ExpenseReturn, F_MasrafIadeMakbuzuServisi],
  [TransType.NonInvoice_Producer, F_MustahsilMakbuzuServisi],
  [1118, F_FiyatFarkiSatisFaturasiServisi],
  [1119, F_FiyatFarkiSatisIadeFaturasiServisi],
  [1120, F_FiyatFarkiAlisFaturasiServisi],
  [1121, F_FiyatFarkiAlisIadeFaturasiServisi],
])

const IRSALIYE_SERVISLERI = new Map<number, unknown>([
  [TransType.Dispatch_PurchaseNote, I_AlisIrsaliyesiServisi],
  [TransType.Dispatch_PurchaseReturnNote, I_AlisIadeIrsaliyesiServisi],
  [TransType.Dispatch_SalesNote, I_SatisIrsaliyesiServisi],
  [TransType.Dispatch_SalesReturnNote, I_SatisIadeIrsaliyesiServisi],
])

const SIPARIS_SERVISLERI = new Map<number, unknown>([
  [TransType.Order_Sales, VerilenSiparisServisi],
  [TransType.Order_Purchase, AlinanSiparisServisi],
])

const TEKLIF_SERVISLERI = new Map<number, unknown>([
  [TransType.Offer_Given, VerilenTeklifServisi],
  [TransType.Offer_Received, AlinanTeklifServisi],
])

function servis(harita: Map<number, unknown>, tip: number, ad: string): unknown {
  const s = harita.get(tip)
  if (!s) throw new Error(`${ad} servisi tanımlı değil (tür ${tip}).`)
  return s
}

/** Türün fatura/makbuz servisi istemcisi (yazma: Olustur, Dogrula, Guncelle, KurDegistir, Hesapla, Sil, Iptal). */
export function faturaIstemcisi(tip: number, secenek?: RpcSecenek): Client<typeof RefFatura> {
  return rpcIstemci(servis(FATURA_SERVISLERI, tip, 'Fatura') as typeof RefFatura, secenek)
}

/** Türün irsaliye servisi istemcisi. */
export function irsaliyeIstemcisi(tip: number, secenek?: RpcSecenek): Client<typeof RefIrsaliye> {
  return rpcIstemci(servis(IRSALIYE_SERVISLERI, tip, 'İrsaliye') as typeof RefIrsaliye, secenek)
}

/** Türün sipariş servisi istemcisi (alınan/verilen). Alınan siparişe özgü işlemler için `alinanSiparisIstemcisi`. */
export function siparisIstemcisi(tip: number, secenek?: RpcSecenek): Client<typeof RefSiparis> {
  return rpcIstemci(servis(SIPARIS_SERVISLERI, tip, 'Sipariş') as typeof RefSiparis, secenek)
}

/** Türün teklif servisi istemcisi. */
export function teklifIstemcisi(tip: number, secenek?: RpcSecenek): Client<typeof RefTeklif> {
  return rpcIstemci(servis(TEKLIF_SERVISLERI, tip, 'Teklif') as typeof RefTeklif, secenek)
}

/** Tür makbuz mu (okuma servisi `MakbuzServisi`) yoksa fatura mı (`FaturaServisi`)? */
export function makbuzTuruMu(tip: number): boolean {
  return tip >= TransType.NonInvoice_Purchase && tip <= TransType.NonInvoice_Producer
}

/** Kaynak belge türü → onun iade türü (kaynaklı iade, G61/9). */
const IADE_TURU = new Map<number, number>([
  [TransType.Invoice_Sales, TransType.Invoice_SalesReturn],
  [TransType.Invoice_Purchase, TransType.Invoice_PurchaseReturn],
  [TransType.Invoice_Service, TransType.Invoice_ServiceReturn],
  [TransType.Invoice_Expense, TransType.Invoice_ExpenseReturn],
  [TransType.NonInvoice_Sales, TransType.NonInvoice_SalesReturn],
  [TransType.NonInvoice_Purchase, TransType.NonInvoice_PurchaseReturn],
  [TransType.NonInvoice_Service, TransType.NonInvoice_ServiceReturn],
  [TransType.NonInvoice_Expense, TransType.NonInvoice_ExpenseReturn],
])

/** Kaynak türün iade servisi istemcisi (`KaynaktanKes`). İadesi olmayan tür açık hatadır. */
export function iadeIstemcisi(kaynakTuru: number, secenek?: RpcSecenek): Client<typeof RefIade> {
  const iade = IADE_TURU.get(kaynakTuru)
  if (!iade) throw new Error(`Bu belge türünün kaynaklı iadesi yok (tür ${kaynakTuru}).`)
  return faturaIstemcisi(iade, secenek) as unknown as Client<typeof RefIade>
}
