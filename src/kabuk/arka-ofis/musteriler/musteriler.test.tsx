// @vitest-environment happy-dom
import { create } from '@bufbuild/protobuf'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bekle, ciz, dugmeBul, metinBul, sahteOturum, tikla, tus, yaz, type Cizim } from '@/kabuk/arka-ofis/ortak/test-araclari'
import { Para } from '@/govde/ortak/para'
import { PartnerSchema } from '@/tel/rpc/ticari/v1/cari/ortak_cari_pb'
import type { MusteriListeSatiri } from '@/tel/api/arka-ofis/musteriler/liste'
import { t } from '@/metin'

const m = vi.hoisted(() => ({
  sayfa: vi.fn(),
  getir: vi.fn(),
  kaydet: vi.fn(),
  sil: vi.fn(),
  defter: vi.fn(),
  hesaplar: vi.fn(),
  hareketKaydet: vi.fn(),
  sayaclar: vi.fn(),
  kodUret: vi.fn(),
  bos: vi.fn(),
  boyutlar: vi.fn(),
  sablonlar: vi.fn(),
  sor: vi.fn(),
}))

vi.mock('@/tel/api/arka-ofis/musteriler/liste', async orijinal => ({
  ...(await orijinal<typeof import('@/tel/api/arka-ofis/musteriler/liste')>()),
  musteriSayfasi: m.sayfa,
  musteriGetir: m.getir,
  musteriKaydet: m.kaydet,
  musteriSil: m.sil,
}))
vi.mock('@/tel/api/arka-ofis/musteriler/defter', async orijinal => ({
  ...(await orijinal<typeof import('@/tel/api/arka-ofis/musteriler/defter')>()),
  cariDefteriGetir: m.defter,
}))
vi.mock('@/tel/api/arka-ofis/musteriler/hareket', async orijinal => ({
  ...(await orijinal<typeof import('@/tel/api/arka-ofis/musteriler/hareket')>()),
  hareketHesaplari: m.hesaplar,
  cariHareketKaydet: m.hareketKaydet,
}))
vi.mock('@/tel/api/arka-ofis/musteriler/destek', () => ({
  fiyatListeleri: m.bos,
  odemeKosullari: m.bos,
  personeller: m.bos,
  dovizBirimleri: m.bos,
  etiketBoyutlari: m.boyutlar,
  etiketDegerleri: m.bos,
  cariSayaclari: m.sayaclar,
  cariKoduUret: m.kodUret,
}))
vi.mock('@/tel/api/arka-ofis/musteriler/ekstre', () => ({ ekstreSablonlari: m.sablonlar, ekstreBasimiHazirla: vi.fn() }))
vi.mock('@/bilesen', async orijinal => ({ ...(await orijinal<typeof import('@/bilesen')>()), sor: m.sor }))

import MusterilerPenceresi from './MusterilerPenceresi'

const p = (s: string) => Para.oku(s)

function musteri(uid: string, kod: string, unvan: string, ek: Partial<MusteriListeSatiri> = {}): MusteriListeSatiri {
  return {
    uid,
    kod,
    unvan,
    resmiAd: '',
    yetkili: '',
    vergiNo: '',
    grupAdi: 'Müşteriler',
    bolge: 'Merkez',
    cepTel: '',
    telefon: '',
    email: '',
    sehir: '',
    siniflandirma: '',
    riskLimiti: null,
    paraKodu: 1,
    doviz: 'TL',
    aktif: true,
    bakiye: p('100'),
    ...ek,
  }
}

const LISTE = [
  musteri('c1', 'M001', 'Ayşe Tekstil', { bakiye: p('1250.5') }),
  musteri('c2', 'M002', 'Mehmet Gıda', { bakiye: p('-20'), paraKodu: 2, doviz: 'USD' }),
  musteri('c3', 'M003', 'Eski Cari', { aktif: false, bakiye: null }),
]

function olcuTaklidi() {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 600 })
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 900 })
  HTMLElement.prototype.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: 900, bottom: 600, width: 900, height: 600, toJSON: () => ({}) })
}

const satirlar = () => Array.from(document.querySelectorAll<HTMLElement>('[role="row"].izgara-satir'))
const girdi = (etiket: string) => document.querySelector<HTMLInputElement>(`input[aria-label="${etiket}"]`)
const tamDugme = (metin: string) => Array.from(document.querySelectorAll('button')).find(b => (b.textContent ?? '').trim() === metin) ?? null
const isaretle = async (i: number) => tikla(satirlar()[i].querySelector('input[aria-label="Seç"]'))

