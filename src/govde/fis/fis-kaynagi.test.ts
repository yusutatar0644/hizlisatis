// Fiş kaynağı: fiş tasarımı şablon ailesinden (EvrakSablonListele, tür
// pos_receipt / pos_return_receipt) okunur; varsayılan seçilir, bant
// taşımayan eski üç alanlı düzenden varsayılan şablon üretilir, okunamayan
// liste fişi durdurmaz.

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { Para } from '../ortak/para'

const durum = vi.hoisted(() => ({
  fisSablonlari: vi.fn(),
  fatura: vi.fn(),
}))

vi.mock('@/tel/api/evrak-sablon', () => ({ listFisSablonlari: durum.fisSablonlari }))
vi.mock('@/tel/api/fatura', () => ({ invoiceClient: { getInvoice: durum.fatura } }))
vi.mock('@/tel/api/store', () => ({ listStores: async () => [{ id: 1, parentId: 0, storeName: 'DEMO MAĞAZA' }] }))

const { faturaFisiHazirla } = await import('./fis-kaynagi')

function fatura(transType: number) {
  return {
    item: {
      transType, curCode: 1, docNum: 'MRK-POS-2026-1', issueDate: '2026-11-21', issueTime: '10:00:00',
      partnerName: '', partnerCode: '', compName: '', phone: '', email: '', invoiceAddress: '', invoiceDistrict: '', invoiceCity: '',
      taxExcAmount: Para.oku('10'), taxAmount: Para.oku('2'), taxIncAmount: Para.oku('12'),
      lines: [{ productName: 'Çay', mfrCode: 'C', barcode: '1', quantity: 1, unit: 'Adet', vatIncPrice: Para.oku('12'), taxInclAmount: Para.oku('12'), discountAmount: Para.SIFIR }],
      vergiOzeti: [], payments: [],
    },
  }
}

const tasarim = (ust: string) =>
  JSON.stringify({ genislikMm: 58, header: { satirlar: [{ tip: 'Metin', sol: ust, sag: '', hizalama: 'Sol', kalin: false, buyuk: false }] } })

beforeEach(() => {
  durum.fisSablonlari.mockReset()
  durum.fatura.mockReset().mockImplementation(async () => fatura(1019))
})

describe('fiş kaynağı — şablon ailesi', () => {
  it('satış fişi pos_receipt türünden okunur, varsayılan şablon basılır', async () => {
    durum.fisSablonlari.mockResolvedValue([
      { uid: 'a', name: 'A', isDefault: false, design: tasarim('İLK'), updatedAt: '' },
      { uid: 'b', name: 'B', isDefault: true, design: tasarim('VARSAYILAN'), updatedAt: '' },
    ])
    const f = await faturaFisiHazirla('u1', 'Ali', '1')
    expect(durum.fisSablonlari).toHaveBeenCalledWith('pos_receipt')
    expect(f.genislikMm).toBe(58)
    expect(f.satirlar[0].metin.trim()).toBe('VARSAYILAN')
  })

  it('varsayılan yoksa ilki', async () => {
    durum.fisSablonlari.mockResolvedValue([
      { uid: 'a', name: 'A', isDefault: false, design: tasarim('İLK'), updatedAt: '' },
      { uid: 'b', name: 'B', isDefault: false, design: tasarim('İKİNCİ'), updatedAt: '' },
    ])
    expect((await faturaFisiHazirla('u1', 'Ali', '1')).satirlar[0].metin.trim()).toBe('İLK')
  })

  it('iade fişi pos_return_receipt türünden; eski üç alanlı düzenden varsayılan şablon üretilir', async () => {
    durum.fatura.mockImplementation(async () => fatura(1117))
    durum.fisSablonlari.mockResolvedValue([
      { uid: 'c', name: 'Fiş tasarımı', isDefault: true, design: JSON.stringify({ genislikMm: 58, ustYazi: 'İADE', altYazi: 'Güle güle' }), updatedAt: '' },
    ])
    const f = await faturaFisiHazirla('u1', 'Ali', '1')
    expect(durum.fisSablonlari).toHaveBeenCalledWith('pos_return_receipt')
    expect(f.genislikMm).toBe(58)
    expect(f.satirlar[0]).toMatchObject({ kalin: true, buyuk: true })
    expect(f.satirlar[0].metin.trim()).toBe('İADE')
    expect(f.satirlar.some((s) => s.metin.trim() === 'Güle güle')).toBe(true)
  })

  it('tasarım listesi okunamazsa fiş türün varsayılan düzeniyle yine basılır', async () => {
    durum.fisSablonlari.mockRejectedValue(new Error('ağ'))
    const f = await faturaFisiHazirla('u1', 'Ali', '1')
    expect(f.genislikMm).toBe(80)
    expect(f.satirlar[0].metin.trim()).toBe('SATIŞ FİŞİ')
  })
})
