// Fiş Bul → iade sepeti. Faturanın satırları iade sepeti satırlarına çevrilir:
// ürün kimliği ve KDV oranı korunur (düşerse iade faturası stok hareketi
// yazmaz). İade fiyatı müşterinin ödediği KDV dahil birim tutardır: satırın
// vergi dahil tutarı ÷ miktar (fiş indirimi payı düşülmüş). Daha önce iade
// edilmiş miktar düşülür; tamamı iade edilmiş satır gelmez. Satır kaynak fiş
// satırına bağlanır (G61 §9).
import { Para } from '@/govde/ortak/para'
import type { Invoice, InvoiceLine, InvoiceListItem } from '@/tel/rpc/ticari/v1/evrak/ortak_fatura_pb'
import { satirKur, type SepetSatiri } from './tipler'

/**
 * Satırın KDV oranı: belgenin kendi damgası (`vat_rate`, G60). Yuvarlanmış
 * tutarlardan geri türetmek küçük tutarlı satırda oranı bozar; yalnız
 * damgasız eski belgede tutardan türetilir.
 */
export function faturaSatirKdvOrani(l: InvoiceLine): number {
  if (l.vatRate.trim().length > 0) return Para.oku(l.vatRate.trim()).sayi()
  const matrah = Para.oku(l.taxExclAmount)
  const kdv = Para.oku(l.taxAmount)
  return matrah.pozitifMi() ? kdv.carpBolYuvarla(100, matrah, 0).sayi() : 0
}

/**
 * Faturanın iade edilebilir satırları. `iadeyiDus` iade sepeti ve değişim için
 * true'dur; fişin yeniden basımı false verir (kopya satılanı gösterir).
 */
export function fistenIadeSatirlari(fatura: Invoice, iadeyiDus = true): SepetSatiri[] {
  const cariUid = fatura.header?.partnerUid ?? ''
  const liste: SepetSatiri[] = []
  for (const l of fatura.lines) {
    const miktar = Para.oku(l.quantity)
    if (!miktar.pozitifMi()) continue
    const c = Para.oku(l.multiply)
    const carpan = c.pozitifMi() ? c : Para.oku('1')
    const iadeEdilen = iadeyiDus ? Para.oku(l.returnedQuantity).bolYuvarla(carpan, 8) : Para.SIFIR
    const kalan = miktar.cikar(iadeEdilen)
    if (!kalan.pozitifMi()) continue
    liste.push(
      satirKur({
        urunUid: l.productUid,
        ad: l.productName,
        barkod: l.barcode,
        fiyat: Para.oku(l.taxInclAmount).bolYuvarla(miktar, 4),
        miktar: kalan,
        kdvOrani: faturaSatirKdvOrani(l),
        kdvIstisnaKodu: l.exemptionCode,
        birim: l.unit.length > 0 ? l.unit : 'Adet',
        kaynakSatirUid: l.uid,
        kaynakCariUid: cariUid,
      }),
    )
  }
  return liste
}

/** Fiş Bul sorgusunun sonucu: tek fiş, aynı numaralı adaylar ya da yok. */
export type FisBulSonucu =
  | { readonly tur: 'fis'; readonly fatura: Invoice; readonly satirlar: readonly SepetSatiri[]; readonly aciklama: string }
  | { readonly tur: 'adaylar'; readonly adaylar: readonly InvoiceListItem[]; readonly mesaj: string }
  | { readonly tur: 'yok'; readonly mesaj: string }

export const fisBulunamadi = (no: string): string => `${no} numaralı fiş bulunamadı.`
export const fisAdaylari = (adet: number): string => `Bu numarayla ${adet} fiş var — iade edilecek fişi çift tıklayarak seçin.`

/** Yüklenen fişin özeti: "belge no · tarih · cari". */
export function fisAciklamasi(fatura: Invoice): string {
  const h = fatura.header
  return h ? `${h.docNum} · ${h.issueDate} · ${h.partnerName}` : ''
}

/** Yüklenen fiş: iade edilebilir satırları ve özeti. */
export function fisYukle(fatura: Invoice): FisBulSonucu {
  return { tur: 'fis', fatura, satirlar: fistenIadeSatirlari(fatura), aciklama: fisAciklamasi(fatura) }
}

/**
 * Belge numarasıyla arama sonucunu yorumlar: birden çok aday seçim ister,
 * tek fiş yüklenir, hiçbiri "bulunamadı"dır.
 */
export function fisBulSonucu(no: string, fatura: Invoice | null, adaylar: readonly InvoiceListItem[]): FisBulSonucu {
  if (adaylar.length > 1) return { tur: 'adaylar', adaylar, mesaj: fisAdaylari(adaylar.length) }
  if (fatura === null) return { tur: 'yok', mesaj: fisBulunamadi(no.trim()) }
  return fisYukle(fatura)
}

/** İade sepetine yüklenecek satırlar: seçim yoksa hepsi; ikisi de boşsa null (onay verilmez). */
export function iadeEdilecekler(secili: readonly SepetSatiri[], hepsi: readonly SepetSatiri[]): readonly SepetSatiri[] | null {
  const s = secili.length > 0 ? secili : hepsi
  return s.length > 0 ? s : null
}
