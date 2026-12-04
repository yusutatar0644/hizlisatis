import type { YerlesimTasarimi, YerlesimVerisi } from '../pdf/yerlesim'
import { yaziTipleriniYukle } from '../pdf/yazi-tipi'

/**
 * Bantlı evrak tasarımını (A4/A5 evrak, makbuz ve cari ekstresi) vektörel PDF
 * dosyasına çevirir — Web Ticari'nin belge önizleme penceresiyle aynı çizici
 * (lib/pdf/cizici, gömülü Inter, gerçek mm sayfa). Metin seçilebilir ve aranır;
 * html2canvas görüntüsü yoktur. PDF çizicisi (pdf-lib) ilk kullanımda yüklenir,
 * ana pakete girmez.
 */
export async function evrakPdfDosyasi(tasarim: YerlesimTasarimi, veri: YerlesimVerisi, ad: string, baslik: string): Promise<File> {
  const [yaziTipleri, { evrakPdf, platformResimCevirici }] = await Promise.all([yaziTipleriniYukle(), import('../pdf/cizici')])
  const bayt = await evrakPdf(tasarim, veri, { yaziTipleri, baslik, resimCevir: platformResimCevirici })
  if (!bayt.length) throw new Error('PDF oluşturulamadı.')
  return new File([bayt as BlobPart], ad, { type: 'application/pdf' })
}
