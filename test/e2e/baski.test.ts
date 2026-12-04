// Fiş ve A4 baskısının uçtan uca testleri (derlenmiş program, yerel ortamın demo firması). Gerçek yazıcı
// yoktur; cihazın Fiş / Rulo yazıcısı profili (yerel cihaz ayarı, Y4 — firma ayarı değildir) test içinde
// yazılır:
//   - profil yokken Yazdır fiş basmaz, kasiyere yazıcının bulunmadığını söyler; sepet değişmez,
//   - ağ yazıcısına bağlanılamazsa üç seçenekli soru (Yeniden dene / Sistem yazıcısıyla yazdır / Vazgeç) çıkar,
//   - sahte TCP yazıcısına ESC/POS fiş baytları gider,
//   - Günlük Kasa Raporu'nun A4 PDF'i kaydedilir: kaydetme penceresi ana süreçte taklit edilir, dosya PDF'tir.
import { expect, test, type Page } from '@playwright/test'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { createServer, type AddressInfo, type Server } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CIHAZ_ONEKI } from '../../src/govde/donanim/donanim'
import { FIS_PROFIL_ANAHTARI, FIS_VARSAYILANI, profilYaz } from '../../src/govde/yazdirma/profil'
import { ac, girisYap, kapat, tr, urunGerekli, urunOkut, type Acilis } from './yardimci'

test.describe.configure({ timeout: 150_000 })

/** Cihazın fiş yazıcısı profilini ağ yazıcısı olarak yazar (`cihaz.FisYaziciProfili`). */
async function agYazicisiTanimla(pencere: Page, port: number): Promise<void> {
  const json = profilYaz({ ...FIS_VARSAYILANI, dil: 'EscPosMetin', baglanti: 'Ag', adres: '127.0.0.1', port })
  await pencere.evaluate(([anahtar, deger]) => window.hizlipos.depo.ayarYaz(anahtar, deger), [CIHAZ_ONEKI + FIS_PROFIL_ANAHTARI, json] as const)
}

/** Dinlemeyen bir yerel port: sunucu açılıp kapatılır. */
async function kapaliPort(): Promise<number> {
  const s = createServer()
  await new Promise<void>((r) => s.listen(0, '127.0.0.1', r))
  const port = (s.address() as AddressInfo).port
  await new Promise<void>((r) => s.close(() => r()))
  return port
}

/** Gelen baytları biriktiren sahte ağ yazıcısı. */
async function sahteYazici(): Promise<{ sunucu: Server; port: number; baytlar: () => Buffer }> {
  const parcalar: Buffer[] = []
  const sunucu = createServer((soket) => soket.on('data', (p: Buffer) => parcalar.push(p)))
  await new Promise<void>((r) => sunucu.listen(0, '127.0.0.1', r))
  return { sunucu, port: (sunucu.address() as AddressInfo).port, baytlar: () => Buffer.concat(parcalar) }
}

async function sepetHazirla(acilis: Acilis): Promise<void> {
  const tasiyici = await girisYap(acilis)
  const urun = await urunGerekli(tasiyici)
  await urunOkut(acilis.pencere, urun)
}

test('yazıcı tanımlı değilken Yazdır fiş basmaz, kasiyere yazıcının bulunmadığını söyler', async () => {
  const acilis = await ac()
  const { pencere } = acilis
  try {
    await sepetHazirla(acilis)
    await pencere.locator('[data-eylem="yazdir"]').click()
    await expect(pencere.locator('[role="status"], [role="alert"]').filter({ hasText: tr['FisTasarim.YaziciYok']! })).toBeVisible({ timeout: 15_000 })
    // Soru sorulmaz (sistem yazdırmasına kendiliğinden geçilmez), sepet olduğu gibi kalır.
    await expect(pencere.getByRole('dialog', { name: tr['Yazici.Secim.BaslikRulo'] })).toHaveCount(0)
    await expect(pencere.locator('[data-sepet-satiri]')).toHaveCount(1)
  } finally {
    await kapat(acilis)
  }
})

