// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ciz, dugmeBul, metinBul, tikla, yaz, type Cizim } from '@/kabuk/arka-ofis/ortak/test-araclari'
import { VARSAYILAN_TUS_YERLESIMI } from '@/govde/ayar/tus-yerlesimi'

const m = vi.hoisted(() => ({
  paletler: vi.fn(),
  varsayilan: vi.fn(),
  paletKaydet: vi.fn(),
  paletSil: vi.fn(),
  varsayilanYaz: vi.fn(),
  kategoriler: vi.fn(),
  kategoriKaydet: vi.fn(),
  kategoriSil: vi.fn(),
  tuslar: vi.fn(),
  tusKaydet: vi.fn(),
  tusSil: vi.fn(),
  sirala: vi.fn(),
  urunAra: vi.fn(),
  sor: vi.fn(),
}))

vi.mock('@/tel/api/ayar/hizli-tus', () => ({
  hizliTusQk: {
    kok: ['ayar', 'hizli-tus'],
    paletler: () => ['ayar', 'hizli-tus', 'paletler'],
    varsayilanPalet: () => ['ayar', 'hizli-tus', 'varsayilan'],
    kategoriler: () => ['ayar', 'hizli-tus', 'kategoriler'],
    tuslar: () => ['ayar', 'hizli-tus', 'tuslar'],
  },
  hizliTusPaletleri: m.paletler,
  hizliTusVarsayilanPaletUid: m.varsayilan,
  hizliTusPaletKaydet: m.paletKaydet,
  hizliTusPaletSil: m.paletSil,
  hizliTusVarsayilanPaletYaz: m.varsayilanYaz,
  hizliTusKategorileri: m.kategoriler,
  hizliTusKategoriKaydet: m.kategoriKaydet,
  hizliTusKategoriSil: m.kategoriSil,
  hizliTuslariOku: m.tuslar,
  hizliTusKaydet: m.tusKaydet,
  hizliTusSil: m.tusSil,
  hizliTusSirala: m.sirala,
}))
vi.mock('@/tel/api/urun', async (orijinal) => ({ ...(await orijinal<typeof import('@/tel/api/urun')>()), listUrunAraSayfali: m.urunAra }))
vi.mock('@/bilesen', async (orijinal) => ({ ...(await orijinal<typeof import('@/bilesen')>()), sor: m.sor }))

import HizliTusAyarPenceresi from './HizliTusAyarPenceresi'
import TusDuzeniPenceresi from './TusDuzeniPenceresi'
import HizliTusStilPenceresi from './HizliTusStilPenceresi'
import { bosTusStili } from '@/govde/ayar/hizli-tus'

// Sanal ızgara ölçü ister; happy-dom yerleşim hesaplamaz.
function olcuTaklidi() {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 600 })
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 900 })
  HTMLElement.prototype.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: 900, bottom: 600, width: 900, height: 600, toJSON: () => ({}) })
}

const kat = (o: object = {}) => ({ uid: 'c1', ad: 'Kahvaltı', yaziRengi: '', zeminRengi: '', yaziBoyu: 0, kalin: false, resim: 'eski/resim.png', paletUid: '', layoutJson: '', ...o })
const tus = (uid: string, sira: number, ad: string, o: object = {}) => ({
  uid, kategoriUid: 'c1', urunUid: 'u-' + uid, ad, yaziRengi: '', zeminRengi: '#112233', yaziBoyu: 0, kalin: false, resim: '',
  detayMetin: '', detayRengi: '', detayBoyu: 0, detayKalin: false, sira, urunAdi: 'Ürün ' + ad, fiyat: '12.5', ...o,
})

let cizim: Cizim | null = null
beforeEach(() => {
  olcuTaklidi()
  for (const f of Object.values(m)) f.mockReset()
  m.paletler.mockResolvedValue([{ uid: 'p1', ad: 'Akşam' }])
  m.varsayilan.mockResolvedValue('')
  m.kategoriler.mockResolvedValue([kat(), kat({ uid: 'c2', ad: 'Akşam menü', paletUid: 'p1' })])
  m.tuslar.mockResolvedValue([tus('t1', 0, 'Çay'), tus('t2', 1, 'Simit')])
  for (const f of [m.paletKaydet, m.paletSil, m.varsayilanYaz, m.kategoriKaydet, m.kategoriSil, m.tusKaydet, m.tusSil, m.sirala]) f.mockResolvedValue(undefined)
  m.sor.mockResolvedValue(true)
})
afterEach(() => {
  cizim?.kaldir()
  cizim = null
})

