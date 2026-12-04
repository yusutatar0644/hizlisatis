import { Para } from '@/govde/ortak/para'
import { rpcIstemci } from './connect'
import { dovizAdFromKod } from './doviz'
import { KasaServisi } from '../rpc/ticari/v1/finans/kasa_pb'
import type { AccountListItem } from '../rpc/ticari/v1/finans/ortak_finans_pb'

/**
 * Kasa servisi — TicariCore (cashAccounts / cashAccountCreate|Update|Delete;
 * AYNI servis, pay_account tablosu card_type=1). Bakiye/giriş/çıkış defter
 * (ledger) üzerinden gelir; PayAccount taşımaz — kasa defteri taşınana dek 0.
 */

export interface KasaRow {
  uid: string
  kodu: string
  kasaAdi: string
  aciklama: string
  grupAdi: string
  bakiye: Para
  tgiris: Para
  tcikis: Para
  durumu: boolean
  /** Hesabın para birimi (kart curCode'dan) — bakiye başlığında gösterilir. */
  doviz: string
}

export interface KasaKayit {
  kodu: string
  kasaAdi: string
  aciklama: string
  grupAdi: string
  durumu: boolean
}

function toRow(p: AccountListItem): KasaRow {
  return {
    uid: p.uid,
    kodu: p.code,
    kasaAdi: p.name,
    aciklama: p.description,
    grupAdi: p.groupName,
    bakiye: Para.SIFIR,
    tgiris: Para.SIFIR,
    tcikis: Para.SIFIR,
    durumu: p.status,
    doviz: dovizAdFromKod(p.curCode),
  }
}

/** Kasa listesi — Connect teli (ticari.v1.finans.KasaServisi/Listele). */
export async function listKasalar(): Promise<KasaRow[]> {
  const yanit = await rpcIstemci(KasaServisi).listele({})
  return yanit.accounts.map(toRow)
}

function toVars(k: KasaKayit) {
  // GraphQL input varsayılanları (curCode=1, showOnList=true) AÇIKÇA taşınır:
  // proto3'te gönderilmeyen sayı 0 / bool false demektir, sunucu varsayılanı
  // dolduramaz — örtük bırakılırsa hesap TL yerine kodsuz, listelerde gizli açılır.
  return {
    status: k.durumu,
    code: k.kodu.trim(),
    name: k.kasaAdi.trim(),
    description: k.aciklama.trim(),
    groupName: k.grupAdi.trim(),
    curCode: 1,
    showOnList: true,
  }
}

function errMsg(e: unknown) {
  return e instanceof Error ? e.message : String(e)
}

export async function createKasa(k: KasaKayit): Promise<{ success: boolean; message?: string }> {
  try {
    await rpcIstemci(KasaServisi).olustur({ input: toVars(k) })
    return { success: true }
  } catch (e) {
    return { success: false, message: errMsg(e) }
  }
}

export async function updateKasa(
  uid: string,
  k: KasaKayit,
): Promise<{ success: boolean; message?: string }> {
  try {
    await rpcIstemci(KasaServisi).guncelle({ uid, input: toVars(k) })
    return { success: true }
  } catch (e) {
    return { success: false, message: errMsg(e) }
  }
}

export async function deleteKasa(uid: string): Promise<boolean> {
  await rpcIstemci(KasaServisi).sil({ uid })
  return true
}
