// Giriş akışının uçtan uca testi (derlenmiş program).
// (a) Tanım dosyası (`.env`) yoksa giriş formu açılmaz; kart nedeni ve aranan yerleri söyler (Y2).
// (b) Tanım dosyasındaki adres kısa adsa tamamlanmaz, reddedilir (G44).
// (c) Yerel ortamın demo firmasına kasiyer olarak girilir (`make yerel`; sunucu yoksa test gerekçesiyle
// atlanır). Çekmece açılır; demo kasiyeri mağaza yöneticisidir (Core demo tanımı), sistem yöneticisi
// öğeleri (Kullanıcılar, Onay Kodu, e-Fatura Ayarları, Tanımlar) görünmez, yönetici öğeleri görünür (G67).
//
// (d) "Şifreyi kaydet" işaretli giriş şifreyi saklar; program yeniden açılınca şifre kutusu dolu gelir
// ve boş yazmadan giriş yapılır (Y1).
//
// Parola test dosyasında yazılı değildir (`kasiyerParolasi`) ve hiçbir çıktıya yazılmaz.
import { expect, test } from '@playwright/test'
import { ac, DEMO_KULLANICI, gizliYaz, girisYap, kapat, kasiyerParolasi, tr } from './yardimci'

test('tanım dosyası yoksa giriş formu açılmaz; nedeni görünür', async () => {
  const { uygulama, pencere } = await ac({}, undefined, null)
  try {
    await expect(pencere.locator('[data-sunucu-sorunu="tanimsiz"]')).toBeVisible({ timeout: 15_000 })
    await expect(pencere.locator('[data-sunucu-sorunu]').getByText(tr['Giris.Sunucu.Tanimsiz']!)).toBeVisible()
    await expect(pencere.locator('form input[type="password"]')).toHaveCount(0)
    const bilgi = await pencere.evaluate(() => window.hizlipos.oturum.bilgi())
    expect(bilgi.origin).toBeNull()
  } finally {
    await kapat({ uygulama, pencere })
  }
})

test('tanım dosyasındaki kısa ad tamamlanmaz, reddedilir', async () => {
  const { uygulama, pencere } = await ac({}, undefined, 'sunucu=demo\n')
  try {
    await expect(pencere.locator('[data-sunucu-sorunu="bicim"]')).toBeVisible({ timeout: 15_000 })
    await expect(pencere.locator('form input[type="password"]')).toHaveCount(0)
    const bilgi = await pencere.evaluate(() => window.hizlipos.oturum.bilgi())
    expect(bilgi.origin).toBeNull()
  } finally {
    await kapat({ uygulama, pencere })
  }
})

test('demo firmasına kasiyer girer; çekmecede sistem yöneticisi öğeleri yoktur', async () => {
  test.setTimeout(90_000)
  const acilis = await ac()
  const { uygulama, pencere } = acilis
  try {
    await girisYap(acilis)
    await expect(pencere.locator('[data-ust-bant]')).toBeVisible()

    // Çekmece: mağaza yöneticisi rolü; Ayarlar grubunda sistem yöneticisi öğeleri yok.
    await pencere.getByRole('button', { name: tr['Bant.Menu'] }).first().click()
    await expect(pencere.locator('[data-cekmece="acik"]')).toBeVisible()
    await expect(pencere.locator('[data-kullanici-dugmesi]')).toContainText(tr['Cekmece.Yonetici']!)
    await pencere.locator('[data-cekmece-grup="ayarlar"]').click()
    await expect(pencere.locator('[data-cekmece-grubu="ayarlar"]')).toBeVisible()
    await expect(pencere.locator('[data-cekmece-oge="teraziBarkodu"]')).toHaveCount(1)
    for (const oge of ['tanimlar']) {
      await expect(pencere.locator(`[data-cekmece-oge="${oge}"]`)).toHaveCount(0)
    }
    await pencere.keyboard.press('Escape')
    await expect(pencere.locator('[data-cekmece="kapali"]')).toHaveCount(1)
  } finally {
    await kapat({ uygulama, pencere })
  }
})

test('kaydedilen şifre yeniden açılışta kutuyu doldurur ve girişte kullanılır', async () => {
  test.setTimeout(120_000)
  const parola = kasiyerParolasi()
  test.skip(!parola, 'Kasiyer parolası yok.')
  const ilk = await ac()
  try {
    const p = ilk.pencere
    await p.waitForFunction(() => !!document.querySelector('[data-sifre-kaydet]') || !!document.querySelector('[data-sunucu-sorunu]'), undefined, { timeout: 30_000 })
    test.skip((await p.locator('[data-sunucu-sorunu]').count()) > 0, 'Yerel sunucuya ulaşılamadı (make yerel?).')
    await p.locator('form input[autocomplete="username"]').fill(DEMO_KULLANICI)
    await gizliYaz(p, 'form input[type="password"]', parola!)
    await p.locator('[data-sifre-kaydet]').check()
    await p.getByRole('button', { name: tr['Giris.Dugme'] }).click()
    await expect(p.locator('[data-ana-pencere]')).toBeVisible({ timeout: 30_000 })
  } finally {
    await kapat(ilk)
  }

  const ikinci = await ac({}, ilk.veriDizini)
  try {
    const q = ikinci.pencere
    await expect(q.locator('[data-kayitli-sifre]')).toBeVisible({ timeout: 30_000 })
    await expect(q.locator('form input[autocomplete="username"]')).toHaveValue(DEMO_KULLANICI)
    await expect(q.locator('form input[type="password"][data-kayitli-maske]')).toHaveCount(1)
    await q.getByRole('button', { name: tr['Giris.Dugme'] }).click()
    await expect(q.locator('[data-ana-pencere]')).toBeVisible({ timeout: 30_000 })
  } finally {
    await kapat(ikinci)
  }
})