let cizim: Cizim | null = null
beforeEach(() => {
  olcuTaklidi()
  for (const f of Object.values(m)) f.mockReset()
  m.sayfa.mockImplementation(async (arama: string, durum: number) => {
    const s = LISTE.filter(x => (durum === 1 ? x.aktif : durum === 2 ? !x.aktif : true) && x.unvan.toLocaleLowerCase('tr').includes(arama.toLocaleLowerCase('tr')))
    return { satirlar: s, toplam: s.length }
  })
  m.getir.mockImplementation(async (uid: string) =>
    uid === 'c1'
      ? create(PartnerSchema, { uid: 'c1', code: 'M001', name: 'Ayşe Tekstil', status: true, curCode: 1, revision: 3n, phones: [{ rowKey: 5n, phone: '0212', note: 'Telefon' }] })
      : null,
  )
  m.defter.mockResolvedValue({ satirlar: [], toplamlar: [], paraKodu: 1, yerelKapama: null })
  m.hesaplar.mockResolvedValue([
    { uid: 'k1', kod: 'K01', ad: 'Merkez Kasa', tip: 'kasa', aktif: true, paraKodu: 1 },
    { uid: 'b1', kod: 'B01', ad: 'Ziraat', tip: 'banka', aktif: true, paraKodu: 1 },
  ])
  m.sayaclar.mockResolvedValue([{ uid: 'say-1', onek: 'M' }])
  m.kodUret.mockResolvedValue('M004')
  m.bos.mockResolvedValue([])
  m.boyutlar.mockResolvedValue([])
  m.sablonlar.mockResolvedValue({ sablonlar: [], secim: 'default' })
  m.sor.mockResolvedValue(true)
})
afterEach(() => {
  cizim?.kaldir()
  cizim = null
})

