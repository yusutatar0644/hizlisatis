// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bekle, ciz, dugmeBul, metinBul, tikla, yaz, type Cizim } from '@/kabuk/arka-ofis/ortak/test-araclari'
import { VARSAYILAN_EKSPRES } from '@/govde/satis/barkod-cozumleyici'

const m = vi.hoisted(() => ({
  karakterYukle: vi.fn(),
  karakterKaydet: vi.fn(),
  teraziYukle: vi.fn(),
  teraziKaydet: vi.fn(),
  gorunumAyarla: vi.fn(),
  paletAyarla: vi.fn(),
}))

vi.mock('@/tel/api/ayar/barkod', () => ({
  barkodQk: { kok: ['ayar', 'barkod'], karakterler: () => ['ayar', 'barkod', 'karakterler'], terazi: () => ['ayar', 'barkod', 'terazi'] },
  barkodKarakterleriYukle: m.karakterYukle,
  barkodKarakterleriKaydet: m.karakterKaydet,
  teraziYukle: m.teraziYukle,
  teraziKaydet: m.teraziKaydet,
}))
vi.mock('@/bilesen', async (orijinal) => ({ ...(await orijinal<typeof import('@/bilesen')>()), gorunumAyarla: m.gorunumAyarla, paletAyarla: m.paletAyarla }))

import YerelAyarlarPenceresi from './YerelAyarlarPenceresi'
import BarkodKarakterleriPenceresi from './BarkodKarakterleriPenceresi'
import TeraziBarkoduPenceresi from './TeraziBarkoduPenceresi'

const depo = { ayarOku: vi.fn(), ayarYaz: vi.fn() }
let cizim: Cizim | null = null

beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset()
  depo.ayarOku.mockReset()
  depo.ayarYaz.mockReset()
  depo.ayarYaz.mockResolvedValue(undefined)
  ;(window as unknown as { hizlipos: unknown }).hizlipos = { depo }
})
afterEach(() => {
  cizim?.kaldir()
  cizim = null
})

describe('Yerel Ayarlar', () => {
  it('depodan okur; yalnız görünüm, palet ve tedarikçi satırları vardır (kapsam dışı alanlar çizilmez)', async () => {
    depo.ayarOku.mockImplementation(async (a: string) => ({ Gorunum: 'karanlik', Palet: '', TedarikcileriGoster: 'True' })[a] ?? null)
    cizim = await ciz(<YerelAyarlarPenceresi kapat={() => {}} secenek={undefined} />)
    expect(document.querySelectorAll('[data-ozellik]').length).toBe(3)
    expect(metinBul('Tedarikçileri göster')).not.toBeNull()
    expect(metinBul('Fiş yazıcısı')).toBeNull()
    expect(metinBul('Çalışma modu')).toBeNull()
  })

  it('Kaydet üç anahtarı HS biçiminde yazar, görünümü uygular ve kapanır', async () => {
    depo.ayarOku.mockResolvedValue(null)
    const kapat = vi.fn()
    cizim = await ciz(<YerelAyarlarPenceresi kapat={kapat} secenek={undefined} />)
    await tikla(document.querySelector('[data-ozellik="TedarikcileriGoster"] input[type="checkbox"]'))
    await tikla(dugmeBul('Kaydet'))
    await cizim.bosalt()
    const yazilan = Object.fromEntries(depo.ayarYaz.mock.calls.map((c) => [c[0], c[1]]))
    // Boş depoda görünüm gündüzdür (seçim yoksa program açık renkte açılır).
    expect(yazilan).toEqual({ Gorunum: 'aydinlik', Palet: '', TedarikcileriGoster: 'True' })
    expect(m.gorunumAyarla).toHaveBeenCalledWith('gunduz')
    expect(m.paletAyarla).toHaveBeenCalledTimes(1)
    expect(kapat).toHaveBeenCalled()
  })
})

