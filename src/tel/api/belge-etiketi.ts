/**
 * Belge etiket boyutları (G65) — görünüm modeli ve tel eşlemesi.
 *
 * Etiket değeri listeden seçilir; belge her boyutta (slot 1–5) en çok bir
 * değer taşır. Mobil belge/finans ekranları etiket SORMAZ (Mobil POS satış
 * ekranı da `tags` göndermez); bu modül yalnız düzeltmede okunan atamaları
 * aynen geri göndermeye ve ekstre/defter satırında göstermeye yarar.
 *
 * Gönderme kuralı (G32): hiç gönderilmeyen boyut yeni kayıtta sunucu
 * varsayılanını alır, güncellemede korunur; boş `degerUid` boyutu temizler.
 * Mobilde temizleme ekranı olmadığından boş UID asla üretilmez.
 */
/** Telin etiket atama yanıtı (belge/cari alanlarında aynı şekil). */
interface TagRef {
  slot: number
  valueUid: string
  name: string
  code: string
  isActive: boolean
}

/** Telin etiket atama girdisi. */
interface TagInput {
  slot: number
  valueUid: string
}

/** Belgenin taşıdığı tek boyut değeri — ad ve kod değerin GÜNCEL hâlidir. */
export interface BelgeEtiketi {
  slot: number
  degerUid: string
  ad: string
  kod: string
  /** false: değer pasifleştirilmiş; kayıtlı belgede korunur, yeni seçimde sunulmaz. */
  etkin: boolean
}

/** Yazımda gönderilecek boyut ataması. */
export interface EtiketGirdisi {
  slot: number
  degerUid: string
}

/** Tel `tags` dizisini görünüm modeline çevirir (yanıt yalnız dolu boyutları slot sırasıyla taşır). */
export function etiketleriOku(tags: readonly TagRef[] | undefined): BelgeEtiketi[] {
  return (tags ?? []).map((t) => ({ slot: t.slot, degerUid: t.valueUid, ad: t.name, kod: t.code, etkin: t.isActive }))
}

/** Görünüm modelini tel girdisine çevirir; boş değerli atama gönderilmez. */
export function etiketleriYaz(etiketler: readonly EtiketGirdisi[] | undefined): Pick<TagInput, 'slot' | 'valueUid'>[] {
  return (etiketler ?? []).filter((e) => e.degerUid !== '').map((e) => ({ slot: e.slot, valueUid: e.degerUid }))
}

/** Ekstre/defter satırında gösterilecek kısa metin: `ad (kod)`, kod yoksa yalnız ad. */
export function etiketMetni(e: BelgeEtiketi): string {
  return e.kod ? `${e.ad} (${e.kod})` : e.ad
}

/**
 * Tipsiz (taslak/JSON) `etiketler` değerini tel girdisine çevirir; biçimi
 * bozuk ya da boş UID'li atama atılır. Eski taslaklarda alan yoktur → boş dizi
 * (güncellemede boyutlar korunur, yeni kayıtta sunucu varsayılanı uygular).
 */
export function etiketleriHamdanYaz(ham: unknown): Pick<TagInput, 'slot' | 'valueUid'>[] {
  if (!Array.isArray(ham)) return []
  const cikti: Pick<TagInput, 'slot' | 'valueUid'>[] = []
  for (const e of ham as unknown[]) {
    const k = (e ?? {}) as { slot?: unknown; degerUid?: unknown }
    if (typeof k.slot === 'number' && Number.isInteger(k.slot) && typeof k.degerUid === 'string' && k.degerUid !== '') {
      cikti.push({ slot: k.slot, valueUid: k.degerUid })
    }
  }
  return cikti
}
