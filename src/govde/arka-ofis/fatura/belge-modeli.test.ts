import { describe, expect, it, vi } from 'vitest'
import { Para } from '@/govde/ortak/para'
import type { FaturaGirdisi, FaturaHesabi, InvoiceWire } from '@/tel/api/fatura'
import { BelgeModeli, seriDenetimi, kdvOraniTuret, type BelgeKaynagi, type BildirimTuru } from './belge-modeli'
import { KDV_DURUMU, ODEME_DURUMU, yeniSatir } from './belge-tipleri'

const p = (s: string) => Para.oku(s)
const Z = Para.SIFIR

export function ornekFatura(ozel: Partial<InvoiceWire> = {}): InvoiceWire {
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
    exchRates: [], notes: [], payments: [{ uid: 'o1', method: 1, payAccountUid: 'k1', amount: p('120'), curCode: 1, exchRate: 1, amountLocal: p('120'), description: '' }],
    ...ozel,
  }
}

function hesap(odenecek: string, satir = 1): FaturaHesabi {
  const s = { brut: p(odenecek), iskonto: Z, artirim: Z, matrah: p(odenecek), kdv: Z, vergiDahil: p(odenecek), odenecek: p(odenecek), tevkifat: Z }
  return { satirlar: Array.from({ length: satir }, () => s), toplam: s }
}

function sahteKaynak(ozel: Partial<BelgeKaynagi> = {}): BelgeKaynagi {
  return {
    odemeKosullari: async () => [
      { uid: 'k-p', ad: 'Peşin', vadeGunu: 0, sira: 1, varsayilan: true, aktif: true },
      { uid: 'k-30', ad: '30 Gün', vadeGunu: 30, sira: 2, varsayilan: false, aktif: true },
    ],
    dovizBirimleri: async () => [{ kod: 1, ad: 'TL', secili: true }, { kod: 2, ad: 'USD', secili: true }],
    dovizKurlari: async () => [{ kod: 2, alis: p('40'), satis: p('41') }],
    odemeHesaplari: async () => [{ uid: 'k1', ad: 'Merkez Kasa', tip: 'kasa' }, { uid: 'b1', ad: 'Banka', tip: 'banka' }],
    cariGetir: async uid => ({
      uid, ad: 'Ayşe Yılmaz', vergiNo: '11111111111', vergiDairesi: '', adres: 'Cad. 1', ilce: '', sehir: 'Ankara', postaKodu: '',
      ulke: '', gsm: '555', eposta: 'a@b.c', odemeKosuluUid: 'k-30', sorumluPersonelUid: 'p1',
    }),
    belgeGetir: async () => ornekFatura(),
    hesapla: async (g: FaturaGirdisi) => hesap('120', g.lines.length),
    kaydet: async () => ({ uid: 'f1', belgeNo: 'M1-SF-2026-1' }),
    belirsizMi: () => false,
    urunCoz: async () => null,
    fiyatCoz: async () => [],
    urunBirimleri: async () => [],
    cariOdemeKosuluAta: async () => {},
    ...ozel,
  }
}

const katalog = { ad: (k: number) => (k === 2 ? 'USD' : k === 1 ? 'TL' : ''), kod: (a: string) => (a === 'USD' ? 2 : 1) }
const turAdi = (t: number) => ({ 1019: 'Satış Faturası', 1021: 'POS Satış Faturası' } as Record<number, string>)[t]

function model(varyant: 'pos' | 'satis', kaynak: BelgeKaynagi, bildirimler: [BildirimTuru, string][] = []) {
  let n = 0
  return new BelgeModeli({
    varyant,
    acilis: varyant === 'pos' ? { kip: 'duzeltme', tur: 1021, belgeUid: 'f1' } : { kip: 'yeni', tur: 1019, cariUid: 'c1' },
    kaynak, dovizAcik: true, turAdi, gecikme: 0,
    bildir: (t, m) => bildirimler.push([t, m]),
    bugun: () => new Date(2026, 11, 4, 9, 30),
    yeniUid: () => `uid-${++n}`,
  }, katalog)
}

