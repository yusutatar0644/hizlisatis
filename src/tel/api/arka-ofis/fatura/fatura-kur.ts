// Fatura kur komutunun tel kapısı: faturayı okur, kur komutunu türün servisine gönderir, para kodlarının
// adlarını verir (Hızlı Satış `FaturaKurDialog` okuma/yazma bacakları).
import { invoiceClient } from '@/tel/api/fatura'
import { listDovizBirimleri } from '@/tel/api/doviz'
import type { FaturaKurApi } from '@/govde/arka-ofis/fatura/fatura-kur-komutu'

export const faturaKurApi: FaturaKurApi = {
  kurDegistir: async g => {
    const r = await invoiceClient.kurDegistir(g)
    return { success: r.success, message: r.message }
  },
  getInvoice: a => invoiceClient.getInvoice({ uid: a.uid }),
}

/** Para kodu → kısa ad ("USD"). */
export async function paraAdlari(): Promise<Map<number, string>> {
  const liste = await listDovizBirimleri()
  return new Map(liste.map(d => [d.id, d.code]))
}
