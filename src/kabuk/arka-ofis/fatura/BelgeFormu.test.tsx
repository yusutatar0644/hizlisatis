// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MesajKutusuKatmani } from '@/bilesen'
import { Para } from '@/govde/ortak/para'
import type { BelgeKaynagi } from '@/govde/arka-ofis/fatura/belge-modeli'
import type { FaturaGirdisi, FaturaHesabi, InvoiceWire } from '@/tel/api/fatura'
import { bekle, ciz, dugmeBul, metinBul, tikla, type Cizim } from '../ortak/test-araclari'

const p = (s: string) => Para.oku(s)
const Z = Para.SIFIR

function posBelgesi(): InvoiceWire {
  return {
    uid: 'f1', docNum: 'M1-PS-2026-7', issueDate: '2026-12-01', issueTime: '10:15:00', dueDate: '2026-12-01',
    transType: 1021, partnerUid: '', partnerName: '', partnerCode: '', compName: '', taxNumber: '', taxOffice: '',
    phone: '', email: '', invoiceAddress: '', invoiceDistrict: '', invoiceCity: '', invoiceCountry: '', invoicePostalCode: '',
    despatchAddress: '', despatchDistrict: '', despatchCity: '', despatchCountry: '', despatchPostalCode: '', despatchName: '',
    curCode: 1, exchRate: 1, vatIncluded: true, docNote: '', shipperCompName: '', trackingCode: '', shippingNote: '',
    taxExcTotalAmount: p('100'), taxIncTotalAmount: p('120'), discountAmount: Z, taxExcAmount: p('100'), taxAmount: p('20'),
    taxIncAmount: p('120'), docAmount: p('120'), payableAmount: p('120'), documentRevision: 3n, posSessionUid: 'v1',
    lines: [{
      uid: 'l1', allocationSequence: 1, productUid: 'u1', barcode: '869', productName: 'Kalem', brandName: '', modelName: '',
      mfrCode: '', quantity: 1, unit: 'Adet', multiply: 1, price: p('120'), vatIncPrice: p('120'), curCode: 1, exchRate: 1,
      amount: p('100'), discountAmount: Z, taxExclAmount: p('100'), taxAmount: p('20'), taxInclAmount: p('120'), lineNote: '',
      hesap: { kdvOrani: '20', kayitlar: [] },
    }],
    exchRates: [], notes: [],
    payments: [{ uid: 'o1', method: 1, payAccountUid: 'k1', amount: p('120'), curCode: 1, exchRate: 1, amountLocal: p('120'), description: '' }],
  }
}

function hesap(odenecek: string, satir: number): FaturaHesabi {
  const s = { brut: p(odenecek), iskonto: Z, artirim: Z, matrah: p('100'), kdv: p('20'), vergiDahil: p(odenecek), odenecek: p(odenecek), tevkifat: Z }
  return { satirlar: Array.from({ length: satir }, () => s), toplam: s }
}

const kaydedilen: { girdi: FaturaGirdisi; uid: string | null }[] = []
const hesaplanan: FaturaGirdisi[] = []

const kaynak: BelgeKaynagi = {
  odemeKosullari: async () => [{ uid: 'k-p', ad: 'Peşin', vadeGunu: 0, sira: 1, varsayilan: true, aktif: true }],
  dovizBirimleri: async () => [{ kod: 1, ad: 'TL', secili: true }],
  dovizKurlari: async () => [],
  odemeHesaplari: async () => [{ uid: 'k1', ad: 'Merkez Kasa', tip: 'kasa' }],
  cariGetir: async uid => ({
    uid, ad: 'Ayşe Yılmaz', vergiNo: '11111111111', vergiDairesi: '', adres: 'Cad. 1', ilce: '', sehir: 'Ankara', postaKodu: '',
    ulke: '', gsm: '555', eposta: 'a@b.c', odemeKosuluUid: '', sorumluPersonelUid: '',
  }),
  belgeGetir: async () => posBelgesi(),
  hesapla: async g => {
    hesaplanan.push(g)
    return hesap('120', g.lines.length)
  },
  kaydet: async (g, uid) => {
    kaydedilen.push({ girdi: g, uid })
    return { uid: uid ?? 'yeni', belgeNo: 'M1-PS-2026-7' }
  },
  belirsizMi: () => false,
  urunCoz: async () => null,
  fiyatCoz: async () => [],
  urunBirimleri: async () => [],
  cariOdemeKosuluAta: async () => {},
}

