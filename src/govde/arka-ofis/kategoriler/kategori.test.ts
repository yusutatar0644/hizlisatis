import { describe, expect, it } from 'vitest'
import {
  adGorunumu,
  anahtarUret,
  etiketDegisti,
  kategoriGirdisi,
  kategoriKartiCoz,
  kategoriSatirlari,
  kategoriTamAd,
  sablonCoz,
  sablonYaz,
  secenekleriAyir,
  siraCoz,
  ustSecenekleri,
  yeniAlan,
  yeniKategoriKarti,
  type KategoriOgesi,
} from './kategori'

function kat(uid: string, ustUid: string, ad: string, ek: Partial<KategoriOgesi> = {}): KategoriOgesi {
  return {
    uid,
    ustUid,
    kapsam: 0,
    kod: uid.toUpperCase(),
    ad,
    tamAd: '',
    durum: true,
    sira: 0,
    ozellikSablonuJson: '',
    parametreSablonuJson: '',
    eksiStokMuaf: false,
    vitrinAdresi: '',
    vitrinAciklamasi: '',
    vitrinGorseli: '',
    metaBaslik: '',
    metaAciklama: '',
    ...ek,
  }
}

const AGAC = [
  kat('a', '', 'İçecek', { tamAd: 'İçecek' }),
  kat('b', 'a', 'Soğuk', { tamAd: 'İçecek > Soğuk' }),
  kat('c', 'b', 'Gazlı', { tamAd: 'İçecek > Soğuk > Gazlı', durum: false }),
  kat('d', '', 'Gıda'),
  kat('e', 'yok', 'Yetim'),
]

describe('kategori ağacı', () => {
  it('ağaç sırasını ve derinliği korur; üstü listede olmayan kök sayılır', () => {
    const s = kategoriSatirlari(AGAC, '', 'hepsi')
    expect(s.map(x => [x.kategori.uid, x.derinlik])).toEqual([
      ['a', 0],
      ['b', 1],
      ['c', 2],
      ['d', 0],
      ['e', 0],
    ])
    expect(adGorunumu(s[2])).toBe(' '.repeat(8) + '↳ Gazlı')
    expect(adGorunumu(s[0])).toBe('İçecek')
  })

  it('durum süzgeci ve Türkçe küçük harfli arama; aramada girinti düşer', () => {
    expect(kategoriSatirlari(AGAC, null, 'pasif').map(x => x.kategori.uid)).toEqual(['c'])
    expect(kategoriSatirlari(AGAC, null, 'aktif')).toHaveLength(4)
    const ara = kategoriSatirlari(AGAC, 'İÇECEK', 'hepsi')
    expect(ara.map(x => x.kategori.uid)).toEqual(['a', 'b', 'c'])
    expect(ara.every(x => x.derinlik === 0)).toBe(true)
    expect(kategoriSatirlari(AGAC, 'D', 'hepsi').map(x => x.kategori.uid)).toEqual(['d'])
  })

  it('döngülü veride derinlik sonlu kalır', () => {
    const dongu = [kat('x', 'y', 'X'), kat('y', 'x', 'Y')]
    expect(kategoriSatirlari(dongu, '', 'hepsi').every(s => s.derinlik <= 20)).toBe(true)
  })

  it('üst seçenekleri kendisini ve alt ağacını dışlar', () => {
    expect(ustSecenekleri(AGAC, null)).toHaveLength(5)
    expect(ustSecenekleri(AGAC, AGAC[0]).map(k => k.uid)).toEqual(['d', 'e'])
    expect(ustSecenekleri(AGAC, AGAC[1]).map(k => k.uid)).toEqual(['a', 'd', 'e'])
  })

  it('tam ad yoksa ad', () => {
    expect(kategoriTamAd(AGAC[1])).toBe('İçecek > Soğuk')
    expect(kategoriTamAd(AGAC[3])).toBe('Gıda')
  })
})

