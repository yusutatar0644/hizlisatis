// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bekle, ciz, dugmeBul, metinBul, tikla, yaz, type Cizim } from '@/kabuk/arka-ofis/ortak/test-araclari'
import { Para } from '@/govde/ortak/para'
import type { FiyatListesiTanimi } from '@/govde/arka-ofis/fiyat-listeleri/fiyat-listesi'
import type { FiyatSatiri } from '@/govde/arka-ofis/fiyat-listeleri/fiyat-satiri'
import { t } from '@/metin'

const m = vi.hoisted(() => ({
  listeler: vi.fn(),
  listeKaydet: vi.fn(),
  listeSil: vi.fn(),
  satirlar: vi.fn(),
  kademeler: vi.fn(),
  satirKaydet: vi.fn(),
  satirSil: vi.fn(),
  formulOnizle: vi.fn(),
  topluOnizle: vi.fn(),
  topluKuyrukla: vi.fn(),
  isBekle: vi.fn(),
  kosullar: vi.fn(),
  kosulKaydet: vi.fn(),
  kategoriler: vi.fn(),
  sor: vi.fn(),
}))

vi.mock('@/tel/api/arka-ofis/fiyat-listeleri/fiyat-listesi', () => {
  const kok = ['ao-fiyat-listeleri']
  return {
    qk: {
      kok,
      listeler: () => [...kok, 'listeler'],
      satirlar: (l: string) => [...kok, 'satirlar', l],
      kademeler: (l: string, u: string) => [...kok, 'kademeler', l, u],
      odemeKosullari: (l: string) => [...kok, 'odeme-kosullari', l],
    },
    fiyatListeleri: m.listeler,
    fiyatListesiKaydet: m.listeKaydet,
    fiyatListesiSil: m.listeSil,
    fiyatSatirlari: m.satirlar,
    fiyatKademeleri: m.kademeler,
    fiyatSatirKaydet: m.satirKaydet,
    fiyatSatirSil: m.satirSil,
    fiyatFormulOnizle: m.formulOnizle,
    fiyatTopluOnizle: m.topluOnizle,
    fiyatTopluKuyrukla: m.topluKuyrukla,
    isBekle: m.isBekle,
    listeOdemeKosullari: m.kosullar,
    listeOdemeKosuluKaydet: m.kosulKaydet,
  }
})
vi.mock('@/tel/api/arka-ofis/kategoriler/kategori', () => ({
  qk: { kok: ['ao-kategoriler'], liste: () => ['ao-kategoriler', 'liste'], adYazimi: () => ['ao-kategoriler', 'ad-yazimi'] },
  kategoriler: m.kategoriler,
}))
vi.mock('@/bilesen', async orijinal => ({ ...(await orijinal<typeof import('@/bilesen')>()), sor: m.sor }))

import FiyatListeleriPenceresi from './FiyatListeleriPenceresi'
import FiyatListesiCalismaPenceresi from './FiyatListesiCalismaPenceresi'

const p = (s: string) => Para.oku(s)

function liste(uid: string, ad: string, ek: Partial<FiyatListesiTanimi> = {}): FiyatListesiTanimi {
  return {
    uid, ad, aciklama: '', durum: true, baslangic: '', bitis: '', fiyatSayisi: 2, varsayilanFormul: '', hizliSatistaGoster: false,
    hizliSatisSirasi: 0, listeIskontosu: null, magazaUid: '', magazaAdi: '', ...ek,
  }
}

function satir(urunUid: string, ad: string, ek: Partial<FiyatSatiri> = {}): FiyatSatiri {
  return {
    urunUid, kod: urunUid.toUpperCase(), ad, kartFiyati: p('100'), kartAlisi: p('60'), satirVar: false, satirUid: '', fiyatTuru: 0,
    sabitFiyat: null, formul: '', karsilastirmaFiyati: null, efektifFiyat: null, efektifKatman: 'yok', kademeSayisi: 0, kdvOrani: '20',
    kdvDahil: true, fiyatKdvDahil: null, fiyatKdvHaric: null, formulHatasi: '', iskontoOrani: null, ...ek,
  }
}