vi.mock('@/tel/api/arka-ofis/fatura/kaynaklar', () => ({
  belgeKaynagi: () => kaynak,
  dovizKatalogu: { ad: (k: number) => (k === 1 ? 'TL' : 'USD'), kod: (a: string) => (a === 'TL' ? 1 : 2) },
  vergiKatalogu: async () => ({ vergiler: [], tevkifatlar: [] }),
  istisnaKodlari: async () => [],
  personelSecenekleri: async () => [{ uid: 'p1', ad: 'Ali Satıcı' }],
  urunAra: async () => [],
}))

const { default: PosEvrakFormPenceresi } = await import('./PosEvrakFormPenceresi')
const { default: SatisFaturaFormPenceresi } = await import('./SatisFaturaFormPenceresi')

let cizim: Cizim | null = null
afterEach(() => {
  cizim?.kaldir()
  cizim = null
  kaydedilen.length = 0
  hesaplanan.length = 0
})

describe('PosEvrakFormPenceresi', { timeout: 30_000 }, () => {
  it('belgeyi okur, sunucu toplamını gösterir; Güncelle açılış revizyonuyla kaydeder', async () => {
    const kapat = vi.fn()
    cizim = await ciz(<PosEvrakFormPenceresi uid="f1" kapat={kapat} />)
    await bekle(() => metinBul('M1-PS-2026-7') !== null)
    expect(metinBul('POS Satış Faturası — Düzelt · M1-PS-2026-7')).not.toBeNull()
    expect(metinBul('Carisiz belge')).not.toBeNull()
    expect(metinBul('1 kalem')).not.toBeNull()
    // Önizleme gelince toplam ve Güncelle açılır.
    await bekle(() => hesaplanan.length > 0 && !(dugmeBul('Güncelle')?.disabled ?? true), 3000)
    expect(document.querySelector('[data-odenecek]')?.textContent).toBe('120,00 ₺')
    expect(document.querySelector('[data-kalan]')?.textContent).toBe('0,00 ₺')
    await tikla(dugmeBul('Güncelle'))
    await bekle(() => kapat.mock.calls.length > 0, 3000)
    expect(kapat).toHaveBeenCalledWith(true)
    expect(kaydedilen).toHaveLength(1)
    expect(kaydedilen[0]!.uid).toBe('f1')
    expect(kaydedilen[0]!.girdi.documentRevision).toBe(3n)
    expect(kaydedilen[0]!.girdi.transType).toBe(1021)
  })
})

describe('SatisFaturaFormPenceresi', { timeout: 30_000 }, () => {
  it('yeni faturada cari tohumlanır, satır yokken Kaydet kapalıdır ve kirli formdan vazgeçmek sorar', async () => {
    const kapat = vi.fn()
    cizim = await ciz(
      <>
        <SatisFaturaFormPenceresi acilis={{ kip: 'yeni', tur: 1019, cariUid: 'c1' }} kapat={kapat} />
        <MesajKutusuKatmani />
      </>,
    )
    await bekle(() => metinBul('Ayşe Yılmaz') !== null)
    expect(metinBul('Satış Faturası')).not.toBeNull()
    expect(metinBul('Henüz satır yok')).not.toBeNull()
    const kaydet = dugmeBul('Kaydet')
    expect(kaydet).not.toBeNull()
    expect(kaydet!.disabled).toBe(true)
    expect(document.querySelector('input[aria-label="Ürün Adı"]')).toBeNull()
    // Satıcı seçicisi personel kataloğundan dolar; e-Belge düğmesi yeni belgede yoktur.
    expect(dugmeBul('e-Fatura')).toBeNull()
    await tikla(dugmeBul('Vazgeç'))
    await bekle(() => metinBul('Kaydedilmemiş değişiklik') !== null)
    expect(kapat).not.toHaveBeenCalled()
    await tikla(dugmeBul('Evet'))
    await bekle(() => kapat.mock.calls.length > 0)
    expect(kapat).toHaveBeenCalledWith({ kaydedildi: false, belgeNo: null, uid: null })
    expect(kaydedilen).toHaveLength(0)
  })
})
