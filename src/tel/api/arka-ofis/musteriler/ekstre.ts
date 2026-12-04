// CARİ HESAP EKSTRESİ basımı (Hızlı Satış `EkstreDialog.CiktiHazirlaAsync`, `EkstreIslemleri`, `EkstreBasimi`):
// carinin tam kartı, firma adı (ilk mağaza), tek ekstre çağrısı ve seçilen bantlı şablon (yoksa varsayılan ekstre
// tasarımı) → basılacak HTML. Eski HTML ekstre şablonları listelenmez ve basılmaz.
import { listEvrakSablonlari, type EvrakSablonu } from '@/tel/api/evrak-sablon'
import { ekstreVerisiGetir, type EkstreCari } from '@/govde/evrak/ekstre-render'
import { basilabilirEkstreSablonlari, ekstreBasimTasarimi, ekstreBasligi, ekstreYerlesimVerisi, SISTEM_EKSTRE_SABLONU } from '@/govde/evrak/ekstre'
import { evrakBasimHtml } from '@/govde/evrak/render'
import { ekstrePdfAdi } from '@/govde/evrak/ekstre-pdf'
import { magazaKunyesiGetir } from '@/govde/fis/fis-kaynagi'
import { telefonuOku } from '@/govde/arka-ofis/musteriler/musteri-karti'
import type { CariOzeti } from '@/tel/api/arka-ofis/ortak-modeller'
import { musteriGetir } from './liste'

/** Ekstre şablonları: basılabilir (bantlı) olanlar ve firmanın ilk seçimi. Okunamazsa yalnız sistem şablonu. */
export async function ekstreSablonlari(): Promise<{ sablonlar: EvrakSablonu[]; secim: string }> {
  let tum: EvrakSablonu[]
  try {
    tum = await listEvrakSablonlari('partner_statement')
  } catch {
    tum = []
  }
  const sablonlar = basilabilirEkstreSablonlari(tum)
  return { sablonlar, secim: sablonlar.find(s => s.isDefault)?.uid ?? SISTEM_EKSTRE_SABLONU }
}

export interface EkstreBasimi {
  baslik: string
  html: string
  dosyaAdi: string
}

/**
 * Basılacak ekstre. Tanınmayan sürümün tasarımı `SablonSurumHatasi` fırlatır (basılmaz). `bugun` düzenleme
 * tarihidir (YYYY-MM-DD).
 */
export async function ekstreBasimiHazirla(m: CariOzeti, bas: string, bit: string, sablonlar: EvrakSablonu[], secim: string, bugun: string): Promise<EkstreBasimi> {
  const kart = await musteriGetir(m.uid)
  const cari: EkstreCari = kart
    ? {
        uid: kart.uid.length > 0 ? kart.uid : m.uid,
        kod: kart.code,
        unvan: kart.name ?? '',
        vergiNo: kart.taxNumber ?? '',
        adres: kart.city ?? '',
        telefon: telefonuOku(kart.phones, kart.gsm),
        email: kart.email ?? '',
        vergiDairesi: kart.taxOffice ?? '',
      }
    : { uid: m.uid, kod: m.kod, unvan: m.ad, telefon: m.telefon, email: m.eposta }
  const firma = (await magazaKunyesiGetir()).ad
  const veri = await ekstreVerisiGetir(cari, firma.length > 0 ? firma : 'Firma', bas, bit)
  const tasarim = ekstreBasimTasarimi(sablonlar, secim)
  const baslik = ekstreBasligi(cari.unvan, bas, bit)
  return { baslik, html: evrakBasimHtml(tasarim, ekstreYerlesimVerisi(veri, bugun), baslik), dosyaAdi: ekstrePdfAdi(cari.kod, bas, bit) }
}
