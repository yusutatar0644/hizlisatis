import { Para } from '@/govde/ortak/para'
import { rpcIstemci } from './connect'
import { BankaServisi } from '../rpc/ticari/v1/finans/banka_pb'
import { KasaServisi } from '../rpc/ticari/v1/finans/kasa_pb'
import { OdemeServisi } from '../rpc/ticari/v1/finans/odeme_pb'
import { TahsilatServisi } from '../rpc/ticari/v1/finans/tahsilat_pb'
import { AlacakDekontuServisi } from '../rpc/ticari/v1/finans/alacak_dekontu_pb'
import { BorcDekontuServisi } from '../rpc/ticari/v1/finans/borc_dekontu_pb'
import { AvansServisi } from '../rpc/ticari/v1/finans/avans_pb'
import { HakedisServisi } from '../rpc/ticari/v1/finans/hakedis_pb'
import { KapidaOdemeServisi } from '../rpc/ticari/v1/finans/kapida_odeme_pb'
import { KapidaOdemeIadeServisi } from '../rpc/ticari/v1/finans/kapida_odeme_iade_pb'
import { PaymentMethod } from '../rpc/ticari/v1/finans/ortak_finans_pb'
import type { AccountListItem } from '../rpc/ticari/v1/finans/ortak_finans_pb'
import { PaymentEffect, TransType, TransTypeCatalog } from '@/govde/ortak/evrak-turu-sabitleri'
import { etiketleriOku, etiketleriYaz, type BelgeEtiketi, type EtiketGirdisi } from './belge-etiketi'

/**
 * Tahsilat/Tediye katmanı — Connect teli (ticari.v1.finans.TahsilatServisi / OdemeServisi;
 * yön servisin kendisidir, istekte tür yoktur). Belge ve ticari hareketler backend'de tek transaction'da
 * kaydedilir; açık kalem kapaması (evrak içi + FIFO) otomatik kurulur. Eski
 * istemci imzaları (paymentClient / payAccountClient) korunur — dialoglarda
 * yalnız import değişir.
 *
 * PARASAL DEĞER TEL'DE STRING'DİR (anayasa md. 4); çağıran Para taşır,
 * ondalık metne çevrim burada yapılır.
 */

/** Tahsilat/tediye girdisi — dialogların ürettiği düz şekil. */
export interface OdemeGirdisi {
  docNum?: string
  issueDate?: string
  transType: number
  partnerUid: string
  payAccountUid: string
  amount: Para
  curCode?: number
  exchRate?: number
  description?: string
  /** YOKLUK ≠ SIFIR: verilmezse satışçı damgası atılmaz. */
  personnelUid?: string
  /** Etiket boyutu atamaları (G65): gönderilmeyen boyut yeni kayıtta sunucu varsayılanını alır, güncellemede korunur. */
  etiketler?: EtiketGirdisi[]
  /** Serbest JSON (aktarım izi vb.); boş = yok. */
  data?: string
}

/**
 * Düzeltme girdisi — kesilmiş belgenin DEĞİŞEBİLEN alanları. Cari, evrak türü
 * ve evrak no burada yoktur: onlar belgenin kimliğidir (sözleşme de öyle —
 * PaymentUpdateRequest o alanları hiç taşımaz).
 */
export interface OdemeDuzeltmeGirdisi {
  /** Belgenin türü: tahsilat/ödeme servisi bundan seçilir. */
  transType: number
  documentRevision: bigint
  issueDate?: string
  payAccountUid: string
  amount: Para
  curCode?: number
  exchRate?: number
  description?: string
  /** YOKLUK ≠ SIFIR: verilmezse satışçı damgası KALKAR (form tam durumu yollar). */
  personnelUid?: string
  /** Etiket boyutu atamaları (G65): gönderilmeyen boyut yeni kayıtta sunucu varsayılanını alır, güncellemede korunur. */
  etiketler?: EtiketGirdisi[]
}

/** Karma makbuzun (2001/2002) tek ödeme satırı. */
export interface OdemeYontemi {
  uid: string
  transType: number
  payAccountUid: string
  amount: Para
  curCode: number
  exchRate: number
  description: string
}

/** Kesilmiş tahsilat/tediye belgesi — düzeltme formunun doldurduğu şekil. */
export interface OdemeBelgesi {
  /** Karma makbuzun ödeme satırları (tek yöntemli belgede boş). */
  payments: OdemeYontemi[]
  documentRevision: bigint
  uid: string
  docNum: string
  /** "YYYY-MM-DD" */
  issueDate: string
  transType: number
  partnerUid: string
  partnerName: string
  /** '' = kasasız dekont (1053/1054) ya da hakediş (1057). */
  payAccountUid: string
  amount: Para
  curCode: number
  exchRate: number
  description: string
  personnelUid: string
  /** Etiket boyutu atamaları (G65): dolu boyutlar, slot sırasıyla. */
  etiketler: BelgeEtiketi[]
}

