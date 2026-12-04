// Askının uçtan uca testi (derlenmiş program, yerel ortamın demo firması): sepet açıklamayla askıya
// alınır (sunucudaki ortak liste), sepet boşalır; askıdaki satışlar penceresinden aynı askı Nakit (F5)
// ile çağrılır, tahsilat açılır ve satış kaydedilir. Satılan askı sunucunun listesinden düşer.
import { createClient } from '@connectrpc/connect'
import { expect, test } from '@playwright/test'
import { TransType } from '../../src/govde/ortak/evrak-turu-sabitleri'
import { TaslakServisi } from '../../src/tel/rpc/ticari/v1/taslak/taslak_pb'
import { ac, faturaOku, girisYap, kapat, tamamla, tostDegeri, tr, urunGerekli, urunOkut } from './yardimci'

test('askıya alınan satış askıdan çağrılır ve tahsil edilir', async () => {
  test.setTimeout(150_000)
  const acilis = await ac()
  const { pencere } = acilis
  try {
    const tasiyici = await girisYap(acilis)
    const urun = await urunGerekli(tasiyici)
    await urunOkut(pencere, urun)

    // Askıya al (F9): künye formu; açıklama bu koşuya özgüdür, listede askıyı o bulur.
    const etiket = `e2e askı ${Date.now()}`
    await pencere.locator('[data-eylem="aski"]').click()
    const form = pencere.getByRole('dialog', { name: tr['Aski.AlBaslik'] })
    await expect(form).toBeVisible({ timeout: 15_000 })
    await form.getByPlaceholder(tr['Aski.Aciklama.Ipucu']!).fill(etiket)
    await form.getByRole('button', { name: tr['Aski.AlBaslik'], exact: true }).click()
    const no = await tostDegeri(pencere, 'Aski.Alindi')
    await expect(form).toHaveCount(0)
    await expect(pencere.locator('[data-sepet-satiri]')).toHaveCount(0)

    // Askıdan çağır (Shift+F9): liste açıklamayla süzülür, Nakit (F5) askıyı tahsilata açar.
    await pencere.keyboard.press('Shift+F9')
    const liste = pencere.getByRole('dialog', { name: tr['Aski.Baslik'] })
    await expect(liste).toBeVisible({ timeout: 15_000 })
    await liste.getByPlaceholder(tr['Aski.Ara']!).fill(etiket)
    const satirlar = liste.locator('[role="row"][aria-selected]')
    await expect(satirlar).toHaveCount(1, { timeout: 15_000 })
    await expect(satirlar.first()).toContainText(no)
    await liste.getByRole('button', { name: tr['Aski.NakitF5'] }).click()
    await expect(liste).toHaveCount(0)
    await expect(pencere.locator('[data-tahsilat-paneli]')).toBeVisible({ timeout: 15_000 })
    await expect(pencere.locator('[data-sepet-satiri]')).toHaveCount(1)
    const belgeNo = await tamamla(pencere)
    await expect(pencere.locator('[data-sepet-satiri]')).toHaveCount(0)

    // Sunucu: fatura askının ürününü taşır; askı listede yoktur.
    const fatura = await faturaOku(tasiyici, belgeNo)
    expect(fatura.lines.some((s) => s.productUid === urun.uid)).toBe(true)
    // Askı sunucuda POS taslağıdır (bekleyen 'suspended', çağrılmış 'recalled'); satılınca silinir.
    const taslak = createClient(TaslakServisi, tasiyici)
    const askidaMi = async () => {
      for (const status of ['suspended', 'recalled']) {
        const y = await taslak.listele({ transTypes: [TransType.Invoice_PosSales, TransType.Invoice_PosReturn], status })
        if (y.drafts.some((d) => d.title === etiket)) return true
      }
      return false
    }
    await expect.poll(askidaMi, { timeout: 15_000 }).toBe(false)
  } finally {
    await kapat(acilis)
  }
})
