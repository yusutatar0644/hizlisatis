import { rpcIstemci } from './connect'
import {
  createRaporSablon,
  deleteRaporSablon,
  listRaporSablonlari,
  RAPOR_TIP_EKSTRE,
  setDefaultRaporSablon,
  updateRaporSablon,
  type RaporSablon,
} from './rapor-sablon'
import { timestampDate } from '@bufbuild/protobuf/wkt'
import { SablonServisi } from '../rpc/ticari/v1/tasarim/sablon_pb'
import type { TemplateDocument as DocTemplate, TemplateDocumentListItem } from '../rpc/ticari/v1/tasarim/sablon_pb'

/**
 * Evrak şablonu katmanı — TAMAMI Connect telinde (ticari.v1.tasarim.SablonServisi).
 * GraphQL'deki dört müstakil aile tel'de TEK kind'lı yüzeydir
 * (EvrakSablonListele/Olustur/Guncelle/VarsayilanYap/Sil).
 * design = bantlı evrak tasarım JSON'ı (bkz. lib/evrak/tasarim).
 */

/**
 * Şablon türü (`kind`, Core `report_type`). `shipping_label` Kargo Fişi'dir:
 * siparişten basılır, yalnız A4/A5 bant düzeni taşır (rulo biçimi yoktur);
 * Mobil ve Hızlı Satış bu türü listelemez. `partner_statement` Cari
 * Ekstresi'dir: yalnız A4/A5; şablon satırı Core'da rapor şablonudur
 * (`report_type` `partner-statement`, RaporSablon* RPC'leri), bu katman
 * çağrıyı oraya yönlendirir. Merkez kütüphanesinde `kind` yine
 * `partner_statement`'tır.
 */
export type EvrakTip = 'invoice' | 'despatch' | 'order' | 'offer' | 'collection_receipt' | 'payment_receipt' | 'shipping_label' | 'partner_statement'

/**
 * Hızlı Satış fiş tasarımı türleri (şablon ailesi; eskiden key_value
 * 9103–9106). Bu head fiş tasarımı yazmaz, yalnız satış/iade fişini basmak
 * için okur (lib/yazici/fis-kaynagi).
 */
export type FisSablonTuru = 'pos_receipt' | 'pos_return_receipt' | 'pos_suspended_receipt' | 'pos_exchange_receipt'

export interface EvrakSablonu {
  uid: string
  name: string
  isDefault: boolean
  design: string
  updatedAt: string
  /**
   * Yalnız Cari Ekstresi: eski HTML ekstre şablonunun HTML'i (Ayarlar →
   * Ekstre Şablonları'ndan kalma). Doluysa `design` boştur; şablon salt okunur
   * önizlenir, basılmaz, varsayılan yapılmaz; yalnız silinir.
   */
  eskiHtml?: string
}

export interface EvrakSablonuInput {
  name: string
  isDefault: boolean
  design: string
}

function sablonGorunumu(t: DocTemplate | TemplateDocumentListItem): EvrakSablonu {
  return { uid: t.uid, name: t.name, isDefault: t.isDefault, design: t.design, updatedAt: t.updatedAt ? timestampDate(t.updatedAt).toISOString() : '' }
}

/** Cari ekstre rapor şablonu → evrak şablonu görünümü (eski HTML satırı `eskiHtml` taşır). */
export function ekstreSablonGorunumu(t: RaporSablon): EvrakSablonu {
  const g: EvrakSablonu = { uid: t.uid, name: t.name, isDefault: t.isDefault, design: t.design, updatedAt: t.updatedAt }
  if (!t.design && t.html.trim()) g.eskiHtml = t.html
  return g
}

/** Şablon eski HTML ekstre şablonu mu (basılmaz, salt okunur). */
export function eskiHtmlSablonuMu(s: Pick<EvrakSablonu, 'eskiHtml'> | null | undefined): boolean {
  return !!s?.eskiHtml
}

const ekstreGirdisi = (input: EvrakSablonuInput) => ({ ...input, reportType: RAPOR_TIP_EKSTRE, html: '' })

export async function listEvrakSablonlari(tip: EvrakTip): Promise<EvrakSablonu[]> {
  if (tip === 'partner_statement') return (await listRaporSablonlari(RAPOR_TIP_EKSTRE)).map(ekstreSablonGorunumu)
  const yanit = await rpcIstemci(SablonServisi).evrakListele({ kind: tip })
  return yanit.templates.map(sablonGorunumu)
}

/** Fiş tasarımları (EvrakSablonListele, fiş türüyle). */
export async function listFisSablonlari(tur: FisSablonTuru): Promise<EvrakSablonu[]> {
  const yanit = await rpcIstemci(SablonServisi).evrakListele({ kind: tur })
  return yanit.templates.map(sablonGorunumu)
}

export async function createEvrakSablonu(tip: EvrakTip, input: EvrakSablonuInput): Promise<EvrakSablonu> {
  if (tip === 'partner_statement') return ekstreSablonGorunumu(await createRaporSablon(ekstreGirdisi(input)))
  const yanit = await rpcIstemci(SablonServisi).evrakOlustur({ kind: tip, input })
  if (!yanit.template) throw new Error('Şablon oluşturulamadı.')
  return sablonGorunumu(yanit.template)
}

export async function updateEvrakSablonu(tip: EvrakTip, uid: string, input: EvrakSablonuInput): Promise<EvrakSablonu> {
  if (tip === 'partner_statement') return ekstreSablonGorunumu(await updateRaporSablon(uid, ekstreGirdisi(input)))
  const yanit = await rpcIstemci(SablonServisi).evrakGuncelle({ kind: tip, uid, input })
  if (!yanit.template) throw new Error('Şablon güncellenemedi.')
  return sablonGorunumu(yanit.template)
}

export async function setDefaultEvrakSablonu(tip: EvrakTip, uid: string): Promise<void> {
  if (tip === 'partner_statement') return setDefaultRaporSablon(uid)
  await rpcIstemci(SablonServisi).evrakVarsayilanAta({ kind: tip, uid })
}

export async function deleteEvrakSablonu(tip: EvrakTip, uid: string): Promise<void> {
  if (tip === 'partner_statement') return deleteRaporSablon(uid)
  await rpcIstemci(SablonServisi).evrakSil({ kind: tip, uid })
}