test('ağ yazıcısına bağlanılamazsa üç seçenekli baskı sorusu çıkar; Vazgeç sepeti bozmaz', async () => {
  const acilis = await ac()
  const { pencere } = acilis
  try {
    await sepetHazirla(acilis)
    await agYazicisiTanimla(pencere, await kapaliPort())
    await pencere.locator('[data-eylem="yazdir"]').click()

    const soru = pencere.getByRole('dialog', { name: tr['Yazici.Secim.BaslikRulo'] })
    await expect(soru).toBeVisible({ timeout: 15_000 })
    for (const anahtar of ['Yazici.Secim.YenidenDene', 'Yazici.Secim.Sistem', 'Yazici.Secim.Vazgec']) {
      await expect(soru.getByRole('button', { name: tr[anahtar], exact: true })).toBeVisible()
    }
    // Yeniden dene aynı soruya döner (port hâlâ kapalı); Vazgeç baskıyı bırakır.
    await soru.getByRole('button', { name: tr['Yazici.Secim.YenidenDene'], exact: true }).click()
    await expect(soru).toBeVisible({ timeout: 15_000 })
    await soru.getByRole('button', { name: tr['Yazici.Secim.Vazgec'], exact: true }).click()
    await expect(soru).toHaveCount(0)
    const onEk = tr['Satis.FisHatasi']!.split('{0}')[0]!
    await expect(pencere.locator('[role="status"], [role="alert"]').filter({ hasText: onEk })).toBeVisible({ timeout: 10_000 })
    await expect(pencere.locator('[data-sepet-satiri]')).toHaveCount(1)
  } finally {
    await kapat(acilis)
  }
})

test('fiş ağ yazıcısına ESC/POS baytlarıyla gider', async () => {
  const acilis = await ac()
  const { pencere } = acilis
  const yazici = await sahteYazici()
  try {
    await sepetHazirla(acilis)
    await agYazicisiTanimla(pencere, yazici.port)
    await pencere.locator('[data-eylem="yazdir"]').click()
    await expect(pencere.locator('[role="status"]').filter({ hasText: tr['Satis.FisBasildi']! })).toBeVisible({ timeout: 20_000 })
    await expect.poll(() => yazici.baytlar().length, { timeout: 10_000 }).toBeGreaterThan(20)
    const b = yazici.baytlar()
    // ESC @ (yazıcıyı başlat) ile açılır, GS V (kâğıt kes) içerir.
    expect([b[0], b[1]]).toEqual([0x1b, 0x40])
    expect(b.includes(Buffer.from([0x1d, 0x56]))).toBe(true)
  } finally {
    await kapat(acilis)
    await new Promise<void>((r) => yazici.sunucu.close(() => r()))
  }
})

test('Günlük Kasa Raporu A4 PDF olarak kaydedilir', async () => {
  const acilis = await ac()
  const { pencere, uygulama } = acilis
  try {
    await girisYap(acilis)
    // Kaydetme penceresi ana süreçte taklit edilir: seçilen yer geçici dizindeki dosyadır.
    const yol = join(mkdtempSync(join(tmpdir(), 'hizlipos-pdf-')), 'rapor.pdf')
    await uygulama.evaluate(({ dialog }, hedef) => {
      dialog.showSaveDialog = (async () => ({ canceled: false, filePath: hedef })) as typeof dialog.showSaveDialog
    }, yol)

    await pencere.getByRole('button', { name: tr['Bant.Menu'] }).first().click()
    await pencere.locator('[data-cekmece-grup="islemler"]').click()
    await pencere.locator('[data-cekmece-oge="gunlukKasaRaporu"]').click()
    const rapor = pencere.getByRole('dialog', { name: tr['Rapor.GunlukKasa'] })
    await expect(rapor).toBeVisible({ timeout: 15_000 })
    await rapor.locator('[data-pdf-kaydet]').click()
    const onEk = tr['GunlukKasa.PdfYazildi']!.split('{0}')[0]!
    await expect(rapor.locator('[data-bant-onem]').filter({ hasText: onEk })).toBeVisible({ timeout: 30_000 })

    expect(existsSync(yol)).toBe(true)
    const pdf = readFileSync(yol)
    expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-')
    expect(pdf.length).toBeGreaterThan(1000)
  } finally {
    await kapat(acilis)
  }
})
