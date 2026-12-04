// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bekle, ciz, dugmeBul, metinBul, tikla, yaz, type Cizim } from '@/kabuk/arka-ofis/ortak/test-araclari'

const m = vi.hoisted(() => ({
  birimler: vi.fn(),
  satirlar: vi.fn(),
  secimKaydet: vi.fn(),
  kurlar: vi.fn(),
  kurKaydet: vi.fn(),
  kurSil: vi.fn(),
  tcmb: vi.fn(),
  sor: vi.fn(),
  tost: vi.fn(),
}))

vi.mock('@/tel/api/ayar/doviz', () => ({
  dovizQk: { kok: ['ayar', 'doviz'], birimler: () => ['ayar', 'doviz', 'birimler'], kurlar: () => ['ayar', 'doviz', 'kurlar'] },
  dovizBirimleriniOku: m.birimler,
  dovizSatirlariListele: m.satirlar,
  dovizSecimleriniKaydet: m.secimKaydet,
  kurlariOku: m.kurlar,
  kurKaydet: m.kurKaydet,
  kurSil: m.kurSil,
  tcmbKurlariniCek: m.tcmb,
}))
vi.mock('@/bilesen', async (orijinal) => ({ ...(await orijinal<typeof import('@/bilesen')>()), sor: m.sor, tostGoster: m.tost }))

import DovizBirimleriPenceresi from './DovizBirimleriPenceresi'
import DovizKurlariPenceresi from './DovizKurlariPenceresi'

const katalog = [
  { kod: 1, kodAdi: 'TL', ad: 'Türk Lirası', simge: '₺', secili: true },
  { kod: 2, kodAdi: 'USD', ad: 'ABD Doları', simge: '$', secili: true },
  { kod: 3, kodAdi: 'EUR', ad: 'Euro', simge: '€', secili: false },
]

let cizim: Cizim | null = null
beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset()
  m.satirlar.mockResolvedValue(katalog.map((c) => ({ ...c, ilkSecili: c.secili })))
  m.birimler.mockResolvedValue(katalog)
  m.secimKaydet.mockResolvedValue(undefined)
  m.kurlar.mockResolvedValue([{ uid: 'kur-usd', kod: 2, alis: '40', satis: '41' }])
  m.kurKaydet.mockResolvedValue('yeni-uid')
  m.kurSil.mockResolvedValue(undefined)
  m.sor.mockResolvedValue(true)
})
afterEach(() => {
  cizim?.kaldir()
  cizim = null
})

