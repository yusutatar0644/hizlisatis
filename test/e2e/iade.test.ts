// İade ve değişimin uçtan uca testleri (derlenmiş program, yerel ortamın demo firması). Her test önce
// kendi nakit satışını yapar; ardından iade sepetinde (F8) Fiş Bul ile o satış belge numarasıyla bulunur
// ve satırları kaynak fiş satırına bağlı iade edilir (G61 §9). Sekmeler sabittir (Kasa 1, Kasa 2, İade);
// iade satışa bağlanmaz, tahsilatta faturalı satış (e-Belge) seçeneği yoktur.
import { expect, test, type Page } from '@playwright/test'
import { ac, faturaOku, girisYap, kapat, nakitSatis, tahsilatAc, tamamla, tr, urunGerekli } from './yardimci'

test.describe.configure({ timeout: 150_000 })

/** İade sepetini açar (F8), Fiş Bul ile belgeyi bulur ve bütün satırlarını sepete alır. */
async function fistenIade(pencere: Page, belgeNo: string): Promise<void> {
  await pencere.keyboard.press('F8')
  const fisBul = pencere.locator('[data-fis-bul-dugme]')
  await expect(fisBul).toBeVisible({ timeout: 10_000 })
  await fisBul.click()
  const diyalog = pencere.getByRole('dialog', { name: tr['FisBul.Baslik'] })
  await expect(diyalog).toBeVisible({ timeout: 10_000 })
  const kutu = diyalog.getByPlaceholder(tr['Rapor.BelgeNo']!)
  await kutu.fill(belgeNo)
  await kutu.press('Enter')
  // Satır seçilmezse bütün satırlar iade edilir.
  await expect(diyalog.locator('[role="row"][aria-selected]')).not.toHaveCount(0, { timeout: 15_000 })
  await diyalog.getByRole('button', { name: tr['FisBul.IadeEt'] }).click()
  await expect(diyalog).toHaveCount(0)
  await expect(pencere.locator('[data-sepet-satiri]')).toHaveCount(1, { timeout: 10_000 })
}

test('Fiş Bul ile bulunan satış iade edilir', async () => {
  const acilis = await ac()
  const { pencere } = acilis
  try {
    const tasiyici = await girisYap(acilis)
    const urun = await urunGerekli(tasiyici)
    const satisNo = await nakitSatis(pencere, urun)
    const satis = await faturaOku(tasiyici, satisNo)

    const sekmeler = pencere.locator('[data-sepet-sekmesi]')
    await expect(sekmeler).toHaveCount(3)
    expect(await sekmeler.evaluateAll((l) => l.map((e) => e.getAttribute('data-sepet-sekmesi')))).toEqual(['Kasa 1', 'Kasa 2', 'İade'])

    await fistenIade(pencere, satisNo)
    await expect(pencere.locator('[data-eylem="satisa-bagla"]')).toHaveCount(0)
    await tahsilatAc(pencere, 'nakit')
    await expect(pencere.locator('[data-tahsilat-tamamla]')).toHaveText(tr['Tahsilat.IadeyiTamamla']!)
    await expect(pencere.locator('[data-tahsilat-paneli]').getByText(/Fatura düzenle|e-Fatura|e-Arşiv/)).toHaveCount(0)
    const iadeNo = await tamamla(pencere, 'Satis.Kaydedildi', [satisNo])
    expect(iadeNo).not.toBe(satisNo)
    await expect(pencere.locator('[data-sepet-satiri]')).toHaveCount(0)
    // Satışı biten İade sekmesi boşalır, yerinde kalır.
    await expect(sekmeler).toHaveCount(3)

    // Sunucu: iade faturasının satırı satışın satırına bağlıdır; satışta iade edilen miktar görünür.
    const iade = await faturaOku(tasiyici, iadeNo)
    const kaynakSatir = satis.lines.find((s) => s.productUid === urun.uid)!
    expect(iade.header!.transType).not.toBe(satis.header!.transType)
    expect(iade.lines.map((s) => s.srcInvoiceLineUid)).toContain(kaynakSatir.uid)
    const guncel = await faturaOku(tasiyici, satisNo)
    expect(guncel.lines.find((s) => s.uid === kaynakSatir.uid)!.returnedQuantity).toBe(kaynakSatir.quantity)
  } finally {
    await kapat(acilis)
  }
})
