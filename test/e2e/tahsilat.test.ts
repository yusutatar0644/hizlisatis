// Tahsilat yöntemlerinin uçtan uca testleri (derlenmiş program, yerel ortamın demo firması): kart,
// karma (nakit + kart), veresiye (müşteriye satış, açık hesap) ve döviz. Her test kendi satışını
// yapar; kesilen belge sunucudan numarasıyla okunur ve ödemeleri denetlenir (G59/1–2, G62/1).
// Sunucu ya da parola yoksa testler gerekçesiyle atlanır (`yardimci.ts`).
import { expect, test } from '@playwright/test'
import { Para } from '../../src/govde/ortak/para'
import { FIRMA_MODULU } from '../../src/govde/yetki/firma-modulu'
import { acikModuller, ac, faturaOku, girisYap, hesapSec, kapat, tahsilatAc, tamamla, tlBankaAdi, tostDegeri, tr, urunGerekli, urunOkut } from './yardimci'

/** Ödeme yöntemi kodları (ticari.v1.evrak.InvoicePayment.method). */
const NAKIT = 1
const KART = 2

test.describe.configure({ timeout: 120_000 })

test('kredi kartıyla satış banka hesabına kaydedilir', async () => {
  const acilis = await ac()
  const { pencere } = acilis
  try {
    const tasiyici = await girisYap(acilis)
    const urun = await urunGerekli(tasiyici)
    await urunOkut(pencere, urun)

    await tahsilatAc(pencere, 'kart')
    const satirlar = pencere.locator('[data-odeme-satiri]')
    await expect(satirlar).toHaveCount(1)
    await expect(satirlar.first()).toContainText(tr['Tahsilat.Kart']!)
    await hesapSec(pencere, satirlar.first(), await tlBankaAdi(tasiyici))
    const belgeNo = await tamamla(pencere)

    const f = await faturaOku(tasiyici, belgeNo)
    const odemeler = f.header!.payments
    expect(odemeler.map((o) => o.method)).toEqual([KART])
    expect(odemeler[0]!.payAccountUid).not.toBe('')
    expect(Para.oku(odemeler[0]!.amountLocal).esit(Para.oku(f.header!.payableAmount)), `ödeme ${odemeler[0]!.amountLocal} / ödenecek ${f.header!.payableAmount}`).toBe(true)
  } finally {
    await kapat(acilis)
  }
})

test('karma satış: nakit ve kart birlikte toplamı kapatır', async () => {
  const acilis = await ac()
  const { pencere } = acilis
  try {
    const tasiyici = await girisYap(acilis)
    const urun = await urunGerekli(tasiyici, '2')
    // İki adet: toplam ikiye bölünebilir ve iki yöntem de pozitif tutar alır.
    await urunOkut(pencere, urun)
    await urunOkut(pencere, urun)

    await tahsilatAc(pencere, 'nakit')
    const satirlar = pencere.locator('[data-odeme-satiri]')
    await expect(satirlar).toHaveCount(1)
    const toplam = Para.oku(urun.posPrice!).carp(Para.oku('2'))
    const nakit = toplam.bolYuvarla(Para.oku('2'))
    const tutar = satirlar.first().getByLabel(tr['Satis.Sutun.Tutar']!)
    await tutar.fill(nakit.metin().replace('.', ','))
    await tutar.blur()

    // Kart kartı kalan tutarla yeni satır açar; kalan sıfıra iner.
    await pencere.locator('[data-yontem="1"]').click()
    await expect(satirlar).toHaveCount(2)
    await hesapSec(pencere, satirlar.nth(1), await tlBankaAdi(tasiyici))
    const belgeNo = await tamamla(pencere)

    const f = await faturaOku(tasiyici, belgeNo)
    const odemeler = f.header!.payments
    expect(odemeler.map((o) => o.method).sort()).toEqual([NAKIT, KART])
    const nakitOdeme = odemeler.find((o) => o.method === NAKIT)!
    expect(Para.oku(nakitOdeme.amountLocal).esit(nakit), `nakit ödeme ${nakitOdeme.amountLocal}, beklenen ${nakit.metin()}`).toBe(true)
    expect(Para.topla(odemeler.map((o) => Para.oku(o.amountLocal))).esit(Para.oku(f.header!.payableAmount))).toBe(true)
  } finally {
    await kapat(acilis)
  }
})

