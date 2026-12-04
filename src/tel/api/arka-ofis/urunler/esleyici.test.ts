import { describe, expect, it } from 'vitest'
import { create } from '@bufbuild/protobuf'
import { ProductListItemSchema, ProductSchema } from '../../../rpc/ticari/v1/urun/ortak_urun_pb'
import { BOS_SUZGEC } from '@/govde/arka-ofis/urunler/liste'
import { urunKartGirdisi } from '@/govde/arka-ofis/urunler/kart'
import { aramaIstegi, kartCoz, satirCoz, sozlukUygula, tabanGirdi, BOS_SOZLUK } from './esleyici'

const urun = () =>
  create(ProductSchema, {
    uid: 'u1',
    code: 'K1',
    name: 'Çay',
    category: { uid: 'k1', name: 'İçecek' },
    unit: 'Adet',
    status: true,
    barcode: '869',
    purchasePrice: '10.5',
    salePrice: '20',
    saleFormula: 'p*2',
    priceVatIncluded: true,
    vatDepartmentUid: 'd1',
    vatRate: 10,
    minStock: '5',
    maxStock: '50',
    mainImageUrl: 'r.png',
    isGoNegative: 1,
    curCode: 1,
    collectionUids: ['c1'],
    tags: [{ slot: 2, valueUid: 'e1' }],
  })

describe('ürün eşleyicisi', () => {
  it('arama isteği süzgeçleri ve belirteci taşır', () => {
    const i = aramaIstegi(' çay ', 1, 'k1', 'imlec-3', { ...BOS_SUZGEC, kod: ' A ', kdvDahil: false, takipTipi: 2, kartTipi: 5, koleksiyonUidleri: ['c1'] })
    expect(i.query).toBe('çay')
    expect(i.status).toBe(1)
    expect(i.pageToken).toBe('imlec-3')
    expect(i.code).toBe('A')
    expect(i.priceVatIncluded).toBe(false)
    expect(i.trackMethod).toBe(2)
    expect(i.kinds).toEqual([6])
    expect(i.vatDepartmentUid).toBeUndefined()
    expect(aramaIstegi('', 0, '', '', BOS_SUZGEC).kinds).toEqual([1, 5, 6, 7])
    expect(aramaIstegi('', 0, '', '', BOS_SUZGEC).status).toBe(3)
    expect(aramaIstegi('', 0, '', '', BOS_SUZGEC).pageToken).toBe('')
  })

  it('liste satırı ve sözlük giydirmesi', () => {
    const r = satirCoz(create(ProductListItemSchema, { uid: 'u1', code: 'K', name: 'A', category: { uid: 'k1', name: 'İçecek' }, salePrice: '12.5', curCode: 2, vatDepartmentUid: 'd1' }), BOS_SOZLUK)
    expect(r.kategori).toBe('İçecek')
    expect(r.satisFiyati.metin()).toBe('12.5')
    expect(r.birim).toBe('Adet')
    const [g] = sozlukUygula([r], { kategoriler: new Map([['k1', 'Gıda > İçecek']]), departmanlar: new Map([['d1', 'Gıda %10']]), dovizler: [{ kurKodu: 2, kod: 'USD' }] })
    expect(g!.kategori).toBe('Gıda > İçecek')
    expect(g!.kdvDepartmanAdi).toBe('Gıda %10')
    expect(g!.doviz).toBe('USD')
  })

  it('kart çözümü', () => {
    const k = kartCoz(urun(), false)
    expect(k.form.kritikSeviye).toBe('5')
    expect(k.form.eksiStokMuaf).toBe(true)
    expect(k.satisFormulu).toBe('p*2')
    expect(k.form.alis).toBe('10.5')
  })

  it('güncelleme formda olmayan alanları taban üründen taşır', () => {
    const p = urun()
    const k = kartCoz(p, false)
    k.form.ad = 'Yeşil Çay'
    const g = urunKartGirdisi(k, tabanGirdi(p))
    expect(g.name).toBe('Yeşil Çay')
    expect(g.maxStock).toBe('50')
    expect(g.mainImageUrl).toBe('r.png')
    expect(g.tags).toEqual([{ slot: 2, valueUid: 'e1' }])
    expect(g.collectionUids).toEqual(['c1'])
    // fiyat kapısı kapalı: fiyat ve formül tabandan gelir
    expect(g.salePrice).toBe('20')
    expect(g.saleFormula).toBe('p*2')
  })
})
