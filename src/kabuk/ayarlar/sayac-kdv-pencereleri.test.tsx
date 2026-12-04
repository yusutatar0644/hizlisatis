// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ciz, dugmeBul, metinBul, tikla, yaz, type Cizim } from '@/kabuk/arka-ofis/ortak/test-araclari'

const m = vi.hoisted(() => ({
  sayacListele: vi.fn(),
  sayacKaydet: vi.fn(),
  sayacSil: vi.fn(),
  kdvListele: vi.fn(),
  kdvKaydet: vi.fn(),
  kdvSil: vi.fn(),
  sor: vi.fn(),
}))

vi.mock('@/tel/api/ayar/sayac', () => ({
  sayacQk: { kok: ['ayar', 'sayac'], liste: () => ['ayar', 'sayac', 'liste'] },
  sayacListele: m.sayacListele,
  sayacKaydet: m.sayacKaydet,
  sayacSil: m.sayacSil,
}))
vi.mock('@/tel/api/ayar/kdv', () => ({
  kdvQk: { kok: ['ayar', 'kdv'], liste: () => ['ayar', 'kdv', 'liste'] },
  kdvListele: m.kdvListele,
  kdvKaydet: m.kdvKaydet,
  kdvSil: m.kdvSil,
}))
vi.mock('@/bilesen', async (orijinal) => ({ ...(await orijinal<typeof import('@/bilesen')>()), sor: m.sor }))

import SayaclarPenceresi from './SayaclarPenceresi'
import SayacKartiPenceresi from './SayacKartiPenceresi'
import KdvDepartmanlariPenceresi from './KdvDepartmanlariPenceresi'
import KdvDepartmanKartiPenceresi from './KdvDepartmanKartiPenceresi'
import { yeniSayac } from '@/govde/ayar/sayac'

// Sanal ızgara ölçü ister; happy-dom yerleşim hesaplamaz.
function olcuTaklidi() {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 600 })
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 900 })
  HTMLElement.prototype.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: 900, bottom: 600, width: 900, height: 600, toJSON: () => ({}) })
}

const sayac = { uid: 's1', ad: 'Müşteri', onek: 'M', sonraki: 7, dolgu: 4, aktif: true, sonradanArtir: true }
const kdv = { uid: 'k1', ad: 'Tekel', kod: 'T1', oran: 20, ilkOran: 20, kullanim: 3 }

let cizim: Cizim | null = null
beforeEach(() => {
  olcuTaklidi()
  for (const f of Object.values(m)) f.mockReset()
  m.sayacListele.mockResolvedValue([sayac])
  m.sayacKaydet.mockResolvedValue(undefined)
  m.sayacSil.mockResolvedValue(undefined)
  m.kdvListele.mockResolvedValue([kdv, { uid: 'k2', ad: '', kod: '', oran: 1, ilkOran: 1, kullanim: 0 }])
  m.kdvKaydet.mockImplementation(async (d) => ({ ...d, uid: d.uid || 'yeni' }))
  m.kdvSil.mockResolvedValue(undefined)
  m.sor.mockResolvedValue(true)
})
afterEach(() => {
  cizim?.kaldir()
  cizim = null
})