describe('BelgeModeli — açılış', () => {
  it('yeni satış faturası: cari tohumlanır, koşul cari kartından, satıcı sorumlu personel, kurlar firmadan', async () => {
    const m = model('satis', sahteKaynak())
    await m.acilis()
    expect(m.cari.unvan).toBe('Ayşe Yılmaz')
    expect(m.cari.ulke).toBe('Türkiye')
    expect(m.iletisim.telefon).toBe('555')
    expect(m.meta.odemeKosuluUid).toBe('k-30')
    expect(m.meta.saticiUid).toBe('p1')
    expect(m.dovizAdlari).toEqual(['TL', 'USD'])
    expect(m.kurlar.USD.satis.metin()).toBe('41')
    expect(m.istemciUid).toBe('uid-1')
    expect(m.acilisEksik).toBe(false)
    expect(m.kirliMi()).toBe(true)
  })

  it('cari bulunamazsa açılış hatası kaydı kilitler', async () => {
    const b: [BildirimTuru, string][] = []
    const m = model('satis', sahteKaynak({ cariGetir: async () => null }), b)
    await m.acilis()
    expect(m.acilisKilidi).toBe('Cari bulunamadı — kart silinmiş olabilir.')
    expect(m.kayitAcik).toBe(false)
    expect(b).toContainEqual(['hata', 'Cari bulunamadı — kart silinmiş olabilir.'])
  })

  it('düşen tohum okuması açılış hatasıdır; yeniden dene temizler', async () => {
    let dus = true
    const m = model('satis', sahteKaynak({ odemeKosullari: async () => { if (dus) throw new Error('ağ'); return [] } }))
    await m.acilis()
    expect(m.acilisKilidi).toBe('Ödeme koşulları okunamadı: ağ')
    dus = false
    await m.acilisYenidenDene()
    expect(m.acilisEksik).toBe(false)
  })

  it('POS evrakı: belge okunur, carisiz kalır, temiz sayılır; POS dışı belge reddedilir', async () => {
    const m = model('pos', sahteKaynak())
    await m.acilis()
    expect(m.meta.evrakNo).toBe('M1-PS-2026-7')
    expect(m.meta.kdvDurumu).toBe(KDV_DURUMU.Dahil)
    expect(m.meta.saat).toBe('10:15')
    expect(m.carisizKalir).toBe(true)
    expect(m.satirlar[0].kdv).toBe(20)
    expect(m.odemeler[0].hesap).toBe('Merkez Kasa')
    expect(m.kirliMi()).toBe(false)
    expect(m.turAdi).toBe('POS Satış Faturası')

    const r = model('pos', sahteKaynak({ belgeGetir: async () => ornekFatura({ transType: 1020, partnerUid: 'c1' }) }))
    await r.acilis()
    expect(r.acilisKilidi).toBe('Bu belge POS evrakı değil (1020) — kendi formunda açın.')
  })

  it('kapıda ödemeli belge görüntüleme kipinde açılır', async () => {
    const m = model('pos', sahteKaynak({
      belgeGetir: async () => ornekFatura({ payments: [{ method: 4, payAccountUid: '', amount: p('120'), curCode: 1, exchRate: 1, amountLocal: Z, description: '', carrierPartnerName: 'Kargo' }] }),
    }))
    await m.acilis()
    expect(m.goruntuleme).toBe(true)
    expect(m.goruntulemeUyarisi).toContain('kapıda ödeme')
  })
})

describe('BelgeModeli — girdi kurucuları', () => {
  it('satır girdisi: hesap beyanı, kur, KDV dahil fiyat; iskonto değersizse gitmez', async () => {
    const m = model('satis', sahteKaynak())
    await m.acilis()
    m.meta.kdvDurumu = KDV_DURUMU.Dahil
    const s = m.yeniSatir()
    s.urunUid = 'u1'
    s.ad = 'Defter'
    s.fiyat = p('50')
    s.doviz = 'USD'
    s.iskontolar = [m.yeniIskonto(0), { ...m.yeniIskonto(1), deger: p('5') }]
    m.satirEkle(s)
    const g = m.satirGirdisi(s)
    expect(g.vatIncPrice?.metin()).toBe('50')
    expect(g.exchRateText).toBe('41')
    expect(g.curCode).toBe(2)
    expect(g.kurKaynagi).toBe(1)
    expect(g.hesap).toEqual({ kdvOrani: '20', istisnaKodu: undefined, kayitlar: [{ oranli: true, deger: '5' }], vergiler: [], tevkifatKodu: undefined })
    expect(g.brandName).toBeUndefined()
  })

  it('başlık: istemci anahtarı, vade boşsa tarih, sevk farklı değilse boş, ödeme süzgeci', async () => {
    const m = model('satis', sahteKaynak())
    await m.acilis()
    m.meta.vadeTarihi = ''
    m.satirEkle(Object.assign(m.yeniSatir(), { ad: 'Hizmet', fiyat: p('10') }))
    const o1 = m.odemeEkle()
    m.odemeHesabiYaz(o1, 'k1')
    o1.tutar = p('5')
    m.odemeEkle() // hesapsız — gitmez
    m.sevk.adres = 'Depo'
    const g = m.tamGirdi()
    expect(g.clientUid).toBe('uid-1')
    expect(g.dueDate).toBe('2026-12-04')
    expect(g.despatchAddress).toBe('')
    expect(g.payments).toHaveLength(1)
    expect(g.payments?.[0].amountLocal?.metin()).toBe('0')
    expect(g.calcVersion).toBe(1)
    expect(g.exchRates?.map(k => k.curCode)).toEqual([1, 2])
  })

  it('düzeltmede okunan damgalar ve satır uid/revizyon aynen geri gider', async () => {
    const m = model('pos', sahteKaynak())
    await m.acilis()
    const g = m.tamGirdi()
    expect(g.clientUid).toBeUndefined()
    expect(g.documentUid).toBe('f1')
    expect(g.documentRevision).toBe(3n)
    expect(g.posSessionUid).toBe('v1')
    expect(g.lines[0].satirUid).toBe('l1')
    expect(g.payments?.[0].uid).toBe('o1')
  })
})

