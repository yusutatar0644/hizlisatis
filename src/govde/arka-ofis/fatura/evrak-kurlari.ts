// Evrak kurları (Hızlı Satış `EvrakKurlariDialog`'unun kuralı): yeni faturanın KENDİ kurları. Firma kur
// tablosundan tohumlanır ama ona yazmaz; TL her zaman 1'dir. Kur sekiz hanedir (G5). Tek kur kipinde
// (virman) alış ve satış aynı değerdir; boş ya da 0 kur "verilmedi"dir.
import { Para } from '@/govde/ortak/para'
import type { EvrakKuru } from '@/tel/api/arka-ofis/ortak-modeller'

/** Pencerenin bir döviz satırı: kutular biçimsiz ondalık metin taşır (null = boş). */
export interface EvrakKuruSatiri {
  kod: string
  alis: string | null
  satis: string | null
}

const TL_KODLARI = new Set(['TL', 'TRY'])

/** Satırlar: dövizler ∪ kur anahtarları, TL hariç, tekrarsız, sırası korunur. */
export function evrakKuruSatirlari(
  kurlar: Readonly<Record<string, EvrakKuru>>,
  dovizler: readonly string[],
  tekKur = false,
): EvrakKuruSatiri[] {
  const kodlar: string[] = []
  for (const k of [...dovizler, ...Object.keys(kurlar)]) {
    if (TL_KODLARI.has(k) || kodlar.includes(k)) continue
    kodlar.push(k)
  }
  return kodlar.map(kod => {
    const k = kurlar[kod] ?? { alis: Para.SIFIR, satis: Para.SIFIR }
    return {
      kod,
      alis: tekKur && k.alis.sifirMi() ? null : k.alis.metin(),
      satis: k.satis.metin(),
    }
  })
}

function sifirdanBuyuk(metin: string | null): Para {
  if (metin === null || metin === '') return Para.SIFIR
  const p = Para.oku(metin)
  return p.negatifMi() ? Para.SIFIR : p
}

/** Onaylanan kur tablosu: TL 1/1 dahil; negatif değer 0'a çekilir. */
export function evrakKurlariSonucu(satirlar: readonly EvrakKuruSatiri[], tekKur = false): Record<string, EvrakKuru> {
  const bir = Para.oku('1')
  const sonuc: Record<string, EvrakKuru> = { TL: { alis: bir, satis: bir } }
  for (const s of satirlar) {
    const alis = sifirdanBuyuk(s.alis)
    sonuc[s.kod] = tekKur ? { alis, satis: alis } : { alis, satis: sifirdanBuyuk(s.satis) }
  }
  return sonuc
}
