import { create } from '@bufbuild/protobuf'
import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { VatExemptionCodeListResponseSchema } from '@/tel/rpc/ticari/v1/tanim/kdv_istisna_kodu_pb'
import { InvoiceLineSchema, InvoiceListItemSchema, InvoiceSchema, type InvoiceLine } from '@/tel/rpc/ticari/v1/evrak/ortak_fatura_pb'
import { faturaSatirKdvOrani, fisAciklamasi, fisBulSonucu, fistenIadeSatirlari, iadeEdilecekler } from './fis-bul'
import {
  eksikIstisnaSatirlari,
  KDV_ISTISNA_KATALOGU_YOK,
  kdvIstisnaMetni,
  kdvIstisnalariniSor,
  kdvIstisnalariOku,
  type KdvIstisnaSecenegi,
} from './kdv-istisna'
import { SatisSepeti } from './satis-sepeti'
import { satirKur } from './tipler'

const p = (v: string | number) => Para.oku(String(v))
const satir = (g: Omit<Partial<InvoiceLine>, '$typeName' | '$unknown'>) => create(InvoiceLineSchema, { multiply: '1', returnedQuantity: '0', ...g })
const fatura = (lines: InvoiceLine[], partnerUid = 'c7') =>
  create(InvoiceSchema, { header: create(InvoiceListItemSchema, { docNum: 'MRK-POS-7', issueDate: '2026-09-15', partnerName: 'Perakende', partnerUid }), lines })

describe('Fiş Bul → iade sepeti', () => {
  it('fiyat müşterinin ödediği KDV dahil birim tutardır; oran damgadan, yoksa tutardan; birim boşsa Adet', () => {
    const f = fatura([
      satir({ uid: 'l1', productUid: 'u1', productName: 'Su', quantity: '2', vatIncPrice: '7.50', taxExclAmount: '13.64', taxAmount: '1.36', taxInclAmount: '15.00' }),
      satir({ uid: 'l2', productUid: 'u2', productName: 'Ekmek', quantity: '1', taxExclAmount: '11.88', taxAmount: '0.12', taxInclAmount: '12.00', unit: 'Kg' }),
      satir({ uid: 'l3', productUid: 'u3', productName: 'Boş', quantity: '0', taxInclAmount: '0' }),
      satir({ uid: 'l4', productUid: 'u4', productName: 'Damgalı', quantity: '1', vatRate: '20', taxExclAmount: '0.04', taxAmount: '0.01', taxInclAmount: '0.05', exemptionCode: '' }),
    ])
    const s = fistenIadeSatirlari(f)
    expect(s.map((x) => [x.urunUid, x.fiyat.metin(), x.miktar.metin(), x.kdvOrani, x.birim, x.kaynakSatirUid, x.kaynakCariUid])).toEqual([
      ['u1', '7.5', '2', 10, 'Adet', 'l1', 'c7'],
      ['u2', '12', '1', 1, 'Kg', 'l2', 'c7'],
      ['u4', '0.05', '1', 20, 'Adet', 'l4', 'c7'],
    ])
    expect(fisAciklamasi(f)).toBe('MRK-POS-7 · 2026-09-15 · Perakende')
    expect(fisAciklamasi(create(InvoiceSchema, {}))).toBe('')
    expect(faturaSatirKdvOrani(satir({ taxExclAmount: '0', taxAmount: '0' }))).toBe(0)
  })

  it('iade edilmiş miktar çarpanla düşülür; tamamı iade edilmiş satır gelmez; yeniden basımda düşülmez', () => {
    const f = fatura([
      satir({ uid: 'k1', productUid: 'u1', productName: 'A', quantity: '3', taxInclAmount: '270', returnedQuantity: '1', vatRate: '20' }),
      satir({ uid: 'k2', productUid: 'u2', productName: 'Koli', quantity: '2', multiply: '12', taxInclAmount: '100', returnedQuantity: '12', vatRate: '20' }),
      satir({ uid: 'k3', productUid: 'u3', productName: 'Bitti', quantity: '1', taxInclAmount: '5', returnedQuantity: '1', vatRate: '20' }),
    ])
    const s = fistenIadeSatirlari(f)
    expect(s.map((x) => [x.kaynakSatirUid, x.fiyat.metin(), x.miktar.metin()])).toEqual([
      ['k1', '90', '2'],
      ['k2', '50', '1'],
    ])
    expect(fistenIadeSatirlari(f, false).map((x) => x.miktar.metin())).toEqual(['3', '2', '1'])
  })

  it('arama sonucu: birden çok aday seçim ister, tek fiş yüklenir, yoksa bulunamadı', () => {
    const f = fatura([satir({ uid: 'l1', productUid: 'u1', productName: 'Su', quantity: '1', taxInclAmount: '10', vatRate: '20' })])
    const adaylar = [create(InvoiceListItemSchema, { uid: 'a', docNum: '7' }), create(InvoiceListItemSchema, { uid: 'b', docNum: '7' })]
    const a = fisBulSonucu('7', f, adaylar)
    expect(a.tur === 'adaylar' && [a.adaylar.length, a.mesaj]).toEqual([2, 'Bu numarayla 2 fiş var — iade edilecek fişi çift tıklayarak seçin.'])
    expect(fisBulSonucu(' 9 ', null, [])).toEqual({ tur: 'yok', mesaj: '9 numaralı fiş bulunamadı.' })
    const t = fisBulSonucu('7', f, [adaylar[0]])
    expect(t.tur === 'fis' && [t.satirlar.length, t.aciklama]).toEqual([1, 'MRK-POS-7 · 2026-09-15 · Perakende'])
  })

  it('iade edilecekler: seçim yoksa hepsi, ikisi de boşsa null', () => {
    const a = satirKur({ ad: 'a', fiyat: p(1), miktar: p(1), kdvOrani: 20 })
    const b = satirKur({ ad: 'b', fiyat: p(1), miktar: p(1), kdvOrani: 20 })
    expect(iadeEdilecekler([b], [a, b])).toEqual([b])
    expect(iadeEdilecekler([], [a, b])).toEqual([a, b])
    expect(iadeEdilecekler([], [])).toBeNull()
  })
})

