import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mesajDeposu, tostDeposu } from '@/bilesen/bildirim-deposu'
import {
  acikPencereKimligi,
  calistiriciSifirla,
  kapanisBekcisiBagla,
  komutCalistir,
  komutEtkinMi,
  komutGorunurMu,
  ortamAyarla,
  pencereKapat,
  satisKomutlariniBagla,
  sonlandirmaDurumuAyarla,
  tusIsle,
  type KomutOrtami,
  type TusOlayi,
} from './komut-calistirici'
import type { GorunurlukDurumu } from './komutlar'

let gorunurluk: GorunurlukDurumu
let o: KomutOrtami & { [k: string]: ReturnType<typeof vi.fn> | (() => GorunurlukDurumu) }

function tus(key: string, ek: Partial<TusOlayi> = {}): TusOlayi & { onlendi: boolean } {
  const olay = {
    key,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    onlendi: false,
    preventDefault() {
      olay.onlendi = true
    },
    ...ek,
  }
  return olay
}

/** Bekleyen mikro görevleri boşaltır. */
const bosalt = () => new Promise((r) => setTimeout(r, 0))

beforeEach(() => {
  calistiriciSifirla()
  gorunurluk = { rol: 3, dovizAcik: false, promosyonAcik: false }
  o = {
    gorunurluk: () => gorunurluk,
    gorunumDegistir: vi.fn(),
    musteriEkraniAc: vi.fn(),
    cikis: vi.fn(),
    programiKapat: vi.fn(),
  }
  ortamAyarla(o)
})

afterEach(() => {
  calistiriciSifirla()
  for (const m of mesajDeposu.oku()) m.bitir('hayir')
  for (const t of tostDeposu.oku()) tostDeposu.kapat(t.kimlik)
})

