// @vitest-environment happy-dom
// Tarih aralığı kutusu — Hızlı Satış `TarihAraligiTesti` bileşen örnekleri (iki dokunuş + Onayla, İptal,
// Ay Seç, elle giriş, tarih alanı, × temizleme). Bugün 29.11.2026 sabitlenir.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { TarihAraligiKutusu, type TarihAraligi, type TarihAlani } from './TarihAraligiKutusu'
import { ciz, tikla, tus, yaz, type Cizim } from './test-araclari'

let cizim: Cizim | null = null
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 29, 12, 0))
})
afterEach(() => {
  cizim?.kaldir()
  cizim = null
  vi.useRealTimers()
})

interface Kayit {
  degisti: TarihAraligi[]
  alanlar: string[]
}

function Sarmal({
  ilk = { baslangic: null, bitis: null },
  kayit,
  ...ek
}: {
  ilk?: TarihAraligi
  kayit: Kayit
  maxGun?: number
  maxTarih?: string
  tarihAlanlari?: TarihAlani[]
}) {
  const [deger, setDeger] = useState(ilk)
  return (
    <TarihAraligiKutusu
      deger={deger}
      degisti={a => {
        kayit.degisti.push(a)
        setDeger(a)
      }}
      alanDegisti={a => kayit.alanlar.push(a)}
      {...ek}
    />
  )
}

const kutuMetni = () => document.querySelector('[data-kutu-metni]')?.textContent ?? ''
const panel = () => document.querySelector('[data-tarih-araligi-paneli]')
const ac = () => tikla(document.querySelector('[data-tarih-araligi-ac]'))
const gun = (g: string, taraf: 'sol' | 'sag' = 'sol') => document.querySelector<HTMLButtonElement>(`[data-ay-paneli="${taraf}"] [data-gun="${g}"]`)
const basliklar = () => Array.from(document.querySelectorAll('[data-ay-basligi]')).map(e => e.textContent)
const onayla = () => document.querySelector<HTMLButtonElement>('[data-tarih-onayla]')!
const girdi = (k: 'bas' | 'bit') => document.querySelector<HTMLInputElement>(`[data-tarih-girisi="${k}"]`)!
const durum = () => document.querySelector('[data-durum-metni]')?.textContent ?? ''
const yeni = (): Kayit => ({ degisti: [], alanlar: [] })