/**
 * Belge yönü: tahsilat (alacak yönlü) mı ödeme mi? Sunucudaki yön kuralıyla
 * aynıdır: borç dekontu ve tahsilat bordrosu tahsilat; alacak dekontu, hakediş
 * ve ödeme bordrosu ödemedir; ötekiler kasa/banka etkisinin yönünden.
 */
export function tahsilatYonuMu(transType: number): boolean {
  switch (transType) {
    case TransType.Payment_DebtVoucher:
    case 2001:
      return true
    case TransType.Payment_ReceivableVoucher:
    case TransType.Payment_ProgressPayment:
    case 2002:
      return false
  }
  const e = TransTypeCatalog.getByIdSafe(transType as TransType)?.paymentEffect
  if (e === PaymentEffect.In) return true
  if (e === PaymentEffect.Out) return false
  throw new Error(`Bu belge türünün tahsilat/ödeme yönü bilinmiyor (tür ${transType}).`)
}

/**
 * Belge türünden servis ve ödeme yöntemi (FINANS-NOTU): tahsilat 1047/1048/1052,
 * ödeme 1049/1050/1051; dekont, avans ve hakediş kendi servisindedir. Kapıda ödeme
 * (1058/1059) bu ortak biçimde değildir: yalnız `kapidaOdemeBelgesi` okur.
 * Tür istekte gitmez; nakit/kart/havale `method` alanıdır (0 = hesap tipinden).
 */
function turServisi(transType: number): { servis: unknown; method: PaymentMethod } {
  switch (transType) {
    case TransType.Payment_CashCollection: return { servis: TahsilatServisi, method: PaymentMethod.CASH }
    case TransType.Payment_CreditCardCollection: return { servis: TahsilatServisi, method: PaymentMethod.CARD }
    case TransType.Payment_WireTransferReceive: return { servis: TahsilatServisi, method: PaymentMethod.WIRE }
    case 2001: return { servis: TahsilatServisi, method: PaymentMethod.UNSPECIFIED }
    case TransType.Payment_CashPayment: return { servis: OdemeServisi, method: PaymentMethod.CASH }
    case TransType.Payment_CreditCardPayment: return { servis: OdemeServisi, method: PaymentMethod.CARD }
    case TransType.Payment_WireTransferSend: return { servis: OdemeServisi, method: PaymentMethod.WIRE }
    case 2002: return { servis: OdemeServisi, method: PaymentMethod.UNSPECIFIED }
    case TransType.Payment_ReceivableVoucher: return { servis: AlacakDekontuServisi, method: PaymentMethod.UNSPECIFIED }
    case TransType.Payment_DebtVoucher: return { servis: BorcDekontuServisi, method: PaymentMethod.UNSPECIFIED }
    case TransType.Payment_CashAdvance: return { servis: AvansServisi, method: PaymentMethod.CASH }
    case TransType.Payment_BankAdvance: return { servis: AvansServisi, method: PaymentMethod.WIRE }
    case TransType.Payment_ProgressPayment: return { servis: HakedisServisi, method: PaymentMethod.UNSPECIFIED }
  }
  throw new Error(`Bu ödeme belge türünün servisi tanımlı değil (tür ${transType}).`)
}

/** Türün servis istemcisi (okuma/yazma uçları ortak biçimlidir) ve yöntemi. */
function yonIstemcisi(transType: number) {
  const { servis, method } = turServisi(transType)
  return { istemci: rpcIstemci(servis as typeof OdemeServisi), method }
}

/** Kapıda ödemenin (1058) ya da iadesinin (1059) bağlı belgesi — görünüm modeli (G34). */
export interface KapidaOdemeBelgesi {
  uid: string
  /** Bağlı satış faturası/makbuzu ya da kaynaklı iadesi; düzeltme, silme ve baskı oradan yapılır. */
  belgeUid: string
  belgeNo: string
  kargoAdi: string
}

/**
 * Kapıda ödemeyi okur (KapidaOdemeServisi / KapidaOdemeIadeServisi Getir).
 * `uid` ekstre satırının belge kimliğidir (trans_uid). Kapıda ödeme ayrı belge
 * değildir: ekran bağlı belgeyi açar; bu servislerde düzeltme, silme ve baskı yoktur.
 */
export async function kapidaOdemeBelgesi(uid: string, transType: number): Promise<KapidaOdemeBelgesi> {
  const yanit = transType === TransType.Payment_CashOnDeliveryReturn
    ? await rpcIstemci(KapidaOdemeIadeServisi).getir({ uid })
    : transType === TransType.Payment_CashOnDelivery
      ? await rpcIstemci(KapidaOdemeServisi).getir({ uid })
      : null
  if (!yanit) throw new Error(`Bu belge türü kapıda ödeme değil (tür ${transType}).`)
  const k = yanit.cashOnDelivery
  if (!k?.documentUid) throw new Error('Kapıda ödemenin bağlı belgesi bulunamadı.')
  return { uid: k.uid, belgeUid: k.documentUid, belgeNo: k.docNum, kargoAdi: k.carrierPartnerName }
}