test('veresiye: seçilen müşteriye satış açık hesaba yazılır', async () => {
  const acilis = await ac()
  const { pencere } = acilis
  try {
    const tasiyici = await girisYap(acilis)
    const urun = await urunGerekli(tasiyici)
    await urunOkut(pencere, urun)

    // Müşteri (F7): arama kutusundan ↓ ile listeye geçilir, ilk müşteri Enter'la seçilir.
    await pencere.locator('[data-eylem="musteri"]').click()
    const diyalog = pencere.getByRole('dialog', { name: tr['Musteri.SecBaslik'] })
    await expect(diyalog).toBeVisible({ timeout: 15_000 })
    const satir = diyalog.locator('[role="row"][aria-selected]').first()
    const musteriVar = await satir.waitFor({ timeout: 15_000 }).then(
      () => true,
      () => false,
    )
    test.skip(!musteriVar, 'Demo firmasında kasiyerin görebildiği müşteri yok.')
    await pencere.keyboard.press('ArrowDown')
    const secili = diyalog.locator('[role="row"][aria-selected="true"]')
    await expect(secili).toHaveCount(1)
    const ad = (await secili.locator('[role="gridcell"]').nth(1).innerText()).trim()
    await pencere.keyboard.press('Enter')
    await expect(diyalog).toHaveCount(0)

    // Tahsilat müşteri kipinde açılır: ödeme satırı yoktur, tamamı cariye borç kalır.
    await expect(pencere.locator('[data-tahsilat-paneli]')).toBeVisible({ timeout: 15_000 })
    await expect(pencere.locator('[data-tahsilat-paneli]')).toContainText(ad)
    await expect(pencere.locator('[data-odeme-satiri]')).toHaveCount(0)
    await pencere.locator('[data-tahsilat-tamamla]').click()
    const belgeNo = await tostDegeri(pencere, 'Satis.Kaydedildi')
    // Tost borcun kime yazıldığını söyler.
    const kalip = tr['Tahsilat.CariyeYazildi']!.split('{0}')[1]!.split('{1}')[0]!.trim()
    await expect(pencere.locator('[role="status"]').filter({ hasText: belgeNo })).toContainText(`${ad} ${kalip}`)

    const f = await faturaOku(tasiyici, belgeNo)
    expect(f.header!.partnerName).toBe(ad)
    expect(f.header!.payments).toHaveLength(0)
  } finally {
    await kapat(acilis)
  }
})

test('döviz ile tahsilat: dövizle girilen tutarın TL karşılığı alınır, döviz ve kur açıklamada kalır', async () => {
  const acilis = await ac()
  const { pencere } = acilis
  try {
    const tasiyici = await girisYap(acilis)
    const moduller = await acikModuller(tasiyici)
    // Modülü açmak firma ayarı değiştirmektir; test yalnız modülü açık firmada koşar.
    test.skip(!moduller.includes(FIRMA_MODULU.Doviz), 'Demo firmasında döviz modülü kapalı (G69); modül açmak firma ayarı değiştirir, test atlandı.')
    const urun = await urunGerekli(tasiyici)
    await urunOkut(pencere, urun)

    // Nakit satırı TL kasasıyla gelir; satırın dövizi seçilir, tutar dövize çevrilir (G59/10).
    await tahsilatAc(pencere, 'nakit')
    const satir = pencere.locator('[data-odeme-satiri]').first()
    const secimler = satir.getByRole('combobox')
    test.skip((await secimler.count()) < 2, 'Döviz kuru tanımlı değil: ödeme satırında döviz seçimi yok.')
    const dovizSecimi = secimler.nth(1)
    await expect(dovizSecimi).toHaveText('TL')
    await dovizSecimi.click()
    const secenekler = pencere.getByRole('listbox').getByRole('option')
    await expect(secenekler.first()).toBeVisible()
    const kodlar = (await secenekler.allInnerTexts()).map((k) => k.trim())
    const kod = kodlar.find((k) => k !== 'TL')
    test.skip(!kod, 'Döviz kuru tanımlı değil.')
    await secenekler.filter({ hasText: new RegExp(`^${kod}$`) }).click()
    await expect(dovizSecimi).toHaveText(kod!)
    await expect(satir).toContainText(kod!)
    const belgeNo = await tamamla(pencere)

    const f = await faturaOku(tasiyici, belgeNo)
    const odemeler = f.header!.payments
    expect(odemeler).toHaveLength(1)
    const odeme = odemeler[0]!
    expect(odeme.method).toBe(NAKIT)
    expect(odeme.curCode).toBe(f.header!.curCode)
    expect(Para.oku(odeme.amountLocal).esit(Para.oku(f.header!.payableAmount))).toBe(true)
    expect(odeme.description).toContain(kod!)
  } finally {
    await kapat(acilis)
  }
})
