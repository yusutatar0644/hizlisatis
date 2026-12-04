// Satışın uçtan uca testi (derlenmiş program, yerel ortamın demo firması): barkod okutulur, tahsilat
// Nakit ile açılır, Tamamla satışı sunucuya kaydeder (G59/1–2), sepet boşalır ve kesilen belge sunucudan
// belge numarasıyla geri okunur. Sunucu yoksa (`make yerel`) test gerekçesiyle atlanır.
//
// Barkod sabit yazılmaz: girişten sonra programın kendi köprüsüyle (Y2) mağazanın POS kataloğu sorulur
// (`satilabilirUrun`). Parola test dosyasında yazılı değildir ve hiçbir çıktıya yazılmaz (`yardimci.ts`).
import { expect, test } from '@playwright/test'
import { ac, faturaOku, girisYap, kapat, tahsilatAc, tamamla, urunGerekli, urunOkut } from './yardimci'

test('barkod okutulur, nakit tahsil edilir ve satış sunucuya kaydedilir', async () => {
  test.setTimeout(120_000)
  const acilis = await ac()
  const { pencere } = acilis
  try {
    const tasiyici = await girisYap(acilis)
    const urun = await urunGerekli(tasiyici)

    // Okutma: satır sepete girer, kutu boşalır.
    await urunOkut(pencere, urun)
    await expect(pencere.locator('[data-satir-ad]').first()).toHaveText(urun.name)

    // Tahsilat: Nakit paneli açılır, tutar sepetin toplamıdır; Tamamla kaydeder, sepet boşalır.
    await tahsilatAc(pencere, 'nakit')
    const belgeNo = await tamamla(pencere)
    await expect(pencere.locator('[data-sepet-satiri]')).toHaveCount(0)
    await expect(pencere.locator('[data-sepet-bos]')).toBeVisible()

    // Sunucu: belge numarasıyla bulunan fatura okutulan ürünü taşır.
    const fatura = await faturaOku(tasiyici, belgeNo)
    expect(fatura.lines.some((s) => s.productUid === urun.uid)).toBe(true)
  } finally {
    await kapat(acilis)
  }
})