describe('komut çalıştırıcı', () => {
  it('Ctrl+D görünümü değiştirir; olay tüketilir', async () => {
    const e = tus('d', { ctrlKey: true })
    expect(tusIsle(e)).toBe(true)
    expect(e.onlendi).toBe(true)
    await bosalt()
    expect(o.gorunumDegistir).toHaveBeenCalledTimes(1)
  })

  it('komuta ait olmayan tuşa dokunulmaz', () => {
    const e = tus('a')
    expect(tusIsle(e)).toBe(false)
    expect(e.onlendi).toBe(false)
    expect(tusIsle(tus('Control', { ctrlKey: true }))).toBe(false)
  })

  it('görünmeyen komut kısayolla da çalışmaz (G67)', async () => {
    // Kupon (F10) promosyon modülüne bağlıdır; modül kapalıyken tuş tüketilmez.
    const calistir = vi.fn()
    satisKomutlariniBagla({ 'satis.kupon': { calistir } })
    const e = tus('F10')
    expect(tusIsle(e)).toBe(false)
    expect(e.onlendi).toBe(false)
    expect(await komutCalistir('satis.kupon')).toBe(false)
    gorunurluk = { ...gorunurluk, promosyonAcik: true }
    expect(tusIsle(tus('F10'))).toBe(true)
    await bosalt()
    expect(calistir).toHaveBeenCalledTimes(1)
  })

  it('oturum yokken sunucu isteyen komut görünmez; rol kapısı uygulanır', () => {
    expect(komutGorunurMu('ayar.sayaclar')).toBe(false) // sistem yöneticisi
    expect(komutGorunurMu('ayar.hizliTus')).toBe(false) // yönetici
    gorunurluk = { ...gorunurluk, rol: 2 }
    expect(komutGorunurMu('ayar.hizliTus')).toBe(true)
    expect(komutGorunurMu('ayar.sayaclar')).toBe(false)
    gorunurluk = { ...gorunurluk, rol: null }
    expect(komutGorunurMu('islem.urunler')).toBe(false)
  })

  it('satış komutu bağlıysa ve etkinse çalışır; bağ çözülünce kapanır', async () => {
    const calistir = vi.fn()
    let etkin = false
    const coz = satisKomutlariniBagla({ 'satis.nakit': { calistir, etkin: () => etkin } })
    expect(komutEtkinMi('satis.nakit')).toBe(false)
    expect(tusIsle(tus('F5'))).toBe(true) // tuş komutundur, tüketilir
    await bosalt()
    expect(calistir).not.toHaveBeenCalled()
    etkin = true
    expect(await komutCalistir('satis.nakit')).toBe(true)
    expect(calistir).toHaveBeenCalledTimes(1)
    coz()
    expect(komutEtkinMi('satis.nakit')).toBe(false)
  })

  it('satış komutu olmayan kimlik bağlanamaz', () => {
    expect(() => satisKomutlariniBagla({ 'gorunum.koyu': { calistir: () => {} } })).toThrow()
  })

  it('sonlandırma sürerken yalnız satış ve açık kalan üç komut çalışır', async () => {
    const calistir = vi.fn()
    satisKomutlariniBagla({ 'satis.yazdir': { calistir } })
    sonlandirmaDurumuAyarla(true)
    expect(komutEtkinMi('satis.yazdir')).toBe(true)
    expect(komutEtkinMi('gorunum.koyu')).toBe(true)
    expect(komutEtkinMi('gorunum.musteriEkrani')).toBe(true)
    expect(komutEtkinMi('hesap.hakkinda')).toBe(true)
    expect(komutEtkinMi('cikis')).toBe(false)
    expect(komutEtkinMi('hesap.profil')).toBe(false)
    expect(komutEtkinMi('ayar.yerel')).toBe(false)
    expect(await komutCalistir('cikis')).toBe(false)
    expect(o.cikis).not.toHaveBeenCalled()
    sonlandirmaDurumuAyarla(false)
    expect(komutEtkinMi('cikis')).toBe(true)
  })

  it('pencere komutu kayıttaki pencereyi açar; aynı anda tek pencere', async () => {
    expect(await komutCalistir('hesap.hakkinda')).toBe(true)
    expect(acikPencereKimligi()).toBe('hesap.hakkinda')
    expect(komutEtkinMi('ayar.yerel')).toBe(false)
    expect(await komutCalistir('ayar.yerel')).toBe(false)
    expect(acikPencereKimligi()).toBe('hesap.hakkinda')
    pencereKapat()
    expect(acikPencereKimligi()).toBeNull()
    expect(komutEtkinMi('ayar.yerel')).toBe(true)
  })

  it('müşteri ekranı ortamdan açılır', async () => {
    expect(await komutCalistir('gorunum.musteriEkrani')).toBe(true)
    expect(o.musteriEkraniAc).toHaveBeenCalledTimes(1)
  })

  it('çıkış kapanış bekçisinden geçer: dolu sepette uyarır, boşta çıkar', async () => {
    const gec = vi.fn()
    kapanisBekcisiBagla(() => ({ sonlandirilan: null, dolu: ['Sepet 1'], doluSepeteGec: gec }))
    const is = komutCalistir('cikis')
    await bosalt()
    const m = mesajDeposu.oku()
    expect(m).toHaveLength(1)
    expect(m[0]!.mesaj).toContain('Sepet 1')
    m[0]!.bitir('tamam')
    await is
    expect(gec).toHaveBeenCalled()
    expect(o.cikis).not.toHaveBeenCalled()

    kapanisBekcisiBagla(() => ({ sonlandirilan: null, dolu: [] }))
    await komutCalistir('cikis')
    expect(o.cikis).toHaveBeenCalledTimes(1)
  })

  it('satış sonlandırılırken çıkış reddedilir ve tostla söylenir', async () => {
    kapanisBekcisiBagla(() => ({ sonlandirilan: 'Sepet 2', dolu: [] }))
    await komutCalistir('cikis')
    expect(o.cikis).not.toHaveBeenCalled()
    expect(tostDeposu.oku().some((t) => t.mesaj.includes('Sepet 2'))).toBe(true)
  })

  it('programı kapatma önce sorar', async () => {
    const is = komutCalistir('programiKapat')
    await bosalt()
    mesajDeposu.oku()[0]!.bitir('hayir')
    await is
    expect(o.programiKapat).not.toHaveBeenCalled()
    const is2 = komutCalistir('programiKapat')
    await bosalt()
    mesajDeposu.oku()[0]!.bitir('evet')
    await is2
    expect(o.programiKapat).toHaveBeenCalledTimes(1)
  })

  it('dolu kutudaki düz Delete kutunundur; boş kutuda satır silme komutudur', async () => {
    const calistir = vi.fn()
    satisKomutlariniBagla({ 'satis.satirSil': { calistir } })
    const dolu = tus('Delete', { target: { tagName: 'INPUT', value: '869' } as unknown as EventTarget })
    expect(tusIsle(dolu)).toBe(false)
    expect(dolu.onlendi).toBe(false)
    const bos = tus('Delete', { target: { tagName: 'INPUT', value: '' } as unknown as EventTarget })
    expect(tusIsle(bos)).toBe(true)
    await bosalt()
    expect(calistir).toHaveBeenCalledTimes(1)
  })

  it('basılı tutulan tuş komutu yinelemez', async () => {
    tusIsle(tus('d', { ctrlKey: true, repeat: true }))
    await bosalt()
    expect(o.gorunumDegistir).not.toHaveBeenCalled()
  })
})
