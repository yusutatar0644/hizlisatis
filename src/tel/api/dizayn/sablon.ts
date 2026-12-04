// Tasarımcıların şablon teli (ticari.v1.tasarim.SablonServisi): dört fiş türünün şablon
// ailesi (EvrakSablon* `kind` ile), evrak/makbuz/ekstre şablonları (kök `evrak-sablon.ts`
// katmanı, değiştirilmeden) ve merkez şablon kütüphanesi (MerkezListele / MerkezGetir).
// Tel tipleri bu dosyada kalır; pencereler Türkçe görünüm modelini tüketir (G34). Hata koddan
// okunur (G35): merkez nedenleri ve Core'un sürüm reddi sabit kodlarıyla tanınır.
import { timestampDate } from '@bufbuild/protobuf/wkt'
import { alanIhlaliVar, RpcHatasi, rpcIstemci } from '../connect'
import {
  createEvrakSablonu,
  deleteEvrakSablonu,
  listEvrakSablonlari,
  setDefaultEvrakSablonu,
  updateEvrakSablonu,
  type EvrakSablonu,
  type EvrakTip,
} from '../evrak-sablon'
import { SablonServisi, type TemplateCentral, type TemplateCentralListItem, type TemplateDocument, type TemplateDocumentListItem } from '../../rpc/ticari/v1/tasarim/sablon_pb'
import { YENI_SURUM_MESAJI } from '@/govde/ortak/sablon-surumu'

/** Fiş şablon ailesi (`kind`): satış, iade, askı ve değişim fişi. */
export type FisSablonAilesi = 'pos_receipt' | 'pos_return_receipt' | 'pos_suspended_receipt' | 'pos_exchange_receipt'

/** Tasarımcının şablon kaydı (görünüm modeli). `eskiHtml` yalnız eski HTML ekstre şablonunda doludur. */
export interface TasarimKaydi {
  uid: string
  ad: string
  varsayilan: boolean
  tasarim: string
  eskiHtml?: string
}

function kayit(t: TemplateDocument | TemplateDocumentListItem): TasarimKaydi {
  return { uid: t.uid, ad: t.name, varsayilan: t.isDefault, tasarim: t.design }
}

function evrakKaydi(s: EvrakSablonu): TasarimKaydi {
  const k: TasarimKaydi = { uid: s.uid, ad: s.name, varsayilan: s.isDefault, tasarim: s.design }
  if (s.eskiHtml) k.eskiHtml = s.eskiHtml
  return k
}

/** Tasarımcıların sorgu anahtarları (G33): yazımdan sonra köke invalidate edilir. */
export const qk = {
  kok: ['dizayn'] as const,
  fis: (aile: FisSablonAilesi) => [...qk.kok, 'fis', aile] as const,
  evrak: (tip: EvrakTip) => [...qk.kok, 'evrak', tip] as const,
  merkez: (tur: string) => [...qk.kok, 'merkez', tur] as const,
}

/* ---------- Fiş şablon ailesi ---------- */

export async function fisSablonlari(aile: FisSablonAilesi): Promise<TasarimKaydi[]> {
  const y = await rpcIstemci(SablonServisi).evrakListele({ kind: aile })
  return y.templates.map(kayit)
}

/**
 * Fiş tasarımını kaydeder: `uid` varsa aynı kimlikte günceller, yoksa oluşturur; kaydın kimliğini döner.
 * Varsayılanlık sunucuda tek tutulur (oluşturma/güncellemede `isDefault`).
 */
export async function fisSablonKaydet(aile: FisSablonAilesi, uid: string | null, ad: string, varsayilan: boolean, tasarim: string): Promise<string> {
  const input = { name: ad, isDefault: varsayilan, design: tasarim }
  const istemci = rpcIstemci(SablonServisi)
  const y = uid ? await istemci.evrakGuncelle({ kind: aile, uid, input }) : await istemci.evrakOlustur({ kind: aile, input })
  if (!y.template) throw new Error('Tasarım kaydedilemedi.')
  return y.template.uid
}

export async function fisSablonVarsayilanYap(aile: FisSablonAilesi, uid: string): Promise<void> {
  await rpcIstemci(SablonServisi).evrakVarsayilanAta({ kind: aile, uid })
}

export async function fisSablonSil(aile: FisSablonAilesi, uid: string): Promise<void> {
  await rpcIstemci(SablonServisi).evrakSil({ kind: aile, uid })
}

/* ---------- Evrak / makbuz / ekstre şablonları ---------- */