describe('özel alan şablonu', () => {
  it('anahtar etiketten türer', () => {
    expect(anahtarUret('Renk Kodu')).toBe('renk_kodu')
    expect(anahtarUret('  Çıkış Şekli (İç) ')).toBe('cikis_sekli_ic')
    expect(anahtarUret('x'.repeat(50))).toHaveLength(40)
    expect(anahtarUret(null)).toBe('')
  })

  it('kullanıcının dokunmadığı anahtar etiketi izler, dokunulan kalır', () => {
    let a = etiketDegisti(yeniAlan(), 'Renk')
    expect(a.anahtar).toBe('renk')
    a = etiketDegisti(a, 'Renk Adı')
    expect(a.anahtar).toBe('renk_adi')
    a = etiketDegisti({ ...a, anahtar: 'ozel' }, 'Başka')
    expect(a.anahtar).toBe('ozel')
  })

  it('şablon gidip gelir; bozuk JSON boş, bilinmeyen tip metin', () => {
    const json = sablonYaz([
      { anahtar: 'renk', etiket: 'Renk', tip: 'select', zorunlu: true, secenekler: ['Kırmızı', 'Mavi'] },
      { anahtar: ' ', etiket: 'Boş', tip: 'text', zorunlu: false, secenekler: [] },
      { anahtar: 'agirlik', etiket: '', tip: 'number', zorunlu: false, secenekler: [] },
    ])
    expect(JSON.parse(json)).toEqual([
      { key: 'renk', label: 'Renk', type: 'select', required: true, options: ['Kırmızı', 'Mavi'] },
      { key: 'agirlik', label: 'agirlik', type: 'number', required: false },
    ])
    expect(sablonCoz(json)).toHaveLength(2)
    expect(sablonYaz([])).toBe('')
    expect(sablonCoz('{bozuk')).toEqual([])
    expect(sablonCoz('[{"key":"k","type":"garip"}]')[0]).toMatchObject({ anahtar: 'k', etiket: 'k', tip: 'text' })
    expect(secenekleriAyir('Kırmızı, Mavi ,, Yeşil')).toEqual(['Kırmızı', 'Mavi', 'Yeşil'])
  })
})

describe('kategori girdisi', () => {
  it('kod, ad ve özel alan zorunlulukları', () => {
    const k = yeniKategoriKarti()
    expect(() => kategoriGirdisi(k)).toThrow('Kategori kodu zorunludur.')
    expect(() => kategoriGirdisi({ ...k, kod: 'K' })).toThrow('Kategori adı zorunludur.')
    expect(() => kategoriGirdisi({ ...k, kod: 'K', ad: 'A', alanlar: [yeniAlan()] })).toThrow('Her özel alanın adı ve anahtarı dolu olmalı.')
    const alan = { ...yeniAlan(), anahtar: 'r', etiket: 'R' }
    expect(() => kategoriGirdisi({ ...k, kod: 'K', ad: 'A', alanlar: [alan, alan] })).toThrow('"r" anahtarı birden fazla alanda kullanılmış.')
    try {
      kategoriGirdisi(k)
    } catch (e) {
      expect((e as Error).name).toBe('DogrulamaHatasi')
    }
  })

  it('yeni kategori aktif doğar, ürün kapsamıdır; sıra tam sayı değilse 0', () => {
    const g = kategoriGirdisi({ ...yeniKategoriKarti(), kod: ' K1 ', ad: ' Ad ', durum: false, sira: 'abc' })
    expect(g).toMatchObject({ code: 'K1', name: 'Ad', status: true, scope: 0, sortOrder: 0, parentUid: '', attributeTemplateJson: '' })
    expect(siraCoz('12')).toBe(12)
    expect(siraCoz('1,5')).toBe(0)
  })

  it('düzeltmede formda olmayan alanlar aynen geri yazılır', () => {
    const m = kat('b', 'a', 'Soğuk', {
      durum: false,
      sira: 4,
      parametreSablonuJson: '[{"p":1}]',
      vitrinAdresi: 'soguk',
      vitrinAciklamasi: 'Açıklama',
      vitrinGorseli: 'g.png',
      metaBaslik: 'MB',
      metaAciklama: 'MA',
      eksiStokMuaf: true,
      ozellikSablonuJson: '[{"key":"renk","label":"Renk","type":"text","required":false}]',
    })
    const kart = kategoriKartiCoz(m)
    expect(kart.sira).toBe('4')
    expect(kart.alanlar).toHaveLength(1)
    const g = kategoriGirdisi(kart)
    expect(g).toMatchObject({
      parentUid: 'a',
      status: false,
      sortOrder: 4,
      parameterTemplateJson: '[{"p":1}]',
      handle: 'soguk',
      description: 'Açıklama',
      imageUrl: 'g.png',
      metaTitle: 'MB',
      metaDescription: 'MA',
      allowNegativeStock: true,
    })
    expect(JSON.parse(g.attributeTemplateJson)).toEqual([{ key: 'renk', label: 'Renk', type: 'text', required: false }])
  })
})
