import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { t } from '@/metin'
import {
  BOS_SUZGEC,
  alanListesi,
  departmanAdi,
  doluSayisi,
  dovizAdi,
  duzenlenir,
  kartTipiSecenekleri,
  koleksiyonMetni,
  kritikMiktar,
  stokIsle,
  sunucuDurumu,
} from './liste'
import {
  birimSecenekleri,
  dovizGorunur,
  dovizSecenekleri,
  fiyatGirilir,
  fiyatHanesi,
  fiyatNotu,
  havuzDepartmani,
  karYuzdesi,
  kartDepartmani,
  mevcutTonu,
  tanimSecenekleri,
  tanimSecili,
  urunKartGirdisi,
  yeniKart,
  bosGirdi,
  type UrunKarti,
} from './kart'
import { BOS_FORM_VARSAYILANI, formVarsayilaniOku, formVarsayilaniUygula, formVarsayilaniYaz, tekilSecenekler } from './form-varsayilani'
import {
  barkodIstegi,
  barkodSatirlari,
  barkodSilIstegi,
  birimIstegi,
  carpanCoz,
  carpimMetni,
  digerBirimler,
  gecerlilikMetni,
  gruplar,
  hareketYuru,
  paraAdi,
  type StokHareketi,
  type UrunBirimi,
} from './birim-kurallari'

const P = (s: string) => Para.oku(s)

describe('ürün listesi kuralları', () => {
  it('durum süzgeci sunucu koduna çevrilir: Tümü 3, Aktif 1, Pasif 2', () => {
    expect([sunucuDurumu(0), sunucuDurumu(1), sunucuDurumu(2)]).toEqual([3, 1, 2])
  })

  it('varyant düzenlenmez, ötekiler düzenlenir', () => {
    expect(duzenlenir(4)).toBe(false)
    expect([0, 5, 6].every(duzenlenir)).toBe(true)
  })

  it('dolu süzgeç sayısı boşlukları ve "Tümü"yü saymaz', () => {
    expect(doluSayisi(BOS_SUZGEC)).toBe(0)
    expect(doluSayisi({ ...BOS_SUZGEC, kod: ' ', ad: 'çay', kdvDahil: false, kartTipi: 0, koleksiyonUidleri: ['k1', 'k2'] })).toBe(4)
  })

  it('kapalı modülün kart tipi süzgeçte yoktur (G69)', () => {
    expect(kartTipiSecenekleri(() => true)).toEqual([0, 4, 5, 6])
    expect(kartTipiSecenekleri(k => k === 'bundles')).toEqual([0, 5])
  })

  it('döviz adı: TL, kod, tanınmayan numara', () => {
    const d = [{ kurKodu: 2, kod: 'USD' }]
    expect([dovizAdi(0, d), dovizAdi(1, d), dovizAdi(2, d), dovizAdi(9, d)]).toEqual(['TL', 'TL', 'USD', '9'])
  })

  it('departman adı: departmansız, etiket, tanınmayan', () => {
    const m = new Map([['d1', 'Gıda %1']])
    expect(departmanAdi('', m)).toBe(t('ManuelUrun.DepartmanYok'))
    expect(departmanAdi('d1', m)).toBe('Gıda %1')
    expect(departmanAdi('x', m)).toBe('#x')
  })

  it('kritik miktar yalnız eşik altındayken eksik miktardır', () => {
    expect(kritikMiktar(P('10'), P('4'))?.metin()).toBe('6')
    expect(kritikMiktar(P('10'), null)?.metin()).toBe('10')
    expect(kritikMiktar(P('10'), P('10'))).toBeNull()
    expect(kritikMiktar(P('0'), P('-5'))).toBeNull()
  })

  it('stok toplamı olmayan ürün 0 olur', () => {
    const satirlar: { uid: string; mevcut: Para | null }[] = [{ uid: 'a', mevcut: null }, { uid: 'b', mevcut: null }]
    const r = stokIsle(satirlar, new Map([['a', P('3.5')]]))
    expect(r.map(x => x.mevcut?.metin())).toEqual(['3.5', '0'])
  })

  it('alan listesi boşsuz, harf duyarsız tekil ve Türkçe sıralı', () => {
    expect(alanListesi(['şeker', ' Çay', 'çay', '', 'ana'])).toEqual(['ana', 'Çay', 'şeker'])
  })

  it('koleksiyon metni: Tümü, tek ad, sayı', () => {
    const k = [{ uid: '1', ad: 'Yaz' }, { uid: '2', ad: 'Kış' }]
    expect(koleksiyonMetni(k, new Set())).toBe(t('UrunListe.Tumu'))
    expect(koleksiyonMetni(k, new Set(['2']))).toBe('Kış')
    expect(koleksiyonMetni(k, new Set(['1', '2']))).toBe(t('UrunListe.Filtre.KoleksiyonSayili', 2))
  })
})

