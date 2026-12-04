// Satış diyaloglarının saf arama kuralları (Hızlı Satış: AskiDialog.Suz, MusteriSecDialog.Suz,
// PersonelSecDialog.Suz, UrunArama.Suz/TamEslesen). Arama KELİME KELİMEDİR: boşlukla ayrılan her
// kelime hedef metinde (tr-TR küçük harf) bulunmalı, sırası önemsizdir; kasiyer aklındaki iki
// sözcüğü doğru sırayla yazmak zorunda kalmaz.
import type { Para } from '@/govde/ortak/para'
import type { MusteriOzeti, UrunOzeti } from '@/govde/satis'

/** Askı listesinin satırı — askı SUNUCUNUNDUR, kasanın yerel kopyası yoktur. */
export interface AskiSatiri {
  no: string
  zaman: Date
  musteri: string
  aciklama: string
  toplam: Para
  acikMi: boolean
  uid: string
}

/** Personel listesinin satırı — kimlik belgeye, ad ekrana gider. */
export interface PersonelSatiri {
  uid: string
  kod: string
  ad: string
}

/** Müşteri seçimi satırı: gövdenin müşteri özeti; tedarikçi de listedeyse işaretlidir (Tür sütunu). */
export type MusteriSatiri = MusteriOzeti & { readonly tedarikci?: boolean }

/** Kasa listesinde bir kerede en çok bu kadar ürün görünür; arama daraldıkça gerisi gelir. */
export const URUN_EN_FAZLA = 200

const trKucuk = (s: string): string => s.toLocaleLowerCase('tr-TR')

/** Arama metnini küçük harfli kelimelere ayırır. */
export function kelimeleriAyir(arama: string | null | undefined): string[] {
  return trKucuk((arama ?? '').trim()).split(/\s+/).filter((k) => k.length > 0)
}

/** Her kelimeyi içeren öğeler; kelime yoksa hepsi. Sıra korunur. */
export function kelimeSuz<T>(liste: readonly T[], arama: string | null | undefined, hedef: (oge: T) => string): T[] {
  const kelimeler = kelimeleriAyir(arama)
  if (kelimeler.length === 0) return [...liste]
  return liste.filter((o) => {
    const h = trKucuk(hedef(o))
    return kelimeler.every((k) => h.includes(k))
  })
}

/** Askı araması: no · açıklama · müşteri. */
export function askiSuz(satirlar: readonly AskiSatiri[], arama: string | null | undefined): AskiSatiri[] {
  return kelimeSuz(satirlar, arama, (a) => `${a.no} ${a.aciklama} ${a.musteri}`)
}

/** Müşteri araması: kod · ünvan · telefon · tür (tedarikçi yazmak da süzer). */
export function musteriSuz(musteriler: readonly MusteriSatiri[], arama: string | null | undefined, turAdi: string): MusteriSatiri[] {
  return kelimeSuz(musteriler, arama, (m) => `${m.kod} ${m.ad} ${m.telefon} ${m.tedarikci ? turAdi : ''}`)
}

/** Personel araması: kod ve ad. */
export function personelSuz(personeller: readonly PersonelSatiri[], arama: string | null | undefined): PersonelSatiri[] {
  return kelimeSuz(personeller, arama, (p) => `${p.kod} ${p.ad}`)
}

function tamEslesir(u: UrunOzeti, ham: string): boolean {
  return (u.barkod.length > 0 && u.barkod === ham) || trKucuk(u.kod) === trKucuk(ham)
}

/**
 * Ürün araması: kelimelerin hepsi ad, kod ya da barkodda geçmeli; barkodu/kodu metinle birebir aynı
 * olan ürün öne çıkar (kararlı sıralama). Metin boşsa ilk `enFazla` ürün gelir.
 */
export function urunSuz(urunler: readonly UrunOzeti[], metin: string | null | undefined, enFazla = URUN_EN_FAZLA): UrunOzeti[] {
  const kelimeler = kelimeleriAyir(metin)
  if (kelimeler.length === 0) return urunler.slice(0, enFazla)
  const ham = (metin ?? '').trim()
  const uyan = urunler.filter((u) => {
    const h = trKucuk(`${u.ad} ${u.kod} ${u.barkod}`)
    return kelimeler.every((k) => h.includes(k))
  })
  const tam = uyan.filter((u) => tamEslesir(u, ham))
  return [...tam, ...uyan.filter((u) => !tamEslesir(u, ham))].slice(0, enFazla)
}