describe('MusterilerPenceresi', { timeout: 30_000 }, () => {
  it('açılır, sunucu sayfasını listeler; bakiye ve döviz gösterilir', async () => {
    cizim = await ciz(<MusterilerPenceresi secenek={undefined} kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    expect(metinBul(t('Musteriler.Baslik'))).not.toBeNull()
    expect(m.sayfa).toHaveBeenCalledWith('', 0, 1)
    expect(satirlar()[0].textContent).toContain('Ayşe Tekstil')
    expect(satirlar()[0].textContent).toContain('1.250,50')
    expect(satirlar()[1].textContent).toContain('USD')
    expect(satirlar()[2].textContent).toContain('—')
  })

  it('arama gecikmeyle sunucuya gider; durum süzgeci sorguyu değiştirir', async () => {
    cizim = await ciz(<MusterilerPenceresi secenek={undefined} kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    await yaz(girdi(t('CariHesap.MusteriAra')), 'mehmet')
    await bekle(() => m.sayfa.mock.calls.some(c => c[0] === 'mehmet'))
    await bekle(() => satirlar().length === 1)
    expect(satirlar()[0].textContent).toContain('Mehmet Gıda')
    await yaz(girdi(t('CariHesap.MusteriAra')), '')
    await bekle(() => satirlar().length === 3)
    await tikla(tamDugme(t('Hesaplar.Pasif')))
    await bekle(() => m.sayfa.mock.calls.some(c => c[1] === 2))
    await bekle(() => satirlar().length === 1)
    expect(satirlar()[0].textContent).toContain('Eski Cari')
  })

  it('döviz modülü kapalıyken Döviz sütunu çizilmez', async () => {
    cizim = await ciz(<MusterilerPenceresi secenek={undefined} kapat={() => {}} />, { oturum: sahteOturum({ modulAcik: () => false }) })
    await bekle(() => satirlar().length === 3)
    expect(satirlar()[1].textContent).not.toContain('USD')
  })

  it('Yeni Müşteri: ünvan zorunlu, sayaçtan kod alınır, kart kaydedilir ve liste tazelenir', async () => {
    m.kaydet.mockImplementation(async () => create(PartnerSchema, { uid: 'c9', name: 'Yeni Cari' }))
    cizim = await ciz(<MusterilerPenceresi secenek={undefined} kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    await tikla(dugmeBul(t('Musteriler.Yeni')))
    await bekle(() => girdi(t('MusteriKarti.Unvan')) !== null)

    await tikla(tamDugme(t('tb.Common.Save')))
    await bekle(() => metinBul(t('MusteriKarti.UnvanZorunlu')) !== null)
    expect(m.kaydet).not.toHaveBeenCalled()

    await tikla(dugmeBul(t('UrunKarti.KodUret')))
    await bekle(() => girdi(t('MusteriKarti.Kod'))?.value === 'M004')
    expect(m.kodUret).toHaveBeenCalledWith('say-1')
    await yaz(girdi(t('MusteriKarti.Unvan')), 'Yeni Cari')
    await yaz(girdi(t('MusteriKarti.SabitTelefon')), '0212 000')
    // Ekstra telefon: numara ve Enter.
    await yaz(girdi(t('MusteriKarti.EkTelefonIpucu')), '0216 999')
    await tus(girdi(t('MusteriKarti.EkTelefonIpucu')), 'Enter')
    await bekle(() => document.querySelectorAll('[data-ek-telefon]').length === 1)

    m.sayfa.mockClear()
    await tikla(tamDugme(t('tb.Common.Save')))
    await bekle(() => m.kaydet.mock.calls.length === 1)
    const k = m.kaydet.mock.calls[0][0] as { uid: string; kod: string; unvan: string; telefon: string; ekstraTelefonlar: { numara: string }[] }
    expect(k.uid).toBe('')
    expect(k.kod).toBe('M004')
    expect(k.unvan).toBe('Yeni Cari')
    expect(k.telefon).toBe('0212 000')
    expect(k.ekstraTelefonlar.map(x => x.numara)).toEqual(['0216 999'])
    await bekle(() => metinBul(t('Musteriler.Kaydedildi', 'Yeni Cari')) !== null)
    await bekle(() => m.sayfa.mock.calls.length > 0)
    expect(girdi(t('MusteriKarti.Unvan'))).toBeNull()
  })

  it('Düzelt kartı sunucunun tam kaydıyla açar ve günceller', async () => {
    m.kaydet.mockImplementation(async () => create(PartnerSchema, { uid: 'c1', name: 'Ayşe Tekstil A.Ş.' }))
    cizim = await ciz(<MusterilerPenceresi secenek={undefined} kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    await isaretle(0)
    await tikla(tamDugme(t('Musteriler.Duzenle')))
    await bekle(() => girdi(t('MusteriKarti.Unvan'))?.value === 'Ayşe Tekstil')
    expect(m.getir).toHaveBeenCalledWith('c1')
    expect(girdi(t('MusteriKarti.SabitTelefon'))?.value).toBe('0212')
    await yaz(girdi(t('MusteriKarti.Unvan')), 'Ayşe Tekstil A.Ş.')
    await tikla(tamDugme(t('MusteriKarti.Guncelle')))
    await bekle(() => m.kaydet.mock.calls.length === 1)
    const k = m.kaydet.mock.calls[0][0] as { uid: string; unvan: string; mevcut: { revision: bigint } }
    expect(k.uid).toBe('c1')
    expect(k.unvan).toBe('Ayşe Tekstil A.Ş.')
    expect(k.mevcut.revision).toBe(3n)
  })

  it('kartta ek adres eklenir, ★ ile varsayılan yapılır ve karta yazılır', async () => {
    m.kaydet.mockImplementation(async () => create(PartnerSchema, { uid: 'c9', name: 'Adresli' }))
    cizim = await ciz(<MusterilerPenceresi secenek={undefined} kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    await tikla(dugmeBul(t('Musteriler.Yeni')))
    await bekle(() => girdi(t('MusteriKarti.Unvan')) !== null)
    await yaz(girdi(t('MusteriKarti.Unvan')), 'Adresli')
    expect(metinBul(t('MusteriKarti.EkAdresYok'))).not.toBeNull()

    await tikla(tamDugme(t('MusteriKarti.AdresEkle')))
    await bekle(() => girdi(t('MusteriKarti.AdresBasligi')) !== null)
    await yaz(girdi(t('MusteriKarti.AdresBasligi')), 'Depo')
    await yaz(girdi(t('MusteriKarti.Adres')), 'Sanayi Sk. 3')
    await tikla(tamDugme(t('MusteriKarti.Tamam')))
    await bekle(() => document.querySelectorAll('[data-diger-adres]').length === 1)
    expect(document.querySelector('[data-diger-adres]')?.textContent).toContain('Depo')

    await tikla(dugmeBul(t('MusteriKarti.VarsayilanYapIpucu')))
    await bekle(() => document.querySelectorAll('[data-diger-adres]').length === 0)
    expect(girdi(t('MusteriKarti.SevkAdresi'))?.value).toBe('Sanayi Sk. 3')

    await tikla(tamDugme(t('tb.Common.Save')))
    await bekle(() => m.kaydet.mock.calls.length === 1)
    const k = m.kaydet.mock.calls[0][0] as { adresler: { baslik: string; varsayilan: boolean }[] }
    expect(k.adresler).toEqual([expect.objectContaining({ baslik: 'Depo', varsayilan: true })])
  })

  it('kart sunucuda yoksa açılmaz, bant söyler', async () => {
    cizim = await ciz(<MusterilerPenceresi secenek={undefined} kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    await isaretle(1)
    await tikla(tamDugme(t('Musteriler.Duzenle')))
    await bekle(() => metinBul(t('Musteriler.Bulunamadi')) !== null)
    expect(girdi(t('MusteriKarti.Unvan'))).toBeNull()
  })

  it('hareket panelinde Nakit Tahsilat: cari hareket kaydedilir; tek müşteri kuralı uygulanır', async () => {
    m.hareketKaydet.mockResolvedValue({ uid: 'o1', belgeNo: 'M-TH-2026-5' })
    cizim = await ciz(<MusterilerPenceresi secenek={undefined} kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    await isaretle(0)
    await isaretle(1)
    await tikla(document.querySelector('[data-hareket="1047"]'))
    await bekle(() => metinBul(t('Musteriler.TekSatir', 2)) !== null)
    await isaretle(1)

    await tikla(document.querySelector('[data-hareket="1047"]'))
    await bekle(() => girdi(t('CariHareket.Tutar')) !== null)
    await cizim.bosalt()
    await yaz(girdi(t('CariHareket.Tutar')), '150,25')
    await tus(girdi(t('CariHareket.Tutar')), 'Enter')
    await bekle(() => m.hareketKaydet.mock.calls.length === 1)
    const g = m.hareketKaydet.mock.calls[0][0] as { musteriUid: string; evrakTuru: number; hesapUid: string; tutar: Para }
    expect(g.musteriUid).toBe('c1')
    expect(g.evrakTuru).toBe(1047)
    expect(g.hesapUid).toBe('k1')
    expect(g.tutar.esit(p('150.25'))).toBe(true)
    await bekle(() => metinBul(/M-TH-2026-5/) !== null)
    expect(girdi(t('CariHareket.Tutar'))).toBeNull()
  })

  it('açılır menü ve fatura girişi yoktur; tahsilat ve ödeme türleri panelde düğmedir', async () => {
    cizim = await ciz(<MusterilerPenceresi secenek={undefined} kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    expect(dugmeBul(t('Musteriler.Fatura'))).toBeNull()
    // Izgaranın sütun/tablo menüleri kalır; tahsilat, ödeme ve fatura açılır menüsü yoktur.
    const menuler = Array.from(document.querySelectorAll('[aria-haspopup="menu"]')).map(e => `${e.textContent ?? ''} ${e.getAttribute('title') ?? ''}`)
    expect(menuler.filter(m => /Tahsilat|Ödeme|Fatura/.test(m))).toEqual([])
    const turler = Array.from(document.querySelectorAll('[data-hareket-paneli] [data-hareket]')).map(d => Number(d.getAttribute('data-hareket')))
    expect(turler).toEqual([1047, 1048, 1052, 1053, 1049, 1050, 1051, 1054])
    expect(tamDugme(t('Musteriler.Ekstre'))).not.toBeNull()
  })

  it('Sil onaylanınca işaretli kartları siler', async () => {
    m.sil.mockResolvedValue(undefined)
    cizim = await ciz(<MusterilerPenceresi secenek={undefined} kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    await isaretle(0)
    await isaretle(2)
    await tikla(tamDugme(t('Musteriler.SilSayili', 2)))
    await bekle(() => m.sil.mock.calls.length === 2)
    expect(m.sil.mock.calls.map(c => c[0])).toEqual(['c1', 'c3'])
    await bekle(() => metinBul(t('Musteriler.TopluSilindi', 2)) !== null)
  })

  it('satıra dokunmak detayı açar; Listeye Dön ızgaraya döner', async () => {
    cizim = await ciz(<MusterilerPenceresi secenek={undefined} kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    await tikla(satirlar()[0].querySelector('[role="gridcell"]:nth-child(3)') ?? satirlar()[0])
    await bekle(() => m.defter.mock.calls.length > 0)
    expect(m.defter.mock.calls[0][0]).toBe('c1')
    expect(metinBul(t('CariHesap.GenelBilgiler'))).not.toBeNull()
    await tikla(dugmeBul(t('CariHesap.ListeyeDon')))
    await bekle(() => satirlar().length === 3)
  })

  it('Ekstre penceresi açılır ve şablonları listeler', async () => {
    cizim = await ciz(<MusterilerPenceresi secenek={undefined} kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    await isaretle(0)
    await tikla(tamDugme(t('Musteriler.Ekstre')))
    await bekle(() => metinBul(t('Ekstre.CariHesapEkstresi')) !== null)
    await bekle(() => m.sablonlar.mock.calls.length > 0)
    expect(dugmeBul(t('Ekstre.YazdirPdf'))).not.toBeNull()
  })
})