function kart(ozel: Partial<UrunKarti['form']> = {}, k: Partial<UrunKarti> = {}): UrunKarti {
  const y = yeniKart('kat1', true)
  return { ...y, ...k, form: { ...y.form, kod: 'U1', ad: 'Çay', ...ozel } }
}

describe('ürün kartı girdisi', () => {
  it('eksik kod, ad ya da kategori uyarı hatasıdır', () => {
    expect(() => urunKartGirdisi(kart({ kod: ' ' }), null)).toThrow()
    expect(() => urunKartGirdisi(kart({ ad: '' }), null)).toThrow(t('ManuelUrun.AdYok'))
    try {
      urunKartGirdisi(kart({ kategoriUid: '' }), null)
      expect.fail()
    } catch (e) {
      expect((e as Error).name).toBe('DogrulamaHatasi')
    }
  })

  it('yeni kart: alanlar kırpılır, boş isteğe bağlılar gitmez, fiyat 4 haneye yuvarlanır', () => {
    const g = urunKartGirdisi(kart({ kod: ' U1 ', ad: ' Çay ', birim: '', marka: ' ', barkod: ' 869 ', alis: '1.23456', satis: '2', kritikSeviye: '0', kdvDepartmani: 'd1', kdvOrani: 10, eksiStokMuaf: true }), null)
    expect(g.code).toBe('U1')
    expect(g.name).toBe('Çay')
    expect(g.unit).toBe('Adet')
    expect(g.brandName).toBeUndefined()
    expect(g.barcode).toBe('869')
    expect(g.purchasePrice).toBe('1.2346')
    expect(g.salePrice).toBe('2')
    expect(g.minStock).toBe('')
    expect(g.vatDepartmentUid).toBe('d1')
    expect(g.vatRate).toBe(10)
    expect(g.isGoNegative).toBe(1)
    expect(g.curCode).toBe(0)
  })

  it('düzenleme: taban korunur; fiyat kapısı kapalıyken fiyat ve formül tabandan gider', () => {
    const taban = { ...bosGirdi(), mainImageUrl: 'https://x/r.webp', tags: [{ slot: 1, valueUid: 'e1' }], maxStock: '50', purchasePrice: '5', salePrice: '9', saleFormula: 'p*2', isGoNegative: 1, collectionUids: ['k1'] }
    const k = kart({ alis: '7', satis: '8', eksiStokMuaf: true, kritikSeviye: '3.5' }, { uid: 'u1', fiyatYazilir: false, kayitliEksiStok: true })
    const g = urunKartGirdisi(k, taban)
    expect(g.mainImageUrl).toBe('https://x/r.webp')
    expect(g.tags).toEqual([{ slot: 1, valueUid: 'e1' }])
    expect(g.maxStock).toBe('50')
    expect(g.collectionUids).toEqual(['k1'])
    expect(g.purchasePrice).toBe('5')
    expect(g.salePrice).toBe('9')
    expect(g.saleFormula).toBe('p*2')
    expect(g.isGoNegative).toBe(1)
    expect(g.minStock).toBe('3.5')
    expect(fiyatGirilir(k)).toBe(false)
    // Paket yazıyorsa formdaki fiyat gider.
    expect(urunKartGirdisi({ ...k, fiyatYazilir: true }, taban).salePrice).toBe('8')
  })

  it('eksi stok yalnız değiştiyse yazılır', () => {
    const taban = { ...bosGirdi(), isGoNegative: 2 }
    expect(urunKartGirdisi(kart({ eksiStokMuaf: true }, { uid: 'u', kayitliEksiStok: true }), taban).isGoNegative).toBe(2)
    expect(urunKartGirdisi(kart({ eksiStokMuaf: false }, { uid: 'u', kayitliEksiStok: true }), taban).isGoNegative).toBe(0)
  })

  it('fiyat hanesi 2–4 arasındadır', () => {
    expect([fiyatHanesi(null), fiyatHanesi('12'), fiyatHanesi('12.5'), fiyatHanesi('12.345'), fiyatHanesi('1.234567')]).toEqual([2, 2, 2, 3, 4])
  })

  it('kâr yüzdesi: alış 0 ise tanımsız', () => {
    expect(karYuzdesi('100', '125')).toBe('25')
    expect(karYuzdesi('3', '4')).toBe('33,33')
    expect(karYuzdesi('0', '4')).toBe('')
    expect(karYuzdesi(null, '4')).toBe('')
  })

  it('fiyat notu kapıya ve formüle göre', () => {
    expect(fiyatNotu(kart({}, { uid: 'u', fiyatYazilir: false }))).toBe(t('UrunKarti.FiyatSaltOkunur'))
    expect(fiyatNotu(kart({}, { uid: 'u', fiyatYazilir: true, satisFormulu: 'p*2' }))).toBe(t('UrunKarti.FiyatFormullu', 'p*2'))
    expect(fiyatNotu(kart({}, { fiyatYazilir: false }))).toBe(t('UrunKarti.FiyatIlkGiris'))
    expect(fiyatNotu(kart())).toBe(t('UrunKarti.FiyatBuradan'))
  })

  it('tanım seçenekleri: (boş), listede olmayan değer, liste', () => {
    expect(tanimSecenekleri(['A', 'B'], '')).toEqual([{ deger: 'A', ad: 'A' }, { deger: 'B', ad: 'B' }])
    const s = tanimSecenekleri(['Ayvalık'], 'İzmir')
    expect(s.map(x => x.deger)).toEqual(['', 'İzmir', 'Ayvalık'])
    expect(tanimSecenekleri(['ıspanak'], 'ISPANAK').map(x => x.deger)).toEqual(['', 'ıspanak'])
    expect(tanimSecili(tanimSecenekleri(['ıspanak'], 'ISPANAK'), 'ISPANAK')).toBe('ıspanak')
    expect(tanimSecili(s, '')).toBeNull()
  })

  it('birim seçenekleri kayıttakini korur, yinelenen yazımı atar', () => {
    expect(birimSecenekleri(['Adet', 'Koli', 'adet'], 'Paket', ' ')).toEqual(['Adet', 'Koli', 'Paket'])
  })

  it('döviz seçenekleri: TL + seçili + kartın kodu; görünürlük', () => {
    const d = [
      { kurKodu: 2, kod: 'USD', ad: 'Dolar', secili: true },
      { kurKodu: 3, kod: 'EUR', ad: 'Avro', secili: false },
    ]
    expect(dovizSecenekleri(d, 0).map(x => x.kod)).toEqual([0, 2])
    expect(dovizSecenekleri(d, 3).map(x => x.kod)).toEqual([0, 2, 3])
    expect(dovizSecenekleri(d, 7).at(-1)).toEqual({ kod: 7, ad: '7' })
    expect([dovizGorunur(false, 0), dovizGorunur(false, 2), dovizGorunur(true, 0)]).toEqual([false, true, true])
  })

  it('departman: uid, yoksa oran; havuz oranı birebir', () => {
    const d = [
      { uid: 'a', oran: 1, etiket: '%1' },
      { uid: 'b', oran: 20, etiket: '%20' },
    ]
    expect(kartDepartmani(d, 'a', 20)?.uid).toBe('a')
    expect(kartDepartmani(d, '', 20)?.uid).toBe('b')
    expect(havuzDepartmani(d, 20)?.uid).toBe('b')
    expect(havuzDepartmani(d, 18)).toBeNull()
    expect(havuzDepartmani(d, null)).toBeNull()
  })

  it('mevcut tonu', () => {
    expect(mevcutTonu(P('-1'), null)).toBe('tehlike')
    expect(mevcutTonu(P('2'), '5')).toBe('uyari')
    expect(mevcutTonu(P('5'), '5')).toBe('normal')
  })
})