describe('Hızlı tuş ayarı', () => {
  it('Genel paletin kategorisini, tuşlarını, önizlemeyi ve varsayılan palet metnini çizer', async () => {
    cizim = await ciz(<HizliTusAyarPenceresi kapat={() => {}} secenek={undefined} />)
    expect(metinBul('Kahvaltı')).not.toBeNull()
    expect(metinBul('Akşam menü')).toBeNull() // başka paletin kategorisi
    expect(metinBul('Satış ekranı paleti: Genel (paletsiz)')).not.toBeNull()
    expect(document.querySelectorAll('[data-onizleme="tuslar"] > div[title]').length).toBe(2)
  })

  it('Yukarı/Aşağı sırayı sunucuya yer değişmiş UID listesiyle yazar', async () => {
    cizim = await ciz(<HizliTusAyarPenceresi kapat={() => {}} secenek={undefined} />)
    await tikla(metinBul('Ürün Simit'))
    await tikla(dugmeBul('Yukarı'))
    await cizim.bosalt()
    expect(m.sirala).toHaveBeenCalledWith('c1', ['t2', 't1'])
  })

  it('kategori silme önce sorar; onaydan sonra sunucuya gider', async () => {
    cizim = await ciz(<HizliTusAyarPenceresi kapat={() => {}} secenek={undefined} />)
    await tikla(dugmeBul('Kategoriyi sil') ?? Array.from(document.querySelectorAll('button')).find((b) => b.textContent === 'Sil') ?? null)
    await cizim.bosalt()
    expect(m.sor.mock.calls[0][1]).toContain('Kahvaltı kategorisi ve tuşları silinsin mi?')
    expect(m.kategoriSil).toHaveBeenCalledWith('c1')
  })

  it('Palet ekle metin sorar ve adı sunucuya yazar', async () => {
    cizim = await ciz(<HizliTusAyarPenceresi kapat={() => {}} secenek={undefined} />)
    await tikla(dugmeBul('Palet ekle'))
    await cizim.bosalt()
    await yaz(document.querySelector('input[aria-label="Palet adı"]'), 'Kahve')
    await tikla(dugmeBul('Tamam'))
    await cizim.bosalt()
    expect(m.paletKaydet).toHaveBeenCalledWith('', 'Kahve')
  })

  it('Tuş ekle ürün seçtirir ve tuşu ürünün adıyla kaydeder', async () => {
    m.urunAra.mockResolvedValue({ satirlar: [{ uid: 'urun-9', code: 'K9', name: 'Gözleme', barkod: '123', satisFiyat: { metin: () => '30' }, posFiyat: null }], toplam: 1 })
    cizim = await ciz(<HizliTusAyarPenceresi kapat={() => {}} secenek={undefined} />)
    await tikla(dugmeBul('Tuş ekle'))
    await cizim.bosalt()
    await tikla(metinBul('Gözleme'))
    await tikla(dugmeBul('Tamam'))
    await cizim.bosalt()
    expect(m.tusKaydet).toHaveBeenCalledTimes(1)
    const [uid, girdi] = m.tusKaydet.mock.calls[0]
    expect(uid).toBe('')
    expect(girdi).toMatchObject({ categoryUid: 'c1', productUid: 'urun-9', productName: 'Gözleme' })
  })

  it('Tuş Düzeni varsayılana eşitse kategoriyi BOŞ düzenle yazar ve kayıtlı resim yolunu korur', async () => {
    cizim = await ciz(<HizliTusAyarPenceresi kapat={() => {}} secenek={undefined} />)
    await tikla(dugmeBul('Tuş Düzeni'))
    await cizim.bosalt()
    expect(metinBul('Tuş Düzeni — Kahvaltı')).not.toBeNull()
    await tikla(dugmeBul('Kaydet'))
    await cizim.bosalt()
    expect(m.kategoriKaydet).toHaveBeenCalledTimes(1)
    const [uid, girdi] = m.kategoriKaydet.mock.calls[0]
    expect(uid).toBe('c1')
    expect(girdi).toMatchObject({ layoutJson: '', imagePath: 'eski/resim.png', name: 'Kahvaltı' })
  })

  it('varsayılandan farklı düzen JSON olarak yazılır', async () => {
    cizim = await ciz(<HizliTusAyarPenceresi kapat={() => {}} secenek={undefined} />)
    await tikla(dugmeBul('Tuş Düzeni'))
    await cizim.bosalt()
    await yaz(document.querySelector('input[aria-label="Fiyat — Boşluk"]'), '5')
    await tikla(dugmeBul('Kaydet'))
    await cizim.bosalt()
    const girdi = m.kategoriKaydet.mock.calls[0][1]
    expect(JSON.parse(girdi.layoutJson).fiyat.bosluk).toBe(5)
  })
})