describe('Kart sayaçları', () => {
  it('listeyi örnek numarayla çizer', async () => {
    cizim = await ciz(<SayaclarPenceresi kapat={() => {}} secenek={undefined} />)
    expect(m.sayacListele).toHaveBeenCalledTimes(1)
    expect(metinBul('Müşteri')).not.toBeNull()
    expect(metinBul('M0007')).not.toBeNull()
  })

  it('Yeni sayaç kartı açar', async () => {
    cizim = await ciz(<SayaclarPenceresi kapat={() => {}} secenek={undefined} />)
    await tikla(dugmeBul('Yeni sayaç'))
    await cizim.bosalt()
    expect(document.querySelector('input[aria-label="Dolgu (basamak)"]')).not.toBeNull()
  })

  it('seçili sayacı onaydan sonra siler', async () => {
    cizim = await ciz(<SayaclarPenceresi kapat={() => {}} secenek={undefined} />)
    expect(dugmeBul('Sil')?.disabled).toBe(true)
    await tikla(metinBul('Müşteri'))
    await tikla(dugmeBul('Sil'))
    await cizim.bosalt()
    expect(m.sor).toHaveBeenCalledTimes(1)
    expect(m.sayacSil).toHaveBeenCalledWith('s1')
  })

  it('kart boş adı bantta reddeder; geçerli girdiyi sunucuya yazıp kapanır', async () => {
    const kapat = vi.fn()
    cizim = await ciz(<SayacKartiPenceresi mevcut={null} kapat={kapat} />)
    m.sayacKaydet.mockImplementation(async () => {
      throw new Error('çağrılmamalıydı')
    })
    await tikla(dugmeBul('Kaydet'))
    await cizim.bosalt()
    expect(document.querySelector('[role="status"], [role="alert"]')?.textContent).toContain('Sayaç adı boş olamaz')
    expect(kapat).not.toHaveBeenCalled()
    m.sayacKaydet.mockReset()
    m.sayacKaydet.mockResolvedValue(undefined)
    await yaz(document.querySelector('input[aria-label="Ad"]'), 'Tedarikçi')
    await tikla(dugmeBul('Kaydet'))
    await cizim.bosalt()
    expect(m.sayacKaydet).toHaveBeenCalledTimes(1)
    expect(m.sayacKaydet.mock.calls[0][0]).toMatchObject({ ad: 'Tedarikçi', sonraki: yeniSayac().sonraki })
    expect(kapat).toHaveBeenCalledWith(true)
  })
})

describe('KDV departmanları', () => {
  it('listeyi ad/kod/oran/kullanım ile çizer; adsız departman tire gösterir', async () => {
    cizim = await ciz(<KdvDepartmanlariPenceresi kapat={() => {}} secenek={undefined} />)
    expect(metinBul('Tekel')).not.toBeNull()
    expect(metinBul('%20')).not.toBeNull()
    expect(metinBul('3 kart')).not.toBeNull()
    expect(document.body.textContent).toContain('—')
  })

  it('silme sorusu kart etkisini söyler; onaydan sonra siler ve bant yazar', async () => {
    cizim = await ciz(<KdvDepartmanlariPenceresi kapat={() => {}} secenek={undefined} />)
    await tikla(metinBul('Tekel'))
    await tikla(dugmeBul('Sil'))
    await cizim.bosalt()
    expect(m.sor.mock.calls[0][1]).toContain('3 kartta kullanılıyor')
    expect(m.kdvSil).toHaveBeenCalledWith('k1')
    expect(document.querySelector('[role="status"]')?.textContent).toContain('3 kart departmansız kaldı')
  })

  it('kart: oran değişince önce onay sorar; vazgeçilirse yazılmaz', async () => {
    const kapat = vi.fn()
    cizim = await ciz(<KdvDepartmanKartiPenceresi mevcut={kdv} kapat={kapat} />)
    await yaz(document.querySelector('input[aria-label="Oran %"]'), '10')
    m.sor.mockResolvedValueOnce(false)
    await tikla(dugmeBul('Kaydet'))
    await cizim.bosalt()
    expect(m.sor.mock.calls[0][1]).toContain('Oran %20 → %10')
    expect(m.sor.mock.calls[0][1]).toContain('3 kartın')
    expect(m.kdvKaydet).not.toHaveBeenCalled()
    await tikla(dugmeBul('Kaydet'))
    await cizim.bosalt()
    expect(m.kdvKaydet).toHaveBeenCalledTimes(1)
    expect(m.kdvKaydet.mock.calls[0][0]).toMatchObject({ uid: 'k1', oran: 10 })
    expect(kapat).toHaveBeenCalled()
  })

  it('kart: oran değişmediyse onay sorulmaz; yeni departman Ekle düğmesiyle %20 doğar', async () => {
    const kapat = vi.fn()
    cizim = await ciz(<KdvDepartmanKartiPenceresi mevcut={null} kapat={kapat} />)
    expect((document.querySelector('input[aria-label="Oran %"]') as HTMLInputElement).value).toBe('20')
    await tikla(dugmeBul('Ekle'))
    await cizim.bosalt()
    expect(m.sor).not.toHaveBeenCalled()
    expect(m.kdvKaydet.mock.calls[0][0]).toMatchObject({ uid: '', oran: 20 })
  })
})
