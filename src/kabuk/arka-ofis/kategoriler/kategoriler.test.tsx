// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bekle, ciz, dugmeBul, metinBul, tikla, tus, yaz, type Cizim } from '@/kabuk/arka-ofis/ortak/test-araclari'
import type { KategoriOgesi } from '@/govde/arka-ofis/kategoriler/kategori'
import { t } from '@/metin'

const m = vi.hoisted(() => ({
  kategoriler: vi.fn(),
  kaydet: vi.fn(),
  sil: vi.fn(),
  adYazimi: vi.fn(),
  sor: vi.fn(),
}))

vi.mock('@/tel/api/arka-ofis/kategoriler/kategori', () => ({
  qk: { kok: ['ao-kategoriler'], liste: () => ['ao-kategoriler', 'liste'], adYazimi: () => ['ao-kategoriler', 'ad-yazimi'] },
  kategoriler: m.kategoriler,
  kategoriKaydet: m.kaydet,
  kategoriSil: m.sil,
  adYazimi: m.adYazimi,
}))
vi.mock('@/bilesen', async orijinal => ({ ...(await orijinal<typeof import('@/bilesen')>()), sor: m.sor }))

import KategorilerPenceresi, { type KategorilerSonucu } from './KategorilerPenceresi'

function kat(uid: string, ustUid: string, ad: string, ek: Partial<KategoriOgesi> = {}): KategoriOgesi {
  return {
    uid, ustUid, kapsam: 0, kod: uid.toUpperCase(), ad, tamAd: '', durum: true, sira: 0, ozellikSablonuJson: '', parametreSablonuJson: '',
    eksiStokMuaf: false, vitrinAdresi: 'vitrin-' + uid, vitrinAciklamasi: '', vitrinGorseli: '', metaBaslik: '', metaAciklama: '', ...ek,
  }
}

const LISTE = [kat('icecek', '', 'İçecek'), kat('soguk', 'icecek', 'Soğuk', { tamAd: 'İçecek > Soğuk' }), kat('gida', '', 'Gıda', { durum: false })]

// Sanal ızgara ölçü ister; happy-dom yerleşim hesaplamaz.
function olcuTaklidi() {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 600 })
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 900 })
  HTMLElement.prototype.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: 900, bottom: 600, width: 900, height: 600, toJSON: () => ({}) })
}

const satirlar = () => Array.from(document.querySelectorAll<HTMLElement>('[role="grid"] [role="row"]')).filter(r => !r.querySelector('[role="columnheader"]'))
/** Metni tam olarak bu olan düğme ("Ekle" ile "Alan Ekle" karışmasın). */
const tamDugme = (metin: string) => Array.from(document.querySelectorAll('button')).find(b => (b.textContent ?? '').trim() === metin) ?? null
const girdi = (etiket: string) => document.querySelector<HTMLInputElement>(`input[aria-label="${etiket}"]`)

let cizim: Cizim | null = null
beforeEach(() => {
  olcuTaklidi()
  for (const f of Object.values(m)) f.mockReset()
  m.kategoriler.mockResolvedValue(LISTE)
  m.adYazimi.mockResolvedValue('kelime')
  m.sor.mockResolvedValue(true)
})
afterEach(() => {
  cizim?.kaldir()
  cizim = null
})