describe('KDV istisna kodu (G63/6)', () => {
  const KODLAR: KdvIstisnaSecenegi[] = [{ kod: '351', ad: 'Diğer' }]
  const urun = (uid: string, kdv: number) => ({
    uid,
    kod: uid,
    ad: 'Ürün ' + uid,
    barkod: '',
    posFiyat: '5',
    kdvOrani: kdv,
    kdvDepartmanUid: '',
    birim: 'Adet',
    tartili: false,
    listeIskontosu: null,
    takipYontemi: 0,
  })

  it('katalogdan yalnız yeni belgede kullanılabilen kodlar; metin "kod — ad"', () => {
    const y = create(VatExemptionCodeListResponseSchema, {
      codes: [
        { code: '351', name: 'Diğer', newDocument: true },
        { code: '201', name: 'Eski', newDocument: false },
      ],
    })
    expect(kdvIstisnalariOku(y)).toEqual(KODLAR)
    expect(kdvIstisnaMetni(KODLAR[0])).toBe('351 — Diğer')
  })

  it('eksik kodlar sırayla sorulur ve yazılır; eksik yoksa katalog okunmaz', async () => {
    const s = new SatisSepeti()
    s.urunEkle(urun('a', 0))
    s.urunEkle(urun('b', 20))
    s.urunEkle(urun('c', 0))
    expect(eksikIstisnaSatirlari(s).map((e) => e.ad)).toEqual(['Ürün a', 'Ürün c'])
    const sorulan: string[] = []
    expect(await kdvIstisnalariniSor(s, async () => KODLAR, async (ad) => (sorulan.push(ad), '351'))).toBe(true)
    expect(sorulan).toEqual(['Ürün a', 'Ürün c'])
    expect(eksikIstisnaSatirlari(s)).toEqual([])
    let okundu = false
    expect(
      await kdvIstisnalariniSor(
        s,
        async () => ((okundu = true), KODLAR),
        async () => null,
      ),
    ).toBe(true)
    expect(okundu).toBe(false)
  })

  it('vazgeçme, silinen satır, kilit ve geçersiz sepet satışı durdurur; boş katalog hatadır', async () => {
    const kur = () => {
      const s = new SatisSepeti()
      s.urunEkle(urun('a', 0))
      return s
    }
    expect(await kdvIstisnalariniSor(kur(), async () => KODLAR, async () => null)).toBe(false)
    const s = kur()
    expect(await kdvIstisnalariniSor(s, async () => KODLAR, async () => (s.temizle(), '351'))).toBe(false)
    const k = kur()
    k.fiyatKilitle()
    expect(await kdvIstisnalariniSor(k, async () => KODLAR, async () => '351')).toBe(false)
    expect(await kdvIstisnalariniSor(kur(), async () => KODLAR, async () => '351', () => false)).toBe(false)
    await expect(kdvIstisnalariniSor(kur(), async () => [], async () => '351')).rejects.toThrow(KDV_ISTISNA_KATALOGU_YOK)
  })
})
