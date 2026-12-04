// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bekle, ciz, dugmeBul, metinBul, tikla, tus, yaz, type Cizim } from '@/kabuk/arka-ofis/ortak/test-araclari'
import { Para } from '@/govde/ortak/para'
import { BOS_SUZGEC } from '@/govde/arka-ofis/urunler/liste'
import { yeniKart, type UrunKarti } from '@/govde/arka-ofis/urunler/kart'
import { BOS_FORM_VARSAYILANI } from '@/govde/arka-ofis/urunler/form-varsayilani'
import type { UrunListeSatiri } from '@/tel/api/arka-ofis/urunler/modeller'

const m = vi.hoisted(() => ({
  urunAra: vi.fn(),
  urunGetir: vi.fn(),
  urunKaydet: vi.fn(),
  urunSil: vi.fn(),
  formVarsayilaniGetir: vi.fn(),
  kategoriler: vi.fn(),
  kdvListele: vi.fn(),
  doviz: vi.fn(),
  sor: vi.fn(),
}))

vi.mock('@/bilesen', async orijinal => ({ ...(await orijinal<typeof import('@/bilesen')>()), sor: m.sor }))

vi.mock('@/tel/api/arka-ofis/urunler/api', async orijinal => ({
  ...(await orijinal<typeof import('@/tel/api/arka-ofis/urunler/api')>()),
  urunAra: m.urunAra,
  urunGetir: m.urunGetir,
  urunKaydet: m.urunKaydet,
  urunSil: m.urunSil,
  formVarsayilaniGetir: m.formVarsayilaniGetir,
  tanimListesi: async () => ['Marka A'],
  koleksiyonlar: async () => [],
  firmaBirimleri: async () => ['Adet', 'Kg'],
  sayaclar: async () => [],
  stokBakiyesi: async () => Para.oku('5'),
  urunGenel: async () => null,
  fiyatKatmanlari: async () => [],
  birimler: async () => [],
  yardimciBarkodlar: async () => [],
  stokDefteri: async () => [],
}))
vi.mock('@/tel/api/arka-ofis/kategoriler/kategori', async orijinal => ({
  ...(await orijinal<typeof import('@/tel/api/arka-ofis/kategoriler/kategori')>()),
  kategoriler: m.kategoriler,
}))
vi.mock('@/tel/api/ayar/kdv', async orijinal => ({ ...(await orijinal<typeof import('@/tel/api/ayar/kdv')>()), kdvListele: m.kdvListele }))
vi.mock('@/tel/api/ayar/doviz', async orijinal => ({ ...(await orijinal<typeof import('@/tel/api/ayar/doviz')>()), dovizBirimleriniOku: m.doviz }))

import UrunlerPenceresi from './UrunlerPenceresi'

const satir = (o: Partial<UrunListeSatiri> = {}): UrunListeSatiri => ({
  uid: 'p1', kartTipi: 0, kod: 'U001', ad: 'Elma', barkod: '869000000001', kategoriUid: 'k1', kategori: '', marka: 'Marka A', model: '',
  ureticiKodu: '', uretimYeri: '', birim: 'Kg', kdvDepartmani: 'd1', kdvDepartmanAdi: '', kdvOrani: 1, satisFiyati: Para.oku('12.5'),
  alisFiyati: Para.oku('8'), kurKodu: 0, doviz: '', kdvDahil: true, kritikSeviye: Para.SIFIR, aktif: true, tartili: true,
  olusturma: null, duzeltme: null, mevcut: Para.oku('-2'), ...o,
})

const kayitliKart = (): UrunKarti => {
  const k = yeniKart('k1', false)
  return { ...k, uid: 'p1', form: { ...k.form, kod: 'U001', ad: 'Elma', kdvDepartmani: 'd1', kdvOrani: 1, satis: '12.5', alis: '8' }, kayitliEksiStok: false }
}

function olcuTaklidi() {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 600 })
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 900 })
  HTMLElement.prototype.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: 900, bottom: 600, width: 900, height: 600, toJSON: () => ({}) })
}