function errMsg(e: unknown) {
  return e instanceof Error ? e.message : String(e)
}

// ---- payAccountClient (kasa+banka tek listede, id'li) ----

export const payAccountClient = {
  /** İki RPC paralel koşar (odeme-hesabi.ts kalıbı); cardType sunucudan aynen taşınır. */
  async listPayAccounts(_args?: { pageSize?: number }) {
    const [kasalar, bankalar] = await Promise.all([rpcIstemci(KasaServisi).listele({}), rpcIstemci(BankaServisi).listele({})])
    const hesap = (h: AccountListItem) => ({
      uid: h.uid,
      code: h.code,
      name: h.name,
      cardType: h.cardType,
    })
    return { data: [...kasalar.accounts.map(hesap), ...bankalar.accounts.map(hesap)] }
  },
}

// ---- paymentClient ----

export const paymentClient = {
  async createPayment(_args: { payment: OdemeGirdisi }) {
    const p = _args.payment
    try {
      const { istemci, method } = yonIstemcisi(p.transType)
      const yanit = await istemci.olustur({
        method,
        input: {
          docNum: p.docNum ?? '',
          issueDate: p.issueDate ?? '',
          partnerUid: p.partnerUid,
          payAccountUid: p.payAccountUid,
          amount: p.amount.metin(),
          curCode: p.curCode ?? 0,
          exchRate: p.exchRate ?? 1,
          description: p.description ?? '',
          personnelUid: p.personnelUid || undefined,
          tags: etiketleriYaz(p.etiketler),
          data: p.data ?? '',
        },
      })
      return {
        success: true as const,
        item: { uid: yanit.uid, docNum: yanit.docNum },
        message: '',
      }
    } catch (e) {
      return { success: false as const, item: undefined, message: errMsg(e) }
    }
  },

  /**
   * Kesilmiş belgeyi okur — ekstre satırındaki trans_uid ile. Faturaya GÖMÜLÜ
   * ödemede o uid faturanındır ve sunucu "faturayı düzenleyin" der; hata
   * metni yolu söylediği için burada yutulmaz.
   */
  async getPayment(uid: string, transType: number): Promise<OdemeBelgesi> {
    const yanit = await yonIstemcisi(transType).istemci.getir({ uid })
    const p = yanit.payment
    if (!p) throw new Error('Ödeme belgesi bulunamadı.')
    return {
      payments: p.payments.map((l) => ({ uid: l.uid, transType: l.transType, payAccountUid: l.payAccountUid, amount: Para.oku(l.amount), curCode: l.curCode, exchRate: l.exchRate, description: l.description })),
      uid: p.uid,
      documentRevision: p.documentRevision,
      docNum: p.docNum,
      issueDate: p.issueDate,
      transType: p.transType,
      partnerUid: p.partnerUid,
      partnerName: p.partnerName,
      payAccountUid: p.payAccountUid,
      amount: Para.oku(p.amount),
      curCode: p.curCode,
      exchRate: p.exchRate,
      description: p.description,
      personnelUid: p.personnelUid ?? '',
      etiketler: etiketleriOku(p.tags),
    }
  },

  /** Belgeyi düzeltir: eski fiş iptal edilir, belge yeniden yazılır, fiş yeniden kesilir. */
  async updatePayment(uid: string, girdi: OdemeDuzeltmeGirdisi) {
    try {
      const yanit = await odemeGuncelleDogrula(uid, girdi)
      return { success: true as const, item: { docNum: yanit.docNum }, message: '' }
    } catch (e) {
      return { success: false as const, item: undefined, message: errMsg(e) }
    }
  },
}

/**
 * Tahsilat/tediye düzeltmesi (TahsilatServisi / OdemeServisi Guncelle) — hata kodu korunur
 * (G35). Okunan `documentRevision` gönderilir; belge bu arada değiştiyse ya da
 * faturaya gömülü ödemeyse sunucu reddeder.
 */
export async function odemeGuncelleDogrula(uid: string, girdi: OdemeDuzeltmeGirdisi) {
  const { istemci, method } = yonIstemcisi(girdi.transType)
  return istemci.guncelle({
    uid,
    method,
    documentRevision: girdi.documentRevision,
    issueDate: girdi.issueDate ?? '',
    payAccountUid: girdi.payAccountUid,
    amount: girdi.amount.metin(),
    curCode: girdi.curCode ?? 0,
    exchRate: girdi.exchRate ?? 1,
    description: girdi.description ?? '',
    personnelUid: girdi.personnelUid || undefined,
    tags: etiketleriYaz(girdi.etiketler),
  })
}
