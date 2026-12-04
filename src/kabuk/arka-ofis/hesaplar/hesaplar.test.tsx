// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bekle, ciz, dugmeBul, metinBul, sahteOturum, tikla, tus, yaz, type Cizim } from '@/kabuk/arka-ofis/ortak/test-araclari'
import { Para } from '@/govde/ortak/para'
import type { OkunanHesapKaydi } from '@/govde/arka-ofis/hesaplar/hesap-karti'
import type { HesapListeSatiri } from '@/tel/api/arka-ofis/hesaplar/hesaplar'
import { t } from '@/metin'

const m = vi.hoisted(() => ({
  listele: vi.fn(),
  hepsi: vi.fn(),
  kayit: vi.fn(),
  kaydet: vi.fn(),
  sil: vi.fn(),
  defter: vi.fn(),
  belgeSil: vi.fn(),
  dekontGetir: vi.fn(),
  dekontOlustur: vi.fn(),
  dekontGuncelle: vi.fn(),
  virmanOlustur: vi.fn(),
  virmanHesapla: vi.fn(),
  sayaclar: vi.fn(),
  sayacUret: vi.fn(),
  kurlar: vi.fn(),
  sor: vi.fn(),
}))

vi.mock('@/tel/api/arka-ofis/hesaplar/hesaplar', async orijinal => {
  const asil = await orijinal<typeof import('@/tel/api/arka-ofis/hesaplar/hesaplar')>()
  return {
    ...asil,
    hesaplariListele: m.listele,
    tumHesaplar: m.hepsi,
    hesapKaydiGetir: m.kayit,
    hesapKaydet: m.kaydet,
    hesapSil: m.sil,
    hesapDefteri: m.defter,
    hareketBelgesiSil: m.belgeSil,
    dekontGetir: m.dekontGetir,
    dekontOlustur: m.dekontOlustur,
    dekontGuncelle: m.dekontGuncelle,
    virmanOlustur: m.virmanOlustur,
    virmanHesapla: m.virmanHesapla,
    hesapSayaclari: m.sayaclar,
    sayacUret: m.sayacUret,
    kurTanimi: m.kurlar,
  }
})
vi.mock('@/bilesen', async orijinal => ({ ...(await orijinal<typeof import('@/bilesen')>()), sor: m.sor }))

import HesaplarPenceresi from './HesaplarPenceresi'

const p = (s: string) => Para.oku(s)

function hesap(uid: string, kod: string, ad: string, ek: Partial<HesapListeSatiri> = {}): HesapListeSatiri {
  return { uid, kod, ad, grup: '', aciklama: '', aktif: true, paraKodu: 1, bakiye: p('100'), iban: '', hesapNo: '', doviz: 'TL', ortak: false, ...ek }
}

function kayit(h: HesapListeSatiri): OkunanHesapKaydi {
  return { uid: h.uid, aktif: h.aktif, kod: h.kod, ad: h.ad, aciklama: h.aciklama, paraKodu: h.paraKodu, ustUid: null, grup: h.grup, iban: h.iban, listedeGoster: true, veriDemeti: '', ortak: h.ortak }
}

const KASALAR = [
  hesap('k1', 'K01', 'Merkez Kasa', { grup: 'Nakit', bakiye: p('1250.5') }),
  hesap('k2', 'K02', 'Döviz Kasası', { paraKodu: 2, doviz: 'USD', bakiye: p('-20') }),
  hesap('k3', 'K03', 'Eski Kasa', { aktif: false, bakiye: null }),
]
const BANKALAR = [
  hesap('b1', 'B01', 'Ziraat TL', { iban: 'TR000000000000000000000001', ortak: true }),
  hesap('b2', 'B02', 'Vakıf TL', { iban: 'TR000000000000000000000002' }),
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
  m.listele.mockImplementation(async (tur: string) => (tur === 'kasa' ? KASALAR : BANKALAR))
  m.hepsi.mockResolvedValue([])
  m.kayit.mockImplementation(async (_tur: string, uid: string) => {
    const h = [...KASALAR, ...BANKALAR].find(x => x.uid === uid)
    return h ? kayit(h) : null
  })
  m.sayaclar.mockResolvedValue([{ uid: 'say-1', onek: 'K' }])
  m.sayacUret.mockResolvedValue('K04')
  m.kurlar.mockResolvedValue(new Map([[2, { alis: p('34.5'), satis: p('34.8') }]]))
  m.defter.mockResolvedValue({ satirlar: [], toplamlar: [] })
  m.sor.mockResolvedValue(true)
})
afterEach(() => {
  cizim?.kaldir()
  cizim = null
})

