import { describe, expect, it } from 'vitest'
import { bosTusStili, kategoriGirdisi, tusBoyuCoz, tusGirdisi, tusRengi } from './hizli-tus'

describe('hızlı tuş stili', () => {
  it('renk boş ya da #RRGGBB / #AARRGGBB; büyük harfe çevrilir', () => {
    expect(tusRengi('', 'x')).toBe('')
    expect(tusRengi(' #1a2b3c ', 'x')).toBe('#1A2B3C')
    expect(tusRengi('#801a2b3c', 'x')).toBe('#801A2B3C')
    expect(() => tusRengi('kırmızı', 'Yazı rengi')).toThrow("Yazı rengi: renk #RRGGBB biçiminde olmalı ('kırmızı').")
    expect(() => tusRengi('#123', 'x')).toThrow('#RRGGBB')
  })

  it('kategori girdisi stil, palet, resim yolu ve düzeni taşır', () => {
    const s = { ...bosTusStili(' Kahvaltı '), zeminRengi: '#ff0000', yaziBoyu: 20, kalin: true, resim: ' a.png ' }
    expect(kategoriGirdisi(s, 'p1', '{"x":1}')).toEqual({
      name: 'Kahvaltı',
      textColor: '',
      bgColor: '#FF0000',
      fontSize: 20,
      isBold: true,
      imagePath: 'a.png',
      paletteUid: 'p1',
      layoutJson: '{"x":1}',
    })
  })

  it('ad boş ve boy aralığı reddedilir', () => {
    expect(() => kategoriGirdisi(bosTusStili('  '), '')).toThrow('Ad boş olamaz.')
    expect(() => kategoriGirdisi({ ...bosTusStili('A'), yaziBoyu: 73 }, '')).toThrow('Yazı boyu 0-72 arasında olmalı.')
    expect(() => kategoriGirdisi({ ...bosTusStili('A'), detayBoyu: -1 }, '')).toThrow('0-72')
  })

  it('tuş girdisi kategori ve ürün ister; ikinci satır taşınır', () => {
    const s = { ...bosTusStili('Çay'), detayMetin: ' 350 ml ', detayRengi: '#00ff00', detayBoyu: 9, detayKalin: true }
    expect(tusGirdisi(s, 'k1', 'u1')).toMatchObject({ categoryUid: 'k1', productUid: 'u1', productName: 'Çay', detailText: '350 ml', detailColor: '#00FF00', detailSize: 9, detailBold: true })
    expect(() => tusGirdisi(s, '', 'u1')).toThrow('Kategori seçilmeli.')
    expect(() => tusGirdisi(s, 'k1', '')).toThrow('Ürün seçilmeli.')
  })

  it('boy kutusu', () => {
    expect(tusBoyuCoz('12')).toBe(12)
    expect(tusBoyuCoz('12,5')).toBe(12.5)
    expect(tusBoyuCoz('x')).toBeNull()
  })
})