describe('Barkod karakterleri', () => {
  beforeEach(() => {
    m.karakterYukle.mockResolvedValue({ ...VARSAYILAN_EKSPRES })
    m.karakterKaydet.mockResolvedValue(undefined)
  })

  it('on iki satırı HS sırasıyla çizer (karakter + aktif)', async () => {
    cizim = await ciz(<BarkodKarakterleriPenceresi kapat={() => {}} secenek={undefined} />)
    const anahtarlar = Array.from(document.querySelectorAll('[data-ozellik]')).map((e) => e.getAttribute('data-ozellik'))
    expect(anahtarlar).toEqual(['carpim', 'carpimAktif', 'musteriCagir', 'musteriCagirAktif', 'urunKoduCagir', 'urunKoduCagirAktif', 'fisCagir', 'fisCagirAktif', 'askiyaAl', 'askiyaAlAktif', 'askidanCagir', 'askidanCagirAktif'])
  })

  it('değişen karakteri kaydeder ve kapanır', async () => {
    const kapat = vi.fn()
    cizim = await ciz(<BarkodKarakterleriPenceresi kapat={kapat} secenek={undefined} />)
    await yaz(document.querySelector('input[aria-label="Çarpım ayıracı"]'), 'x')
    await tikla(dugmeBul('Kaydet'))
    await cizim.bosalt()
    expect(m.karakterKaydet).toHaveBeenCalledTimes(1)
    expect(m.karakterKaydet.mock.calls[0][0].carpim).toEqual({ karakter: 'x', aktif: true })
    expect(kapat).toHaveBeenCalled()
  })

  it('kayıt hatası bantta görünür ve pencere açık kalır', async () => {
    m.karakterKaydet.mockRejectedValue(new Error('Aynı karakter iki işe verilemez.'))
    const kapat = vi.fn()
    cizim = await ciz(<BarkodKarakterleriPenceresi kapat={kapat} secenek={undefined} />)
    await tikla(dugmeBul('Kaydet'))
    await cizim.bosalt()
    expect(document.querySelector('[role="alert"], [role="status"]')?.textContent).toContain('Aynı karakter')
    expect(kapat).not.toHaveBeenCalled()
  })
})

describe('Terazi barkodu', () => {
  beforeEach(() => {
    m.teraziYukle.mockResolvedValue([{ bayrak: '28', barkodHane: 5, tamHane: 2, ondalikHane: 3 }])
    m.teraziKaydet.mockResolvedValue(undefined)
    depo.ayarOku.mockImplementation(async (a: string) => ({ BarkodKodArama: 'False', TeraziBayrakBarkod: 'True' })[a] ?? null)
  })

  it('satırı ve örneği çizer; yerel iki ayar depodan gelir', async () => {
    cizim = await ciz(<TeraziBarkoduPenceresi kapat={() => {}} secenek={undefined} />)
    await bekle(() => document.body.textContent?.includes('28UUUUUKKgggC') ?? false)
    const kutular = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'))
    expect(kutular.map((k) => k.checked)).toEqual([false, true])
  })

  it('Ekle yeni satır ekler, Kaydet yerel ayarları ve satırları yazar', async () => {
    cizim = await ciz(<TeraziBarkoduPenceresi kapat={() => {}} secenek={undefined} />)
    await tikla(dugmeBul('Ekle'))
    expect(document.querySelectorAll('input[aria-label="Bayrak"]').length).toBe(2)
    await tikla(dugmeBul('Kaydet'))
    await cizim.bosalt()
    expect(m.teraziKaydet).toHaveBeenCalledTimes(1)
    expect(m.teraziKaydet.mock.calls[0][0]).toHaveLength(2)
    const yazilan = Object.fromEntries(depo.ayarYaz.mock.calls.map((c) => [c[0], c[1]]))
    expect(yazilan).toEqual({ BarkodKodArama: 'False', TeraziBayrakBarkod: 'True' })
  })

  it('Sil seçili satırı kaldırır', async () => {
    cizim = await ciz(<TeraziBarkoduPenceresi kapat={() => {}} secenek={undefined} />)
    await tikla(document.querySelector('input[aria-label="Bayrak"]')?.closest('div[style*="grid"]') ?? null)
    await tikla(dugmeBul('Sil'))
    expect(document.querySelectorAll('input[aria-label="Bayrak"]').length).toBe(0)
  })
})