export async function evrakSablonlari(tip: EvrakTip): Promise<TasarimKaydi[]> {
  return (await listEvrakSablonlari(tip)).map(evrakKaydi)
}

/** Evrak şablonunu kaydeder (uid varsa günceller); kaydedilen şablonu döner. */
export async function evrakSablonKaydet(tip: EvrakTip, uid: string | null, ad: string, varsayilan: boolean, tasarim: string): Promise<TasarimKaydi> {
  const input = { name: ad, isDefault: varsayilan, design: tasarim }
  return evrakKaydi(uid ? await updateEvrakSablonu(tip, uid, input) : await createEvrakSablonu(tip, input))
}

export function evrakSablonVarsayilanYap(tip: EvrakTip, uid: string): Promise<void> {
  return setDefaultEvrakSablonu(tip, uid)
}

export function evrakSablonSil(tip: EvrakTip, uid: string): Promise<void> {
  return deleteEvrakSablonu(tip, uid)
}

/* ---------- Kayıt hatası ---------- */

/** Core'un sürüm reddi: kayıtlı şablondan küçük `layout_version` ile gelen yazım. */
export const SABLON_YENI_SURUM_KODU = 'template_newer_version'

/** Hata Core'un `template_newer_version` reddi mi (G35: koddan). */
export function sablonYeniSurumHatasiMi(e: unknown): boolean {
  return alanIhlaliVar(e, SABLON_YENI_SURUM_KODU)
}

/** Hatanın kullanıcı mesajı (önekli metin pencerede kurulur). Sürüm reddi koruyucu kuralın mesajıdır. */
export function sunucuHataMetni(e: unknown): string {
  if (sablonYeniSurumHatasiMi(e)) return YENI_SURUM_MESAJI
  return e instanceof Error ? e.message : String(e)
}

/* ---------- Merkez şablon kütüphanesi ---------- */

/** Merkez kütüphanesindeki tasarımın künyesi. */
export interface MerkezSablonu {
  uid: string
  tur: string
  baslik: string
  /** Tasarımın düzen sürümü (en az 1). */
  duzenSurumu: number
  /** Son değişiklik (ISO); Getir yanıtında boş olabilir. */
  guncellenme: string
}

/** Seçilen merkez tasarımı: künye + tasarım JSON metni. */
export interface MerkezTasarimi {
  sablon: MerkezSablonu
  tasarim: string
}

export const NEDEN_MERKEZ_ALINAMADI = 'CENTRAL_TEMPLATE_UNAVAILABLE'
export const NEDEN_MERKEZ_BULUNAMADI = 'CENTRAL_TEMPLATE_NOT_FOUND'
export const MERKEZ_ALINAMADI_MESAJI = 'Merkez şablonları şu an alınamıyor.'
export const MERKEZ_BULUNAMADI_MESAJI = 'Bu tasarım merkezden kaldırılmış; listeyi yenileyin.'

function merkezKunyesi(t: TemplateCentral | TemplateCentralListItem): MerkezSablonu {
  return { uid: t.uid, tur: t.kind, baslik: t.title, duzenSurumu: Number(t.layoutVersion), guncellenme: t.updatedAt ? timestampDate(t.updatedAt).toISOString() : '' }
}

export async function merkezSablonlari(tur: string): Promise<MerkezSablonu[]> {
  const y = await rpcIstemci(SablonServisi).merkezListele({ kind: tur })
  return y.templates.map(merkezKunyesi)
}

export async function merkezSablonu(uid: string): Promise<MerkezTasarimi> {
  const y = await rpcIstemci(SablonServisi).merkezGetir({ uid })
  // Künyesiz yanıtta boş künye: tür denetimi pencerede tasarımı reddeder (Hızlı Satış davranışı).
  const sablon = y.template ? merkezKunyesi(y.template) : { uid, tur: '', baslik: '', duzenSurumu: 1, guncellenme: '' }
  return { sablon, tasarim: y.design }
}

/** Merkez hatasının pencere mesajı: iki sabit neden kendi cümlesiyle, öteki hatalar kendi metniyle. */
export function merkezHataMetni(e: unknown): string {
  if (e instanceof RpcHatasi && e.neden === NEDEN_MERKEZ_BULUNAMADI) return MERKEZ_BULUNAMADI_MESAJI
  if (e instanceof RpcHatasi && e.neden === NEDEN_MERKEZ_ALINAMADI) return MERKEZ_ALINAMADI_MESAJI
  return e instanceof Error && e.message ? e.message : MERKEZ_ALINAMADI_MESAJI
}
