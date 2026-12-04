// MUHTELİF ÜRÜN FORM AYARI — Manuel Ürün Ekle penceresinin açılış değerleri (Hızlı Satış
// `ManuelUrunFormAyari`): imlecin başlayacağı alan (ad ya da fiyat), döviz, birim ve KDV departmanı.
//
// FİRMA demetindedir (`Magaza` bölümü), Genel Ayarlar'ın "varsayılan KDV departmanı" ile aynı bölümde.
// KDV DEPARTMANI İÇİN AYRI ANAHTAR YOKTUR: bu form Genel Ayarlar'ın `VarsayilanKdvDepartmani` değerini okur
// ve yazar — iki yerde iki ayrı "varsayılan departman" tutmak hangisinin geçerli olduğunu belirsiz bırakırdı.
// Bölüm HARMANLANARAK yazılır (Y4/H4). Boş değer "seçilmedi" demektir: döviz TL, birim Adet, departman
// %20 kuralına düşer; kayıtlı değer sonradan listeden kalkmışsa form aynı varsayılana düşer (ayar silinmez).
import { bolum, koy, metin, type DemetKok } from '@/govde/ayar/demet'

export const MANUEL_URUN_IMLEC_AD = 'ad'
export const MANUEL_URUN_IMLEC_FIYAT = 'fiyat'
export type ManuelUrunImleci = typeof MANUEL_URUN_IMLEC_AD | typeof MANUEL_URUN_IMLEC_FIYAT

export interface ManuelUrunFormAyari {
  imlec: ManuelUrunImleci
  /** Yabancı döviz kodu (büyük harf); '' = TL. */
  doviz: string
  /** '' = Adet. */
  birim: string
  /** '' = varsayılan kural (%20). */
  kdvDepartmanUid: string
}

export const BOS_MANUEL_URUN_FORM_AYARI: ManuelUrunFormAyari = { imlec: MANUEL_URUN_IMLEC_AD, doviz: '', birim: '', kdvDepartmanUid: '' }

const BOLUM = 'Magaza'
const IMLEC = 'ManuelUrunImlec'
const DOVIZ = 'ManuelUrunDoviz'
const BIRIM = 'ManuelUrunBirim'
const KDV = 'VarsayilanKdvDepartmani'

/** Firma demetinden okur; bölüm yoksa ya da demet bozuksa boş ayar. */
export function manuelUrunFormAyariOku(firmaKok: DemetKok): ManuelUrunFormAyari {
  const b = bolum(firmaKok, BOLUM)
  return {
    imlec: metin(b, IMLEC) === MANUEL_URUN_IMLEC_FIYAT ? MANUEL_URUN_IMLEC_FIYAT : MANUEL_URUN_IMLEC_AD,
    doviz: metin(b, DOVIZ).trim().toUpperCase(),
    birim: metin(b, BIRIM).trim(),
    kdvDepartmanUid: metin(b, KDV).trim(),
  }
}

/** Bölüme işler — yalnız bu dört anahtar değişir. */
export function manuelUrunFormAyariYaz(firmaKok: DemetKok, ayar: ManuelUrunFormAyari): void {
  const b = bolum(firmaKok, BOLUM)
  koy(b, IMLEC, ayar.imlec === MANUEL_URUN_IMLEC_FIYAT ? MANUEL_URUN_IMLEC_FIYAT : MANUEL_URUN_IMLEC_AD)
  koy(b, DOVIZ, ayar.doviz.trim().toUpperCase())
  koy(b, BIRIM, ayar.birim.trim())
  koy(b, KDV, ayar.kdvDepartmanUid)
}

/** Açılışta kullanılacak departman: kayıtlı olan, yoksa %20; %0 varsayılmaz. Hiçbiri yoksa null. */
export function varsayilanDepartman<T extends { uid: string; oran: number }>(departmanlar: readonly T[], kayitliUid: string): T | null {
  return departmanlar.find((d) => d.uid === kayitliUid) ?? departmanlar.find((d) => d.oran === 20) ?? null
}

/** Listede olan (büyük/küçük harf duyarsız) birim; yoksa Adet; o da yoksa ilki. */
export function birimCoz(birimler: readonly string[], istenen: string): string {
  const ara = (ad: string) => birimler.find((b) => b.toLocaleLowerCase('tr-TR') === ad.toLocaleLowerCase('tr-TR'))
  return (istenen.length > 0 ? ara(istenen) : undefined) ?? ara('Adet') ?? birimler[0] ?? 'Adet'
}

/** Listede olmayan döviz TL'ye (boş) düşer. */
export function dovizCoz(yabanciDovizler: readonly string[], istenen: string): string {
  return istenen.length > 0 && yabanciDovizler.includes(istenen) ? istenen : ''
}
