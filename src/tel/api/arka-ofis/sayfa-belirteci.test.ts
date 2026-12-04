import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sayfaZincirleriniSifirla } from '@/tel/api/sayfalama'

const listele = vi.fn()
const ara = vi.fn()
vi.mock('@/tel/api/connect', async (orijinal) => ({
  ...(await orijinal<object>()),
  rpcIstemci: (servis: { typeName: string }) => (servis.typeName.endsWith('KatalogServisi') ? { ara } : { listele }),
}))
vi.mock('@/tel/api/arka-ofis/urunler/api', async (orijinal) => orijinal())

import { musteriSayfasi } from './musteriler/liste'
import { urunAra } from './urunler/api'
import { BOS_SUZGEC } from '@/govde/arka-ofis/urunler/liste'

describe('sayfa belirteci sunucudan izlenir (G33/G34)', () => {
  beforeEach(() => {
    sayfaZincirleriniSifirla()
    listele.mockReset()
    ara.mockReset()
  })

  it('müşteri listesi: 2. sayfa için sunucunun nextPageToken değeri gider', async () => {
    listele
      .mockResolvedValueOnce({ partners: [], totalCount: 150n, nextPageToken: 'imlec-100' })
      .mockResolvedValueOnce({ partners: [], totalCount: 150n, nextPageToken: '' })
    await musteriSayfasi('', 0, 2)
    expect(listele.mock.calls.map((c) => c[0].pageToken)).toEqual(['', 'imlec-100'])
    // Zincir öğrenildi: aynı sayfa yeniden ara sayfa istemez.
    listele.mockResolvedValueOnce({ partners: [], totalCount: 150n, nextPageToken: '' })
    await musteriSayfasi('', 0, 2)
    expect(listele.mock.calls.map((c) => c[0].pageToken)).toEqual(['', 'imlec-100', 'imlec-100'])
  })

  it('ürün araması: süzgeç değişince zincir yeniden kurulur', async () => {
    ara.mockResolvedValue({ items: [], totalCount: 0n, nextPageToken: 'o-1' })
    ara.mockResolvedValueOnce({ items: [], totalCount: 0n, nextPageToken: 'o-1' })
    const p = { arama: '', durum: 0 as const, kategoriUid: '', sayfa: 2, suzgec: BOS_SUZGEC }
    await urunAra(p).catch(() => {})
    expect(ara.mock.calls[0][0].pageToken).toBe('')
    expect(ara.mock.calls[1][0].pageToken).toBe('o-1')
    ara.mockClear()
    await urunAra({ ...p, arama: 'çay' }).catch(() => {})
    expect(ara.mock.calls[0][0].pageToken).toBe('')
  })
})
