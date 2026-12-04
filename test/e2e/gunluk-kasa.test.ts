// Günlük Kasa Raporu'nun uçtan uca testi (derlenmiş program, yerel ortamın demo firması): kasiyer önce
// kendi satışını yapar; rapor çekmeceden açılır, bugünü ve kasiyerin kendisini gösterir, Fişler sekmesi
// satışın belge numarasını listeler ve ödeme yöntemi kutuları sunucunun özet raporuyla (G41) aynıdır.
import { createClient } from '@connectrpc/connect'
import { expect, test } from '@playwright/test'
import { Para } from '../../src/govde/ortak/para'
import { bugunYerel } from '../../src/govde/arka-ofis/ortak/tarih-araligi'
import { OturumServisi } from '../../src/tel/rpc/ticari/v1/kimlik/oturum_pb'
import { OzetRaporuServisi } from '../../src/tel/rpc/ticari/v1/rapor/ozet_raporu_pb'
import { ac, girisYap, kapat, nakitSatis, tr, urunGerekli } from './yardimci'

/** "₺ 1.234,56" → Para. */
function ekrandakiTutar(metin: string): Para {
  return Para.oku(metin.replace(/[^\d,-]/g, '').replace(',', '.'))
}

test('Günlük Kasa Raporu bugünkü satışı listeler, toplamlar sunucuyla tutar', async () => {
  test.setTimeout(150_000)
  const acilis = await ac()
  const { pencere } = acilis
  try {
    const tasiyici = await girisYap(acilis)
    const urun = await urunGerekli(tasiyici)
    const belgeNo = await nakitSatis(pencere, urun)

    await pencere.getByRole('button', { name: tr['Bant.Menu'] }).first().click()
    await pencere.locator('[data-cekmece-grup="islemler"]').click()
    await pencere.locator('[data-cekmece-oge="gunlukKasaRaporu"]').click()
    const rapor = pencere.getByRole('dialog', { name: tr['Rapor.GunlukKasa'] })
    await expect(rapor).toBeVisible({ timeout: 15_000 })

    // Fişler sekmesi bugünkü satışı taşır.
    await rapor.getByRole('tab', { name: tr['Rapor.Fisler'] }).click()
    await expect(rapor.locator('[role="row"]').filter({ hasText: belgeNo })).toHaveCount(1, { timeout: 20_000 })

    // Sunucunun aynı gün ve kasiyer için özet raporu.
    const kasiyerUid = (await createClient(OturumServisi, tasiyici).getir({})).user!.uid
    const gun = bugunYerel()
    const ozet = await createClient(OzetRaporuServisi, tasiyici).satis({ fromDate: gun, toDate: gun, createdByUid: kasiyerUid })
    expect(ozet.receipts.some((r) => r.docNum === belgeNo)).toBe(true)
    const kutular: ReadonlyArray<readonly [string, string]> = [
      ['Tahsilat.Nakit', ozet.cashTotal],
      ['GunlukKasa.KrediKarti', ozet.cardTotal],
      ['Rapor.Havale', ozet.wireTotal],
      ['Rapor.Veresiye', ozet.onAccountRevenue],
      ['GunlukKasa.KapaliPesin', ozet.paidRevenue],
      ['GunlukKasa.Iade', ozet.returnsTotal],
    ]
    for (const [anahtar, sunucu] of kutular) {
      const deger = rapor.locator(`[data-kutu="${anahtar}"] [data-deger]`)
      await expect
        .poll(async () => ekrandakiTutar(await deger.innerText()).esit(Para.oku(sunucu)), { message: `${anahtar}: ekran ≠ sunucu (${sunucu})`, timeout: 10_000 })
        .toBe(true)
    }
    // Nakit satış nakit kutusuna düşmüştür.
    expect(Para.oku(ozet.cashTotal).buyukEsit(Para.oku(urun.posPrice!))).toBe(true)

    await rapor.locator('[data-kapat]').click()
    await expect(rapor).toHaveCount(0)
  } finally {
    await kapat(acilis)
  }
})
