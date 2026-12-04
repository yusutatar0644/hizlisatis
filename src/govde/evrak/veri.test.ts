import { describe, expect, it } from 'vitest'
import { Para } from '../ortak/para'
import type { InvoiceWire } from '@/tel/api/fatura'
import type { OdemeBelgesi } from '@/tel/api/odeme'
import { makbuzVerisi, wireVerisi } from './veri'
import { evrakBasimHtml } from './render'
import { evrakTasarimCoz, varsayilanEvrakTasarim } from './tasarim'

describe('mobil evrak baskısı', () => {
  it('Kod sütunu kartın kodudur, üretici kodu değil (kullanım bulgusu)', () => {
    const satir = { productName: 'Kalem', productCode: 'CODEX-PARAM-01', mfrCode: 'URETICI-9', quantity: 1, unit: 'Adet',
      price: Para.oku('10'), taxExclAmount: Para.oku('10'), taxInclAmount: Para.oku('10'), taxAmount: Para.SIFIR, discountAmount: Para.SIFIR }
    const veri = wireVerisi('offer', { docNum: 'T-1', curCode: 1, lines: [{ ...satir, curCode: 1 }] } as unknown as InvoiceWire, 'Mağaza')
    expect(veri.kalemler[0].kod).toBe('CODEX-PARAM-01')
  })

  it('kayıtlı fatura tasarımını ve kaynak para birimindeki satırları basar', () => {
    const belge = {
      docNum: 'F-42', issueDate: '2026-10-14', partnerName: 'Ahmet Aslan', curCode: 10,
      docAmount: Para.oku('154.710'), taxIncAmount: Para.oku('154.710'),
      taxExcTotalAmount: Para.oku('154.710'), discountAmount: Para.SIFIR, taxAmount: Para.SIFIR,
      payments: [], lines: [{ uid: 'l1', productName: 'Su 500ml', quantity: 1, unit: 'Adet', curCode: 10,
        price: Para.oku('154.710'), taxExclAmount: Para.oku('154.710'), taxInclAmount: Para.oku('154.710'),
        taxAmount: Para.SIFIR, discountAmount: Para.SIFIR }],
    } as unknown as InvoiceWire
    const veri = wireVerisi('invoice', belge, 'Mağaza')
    const varsayilan = varsayilanEvrakTasarim('invoice')
    const kayitli = evrakTasarimCoz('invoice', JSON.stringify({ ...varsayilan, bantlar: {
      ...varsayilan.bantlar, baslik: { ...varsayilan.bantlar.baslik,
        elemanlar: [{ id: 'ozel', tur: 'metin', metin: 'ÖZEL FATURA TASARIMI', x: 0, y: 0, w: 90, h: 8,
          fontPt: 12, kalin: true, italik: false, hiza: 'sol', renk: '#111111' }] },
    } }))
    const html = evrakBasimHtml(kayitli, veri, 'Fatura F-42')
    expect(html).toContain('ÖZEL FATURA TASARIMI')
    expect(html).toContain('Su 500ml')
    expect(html).toContain('154,710 KWD')
    expect(html).not.toContain('154,71 ₺')
  })

  it('tahsilat makbuzunu kayıtlı ödeme tutarından ve tasarımından üretir', () => {
    const odeme = { docNum: 'TH-7', issueDate: '2026-10-14', partnerName: 'Ahmet Aslan',
      curCode: 1, amount: Para.oku('154.71'), description: 'Kart tahsilatı', payments: [],
    } as unknown as OdemeBelgesi
    const veri = makbuzVerisi(odeme, 'Mağaza', 'collection_receipt')
    const html = evrakBasimHtml(varsayilanEvrakTasarim('collection_receipt'), veri, 'Tahsilat TH-7')
    expect(html).toContain('TAHSİLAT MAKBUZU')
    expect(html).toContain('TH-7')
    expect(html).toContain('Kart tahsilatı')
    expect(html).toContain('154,71 TL')
  })

  it('karma makbuzun ödeme satırları ayrı satırdır (tek kalem satırı değil)', () => {
    const odeme = { docNum: 'TH-8', issueDate: '2026-10-14', partnerName: 'Ahmet Aslan', transType: 2001, curCode: 1, amount: Para.oku('300'), description: 'Karma',
      payments: [
        { uid: 'a', transType: 1047, payAccountUid: '1', amount: Para.oku('100'), curCode: 1, exchRate: 1, description: 'Kasa' },
        { uid: 'b', transType: 1048, payAccountUid: '2', amount: Para.oku('200'), curCode: 1, exchRate: 1, description: 'POS' },
      ],
    } as unknown as OdemeBelgesi
    const veri = makbuzVerisi(odeme, 'Mağaza', 'collection_receipt')
    expect(veri.kalemler.map(k => [k.sira, k.kod, k.ad, k.tutar, k.birim])).toEqual([['1', 'Nakit', 'Kasa', '100,00', 'TL'], ['2', 'Kredi Kartı', 'POS', '200,00', 'TL']])
    expect(veri.alanlar.genelToplam).toBe('300,00 TL')
  })
})