describe('form varsayılanı', () => {
  it('okur, tanınmayanı varsayılana indirir ve yalnız kendi anahtarını yazar', () => {
    expect(formVarsayilaniOku({})).toEqual(BOS_FORM_VARSAYILANI)
    const kok: Record<string, unknown> = { baska: 1, urunFormVarsayilan: { kdvDurumu: 'x', odak: 'barkod', isScale: true, kdvDeptId: 'd', adBicimi: 'buyuk' } }
    const v = formVarsayilaniOku(kok)
    expect(v.kdvDurumu).toBe('')
    expect(v.odak).toBe('barkod')
    expect(v.terazi).toBe(true)
    expect(v.adYazimi).toBe('buyuk')
    formVarsayilaniYaz(kok, { ...v, marka: 'M' })
    expect(kok.baska).toBe(1)
    expect((kok.urunFormVarsayilan as Record<string, unknown>).brandName).toBe('M')
    expect((kok.urunFormVarsayilan as Record<string, unknown>).kdvDeptId).toBe('d')
  })

  it('yalnız yeni karta ve var olan departman/kategoriyle uygulanır', () => {
    const v = { ...BOS_FORM_VARSAYILANI, kdvDurumu: 'haric' as const, kdvDepartmanUid: 'd2', kategoriUid: 'yok', birim: 'Kg', terazi: true }
    const d = [{ uid: 'd2', oran: 10, etiket: '%10' }]
    const y = formVarsayilaniUygula(v, kart(), d, ['kat1'])
    expect(y.form.fiyatKdvDahil).toBe(false)
    expect(y.form.kdvDepartmani).toBe('d2')
    expect(y.form.kdvOrani).toBe(10)
    expect(y.form.kategoriUid).toBe('kat1')
    expect(y.form.birim).toBe('Kg')
    expect(y.form.tartili).toBe(true)
    const eski = kart({}, { uid: 'u' })
    expect(formVarsayilaniUygula(v, eski, d, [])).toBe(eski)
  })

  it('tekil seçenekler', () => {
    expect(tekilSecenekler(['A', 'B', 'A'], 'C')).toEqual(['A', 'B', 'C'])
    expect(tekilSecenekler(['A'], '')).toEqual(['A'])
  })
})