describe('BelgeModeli — önizleme ve kayıt', () => {
  it('satırsız belgede hesap kilidi; satır eklenince önizleme hazırlanır ve kayıt yapılır', async () => {
    const kaydet = vi.fn(async () => ({ uid: 'f9', belgeNo: 'M1-SF-2026-9' }))
    const b: [BildirimTuru, string][] = []
    const m = model('satis', sahteKaynak({ kaydet }), b)
    await m.acilis()
    expect(m.hesapKilidi).toBe('Hesap için belgede en az bir satır olmalı.')
    m.satirEkle(Object.assign(m.yeniSatir(), { ad: 'Hizmet', fiyat: p('100') }))
    expect(m.onizleme.durum).toBe('bekliyor')
    await m.yerlesmeyiBekle()
    expect(m.onizleme.durum).toBe('hazir')
    expect(m.toplamlar.netVergili.metin()).toBe('120')
    const s = await m.kaydet()
    expect(s).toEqual({ uid: 'f9', belgeNo: 'M1-SF-2026-9' })
    const giden = (kaydet.mock.calls[0] as unknown as [FaturaGirdisi, string | null])
    expect(giden[1]).toBeNull()
    expect(giden[0].payableAmount?.metin()).toBe('120')
    expect(b).toContainEqual(['basari', 'Fatura kaydedildi (M1-SF-2026-9).'])
    expect(m.kirliMi()).toBe(false)
  })

  it('KDV %0 satır istisna kodu olmadan kilitlidir', async () => {
    const m = model('satis', sahteKaynak())
    await m.acilis()
    m.satirEkle(Object.assign(m.yeniSatir(), { ad: 'X', kdv: 0 }))
    expect(m.hesapKilidi).toBe('Satır 1: KDV %0 için istisna kodu seçin.')
    m.meta.istisnaKodu = '351'
    m.degisiklik()
    await m.yerlesmeyiBekle()
    expect(m.hesapKilidi).toBeNull()
  })

  it('"Kapalı" ödeme durumunda ödeme toplamı sunucunun ödenecek tutarına eşit olmalı', async () => {
    const b: [BildirimTuru, string][] = []
    const m = model('satis', sahteKaynak(), b)
    await m.acilis()
    m.satirEkle(Object.assign(m.yeniSatir(), { ad: 'X', fiyat: p('100') }))
    m.odemeDurumu = ODEME_DURUMU.Kapali
    expect(await m.kaydet()).toBeNull()
    expect(b.at(-1)).toEqual(['hata', 'Ödeme durumu "Kapalı" — ödeme toplamı (0,00 ₺) fatura toplamına (120,00 ₺) eşit olmalı.'])
  })

  it('POS carisiz: tahsilat ödenecek tutara eşit olmalı', async () => {
    const b: [BildirimTuru, string][] = []
    const m = model('pos', sahteKaynak({ hesapla: async g => hesap('150', g.lines.length) }), b)
    await m.acilis()
    m.satirlar[0].miktar = 2
    m.satirDegisti()
    expect(await m.kaydet()).toBeNull()
    expect(b.at(-1)?.[1]).toBe('Carisiz satış peşindir: tahsilat toplamı (120,00 ₺) ödenecek tutara (150,00 ₺) eşit olmalı — açık bakiye için müşteri seçin.')
  })

  it('belirsiz sonuç kaydı kilitler; yeniden kayıt denenmez', async () => {
    const kaydet = vi.fn(async () => { throw new Error('Sunucuya ulaşılamıyor.') })
    const b: [BildirimTuru, string][] = []
    const m = model('pos', sahteKaynak({ kaydet, belirsizMi: () => true }), b)
    await m.acilis()
    m.satirlar[0].ad = 'Kalem 2'
    m.satirDegisti()
    expect(await m.kaydet()).toBeNull()
    expect(m.sonucBelirsiz).toBe('Sonuç belirsiz — POS Satış Faturası sunucuda kaydedilmiş olabilir; otomatik yeniden kaydedilmedi, listeyi kontrol edin.')
    expect(await m.kaydet()).toBeNull()
    expect(kaydet).toHaveBeenCalledTimes(1)
    expect(m.kayitAcik).toBe(false)
  })

  it('cari seçilmemiş fatura kaydedilmez', async () => {
    const b: [BildirimTuru, string][] = []
    const m = model('satis', sahteKaynak({ cariGetir: async () => null }), b)
    await m.acilis()
    m.acilisHatalari = []
    m.satirEkle(Object.assign(m.yeniSatir(), { ad: 'X' }))
    expect(await m.kaydet()).toBeNull()
    expect(b.at(-1)).toEqual(['hata', 'Cari seçili değil — fatura kaydedilemez.'])
  })
})

