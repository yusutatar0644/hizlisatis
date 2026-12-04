// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bekle, ciz, dugmeBul, metinBul, tikla, tus, yaz, type Cizim } from '@/kabuk/arka-ofis/ortak/test-araclari'
import { Para } from '@/govde/ortak/para'
import type { StokFisiUrunu, StokYeri } from '@/govde/arka-ofis/stok/stok-fisi'
import { t } from '@/metin'

const m = vi.hoisted(() => ({
  listele: vi.fn(),
  getir: vi.fn(),
  olustur: vi.fn(),
  guncelle: vi.fn(),
  sil: vi.fn(),
  urunler: vi.fn(),
  barkod: vi.fn(),
  yerler: vi.fn(),
  seri: vi.fn(),
  sor: vi.fn(),
}))

vi.mock('@/tel/api/arka-ofis/stok/stok-fisi', () => {
  const kok = ['ao-stok']
  return {
    qk: {
      kok,
      liste: (b: string | null, s: string | null) => [...kok, 'liste', b ?? '', s ?? ''],
      katalog: () => [...kok, 'katalog'],
      form: (uid: string) => [...kok, 'form', uid],
    },
    stokFisleriListele: m.listele,
    stokFisiGetir: m.getir,
    stokFisiOlustur: m.olustur,
    stokFisiGuncelle: m.guncelle,
    stokFisiSil: m.sil,
    stokFisiUrunleri: m.urunler,
    urunBarkodlaBul: m.barkod,
    stokYerleri: m.yerler,
    seriKaydiBul: m.seri,
  }
})
vi.mock('@/bilesen', async orijinal => ({ ...(await orijinal<typeof import('@/bilesen')>()), sor: m.sor }))

import StokGirisCikisPenceresi from './StokGirisCikisPenceresi'

const p = (s: string) => Para.oku(s)

function urun(uid: string, ad: string, barkod: string, ek: Partial<StokFisiUrunu> = {}): StokFisiUrunu {
  return { uid, kod: uid.toUpperCase(), ad, barkod, ureticiKodu: '', birim: 'Adet', alisFiyati: p('10'), takipYontemi: null, aktif: true, ...ek }
}

const URUNLER = [urun('cay', 'Çay', '8690000000011'), urun('seker', 'Şeker', '8690000000028')]
const YERLER: StokYeri[] = [{ uid: 'magaza-1', ad: 'Merkez', magazaUid: 'magaza-1', magazaAdi: 'Merkez' }]
const FISLER = [
  { uid: 'f1', belgeNo: 'M-SGF-2026-1', islemTuru: 1090, turAdi: 'Stok Giriş Fişi', tarih: '2026-12-01', not: 'Açılış', satirSayisi: 2, toplamMiktar: p('12') },
  { uid: 'f2', belgeNo: 'M-SCF-2026-1', islemTuru: 1091, turAdi: 'Stok Çıkış Fişi', tarih: '2026-12-02', not: '', satirSayisi: 1, toplamMiktar: p('3') },
]

function olcuTaklidi() {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 600 })
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 900 })
  HTMLElement.prototype.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: 900, bottom: 600, width: 900, height: 600, toJSON: () => ({}) })
}

const izgaraSatirlari = (etiket: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(`[role="grid"][aria-label="${etiket}"] [role="row"]`)).filter(r => !r.querySelector('[role="columnheader"]'))
const girdi = (etiket: string) => document.querySelector<HTMLInputElement>(`input[aria-label="${etiket}"]`)
const tamDugme = (metin: string) => Array.from(document.querySelectorAll('button')).find(b => (b.textContent ?? '').trim() === metin) ?? null

let cizim: Cizim | null = null
beforeEach(() => {
  olcuTaklidi()
  for (const f of Object.values(m)) f.mockReset()
  m.listele.mockResolvedValue(FISLER)
  m.urunler.mockResolvedValue(URUNLER)
  m.yerler.mockResolvedValue(YERLER)
  m.barkod.mockImplementation(async (b: string) => {
    const u = URUNLER.find(x => x.barkod === b)
    return u ? { urun: u, carpan: p('1') } : null
  })
  m.sor.mockResolvedValue(true)
})
afterEach(() => {
  cizim?.kaldir()
  cizim = null
})