describe('birim ve barkod kuralları', () => {
  const b = (uid: string, birim: string, carpan: string, barkod: string): UrunBirimi => ({ uid, birim, carpan: P(carpan), barkod })
  const birimler = [b('1', 'Koli', '12', '111'), b('2', 'koli', '12', ''), b('3', 'Paket', '6', '')]

  it('gruplar ada göre, ilk görülme sırasıyla', () => {
    const g = gruplar(birimler)
    expect(g.map(x => [x.birim, x.satirlar.length, x.barkodSayisi])).toEqual([
      ['Koli', 2, 1],
      ['Paket', 1, 0],
    ])
  })

  it('barkod satırları: yardımcılar önce', () => {
    const s = barkodSatirlari([{ uid: 'y', barkod: '999' }], birimler)
    expect(s.map(x => [x.barkod, x.birim, x.carpim.metin()])).toEqual([
      ['999', '', '1'],
      ['111', 'Koli', '12'],
    ])
  })

  it('öteki birimler taban ve ek birimleri dışlar', () => {
    expect(digerBirimler(['Adet', 'koli', 'Kg', 'kg'], 'adet', gruplar(birimler))).toEqual(['Kg'])
  })

  it('çarpan çözümü', () => {
    expect(carpanCoz('1,5')?.metin()).toBe('1.5')
    expect(carpanCoz('1.000,5')?.metin()).toBe('1000.5')
    expect(carpanCoz('abc')).toBeNull()
  })

  it('birim isteği doğrular', () => {
    expect(birimIstegi('u', ' Koli ', '12', '', 'Adet')).toEqual({ productUid: 'u', uid: '', unit: 'Koli', multiply: '12', barcode: '' })
    expect(() => birimIstegi('u', '', '1', '')).toThrow()
    expect(() => birimIstegi('u', 'adet', '1', '', 'Adet')).toThrow()
    expect(() => birimIstegi('u', 'Koli', '1', '', 'Adet', ['KOLİ', 'koli'])).toThrow()
    expect(() => birimIstegi('u', 'Koli', '', '', 'Adet')).toThrow(t('UrunDetayPaneli.CarpimIpucuYeni', 'Koli', 'Adet'))
    expect(() => birimIstegi('u', 'Koli', '0', '', 'Adet')).toThrow()
  })

  it('barkod isteği: taban null, grup boş satırı doldurur, yeni birim açılır', () => {
    const g = gruplar(birimler)
    expect(() => barkodIstegi('u', ' ', null, g, '', 'Adet')).toThrow()
    expect(barkodIstegi('u', '5', null, g, '', 'Adet')).toBeNull()
    expect(barkodIstegi('u', '5', 'KOLİ', g, '', 'Adet')).toEqual({ productUid: 'u', uid: '2', unit: 'Koli', multiply: '12', barcode: '5' })
    expect(barkodIstegi('u', '5', 'Paket', g, '', 'Adet')?.uid).toBe('3')
    expect(barkodIstegi('u', '5', 'Kg', g, '2,5', 'Adet')).toEqual({ productUid: 'u', uid: '', unit: 'Kg', multiply: '2.5', barcode: '5' })
  })

  it('barkod silme: tek satırlı birim boşaltılır, öteki silinir', () => {
    const tek = gruplar([b('9', 'Kg', '1', '77')])
    expect(barkodSilIstegi('u', { uid: '9', barkod: '77', birim: 'Kg', carpim: P('1') }, tek)).toEqual({ productUid: 'u', uid: '9', unit: 'Kg', multiply: '1', barcode: '' })
    expect(barkodSilIstegi('u', { uid: '1', barkod: '111', birim: 'Koli', carpim: P('12') }, gruplar(birimler))).toBeNull()
    expect(barkodSilIstegi('u', { uid: 'y', barkod: '1', birim: '', carpim: P('1') }, tek)).toBeNull()
  })

  it('metinler', () => {
    expect(carpimMetni(P('12'))).toBe('×12')
    expect(carpimMetni(P('2.5'))).toBe('×2,5')
    expect([paraAdi(0), paraAdi(1), paraAdi(2), paraAdi(3), paraAdi(5)]).toEqual(['TL', 'TL', 'USD', 'EUR', '5'])
    expect(gecerlilikMetni('2026-01-01', '')).toBe('2026-01-01 → …')
    expect(gecerlilikMetni('', '')).toBe('')
  })

  it('hareket bakiyesi eskiden yeniye yürür', () => {
    const h = (uid: string, m: string): StokHareketi => ({ uid, tarih: '', belgeNo: '', tur: '', cari: '', stokYeri: '', miktar: P(m), fiyat: P('0') })
    const r = hareketYuru([h('c', '-2'), h('b', '5'), h('a', '10')])
    expect(r.map(x => [x.satir.uid, x.giris?.metin() ?? null, x.cikis?.metin() ?? null, x.bakiye.metin()])).toEqual([
      ['a', '10', null, '10'],
      ['b', '5', null, '15'],
      ['c', null, '2', '13'],
    ])
  })
})
