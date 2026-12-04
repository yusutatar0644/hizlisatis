import { expect, test } from '@playwright/test'
import Database from 'better-sqlite3'
import { join } from 'node:path'
import { ac } from './yardimci'

test('program açılır, köprü dar yüzeyi verir, Node erişimi yoktur', async () => {
  const { uygulama, pencere } = await ac()
  try {
    expect(await pencere.title()).toBe('HizliPOS')
    const kopru = await pencere.evaluate(() => Object.keys(window.hizlipos).sort())
    expect(kopru).toEqual(['depo', 'dosya', 'gunluk', 'hata', 'musteriVeriDinle', 'olayDinle', 'oturum', 'pencere', 'rpc', 'seri', 'sistem', 'yazici'])
    expect(await pencere.evaluate(() => typeof (globalThis as Record<string, unknown>).require)).toBe('undefined')
    expect(await pencere.evaluate(() => typeof (globalThis as Record<string, unknown>).process)).toBe('undefined')
    const depo = await pencere.evaluate(() => window.hizlipos.depo.durum())
    expect(depo.saglam).toBe(true)
  } finally {
    await uygulama.close()
  }
})

test('kayıtlı firma adresi dışındaki istek reddedilir ve günlüğe yazılır', async () => {
  const { uygulama, pencere, veriDizini } = await ac()
  try {
    const sonuc = await pencere.evaluate(async () => {
      try {
        await fetch('https://ornek.invalid/x')
        return 'gitti'
      } catch {
        return 'reddedildi'
      }
    })
    expect(sonuc).toBe('reddedildi')
    // Ekranın CSP'si isteği ağa çıkmadan durdurur; ağ katmanındaki denetim
    // oturumun kendi isteğiyle sınanır.
    const ag = await uygulama.evaluate(async ({ net }) => {
      try {
        await net.fetch('https://ornek.invalid/x')
        return 'gitti'
      } catch {
        return 'reddedildi'
      }
    })
    expect(ag).toBe('reddedildi')
    // Ana süreçteki günlük kaydını doğrula.
    await uygulama.close()
    const db = new Database(join(veriDizini, 'hizlipos.db'), { readonly: true })
    const kayit = (db.prepare("SELECT metin FROM gunluk WHERE konu = 'adres-denetimi'").all() as Array<{ metin: string }>).map((x) => x.metin)
    db.close()
    expect(kayit.some((m) => m.includes('ornek.invalid'))).toBe(true)
  } finally {
    await uygulama.close()
  }
})

test('korunan yerel anahtarlar ekrandan yazılamaz', async () => {
  const { uygulama, pencere } = await ac()
  try {
    const hata = await pencere.evaluate(async () => {
      try {
        await window.hizlipos.depo.ayarYaz('firma.adres', 'https://baska.ornek.com')
        return ''
      } catch (e) {
        return String(e)
      }
    })
    expect(hata).toContain('korunuyor')
  } finally {
    await uygulama.close()
  }
})
