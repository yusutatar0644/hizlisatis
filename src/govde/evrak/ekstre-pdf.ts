import type { EvrakSablonu } from '@/tel/api/evrak-sablon'
import type { EkstreVeri } from './ekstre-render'
import { ekstreBasimTasarimi, ekstreBasligi, ekstreVarsayilanSecimi, ekstreYerlesimVerisi } from './ekstre'
import { evrakPdfDosyasi } from './pdf'

/**
 * Cari ekstresi PDF'i — firmanın varsayılan Ekstre Tasarım şablonuyla
 * (bantlı evrak tasarımı, tür `partner_statement`) vektörel çizilir. Eski HTML
 * ekstre şablonu basılmaz: firmanın varsayılanı eski HTML ise ya da bantlı
 * varsayılan yoksa varsayılan ekstre tasarımı basılır (lib/evrak/ekstre).
 * `basim` düzenleme tarihidir ("yyyy-aa-gg").
 */
export function ekstrePdfDosyasi(veri: EkstreVeri, sablonlar: EvrakSablonu[], ad: string, basim: string): Promise<File> {
  const tasarim = ekstreBasimTasarimi(sablonlar, ekstreVarsayilanSecimi(sablonlar))
  return evrakPdfDosyasi(tasarim, ekstreYerlesimVerisi(veri, basim), ad, ekstreBasligi(veri.cari.unvan, veri.baslangic, veri.bitis))
}

export function ekstrePdfAdi(kod: string, baslangic: string, bitis: string): string {
  return `Ekstre-${kod.replace(/[^\p{L}\p{N}_-]/gu, '_') || 'Cari'}-${baslangic}-${bitis}.pdf`
}