describe('KategorilerPenceresi', { timeout: 30_000 }, () => {
  it('açılır, ağacı çizer; arama ve durum süzgeci daraltır', async () => {
    cizim = await ciz(<KategorilerPenceresi kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    expect(metinBul(t('Kategoriler.Aciklama', 3))).not.toBeNull()
    expect(satirlar()[1].textContent).toContain('↳ Soğuk')

    await yaz(girdi(t('Kategoriler.AraIpucu')), 'soğ')
    await bekle(() => satirlar().length === 1)
    expect(satirlar()[0].textContent).toContain('Soğuk')

    await yaz(girdi(t('Kategoriler.AraIpucu')), '')
    await tikla(dugmeBul(t('Kategoriler.Pasif')))
    await bekle(() => satirlar().length === 1)
    expect(satirlar()[0].textContent).toContain('Gıda')
  })

  it('boş listede yönlendirme yazısı görünür', async () => {
    m.kategoriler.mockResolvedValue([])
    cizim = await ciz(<KategorilerPenceresi kapat={() => {}} />)
    await bekle(() => document.querySelector('[data-bos]') !== null)
    expect(document.querySelector('[data-bos]')?.textContent).toBe(t('Kategoriler.Bos'))
  })

  it('yeni kategori kartı kaydeder, listeyi tazeler ve sonucu bildirir', async () => {
    const yeni = kat('cay', 'icecek', 'Çay')
    m.kaydet.mockResolvedValue(yeni)
    const sonuc = vi.fn<(s: KategorilerSonucu) => void>()
    const kapat = vi.fn()
    cizim = await ciz(<KategorilerPenceresi kapat={kapat} sonuc={sonuc} />)
    await bekle(() => satirlar().length === 3)

    await tikla(dugmeBul(t('Kategoriler.Yeni')))
    await bekle(() => girdi(t('KategoriKarti.Kod')) !== null)
    // Kod boşken kayıt reddedilir, uyarı bantta kalır.
    await tikla(tamDugme(t('KategoriKarti.Ekle')))
    await bekle(() => metinBul('Kategori kodu zorunludur.') !== null)
    expect(m.kaydet).not.toHaveBeenCalled()

    await yaz(girdi(t('KategoriKarti.Kod')), 'CAY')
    await yaz(girdi(t('KategoriKarti.Ad')), 'Çay')
    await yaz(girdi(t('KategoriKarti.Sira')), '3')
    await tikla(tamDugme(t('KategoriKarti.Ekle')))
    await bekle(() => m.kaydet.mock.calls.length === 1)
    const [uid, g] = m.kaydet.mock.calls[0]
    expect(uid).toBe('')
    expect(g).toMatchObject({ code: 'CAY', name: 'Çay', sortOrder: 3, status: true, scope: 0, parentUid: '' })
    await bekle(() => metinBul(t('Kategoriler.Eklendi')) !== null)
    expect(m.kategoriler.mock.calls.length).toBeGreaterThanOrEqual(2)

    await tikla(dugmeBul(t('tb.Common.Close')))
    await bekle(() => kapat.mock.calls.length === 1)
    expect(sonuc).toHaveBeenCalledWith(expect.objectContaining({ eklenen: yeni, degisti: true }))
  })

  it('satır Enter ile düzeltilir; formda olmayan alanlar korunur', async () => {
    m.kaydet.mockImplementation(async (_uid: string, g: { name: string }) => kat('soguk', 'icecek', g.name))
    cizim = await ciz(<KategorilerPenceresi kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    await tikla(satirlar()[1])
    await tus(document.querySelector('[role="grid"]'), 'Enter')
    await bekle(() => metinBul(t('KategoriKarti.DuzeltBaslik')) !== null)
    expect(girdi(t('KategoriKarti.Kod'))?.value).toBe('SOGUK')
    await tikla(dugmeBul(t('tb.Common.Save')))
    await bekle(() => m.kaydet.mock.calls.length === 1)
    expect(m.kaydet.mock.calls[0][0]).toBe('soguk')
    expect(m.kaydet.mock.calls[0][1]).toMatchObject({ parentUid: 'icecek', handle: 'vitrin-soguk' })
    await bekle(() => metinBul(t('Kategoriler.Guncellendi')) !== null)
  })

  it('sil: sorar, sunucu reddini bantta "Silinemedi" ile gösterir', async () => {
    m.sil.mockRejectedValue(new Error('Alt kategorisi var'))
    cizim = await ciz(<KategorilerPenceresi kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    await tikla(satirlar()[0])
    await tikla(dugmeBul(t('Kategoriler.Sil')))
    await bekle(() => metinBul(t('Kategoriler.Silinemedi', 'Alt kategorisi var')) !== null)
    expect(m.sor).toHaveBeenCalledTimes(1)
    expect(m.sil).toHaveBeenCalledWith('icecek')
  })
})