const LISTELER = [liste('toptan', 'Toptan', { varsayilanFormul: 's*0,9' }), liste('kampanya', 'Kampanya', { durum: false })]
const SATIRLAR = [
  satir('cay', 'Çay', { efektifKatman: 'liste', efektifFiyat: p('90') }),
  satir('kahve', 'Kahve', { satirVar: true, satirUid: 's1', sabitFiyat: p('150'), efektifFiyat: p('150'), efektifKatman: 'liste' }),
  satir('su', 'Su'),
]

// Sanal ızgara ölçü ister; happy-dom yerleşim hesaplamaz.
function olcuTaklidi() {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 600 })
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 900 })
  HTMLElement.prototype.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: 900, bottom: 600, width: 900, height: 600, toJSON: () => ({}) })
}

const satirlar = () => Array.from(document.querySelectorAll<HTMLElement>('[role="grid"] [role="row"]')).filter(r => !r.querySelector('[role="columnheader"]'))
const girdi = (etiket: string) => document.querySelector<HTMLInputElement>(`input[aria-label="${etiket}"]`)
/** Metni tam olarak bu olan düğme ("Ekle" ile "Alan Ekle" karışmasın). */
const tamDugme = (metin: string) => Array.from(document.querySelectorAll('button')).find(b => (b.textContent ?? '').trim() === metin) ?? null

let cizim: Cizim | null = null
beforeEach(() => {
  olcuTaklidi()
  for (const f of Object.values(m)) f.mockReset()
  m.listeler.mockResolvedValue(LISTELER)
  m.satirlar.mockResolvedValue(SATIRLAR)
  m.kademeler.mockResolvedValue([])
  m.kosullar.mockResolvedValue([])
  m.kategoriler.mockResolvedValue([])
  m.formulOnizle.mockResolvedValue({ sonuc: p('120'), taban: p('100'), hata: '' })
  m.sor.mockResolvedValue(true)
})
afterEach(() => {
  cizim?.kaldir()
  cizim = null
})

describe('FiyatListeleriPenceresi', { timeout: 30_000 }, () => {
  it('açılır, tanımları listeler; arama ad ve formülde süzer', async () => {
    cizim = await ciz(<FiyatListeleriPenceresi secenek={undefined} kapat={() => {}} />)
    await bekle(() => satirlar().length === 2)
    expect(satirlar()[0].textContent).toContain('Toptan')
    expect(satirlar()[1].textContent).toContain('Pasif')
    await yaz(girdi(t('FiyatListeleri.AraIpucu')), 'S*0')
    await bekle(() => satirlar().length === 1)
    expect(satirlar()[0].textContent).toContain('Toptan')
  })

  it('✎ kartı açar; kayıt tanımı yazar ve listeyi tazeler', async () => {
    m.listeKaydet.mockImplementation(async (uid: string, g: { name: string }) => liste(uid, g.name))
    cizim = await ciz(<FiyatListeleriPenceresi secenek={undefined} kapat={() => {}} />)
    await bekle(() => satirlar().length === 2)
    await tikla(satirlar()[0].querySelector('[data-hucre-dugmesi]'))
    await bekle(() => girdi(t('FiyatListesiKarti.Ad')) !== null)
    expect(girdi(t('FiyatListesiKarti.Ad'))?.value).toBe('Toptan')
    // Ad boşken kayıt reddedilir.
    await yaz(girdi(t('FiyatListesiKarti.Ad')), ' ')
    await tikla(tamDugme(t('tb.Common.Save')))
    await bekle(() => metinBul('Liste adı zorunludur.') !== null)
    expect(m.listeKaydet).not.toHaveBeenCalled()

    await yaz(girdi(t('FiyatListesiKarti.Ad')), 'Toptan 2')
    await tikla(tamDugme(t('tb.Common.Save')))
    await bekle(() => m.listeKaydet.mock.calls.length === 1)
    expect(m.listeKaydet.mock.calls[0][0]).toBe('toptan')
    expect(m.listeKaydet.mock.calls[0][1]).toMatchObject({ name: 'Toptan 2', defaultFormula: 's*0,9', defaultDiscountPercent: '' })
    await bekle(() => metinBul(t('FiyatListeleri.Guncellendi')) !== null)
    expect(m.listeler.mock.calls.length).toBeGreaterThanOrEqual(2)
  })

  it('satıra tıklamak listenin çalışma sayfasını açar', async () => {
    cizim = await ciz(<FiyatListeleriPenceresi secenek={undefined} kapat={() => {}} />)
    await bekle(() => satirlar().length === 2)
    await tikla(satirlar()[0].querySelector('[role="gridcell"], div') ?? satirlar()[0])
    await bekle(() => m.satirlar.mock.calls.length > 0)
    expect(m.satirlar).toHaveBeenCalledWith('toptan')
    await bekle(() => metinBul('Kahve') !== null)
  })
})