describe('BelgeModeli — kur ve koşul', () => {
  it('kurlarıYaz evrak kurunu değiştirir; TL her zaman 1', async () => {
    const m = model('satis', sahteKaynak())
    await m.acilis()
    m.kurlariYaz({ TL: { alis: p('1'), satis: p('1') }, USD: { alis: p('42'), satis: p('43.5') } })
    expect(m.evrakKuruCoz('USD').metin()).toBe('43.5')
    expect(m.evrakKuruCoz('TL').metin()).toBe('1')
    expect(m.evrakKuruCoz('EUR').metin()).toBe('1')
  })

  it('koşul seçimi vadeyi önerir; yenilenebilir satır onay ister ve yeniden fiyatlanır', async () => {
    const fiyatCoz = vi.fn(async () => [{ fiyat: p('90'), para: 'TL', listeIskontosu: { oran: '5', listeUid: 'L', satirUid: '' } }])
    const m = model('satis', sahteKaynak({ fiyatCoz }))
    await m.acilis()
    const s = Object.assign(m.yeniSatir(), { urunUid: 'u1', ad: 'X', fiyat: p('100'), otoFiyat: p('100') })
    m.satirEkle(s)
    const onay = m.odemeKosuluSec('k-p')
    expect(m.meta.vadeTarihi).toBe('')
    expect(onay).toMatchObject({ yenilenecek: 1, korunan: 0, hatirlanabilir: true })
    await m.kosulUygula(onay!, false)
    expect(m.satirlar[0].fiyat.metin()).toBe('90')
    expect(m.satirlar[0].iskontolar[0]).toMatchObject({ etiket: 'Liste iskontosu', fiyatListesiUid: 'L' })
    m.odemeKosuluSec('k-30')
    expect(m.meta.vadeTarihi).toBe('2027-01-03')
  })
})

describe('saf kurallar', () => {
  it('seri denetimi taban miktarı sayar; irsaliyeli satır istenmez', () => {
    const s = Object.assign(yeniSatir(1), { ad: 'Telefon', miktar: 2, takipYontemi: 1, seriler: 'A1' })
    expect(seriDenetimi([s])).toBe("Seri takipli üründe seri no zorunludur: Telefon — 2 adet için 1 seri girildi. Satır detayındaki Seri No'lar alanına her birim için bir seri yazın.")
    s.seriler = 'A1, A2'
    expect(seriDenetimi([s])).toBeNull()
    expect(seriDenetimi([{ ...s, seriler: '', irsaliyeSatirUid: 'i1' }])).toBeNull()
  })

  it('KDV oranı kayıtlı tutardan türer', () => {
    expect(kdvOraniTuret(p('20'), p('100'))).toBe(20)
    expect(kdvOraniTuret(p('1'), Z)).toBe(0)
  })
})