describe('StokGirisCikisPenceresi', { timeout: 30_000 }, () => {
  it('açılır, fişleri listeler', async () => {
    cizim = await ciz(<StokGirisCikisPenceresi secenek={undefined} kapat={() => {}} />)
    await bekle(() => izgaraSatirlari(t('StokFis.Baslik')).length === 2)
    expect(izgaraSatirlari(t('StokFis.Baslik'))[0].textContent).toContain('M-SGF-2026-1')
    expect(izgaraSatirlari(t('StokFis.Baslik'))[1].textContent).toContain('Stok Çıkış Fişi')
    expect(metinBul(t('StokFis.Sayac', 2))).not.toBeNull()
  })

  it('Yeni Fiş: barkod okutulur, aynı barkod miktarı artırır; Kaydet fişi yazar ve listeyi tazeler', async () => {
    m.olustur.mockResolvedValue({ belgeNo: 'M-SGF-2026-2', uyarilar: [] })
    cizim = await ciz(<StokGirisCikisPenceresi secenek={undefined} kapat={() => {}} />)
    await bekle(() => izgaraSatirlari(t('StokFis.Baslik')).length === 2)
    await tikla(dugmeBul(t('StokFis.YeniFis')))
    await bekle(() => girdi(t('StokFis.OkutIpucu')) !== null && m.urunler.mock.calls.length > 0)
    await cizim.bosalt()

    // Kaydet satırsız fişte kapalıdır.
    expect(tamDugme(t('StokFis.Kaydet'))?.disabled).toBe(true)

    const kutu = girdi(t('StokFis.OkutIpucu'))
    await yaz(kutu, '8690000000011')
    await tus(kutu, 'Enter')
    await bekle(() => izgaraSatirlari(t('StokFis.Hareket')).length === 1)
    await yaz(girdi(t('StokFis.OkutIpucu')), '8690000000011')
    await tus(girdi(t('StokFis.OkutIpucu')), 'Enter')
    await yaz(girdi(t('StokFis.OkutIpucu')), '8690000000028')
    await tus(girdi(t('StokFis.OkutIpucu')), 'Enter')
    await bekle(() => izgaraSatirlari(t('StokFis.Hareket')).length === 2)
    expect(izgaraSatirlari(t('StokFis.Hareket'))[0].textContent).toContain('Çay')

    // Bilinmeyen barkod satır eklemez, uyarır.
    await yaz(girdi(t('StokFis.OkutIpucu')), '0000')
    await tus(girdi(t('StokFis.OkutIpucu')), 'Enter')
    await bekle(() => metinBul('0000') !== null)
    expect(izgaraSatirlari(t('StokFis.Hareket')).length).toBe(2)

    m.listele.mockClear()
    await tikla(tamDugme(t('StokFis.Kaydet')))
    await bekle(() => m.olustur.mock.calls.length === 1)
    const [giris, g] = m.olustur.mock.calls[0] as [boolean, { stockStoreUid: string; lines: { productUid: string; quantity: string }[] }]
    expect(giris).toBe(true)
    expect(g.stockStoreUid).toBe('magaza-1')
    expect(g.lines.map(l => l.productUid)).toEqual(['cay', 'seker'])
    expect(Para.oku(g.lines[0].quantity).esit(p('2'))).toBe(true)
    await bekle(() => metinBul(t('StokFis.Kesildi', 'M-SGF-2026-2')) !== null)
    await bekle(() => m.listele.mock.calls.length > 0)
    expect(girdi(t('StokFis.OkutIpucu'))).toBeNull()
  })

  it('Fişi Sil onay sorar ve silinen fişi yazar', async () => {
    m.sil.mockResolvedValue(undefined)
    cizim = await ciz(<StokGirisCikisPenceresi secenek={undefined} kapat={() => {}} />)
    await bekle(() => izgaraSatirlari(t('StokFis.Baslik')).length === 2)
    await tikla(izgaraSatirlari(t('StokFis.Baslik'))[1])
    await tikla(tamDugme(t('StokFis.Sil')))
    await bekle(() => m.sil.mock.calls.length === 1)
    expect(m.sor).toHaveBeenCalled()
    expect(m.sil.mock.calls[0]).toEqual(['f2', false])
  })
})