const sonArama = () => m.urunAra.mock.calls[m.urunAra.mock.calls.length - 1]![0]
const pencere = () => ciz(<UrunlerPenceresi kapat={() => {}} secenek={undefined} />)

let cizim: Cizim | null = null
beforeEach(() => {
  olcuTaklidi()
  for (const f of Object.values(m)) f.mockReset()
  m.urunAra.mockResolvedValue({ satirlar: [satir(), satir({ uid: 'v1', kod: 'V001', ad: 'Tişört', kartTipi: 4, kdvDepartmani: '', mevcut: Para.oku('3') })], toplam: 2 })
  m.kategoriler.mockResolvedValue([{ uid: 'k1', ustUid: '', kapsam: 0, kod: 'MEY', ad: 'Meyve', tamAd: 'Gıda > Meyve', durum: true, sira: 0, ozellikSablonuJson: '', parametreSablonuJson: '' }])
  m.kdvListele.mockResolvedValue([{ uid: 'd1', ad: 'Gıda', kod: '1', oran: 1, ilkOran: 1, kullanim: 3 }])
  m.doviz.mockResolvedValue([{ kod: 0, kodAdi: 'TL', ad: 'Türk Lirası', simge: '₺', secili: true }])
  m.formVarsayilaniGetir.mockResolvedValue({ ...BOS_FORM_VARSAYILANI, birim: 'Kg', odak: 'barkod' })
  m.urunGetir.mockResolvedValue(kayitliKart())
  m.urunKaydet.mockResolvedValue({ uid: 'p1', ad: 'Elma Yeşil' })
  m.sor.mockResolvedValue(true)
  m.urunSil.mockResolvedValue(undefined)
})
afterEach(() => {
  cizim?.kaldir()
  cizim = null
})