describe('HesaplarPenceresi — kasa', { timeout: 30_000 }, () => {
  it('açılır, kasaları listeler; arama ve durum süzgeci daraltır', async () => {
    cizim = await ciz(<HesaplarPenceresi secenek="kasa" kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    expect(metinBul(t('Hesaplar.Kasalar'))).not.toBeNull()
    expect(satirlar()[0].textContent).toContain('Merkez Kasa')
    expect(satirlar()[0].textContent).toContain('1.250,50')
    // Bakiyesi okunamayan kasa "—" gösterir (G32).
    expect(satirlar()[2].textContent).toContain('—')
    // Döviz sütunu yalnız döviz modülü açıkken.
    expect(satirlar()[1].textContent).toContain('USD')

    await yaz(girdi(t('Hesaplar.AraKasa')), 'döviz')
    await bekle(() => satirlar().length === 1)
    expect(satirlar()[0].textContent).toContain('Döviz Kasası')
    await yaz(girdi(t('Hesaplar.AraKasa')), '')
    await bekle(() => satirlar().length === 3)

    await tikla(tamDugme(t('Hesaplar.Pasif')))
    await bekle(() => satirlar().length === 1)
    expect(satirlar()[0].textContent).toContain('Eski Kasa')
  })

  it('döviz modülü kapalıyken Döviz sütunu çizilmez', async () => {
    cizim = await ciz(<HesaplarPenceresi secenek="kasa" kapat={() => {}} />, { oturum: sahteOturum({ modulAcik: () => false }) })
    await bekle(() => satirlar().length === 3)
    expect(satirlar()[1].textContent).not.toContain('USD')
  })

  it('Yeni Kasa: zorunlu alanlar denetlenir, sayaçtan kod alınır, kayıt yazılır ve liste tazelenir', async () => {
    m.kaydet.mockResolvedValue(undefined)
    cizim = await ciz(<HesaplarPenceresi secenek="kasa" kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    await tikla(dugmeBul(t('Hesaplar.YeniKasa')))
    await bekle(() => girdi(t('KasaKarti.Ad')) !== null)

    await tikla(tamDugme(t('tb.Common.Save')))
    await bekle(() => metinBul(t('KasaKarti.KodZorunlu')) !== null)
    expect(m.kaydet).not.toHaveBeenCalled()

    await tikla(dugmeBul(t('UrunKarti.KodUret')))
    await bekle(() => girdi(t('KasaKarti.Kod'))?.value === 'K04')
    expect(m.sayacUret).toHaveBeenCalledWith('say-1')
    await yaz(girdi(t('KasaKarti.Ad')), 'Şube Kasası')
    m.listele.mockClear()
    await tikla(tamDugme(t('tb.Common.Save')))
    await bekle(() => m.kaydet.mock.calls.length === 1)
    const [tur, uid, g] = m.kaydet.mock.calls[0] as [string, string, { code: string; name: string; shared: boolean }]
    expect(tur).toBe('kasa')
    expect(uid).toBe('')
    expect(g.code).toBe('K04')
    expect(g.name).toBe('Şube Kasası')
    expect(g.shared).toBe(false)
    await bekle(() => metinBul(t('Hesaplar.Kaydedildi')) !== null)
    await bekle(() => m.listele.mock.calls.length > 0)
    expect(girdi(t('KasaKarti.Ad'))).toBeNull()
  })

  it('Düzelt kartı sunucunun tam kaydıyla açar ve günceller', async () => {
    m.kaydet.mockResolvedValue(undefined)
    cizim = await ciz(<HesaplarPenceresi secenek="kasa" kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    await isaretle(0)
    await tikla(tamDugme(t('Hesaplar.Duzelt')))
    await bekle(() => girdi(t('KasaKarti.Ad'))?.value === 'Merkez Kasa')
    expect(m.kayit).toHaveBeenCalledWith('kasa', 'k1')
    await yaz(girdi(t('KasaKarti.Grup')), 'Ön kasa')
    await tikla(tamDugme(t('KasaKarti.Guncelle')))
    await bekle(() => m.kaydet.mock.calls.length === 1)
    const [, uid, g] = m.kaydet.mock.calls[0] as [string, string, { code: string; groupName: string }]
    expect(uid).toBe('k1')
    expect(g.code).toBe('K01')
    expect(g.groupName).toBe('Ön kasa')
  })

  it('Giriş Dekontu: tutar yazılıp Enter ile dekont kaydedilir', async () => {
    m.dekontOlustur.mockResolvedValue('M-DK-2026-7')
    cizim = await ciz(<HesaplarPenceresi secenek="kasa" kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    // İki hesap işaretliyken dekont tek hesap ister.
    await isaretle(0)
    await isaretle(1)
    await tikla(tamDugme(t('Hesaplar.GirisDekontu')))
    await bekle(() => metinBul(t('Hesaplar.TekSatir', 2)) !== null)
    await isaretle(1)

    await tikla(tamDugme(t('Hesaplar.GirisDekontu')))
    await bekle(() => girdi(t('HesapHareket.Tutar')) !== null)
    await yaz(girdi(t('HesapHareket.Aciklama')), 'Sermaye')
    await yaz(girdi(t('HesapHareket.Tutar')), '150,25')
    await tus(girdi(t('HesapHareket.Tutar')), 'Enter')
    await bekle(() => m.dekontOlustur.mock.calls.length === 1)
    const istek = m.dekontOlustur.mock.calls[0][0] as { payAccountUid: string; entry: boolean; amount: string; curCode: number; exchRate: number; description: string }
    expect(istek.payAccountUid).toBe('k1')
    expect(istek.entry).toBe(true)
    expect(Para.oku(istek.amount).esit(p('150.25'))).toBe(true)
    expect(istek.exchRate).toBe(1)
    expect(istek.description).toBe('Sermaye')
    await bekle(() => metinBul('M-DK-2026-7') !== null)
    expect(girdi(t('HesapHareket.Tutar'))).toBeNull()
  })

  it('döviz kasasının çıkış dekontu tanımın alış kurunu yazar', async () => {
    m.dekontOlustur.mockResolvedValue('M-DK-2026-8')
    cizim = await ciz(<HesaplarPenceresi secenek="kasa" kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    await isaretle(1)
    await tikla(tamDugme(t('Hesaplar.CikisDekontu')))
    await bekle(() => girdi(t('HesapHareket.Tutar')) !== null && m.kurlar.mock.calls.length > 0)
    await cizim.bosalt()
    await yaz(girdi(t('HesapHareket.Tutar')), '10')
    await tus(girdi(t('HesapHareket.Tutar')), 'Enter')
    await bekle(() => m.dekontOlustur.mock.calls.length === 1)
    const istek = m.dekontOlustur.mock.calls[0][0] as { entry: boolean; curCode: number; exchRate: number }
    expect(istek.entry).toBe(false)
    expect(istek.curCode).toBe(2)
    expect(istek.exchRate).toBe(34.5)
  })

  it('satıra dokunmak detayı açar; Listeye Dön ızgaraya döner', async () => {
    cizim = await ciz(<HesaplarPenceresi secenek="kasa" kapat={() => {}} />)
    await bekle(() => satirlar().length === 3)
    await tikla(satirlar()[0].querySelector('[role="gridcell"]:nth-child(3)') ?? satirlar()[0])
    await bekle(() => m.defter.mock.calls.length > 0)
    expect(m.defter.mock.calls[0][0]).toBe('k1')
    await tikla(dugmeBul(t('CariHesap.ListeyeDon')))
    await bekle(() => satirlar().length === 3)
  })
})

describe('HesaplarPenceresi — banka', { timeout: 30_000 }, () => {
  it('açılır, bankaları kapsamla listeler; IBAN alanında arar', async () => {
    cizim = await ciz(<HesaplarPenceresi secenek="banka" kapat={() => {}} />)
    await bekle(() => satirlar().length === 2)
    expect(metinBul(t('Hesaplar.Bankalar'))).not.toBeNull()
    expect(satirlar()[0].textContent).toContain(t('Hesaplar.Ortak'))
    expect(satirlar()[1].textContent).toContain(t('Hesaplar.Magazanin'))
    await yaz(girdi(t('Hesaplar.AraBanka')), '0002')
    await bekle(() => satirlar().length === 1)
    expect(satirlar()[0].textContent).toContain('Vakıf TL')
  })

  it('Yeni Banka: IBAN, hesap no ve ortak işareti girdiye yazılır', async () => {
    m.kaydet.mockResolvedValue(undefined)
    cizim = await ciz(<HesaplarPenceresi secenek="banka" kapat={() => {}} />)
    await bekle(() => satirlar().length === 2)
    await tikla(dugmeBul(t('Hesaplar.YeniBanka')))
    await bekle(() => girdi(t('BankaKarti.Iban')) !== null)
    await yaz(girdi(t('BankaKarti.Kod')), 'B03')
    await yaz(girdi(t('BankaKarti.Ad')), 'Halk TL')
    await yaz(girdi(t('BankaKarti.Iban')), 'TR00 0000 0000 0000 0000 0000 03')
    await yaz(girdi(t('BankaKarti.HesapNo')), '123-4')
    await tikla(metinBul(t('BankaKarti.Ortak'))?.closest('label, button, [role="checkbox"]') ?? metinBul(t('BankaKarti.Ortak')))
    await tikla(tamDugme(t('tb.Common.Save')))
    await bekle(() => m.kaydet.mock.calls.length === 1)
    const [tur, , g] = m.kaydet.mock.calls[0] as [string, string, { iban: string; dataJson: string; shared: boolean }]
    expect(tur).toBe('banka')
    expect(g.iban).toBe('TR000000000000000000000003')
    expect(JSON.parse(g.dataJson).hesapNo).toBe('123-4')
    expect(g.shared).toBe(true)
  })

  it('Giriş Dekontu banka hesabına yazar', async () => {
    m.dekontOlustur.mockResolvedValue('M-DK-2026-9')
    cizim = await ciz(<HesaplarPenceresi secenek="banka" kapat={() => {}} />)
    await bekle(() => satirlar().length === 2)
    await isaretle(1)
    await tikla(tamDugme(t('Hesaplar.GirisDekontu')))
    await bekle(() => girdi(t('HesapHareket.Tutar')) !== null)
    await yaz(girdi(t('HesapHareket.Tutar')), '2500')
    // Düğmeye basmak kutudan çıkar; para kutusu değeri odak çıkışında uygular.
    await act(async () => {
      girdi(t('HesapHareket.Tutar'))!.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    })
    await tikla(tamDugme(t('HesapHareket.Kaydet')))
    await bekle(() => m.dekontOlustur.mock.calls.length === 1)
    expect((m.dekontOlustur.mock.calls[0][0] as { payAccountUid: string }).payAccountUid).toBe('b2')
  })
})