// Her dokunuş iki ayın 84 gün hücresini satır içi stilleriyle yeniden çizer; happy-dom'da bu tek başına
// 2–4 sn sürer, tam koşuda yük altında 5 sn varsayılanını aşar. Süre yalnız bu dosyada genişletilir.
describe('TarihAraligiKutusu', { timeout: 30_000 }, () => {
  it('iki dokunuş ve Onayla; seçim Onayla’ya kadar geçicidir, İptal değiştirmez', async () => {
    const k = yeni()
    cizim = await ciz(<Sarmal kayit={k} />)
    expect(kutuMetni()).toBe('Tarih aralığı seçiniz')

    await ac()
    expect(panel()).not.toBeNull()
    expect(basliklar()).toEqual(['Kas 2026', 'Ara 2026'])
    expect(document.querySelector('[data-kart="aralik"]')?.getAttribute('data-etkin')).toBe('true')
    expect(document.querySelector('[data-kart^="alan:"]')).toBeNull()
    expect(onayla().disabled).toBe(true)
    expect(durum()).toBe('')

    await tikla(gun('2026-11-10'))
    expect([girdi('bas').value, girdi('bit').value]).toEqual(['10.11.2026', ''])
    expect(onayla().disabled).toBe(true)
    expect(durum()).toContain('bitiş')
    await tikla(document.querySelector('[data-tarih-iptal]'))
    expect(panel()).toBeNull()
    expect(kutuMetni()).toBe('Tarih aralığı seçiniz')
    expect(k.degisti).toHaveLength(0)

    await ac()
    await tikla(gun('2026-11-10'))
    await tikla(gun('2026-12-05', 'sag'))
    expect(onayla().disabled).toBe(false)
    await tikla(onayla())
    expect(panel()).toBeNull()
    expect(k.degisti).toEqual([{ baslangic: '2026-11-10', bitis: '2026-12-05' }])
    expect(kutuMetni()).toBe('10.11.2026 – 05.12.2026')

    // Değerle açılış: sol başlangıcın, sağ bitişin ayı; tamken dokunuş yeni başlangıçtır; Esc değiştirmez.
    await ac()
    expect(basliklar()).toEqual(['Kas 2026', 'Ara 2026'])
    await tikla(gun('2026-11-20'))
    expect([girdi('bas').value, girdi('bit').value]).toEqual(['20.11.2026', ''])
    await tikla(gun('2026-11-02'))
    expect(girdi('bas').value).toBe('02.11.2026')
    await tus(panel(), 'Escape')
    expect(panel()).toBeNull()
    expect(kutuMetni()).toBe('10.11.2026 – 05.12.2026')
    expect(k.degisti).toHaveLength(1)
  })

  it('her ay kendi gezintisiyle kayar; ızgara 42 gün, Pazartesi başlar', async () => {
    cizim = await ciz(<Sarmal kayit={yeni()} ilk={{ baslangic: '2026-09-30', bitis: '2026-10-29' }} />)
    await ac()
    expect(basliklar()).toEqual(['Eyl 2026', 'Eki 2026'])
    const sol = document.querySelector('[data-ay-paneli="sol"]')!
    const sag = document.querySelector('[data-ay-paneli="sag"]')!
    await tikla(sol.querySelector('[aria-label="Önceki yıl"]'))
    expect(basliklar()).toEqual(['Eyl 2025', 'Eki 2026'])
    await tikla(sol.querySelector('[aria-label="Sonraki yıl"]'))
    await tikla(sag.querySelector('[aria-label="Sonraki ay"]'))
    expect(basliklar()).toEqual(['Eyl 2026', 'Kas 2026'])
    const gunler = sol.querySelectorAll<HTMLButtonElement>('[data-gun]')
    expect(gunler).toHaveLength(42)
    expect(gunler[0]!.getAttribute('data-gun')).toBe('2026-08-31')
    expect(Array.from(gunler).every(b => !b.disabled)).toBe(true)
  })

  it('en çok gün ve en geç tarih günleri pasifleştirir; aşan elle aralık Onayla’yı kapatır', async () => {
    cizim = await ciz(<Sarmal kayit={yeni()} maxGun={31} maxTarih="2026-11-29" ilk={{ baslangic: '2026-09-09', bitis: '2026-09-09' }} />)
    await ac()
    await tikla(gun('2026-09-09'))
    expect(gun('2026-10-09', 'sag')!.disabled).toBe(false)
    expect(gun('2026-10-10', 'sag')!.disabled).toBe(true)
    expect(gun('2026-09-01')!.disabled).toBe(false)
    await tikla(document.querySelector('[data-ay-paneli="sag"] [aria-label="Sonraki ay"]'))
    expect(gun('2026-11-30', 'sag')!.disabled).toBe(true)
    await yaz(girdi('bit'), '10.10.2026')
    expect(onayla().disabled).toBe(true)
    expect(durum()).toContain('31')
  })

  it('elle yazılan tarih seçimi ve takvimi taşır; geçersiz metin Onayla’yı kapatır, Enter onaylar', async () => {
    const k = yeni()
    cizim = await ciz(<Sarmal kayit={k} />)
    await ac()
    await yaz(girdi('bas'), '03.03.2026')
    expect(basliklar()[0]).toBe('Mar 2026')
    await yaz(girdi('bit'), '20.05.2026')
    expect(basliklar()[1]).toBe('May 2026')
    expect(onayla().disabled).toBe(false)

    await yaz(girdi('bit'), '31.02.2026')
    expect(onayla().disabled).toBe(true)
    expect(durum()).toBe('Tarihi gg.aa.yyyy biçiminde yazın.')
    expect(girdi('bit').getAttribute('data-gecersiz')).toBe('true')
    expect(girdi('bas').getAttribute('data-gecersiz')).toBeNull()
    await tus(girdi('bit'), 'Enter')
    expect(panel()).not.toBeNull()

    await yaz(girdi('bit'), '20.05.2026')
    await tus(girdi('bit'), 'Enter')
    expect(panel()).toBeNull()
    expect(k.degisti).toEqual([{ baslangic: '2026-03-03', bitis: '2026-05-20' }])
  })

  it('Ay Seç ayın tamamını seçer, en geç tarihe kırpar, takvimleri o aya taşır', async () => {
    const k = yeni()
    cizim = await ciz(<Sarmal kayit={k} maxTarih="2026-11-29" />)
    await ac()
    await tikla(document.querySelector('[data-kart="ay"]'))
    expect((document.querySelector('[data-takvimler]') as HTMLElement).style.display).toBe('none')
    expect(document.querySelector('[data-yil-basligi]')?.textContent).toBe('2026')
    const aylar = () => Array.from(document.querySelectorAll<HTMLButtonElement>('[data-ay]'))
    expect(aylar().map(b => b.textContent)).toEqual(['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'])
    expect(aylar()[11]!.disabled).toBe(true)
    expect(aylar()[10]!.disabled).toBe(false)

    await tikla(aylar()[10]!)
    expect(aylar()[10]!.getAttribute('data-secili')).toBe('true')
    expect(basliklar()).toEqual(['Kas 2026', 'Ara 2026'])

    await tikla(document.querySelector('[data-ay-kabi] [aria-label="Önceki yıl"]'))
    expect(document.querySelector('[data-yil-basligi]')?.textContent).toBe('2025')
    expect(aylar()[11]!.disabled).toBe(false)
    await tikla(aylar()[8]!)
    expect(basliklar()).toEqual(['Eyl 2025', 'Eki 2025'])
    await tikla(onayla())
    expect(kutuMetni()).toBe('01.09.2025 – 30.09.2025')
    expect(k.degisti).toEqual([{ baslangic: '2025-09-01', bitis: '2025-09-30' }])
  })

  it('tarih alanı iki ya da çok alanda görünür ve Onayla’da uygulanır; İptal alanı değiştirmez', async () => {
    const k = yeni()
    const alanlar = [
      { deger: 'belge', ad: 'Belge tarihi', aciklama: 'Evrakın tarihi' },
      { deger: 'olusturma', ad: 'Oluşturma zamanı' },
    ]
    cizim = await ciz(<Sarmal kayit={k} tarihAlanlari={alanlar} ilk={{ baslangic: '2026-11-01', bitis: '2026-11-29' }} />)
    await ac()
    expect(document.querySelectorAll('[data-kart^="alan:"]')).toHaveLength(2)
    expect(document.querySelector('[data-kart="alan:belge"]')?.getAttribute('data-etkin')).toBe('true')
    await tikla(document.querySelector('[data-kart="alan:olusturma"]'))
    await tikla(document.querySelector('[data-tarih-iptal]'))
    expect(k.alanlar).toEqual([])

    await ac()
    expect(document.querySelector('[data-kart="alan:belge"]')?.getAttribute('data-etkin')).toBe('true')
    await tikla(document.querySelector('[data-kart="alan:olusturma"]'))
    await tikla(onayla())
    expect(k.alanlar).toEqual(['olusturma'])
    expect(k.degisti).toHaveLength(1)

    // Alan aynı kalınca alanDegisti çalışmaz.
    await ac()
    expect(document.querySelector('[data-kart="alan:olusturma"]')?.getAttribute('data-etkin')).toBe('true')
    await tikla(onayla())
    expect(k.alanlar).toEqual(['olusturma'])
  })

  it('× aralığı temizler ve boş değer bildirir', async () => {
    const k = yeni()
    cizim = await ciz(<Sarmal kayit={k} ilk={{ baslangic: '2026-11-01', bitis: '2026-11-29' }} />)
    expect(kutuMetni()).toBe('01.11.2026 – 29.11.2026')
    await tikla(document.querySelector('[data-tarih-araligi-temizle]'))
    expect(k.degisti).toEqual([{ baslangic: null, bitis: null }])
    expect(kutuMetni()).toBe('Tarih aralığı seçiniz')
    expect(document.querySelector('[data-tarih-araligi-temizle]')).toBeNull()
  })
})