describe('Ürünler penceresi', { timeout: 30_000 }, () => {
  it('açılışta ilk sayfayı boş süzgeçle okur; satırları sözlükle giydirir', async () => {
    cizim = await pencere()
    expect(m.urunAra).toHaveBeenCalledWith({ arama: '', durum: 0, kategoriUid: '', sayfa: 1, suzgec: BOS_SUZGEC })
    expect(metinBul('Ürün kartları · 2 kayıt')).not.toBeNull()
    // Kategori tam adı, departman etiketi ve döviz adı sözlükten gelir.
    expect(metinBul('Gıda > Meyve', '[role="gridcell"] *, [role="gridcell"]')).not.toBeNull()
    expect(metinBul('TL', '[role="gridcell"]')).not.toBeNull()
    // Eksi stok kırmızı dolgulu, üç haneli.
    expect(metinBul('-2,000')).not.toBeNull()
    expect(dugmeBul('Yeni Ürün')).not.toBeNull()
  })

  it('arama Enter ile beklemeden; durum hapı anında arar', async () => {
    cizim = await pencere()
    const arama = document.querySelector('input[aria-label="Ad / kod / barkod / marka ara…"]')
    await yaz(arama, 'elma')
    await tus(arama, 'Enter')
    await cizim.bosalt()
    expect(sonArama()).toMatchObject({ arama: 'elma', sayfa: 1 })
    await tikla(document.querySelectorAll('[role="radiogroup"] [role="radio"], [role="radiogroup"] button')[2] ?? null)
    await cizim.bosalt()
    expect(sonArama()).toMatchObject({ arama: 'elma', durum: 2 })
  })

  it('filtre paneli açılır; Ürün Kodu süzgeci Enter ile gider ve rozet sayıyı gösterir', async () => {
    cizim = await pencere()
    await tikla(dugmeBul('Filtre'))
    expect(document.querySelector('[data-filtre-paneli]')).not.toBeNull()
    const kod = document.querySelector('input[aria-label="Ürün Kodu"]')
    expect(document.activeElement).toBe(kod)
    await yaz(kod, 'U00')
    await tus(kod, 'Enter')
    await cizim.bosalt()
    expect(sonArama().suzgec).toMatchObject({ kod: 'U00' })
    expect(document.querySelector('[data-filtre-rozeti]')?.textContent).toBe('1')
    await tikla(dugmeBul('Filtreleri temizle'))
    await cizim.bosalt()
    expect(sonArama().suzgec).toEqual(BOS_SUZGEC)
    expect(document.querySelector('[data-filtre-rozeti]')).toBeNull()
  })

  it('Yeni Ürün form ayarını okur ve kartı varsayılanlarla açar', async () => {
    cizim = await pencere()
    await tikla(dugmeBul('Yeni Ürün'))
    await cizim.bosalt()
    expect(m.formVarsayilaniGetir).toHaveBeenCalledTimes(1)
    expect(metinBul('Yeni ürün kartı')).not.toBeNull()
  })

  it('form ayarı okunamazsa kart yine açılır ve bantta söylenir', async () => {
    m.formVarsayilaniGetir.mockRejectedValue(new Error('ağ'))
    cizim = await pencere()
    await tikla(dugmeBul('Yeni Ürün'))
    await cizim.bosalt()
    expect(metinBul('Yeni ürün kartı')).not.toBeNull()
    expect(metinBul('Form ayarları okunamadı')).not.toBeNull()
  })

  it('satıra tıklamak detayı açar; Düzenle kartı sunucudan okur, Kaydet tel katmanına gider', async () => {
    cizim = await pencere()
    await tikla(metinBul('Elma', '[role="gridcell"] *, [role="gridcell"]'))
    await cizim.bosalt()
    expect(dugmeBul('Listeye Dön')).not.toBeNull()
    expect(dugmeBul('Yeni Ürün')).toBeNull()
    await tikla(dugmeBul('Düzenle'))
    await cizim.bosalt()
    expect(m.urunGetir).toHaveBeenCalledWith('p1', false)
    await bekle(() => metinBul('Ürün kartı') !== null)
    const kaydet = Array.from(document.querySelectorAll<HTMLButtonElement>('button[data-tur="vurgu"]')).find(b => b.textContent?.includes('Kaydet (F2)')) ?? null
    await tikla(kaydet)
    await cizim.bosalt()
    expect(m.urunKaydet).toHaveBeenCalledTimes(1)
    const gonderilen = m.urunKaydet.mock.calls[0]![0] as UrunKarti
    expect(gonderilen.uid).toBe('p1')
    expect(gonderilen.form).toMatchObject({ kod: 'U001', kdvDepartmani: 'd1' })
    expect(metinBul('Ürün kaydedildi: Elma Yeşil')).not.toBeNull()
    // Detay açık kalır; Esc listeye döner.
    await tus(document.querySelector('[data-urun-detayi]'), 'Escape')
    await cizim.bosalt()
    expect(dugmeBul('Yeni Ürün')).not.toBeNull()
  })

  it('varyant satırı detay açmaz, bantta Ticari\'ye yönlendirir', async () => {
    cizim = await pencere()
    await tikla(metinBul('Tişört', '[role="gridcell"] *, [role="gridcell"]'))
    await cizim.bosalt()
    expect(metinBul('Varyant HizliPOS')).not.toBeNull()
    expect(dugmeBul('Listeye Dön')).toBeNull()
  })

  it('kutuyla seçilen kart sorup sıra ile silinir', async () => {
    cizim = await pencere()
    const kutular = document.querySelectorAll<HTMLInputElement>('input[aria-label="Seç"]')
    await tikla(kutular[0] ?? null)
    expect(dugmeBul('Sil (1)')).not.toBeNull()
    expect(dugmeBul('Düzelt')).not.toBeNull()
    await tikla(dugmeBul('Sil (1)'))
    await cizim.bosalt()
    expect(m.sor).toHaveBeenCalledWith('Ürünleri Sil', expect.stringContaining('"Elma" silinecek'), 'uyari')
    expect(m.urunSil).toHaveBeenCalledWith('p1')
    expect(metinBul('1 ürün silindi.')).not.toBeNull()
  })
})