describe('Döviz birimleri', () => {
  it('TL kilitli ve Varsayılan rozetlidir; satıra dokunmak seçimi çevirir', async () => {
    cizim = await ciz(<DovizBirimleriPenceresi kapat={() => {}} secenek={undefined} />)
    expect(metinBul('Varsayılan')).not.toBeNull()
    const kutular = () => Array.from(document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'))
    expect(kutular().map((k) => [k.checked, k.disabled])).toEqual([[true, true], [true, false], [false, false]])
    await tikla(metinBul('Euro'))
    expect(kutular().map((k) => k.checked)).toEqual([true, true, true])
    await tikla(metinBul('Türk Lirası'))
    expect(kutular()[0].checked).toBe(true)
  })

  it('Kaydet bütün satırların seçimini yazar, tost gösterir ve kapanır', async () => {
    const kapat = vi.fn()
    cizim = await ciz(<DovizBirimleriPenceresi kapat={kapat} secenek={undefined} />)
    await tikla(metinBul('Euro'))
    await tikla(dugmeBul('Kaydet'))
    await cizim.bosalt()
    expect(m.secimKaydet).toHaveBeenCalledTimes(1)
    expect(m.secimKaydet.mock.calls[0][0].map((s: { kod: number; secili: boolean }) => [s.kod, s.secili])).toEqual([[1, true], [2, true], [3, true]])
    expect(m.tost).toHaveBeenCalled()
    expect(kapat).toHaveBeenCalled()
  })

  it('yükleme hatasında Kaydet kapalıdır (boş liste seçimleri silmesin)', async () => {
    m.satirlar.mockRejectedValue(new Error('sunucu yok'))
    cizim = await ciz(<DovizBirimleriPenceresi kapat={() => {}} secenek={undefined} />)
    expect(dugmeBul('Kaydet')?.disabled).toBe(true)
  })
})

describe('Döviz kurları', () => {
  it('TL taban satırı kapalı; kayıtlı olmayan döviz 1/1 gelir; yalnız kayıtlı kurda çöp kutusu vardır', async () => {
    m.birimler.mockResolvedValue([...katalog.slice(0, 2), { ...katalog[2], secili: true }])
    cizim = await ciz(<DovizKurlariPenceresi kapat={() => {}} secenek={undefined} />)
    const kutu = (kod: string, alan: string) => document.querySelector<HTMLInputElement>(`input[aria-label="${kod} ${alan}"]`)
    expect(kutu('TL', 'Alış')?.disabled).toBe(true)
    expect(kutu('USD', 'Alış')?.value).toBe('40')
    expect(kutu('EUR', 'Satış')?.value).toBe('1')
    expect(document.querySelectorAll('button[title="Kuru sil"]').length).toBe(1)
  })

  it('geçersiz giriş kutudan çıkınca 1 olur; Kaydet yalnız değişen ve kayıtsız satırı yazar', async () => {
    m.birimler.mockResolvedValue([...katalog.slice(0, 2), { ...katalog[2], secili: true }])
    const kapat = vi.fn()
    cizim = await ciz(<DovizKurlariPenceresi kapat={kapat} secenek={undefined} />)
    const usd = document.querySelector<HTMLInputElement>('input[aria-label="USD Alış"]')
    await yaz(usd, '-5')
    usd?.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    usd?.blur()
    await tikla(dugmeBul('Kaydet'))
    await cizim.bosalt()
    // USD alışı 1'e düştü (değişti), EUR kayıtsız: ikisi yazılır; TL asla.
    const yazilan = m.kurKaydet.mock.calls.map((c) => [c[0].kod, c[0].alis.metin(), c[0].satis.metin()])
    expect(yazilan).toEqual([[2, '1', '41'], [3, '1', '1']])
    expect(kapat).toHaveBeenCalled()
  })

  it('bir satır takılırsa öteki yazılır, hata bantta görünür ve pencere açık kalır', async () => {
    m.birimler.mockResolvedValue([...katalog.slice(0, 2), { ...katalog[2], secili: true }])
    m.kurKaydet.mockImplementation(async (k) => {
      if (k.kod === 3) throw new Error('sunucu reddetti')
      return 'uid-' + k.kod
    })
    const kapat = vi.fn()
    cizim = await ciz(<DovizKurlariPenceresi kapat={kapat} secenek={undefined} />)
    await yaz(document.querySelector('input[aria-label="USD Satış"]'), '42')
    await tikla(dugmeBul('Kaydet'))
    await cizim.bosalt()
    expect(m.kurKaydet).toHaveBeenCalledTimes(2)
    expect(document.querySelector('[role="status"], [role="alert"]')?.textContent).toContain('1 kur kaydedilemedi (EUR): sunucu reddetti')
    expect(kapat).not.toHaveBeenCalled()
  })

  it('Güncelle (TCMB) kutuları doldurur ama kaydetmez; tarih yazılır', async () => {
    m.tcmb.mockResolvedValue({ tarih: '2026-12-03', kurlar: [{ code: 'usd', buying: '43.5', selling: '44.25' }] })
    cizim = await ciz(<DovizKurlariPenceresi kapat={() => {}} secenek={undefined} />)
    await tikla(dugmeBul('Güncelle (TCMB)'))
    await bekle(() => document.querySelector<HTMLInputElement>('input[aria-label="USD Satış"]')?.value === '44,25')
    expect(document.querySelector<HTMLInputElement>('input[aria-label="USD Alış"]')?.value).toBe('43,5')
    expect(metinBul('03.12.2026')).not.toBeNull()
    expect(m.kurKaydet).not.toHaveBeenCalled()
  })

  it('kayıtlı kuru onaydan sonra siler', async () => {
    cizim = await ciz(<DovizKurlariPenceresi kapat={() => {}} secenek={undefined} />)
    await tikla(document.querySelector('button[title="Kuru sil"]'))
    await cizim.bosalt()
    expect(m.sor.mock.calls[0][1]).toContain('USD')
    expect(m.kurSil).toHaveBeenCalledWith('kur-usd')
  })
})
