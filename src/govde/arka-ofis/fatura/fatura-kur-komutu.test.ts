import { describe, expect, it, vi } from 'vitest'
import type { InvoiceWire } from '@/tel/api/fatura'
import { faturaKurGirdisi, faturaKurTaslagi, faturaKurunuUygula, kurMetniniDogrula } from './fatura-kur-komutu'

function fatura(ozel: Partial<InvoiceWire> = {}): InvoiceWire {
  return {
    uid: 'f1',
    docNum: 'M-FAT-2026-1',
    transType: 1019,
    calcVersion: 1,
    documentRevision: 3n,
    exchRates: [
      { curCode: 1, exchRate: 1, exchRateText: '1' },
      { curCode: 2, exchRate: 32.5, exchRateText: '32.50' },
    ],
    lines: [
      { uid: 'l1', productName: 'Elma', curCode: 2, exchRateText: '32.5' },
      { uid: 'l2', productName: '', curCode: 2, exchRateText: '32.5', orderLineUid: 's1' },
    ],
    ...ozel,
  } as unknown as InvoiceWire
}

describe('fatura kur komutu', () => {
  it('kur metnini kanonikleştirir ve sınırlar', () => {
    expect(kurMetniniDogrula('32,5000', 2)).toBe('32.5')
    expect(kurMetniniDogrula('0012.10', 2)).toBe('12.1')
    expect(() => kurMetniniDogrula('1.123456789', 2)).toThrow('sekiz ondalık')
    expect(() => kurMetniniDogrula('0', 2)).toThrow('geçerli büyüklükte')
    expect(() => kurMetniniDogrula('-3', 2)).toThrow('sekiz ondalık')
    expect(() => kurMetniniDogrula('2', 1)).toThrow('TL kuru 1')
  })

  it('taslak kaynak bağlı satırı kilitler; eski hesap sürümünde hepsi kilitli', () => {
    const t = faturaKurTaslagi(fatura())
    expect(t.genel).toEqual([
      { paraKodu: 1, kur: '1', oncekiKur: '1' },
      { paraKodu: 2, kur: '32.5', oncekiKur: '32.5' },
    ])
    expect(t.satirlar.map(s => [s.ad, s.kilitli])).toEqual([
      ['1. Elma', false],
      ['2. Satır', true],
    ])
    expect(faturaKurTaslagi(fatura({ calcVersion: 0 })).satirlar.every(s => s.kilitli)).toBe(true)
    expect(() => faturaKurTaslagi(fatura({ exchRates: [{ curCode: 2, exchRate: 3 }] }))).toThrow('Kayıtlı kur')
  })

  it('girdi yalnız değişenleri taşır; gerekçe ve değişiklik zorunlu', () => {
    const t = faturaKurTaslagi(fatura())
    expect(() => faturaKurGirdisi(t, '  ')).toThrow('gerekçesi')
    expect(() => faturaKurGirdisi(t, 'düzeltme')).toThrow('Kur değişikliği yok.')
    t.genel[1]!.kur = '33'
    t.satirlar[0]!.kur = '33,25'
    t.satirlar[1]!.kur = 'bozuk' // kilitli satır okunmaz
    const g = faturaKurGirdisi(t, ' yanlış kur ')
    expect(g).toEqual({
      transType: 1019,
      uid: 'f1',
      beklenenEvrakRevizyonu: 3n,
      kurlar: [{ paraKodu: 2, kur: '33' }],
      satirKurlari: [{ lineUid: 'l1', exchRate: '33.25' }],
      gerekce: 'yanlış kur',
    })
  })

  it('uygula: yazar, yazıldı der, güncel revizyonu doğrular', async () => {
    const t = faturaKurTaslagi(fatura())
    t.genel[1]!.kur = '33'
    const api = {
      kurDegistir: vi.fn(async () => ({ success: true, message: '' })),
      getInvoice: vi.fn(async () => ({ item: fatura({ documentRevision: 4n }) })),
    }
    const yazildi = vi.fn()
    const f = await faturaKurunuUygula(t, 'neden', yazildi, api)
    expect(yazildi).toHaveBeenCalledOnce()
    expect(f.documentRevision).toBe(4n)

    api.getInvoice.mockResolvedValueOnce({ item: fatura({ documentRevision: 3n }) })
    await expect(faturaKurunuUygula(t, 'neden', yazildi, api)).rejects.toThrow('güncel fatura okunamadı')

    api.kurDegistir.mockResolvedValueOnce({ success: false, message: 'Revizyon eski.' })
    await expect(faturaKurunuUygula(t, 'neden', yazildi, api)).rejects.toThrow('Revizyon eski.')
  })
})
