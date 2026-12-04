import { Para } from '@/govde/ortak/para'
import { rpcIstemci } from './connect'
import { dovizAdFromKod } from './doviz'
import { BankaServisi } from '../rpc/ticari/v1/finans/banka_pb'
import type { AccountListItem } from '../rpc/ticari/v1/finans/ortak_finans_pb'

/**
 * Banka servisi — TicariCore (bankAccounts / bankAccountCreate|Update|Delete;
 * AYNI servis, pay_account tablosu card_type=2). `iban` doğrudan kolondur;
 * `hesapNo` kolon olmadığından `data` JSON'unda saklanır. Bakiye/giriş/çıkış defter
 * (ledger) üzerinden gelir; PayAccount taşımaz — banka defteri taşınana dek 0.
 */

export interface BankaRow {
  uid: string
  kodu: string
  hesapAdi: string
  aciklama: string
  grupAdi: string
  hesapNo: string
  iban: string
  durumu: boolean
  bakiye: Para
  tgiris: Para
  tcikis: Para
  /** Hesabın para birimi (kart curCode'dan) — bakiye başlığında gösterilir. */
  doviz: string
  /** Ortak hesap (G71): mağazasız, bütün mağazalara görünür ve yazılır. */
  ortakHesap: boolean
  /** Hesabın mağazasının UID'si; ortak hesapta ''. */
  magazaUid: string
}

export interface BankaKayit {
  kodu: string
  hesapAdi: string
  aciklama: string
  grupAdi: string
  hesapNo: string
  iban: string
  durumu: boolean
  /**
   * "Ortak hesap (bütün mağazalar)" (G71). Güncelleme tam değiştirmedir:
   * gönderilmeyen işaret hesabı mağazaya çevirirdi; her kayıtta taşınır.
   */
  ortakHesap: boolean
}

function toRow(p: AccountListItem): BankaRow {
  let hesapNo = ''
  if (p.dataJson) {
    try {
      const m = JSON.parse(p.dataJson) as Record<string, unknown>
      if (typeof m.hesapNo === 'string') hesapNo = m.hesapNo
    } catch {
      /* data JSON değil — yoksay */
    }
  }
  return {
    uid: p.uid,
    kodu: p.code,
    hesapAdi: p.name,
    aciklama: p.description,
    grupAdi: p.groupName,
    hesapNo,
    iban: p.iban,
    durumu: p.status,
    bakiye: Para.SIFIR,
    tgiris: Para.SIFIR,
    tcikis: Para.SIFIR,
    doviz: dovizAdFromKod(p.curCode),
    ortakHesap: p.shared,
    magazaUid: p.storeUid,
  }
}

/** Banka listesi — Connect teli (ticari.v1.finans.BankaServisi/Listele). */
export async function listBankalar(): Promise<BankaRow[]> {
  const yanit = await rpcIstemci(BankaServisi).listele({})
  return yanit.accounts.map(toRow)
}

function toVars(b: BankaKayit) {
  // GraphQL input varsayılanları (curCode=1, showOnList=true) AÇIKÇA taşınır —
  // bkz. kasa.ts toVars notu. data → dataJson: proto alanı ham JSON string.
  return {
    status: b.durumu,
    code: b.kodu.trim(),
    name: b.hesapAdi.trim(),
    description: b.aciklama.trim(),
    groupName: b.grupAdi.trim(),
    iban: b.iban.trim(),
    curCode: 1,
    showOnList: true,
    dataJson: JSON.stringify({ hesapNo: b.hesapNo.trim() }),
    shared: b.ortakHesap,
  }
}

function errMsg(e: unknown) {
  return e instanceof Error ? e.message : String(e)
}

export async function createBanka(b: BankaKayit): Promise<{ success: boolean; message?: string }> {
  try {
    await rpcIstemci(BankaServisi).olustur({ input: toVars(b) })
    return { success: true }
  } catch (e) {
    return { success: false, message: errMsg(e) }
  }
}

export async function updateBanka(
  uid: string,
  b: BankaKayit,
): Promise<{ success: boolean; message?: string }> {
  try {
    await rpcIstemci(BankaServisi).guncelle({ uid, input: toVars(b) })
    return { success: true }
  } catch (e) {
    return { success: false, message: errMsg(e) }
  }
}

export async function deleteBanka(uid: string): Promise<boolean> {
  await rpcIstemci(BankaServisi).sil({ uid })
  return true
}