describe('Tuş düzeni penceresi', () => {
  it('yalnız ad, ikinci satır ve fiyat grupları vardır (resim grubu yok); örnek tuş önizlemesi çizilir', async () => {
    cizim = await ciz(<TusDuzeniPenceresi kategoriAdi="Kahvaltı" yerlesim={VARSAYILAN_TUS_YERLESIMI} kapat={() => {}} />)
    const anahtarlar = Array.from(document.querySelectorAll('[data-ozellik]')).map((e) => e.getAttribute('data-ozellik'))
    expect(anahtarlar).toHaveLength(12)
    expect(anahtarlar.some((a) => a?.startsWith('resim'))).toBe(false)
    expect(metinBul('Tuş Düzeni — Kahvaltı')).not.toBeNull()
    const onizleme = document.querySelector<HTMLElement>('[data-onizleme="tus"]')
    expect(onizleme?.textContent).toContain('Filtre Kahve Büyük Boy')
    expect(onizleme?.textContent).toContain('₺ 12,50')
  })

  it('Kaydet düzeni döndürür; resim öğesi ve boyu mevcut düzenden aynen taşınır', async () => {
    const kapat = vi.fn()
    const mevcut = { ...VARSAYILAN_TUS_YERLESIMI, resimBoyu: 70, resim: { goster: true, konum: 'zemin' as const, bosluk: 3, sira: 2 } }
    cizim = await ciz(<TusDuzeniPenceresi kategoriAdi="K" yerlesim={mevcut} kapat={kapat} />)
    await yaz(document.querySelector('input[aria-label="İkinci Satır — Boşluk"]'), '7')
    await tikla(dugmeBul('Kaydet'))
    expect(kapat).toHaveBeenCalledTimes(1)
    const y = kapat.mock.calls[0][0]
    expect(y.detay.bosluk).toBe(7)
    expect(y.resim).toEqual(mevcut.resim)
    expect(y.resimBoyu).toBe(70)
  })
})

describe('Hızlı tuş stili', () => {
  it('kategori kipinde ikinci satır grubu yoktur; tuş kipinde vardır', async () => {
    cizim = await ciz(<HizliTusStilPenceresi baslik="K" kategori ilk={{ stil: bosTusStili('a'), paletUid: '' }} paletler={[]} kapat={() => {}} />)
    expect(document.querySelector('[data-ozellik="detayMetin"]')).toBeNull()
    cizim.kaldir()
    cizim = await ciz(<HizliTusStilPenceresi baslik="T" kategori={false} ilk={{ stil: bosTusStili('a'), paletUid: '' }} paletler={[]} kapat={() => {}} />)
    expect(document.querySelector('[data-ozellik="detayMetin"]')).not.toBeNull()
  })

  it('boş ad ve bozuk renk bantta reddedilir; geçerli girdi döndürülür', async () => {
    const kapat = vi.fn()
    cizim = await ciz(<HizliTusStilPenceresi baslik="K" kategori ilk={{ stil: bosTusStili(''), paletUid: '' }} paletler={[]} kapat={kapat} />)
    await tikla(dugmeBul('Kaydet'))
    expect(document.querySelector('[role="status"], [role="alert"]')?.textContent).toContain('Ad boş olamaz')
    expect(kapat).not.toHaveBeenCalled()
    await yaz(document.querySelector('input[aria-label="Ad"]'), 'Tatlı')
    await yaz(document.querySelector('input[aria-label="Zemin rengi"]'), 'kirmizi')
    await tikla(dugmeBul('Kaydet'))
    expect(document.querySelector('[role="status"], [role="alert"]')?.textContent).toContain('renk #RRGGBB')
    await yaz(document.querySelector('input[aria-label="Zemin rengi"]'), '#ff0000')
    await tikla(dugmeBul('Kaydet'))
    expect(kapat).toHaveBeenCalledTimes(1)
    expect(kapat.mock.calls[0][0].stil).toMatchObject({ ad: 'Tatlı', zeminRengi: '#ff0000' })
  })
})
