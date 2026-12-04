// Barkod ayarlarının tel katmanı: yazım demeti HARMANLAR (Y4/H4) — okunan demetin ekranın
// tanımadığı anahtarları geri yazılır, yalnız ilgili konu değişir.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  firma: '',
  magaza: '',
  firmaYazilan: null as string | null,
  magazaYazilan: null as string | null,
}))

vi.mock('../connect', () => ({
  rpcIstemci: () => ({
    demetGetir: async () => ({ dataJson: m.firma }),
    demetGuncelle: async (i: { dataJson: string }) => {
      m.firmaYazilan = i.dataJson
    },
    magazaGetir: async () => ({ dataJson: m.magaza }),
    magazaGuncelle: async (i: { dataJson: string }) => {
      m.magazaYazilan = i.dataJson
    },
  }),
}))

import { VARSAYILAN_EKSPRES } from '@/govde/satis/barkod-cozumleyici'
import { barkodKarakterleriKaydet, barkodKarakterleriYukle, teraziKaydet, teraziYukle } from './barkod'

beforeEach(() => {
  m.firmaYazilan = null
  m.magazaYazilan = null
})

describe('barkod tel katmanı', () => {
  it('ekspres karakterleri okur; küme yoksa varsayılana düşer', async () => {
    m.firma = '{}'
    expect(await barkodKarakterleriYukle()).toEqual(VARSAYILAN_EKSPRES)
    m.firma = JSON.stringify({ posBarkodKarakterleri: { carpim: { karakter: 'x', aktif: false } } })
    const k = await barkodKarakterleriYukle()
    expect(k.carpim).toEqual({ karakter: 'x', aktif: false })
    expect(k.fisCagir).toEqual(VARSAYILAN_EKSPRES.fisCagir)
  })

  it('ekspres karakter yazımı demetin öteki anahtarlarını ve bilinmeyen alt anahtarı korur', async () => {
    m.firma = JSON.stringify({ baskaAyar: { a: 1 }, posBarkodKarakterleri: { gelecekAnahtar: { karakter: '?' }, carpim: { karakter: '*', aktif: true } } })
    await barkodKarakterleriKaydet({ ...VARSAYILAN_EKSPRES, carpim: { karakter: 'x', aktif: true } })
    const yazilan = JSON.parse(m.firmaYazilan ?? '{}')
    expect(yazilan.baskaAyar).toEqual({ a: 1 })
    expect(yazilan.posBarkodKarakterleri.gelecekAnahtar).toEqual({ karakter: '?' })
    expect(yazilan.posBarkodKarakterleri.carpim).toEqual({ karakter: 'x', aktif: true })
  })

  it('çakışan karakter yazılmaz', async () => {
    m.firma = '{}'
    await expect(barkodKarakterleriKaydet({ ...VARSAYILAN_EKSPRES, carpim: { karakter: '+', aktif: true } })).rejects.toThrow()
    expect(m.firmaYazilan).toBeNull()
  })

  it('terazi tanımlarını okur ve mağaza demetinin kalanını koruyarak yazar', async () => {
    m.magaza = JSON.stringify({ digerAyar: true, scaleBarcodeDefs: [{ flag: '28', barcodeDigits: 5, integerDigits: 2, decimalDigits: 3 }] })
    expect(await teraziYukle()).toEqual([{ bayrak: '28', barkodHane: 5, tamHane: 2, ondalikHane: 3 }])
    await teraziKaydet([{ bayrak: '27', barkodHane: 6, tamHane: 1, ondalikHane: 3 }])
    const y = JSON.parse(m.magazaYazilan ?? '{}')
    expect(y.digerAyar).toBe(true)
    expect(y.scaleBarcodeDefs).toEqual([{ flag: '27', barcodeDigits: 6, integerDigits: 1, decimalDigits: 3 }])
  })
})
