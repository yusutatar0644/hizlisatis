import { describe, expect, it } from 'vitest'
import { hesapKartiCoz, hesapKartiEksik, hesapKartiGirdisi, hesapNoOku, veriDemetiOku, yeniHesapKarti, type OkunanHesapKaydi } from './hesap-karti'

const kayit: OkunanHesapKaydi = {
  uid: 'b1',
  aktif: false,
  kod: 'BNK-1',
  ad: 'Vadesiz',
  aciklama: 'a',
  paraKodu: 2,
  ustUid: 'ust',
  grup: 'Ziraat',
  iban: 'TR00 0001',
  listedeGoster: false,
  veriDemeti: '{"hesapNo":"123-4","sube":"Merkez"}',
  ortak: true,
}

describe('hesap kartı', () => {
  it('yeni kart aktif ve boştur', () => {
    expect(yeniHesapKarti()).toMatchObject({ uid: '', aktif: true, kod: '', ortak: false, kayit: null })
  })

  it('veri demeti bozuksa boş, hesap no yalnız metin', () => {
    expect(veriDemetiOku('bozuk')).toEqual({})
    expect(hesapNoOku('{"hesapNo":12}')).toBe('')
    expect(hesapNoOku(kayit.veriDemeti)).toBe('123-4')
  })

  it('zorunlu alanlar: önce kod, sonra ad', () => {
    expect(hesapKartiEksik({ ...yeniHesapKarti(), ad: 'x' })).toBe('kod')
    expect(hesapKartiEksik({ ...yeniHesapKarti(), kod: 'K' })).toBe('ad')
    expect(hesapKartiEksik({ ...yeniHesapKarti(), kod: 'K', ad: 'A' })).toBeNull()
  })

  it('yeni kasa girdisi TL, listede görünür ve mağazanındır', () => {
    const g = hesapKartiGirdisi({ ...yeniHesapKarti(), kod: ' K1 ', ad: ' Merkez ', grup: ' Nakit ', iban: 'TR 12' }, 'kasa')
    expect(g).toMatchObject({ status: true, code: 'K1', name: 'Merkez', groupName: 'Nakit', curCode: 1, parentUid: '', showOnList: true, dataJson: '', shared: false, iban: 'TR12' })
  })

  it('banka düzenlemesi kaydın formda olmayan alanlarını korur, hesap noyu demete yazar', () => {
    const k = { ...hesapKartiCoz(kayit), hesapNo: ' 999 ', aktif: true }
    const g = hesapKartiGirdisi(k, 'banka')
    expect(g).toMatchObject({ status: true, curCode: 2, parentUid: 'ust', showOnList: false, iban: 'TR000001', shared: true })
    expect(JSON.parse(g.dataJson!)).toEqual({ hesapNo: '999', sube: 'Merkez' })
  })

  it('kasa kartı ortak işaretini taşımaz', () => {
    expect(hesapKartiGirdisi({ ...hesapKartiCoz(kayit) }, 'kasa').shared).toBe(false)
  })
})