describe('FiyatListesiCalismaPenceresi', { timeout: 30_000 }, () => {
  it('açılır; durum süzgeci ve arama satırları daraltır', async () => {
    cizim = await ciz(<FiyatListesiCalismaPenceresi ilkListeUid="toptan" kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    expect(m.satirlar).toHaveBeenCalledWith('toptan')
    await tikla(dugmeBul(t('FiyatCalisma.Ozel', 1)))
    await bekle(() => satirlar().length === 1)
    expect(satirlar()[0].textContent).toContain('Kahve')
    await tikla(dugmeBul(t('FiyatCalisma.Tumu', 3)))
    await yaz(girdi(t('FiyatCalisma.AraIpucu')), 'su')
    await bekle(() => satirlar().length === 1)
    expect(satirlar()[0].textContent).toContain('Su')
  })

  it('✎ satır kartını açar; sabit fiyat kaydı satırları tazeler', async () => {
    m.satirKaydet.mockResolvedValue(undefined)
    cizim = await ciz(<FiyatListesiCalismaPenceresi ilkListeUid="toptan" kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    await tikla(satirlar()[0].querySelector('[data-hucre-dugmesi]'))
    await bekle(() => girdi(t('FiyatSatiri.Fiyat')) !== null)
    expect(girdi(t('FiyatSatiri.Fiyat'))?.value).toBe('90,00')
    expect(m.kademeler).toHaveBeenCalledWith('toptan', 'cay')

    await yaz(girdi(t('FiyatSatiri.Fiyat')), 'abc')
    await tikla(tamDugme(t('tb.Common.Save')))
    await bekle(() => metinBul('Geçerli bir fiyat girin (negatif olamaz).') !== null)
    expect(m.satirKaydet).not.toHaveBeenCalled()

    await yaz(girdi(t('FiyatSatiri.Fiyat')), '95,50')
    await tikla(tamDugme(t('tb.Common.Save')))
    await bekle(() => m.satirKaydet.mock.calls.length === 1)
    const istek = m.satirKaydet.mock.calls[0][0]
    expect(istek).toMatchObject({ listUid: 'toptan', productUid: 'cay', kind: 'net', formula: '' })
    expect(p(istek.value).esit(p('95.5'))).toBe(true)
    await bekle(() => metinBul(t('FiyatSatiri.OzelKaydedildi')) !== null)
    expect(m.satirlar.mock.calls.length).toBeGreaterThanOrEqual(2)
  })

  it('ifade önizlemesi sunucudan gelir', async () => {
    cizim = await ciz(<FiyatListesiCalismaPenceresi ilkListeUid="toptan" kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    await tikla(satirlar()[2].querySelector('[data-hucre-dugmesi]'))
    await bekle(() => dugmeBul(t('FiyatSatiri.Ifade')) !== null)
    await tikla(tamDugme(t('FiyatSatiri.Ifade')))
    await yaz(girdi(t('FiyatSatiri.IfadeEtiket')), 'a*2')
    await bekle(() => m.formulOnizle.mock.calls.length === 1, 3000)
    expect(m.formulOnizle).toHaveBeenCalledWith('su', 'a*2')
    await bekle(() => metinBul(t('FiyatSatiri.Onizleme', '100,00', '120,00')) !== null)
  })

  it('toplu işlem: önizleme kapısı, bayatlama ve kuyrukla uygulama', async () => {
    m.topluOnizle.mockResolvedValue({
      etkilenen: 3,
      atlanan: 1,
      onizleme: true,
      ornekler: [{ urunUid: 'cay', kod: 'CAY', ad: 'Çay', eskiFiyat: p('90'), yeniFiyat: p('81'), eskiIskonto: null, yeniIskonto: null }],
    })
    m.topluKuyrukla.mockResolvedValue('is-1')
    m.isBekle.mockResolvedValue({ durum: 2, sonucJson: '{"affected":3}', hata: '' })
    cizim = await ciz(<FiyatListesiCalismaPenceresi ilkListeUid="toptan" kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    await tikla(dugmeBul(t('FiyatCalisma.TopluIslem')))
    await bekle(() => girdi(t('FiyatToplu.Formul')) !== null)

    const uygula = () => tamDugme(t('FiyatToplu.Uygula', '3')) ?? tamDugme(t('FiyatToplu.Uygula', '0'))
    expect(uygula()?.disabled).toBe(true)
    await yaz(girdi(t('FiyatToplu.Formul')), '-%10')
    await tikla(tamDugme(t('FiyatToplu.Onizle')))
    await bekle(() => m.topluOnizle.mock.calls.length === 1)
    expect(m.topluOnizle.mock.calls[0][0]).toMatchObject({ listUid: 'toptan', operation: 'formul', formula: '-%10', productUids: [], categoryUid: '' })
    await bekle(() => metinBul(t('FiyatToplu.EtkilenecekAtlanacak', 3, 1)) !== null)
    expect(document.querySelector('[data-sonuc-baslik]')?.textContent).toBe(t('FiyatToplu.OnizlemeBaslik', '3') + t('FiyatToplu.Atlandi', '1'))
    expect(tamDugme(t('FiyatToplu.Uygula', '3'))?.disabled).toBe(false)

    // Form önizlenenden ayrılınca önizleme bayatlar.
    await yaz(girdi(t('FiyatToplu.Formul')), '-%20')
    await bekle(() => document.querySelector('[data-sonuc]') === null)
    expect(tamDugme(t('FiyatToplu.Uygula', '0'))?.disabled).toBe(true)
    await yaz(girdi(t('FiyatToplu.Formul')), '-%10')
    await bekle(() => tamDugme(t('FiyatToplu.Uygula', '3'))?.disabled === false)

    await tikla(tamDugme(t('FiyatToplu.Uygula', '3')))
    await bekle(() => m.isBekle.mock.calls.length === 1)
    expect(m.topluKuyrukla.mock.calls[0][0]).toMatchObject({ formula: '-%10' })
    expect(m.isBekle.mock.calls[0][0]).toBe('is-1')
    await bekle(() => metinBul(t('FiyatToplu.Guncellendi', 3)) !== null)
    expect(girdi(t('FiyatToplu.Formul'))).toBeNull()
  })

  it('toplu işlem: başarısız iş bantta kalır, pencere açık kalır', async () => {
    m.topluOnizle.mockResolvedValue({ etkilenen: 2, atlanan: 0, onizleme: true, ornekler: [] })
    m.topluKuyrukla.mockResolvedValue('is-2')
    m.isBekle.mockResolvedValue({ durum: 3, sonucJson: '', hata: 'formül çözülemedi' })
    cizim = await ciz(<FiyatListesiCalismaPenceresi ilkListeUid="toptan" kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    await tikla(dugmeBul(t('FiyatCalisma.TopluIslem')))
    await bekle(() => girdi(t('FiyatToplu.Formul')) !== null)
    await yaz(girdi(t('FiyatToplu.Formul')), 'a*1,3')
    await tikla(tamDugme(t('FiyatToplu.Onizle')))
    await bekle(() => tamDugme(t('FiyatToplu.Uygula', '2'))?.disabled === false)
    await tikla(tamDugme(t('FiyatToplu.Uygula', '2')))
    await bekle(() => metinBul(t('FiyatToplu.Basarisiz', 'formül çözülemedi')) !== null)
    expect(girdi(t('FiyatToplu.Formul'))).not.toBeNull()
  })
})
