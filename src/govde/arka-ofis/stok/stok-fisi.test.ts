import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import {
  barkodAdaylari,
  genelToplam,
  hucreSayisi,
  satirDegistir,
  satirKaldir,
  satirTutari,
  seriEksikMi,
  seriSayaciMetni,
  StokFisAramaAlani,
  stokFisiDuzelt,
  stokFisiGirdisi,
  stokFisiKayitHatasi,
  stokYeriEtiketi,
  stokYeriSecenekleri,
  stokYerleriSirala,
  tarihOku,
  toplamMiktar,
  urunAra,
  urunBul,
  urunEkle,
  yeniStokFisi,
  type StokFisiUrunu,
  type StokYeri,
} from './stok-fisi'

const P = (s: string) => Para.oku(s)

function urun(o: Partial<StokFisiUrunu> & { uid: string }): StokFisiUrunu {
  return { kod: o.uid.toUpperCase(), ad: `Ürün ${o.uid}`, barkod: '', ureticiKodu: '', birim: 'Adet', alisFiyati: Para.SIFIR, takipYontemi: null, aktif: true, ...o }
}

describe('stok fişi formu', () => {
  it('yeni fiş giriş, bugün ve mağazanın kendisiyle açılır', () => {
    const f = yeniStokFisi('2026-12-04')
    expect(f).toMatchObject({ duzeltilenUid: null, giris: true, tarih: '2026-12-04', stokYeriUid: '', not: '', satirlar: [] })
  })

  it('aynı ürün ikinci kez eklenince miktar artar; sıfır miktar 1 sayılır', () => {
    const u = urun({ uid: 'u1', alisFiyati: P('12.5') })
    let f = urunEkle(yeniStokFisi('2026-12-04'), u).form
    f = urunEkle(f, u, P('3')).form
    f = urunEkle(f, u, P('0')).form
    expect(f.satirlar).toHaveLength(1)
    expect(f.satirlar[0].miktar.metin()).toBe('5')
    expect(f.satirlar[0].fiyat?.metin()).toBe('12.5')
  })

  it('alış fiyatı sıfırsa satır fiyatsızdır', () => {
    const { satir } = urunEkle(yeniStokFisi('2026-12-04'), urun({ uid: 'u1' }))
    expect(satir.fiyat).toBeNull()
    expect(satirTutari(satir).sifirMi()).toBe(true)
  })

  it('toplamlar satır satır kuruşa oturur', () => {
    let f = yeniStokFisi('2026-12-04')
    f = urunEkle(f, urun({ uid: 'a', alisFiyati: P('1.005') }), P('3')).form
    f = urunEkle(f, urun({ uid: 'b', alisFiyati: P('2.5') }), P('2')).form
    expect(satirTutari(f.satirlar[0]).metin()).toBe('3.02')
    expect(genelToplam(f).metin()).toBe('8.02')
    expect(toplamMiktar(f).metin()).toBe('5')
  })

  it('satır değişir ve kaldırılır', () => {
    let f = urunEkle(yeniStokFisi('2026-12-04'), urun({ uid: 'a' })).form
    const k = f.satirlar[0].anahtar
    f = satirDegistir(f, k, { miktar: P('7'), satirNotu: 'not' })
    expect(f.satirlar[0].miktar.metin()).toBe('7')
    expect(f.satirlar[0].satirNotu).toBe('not')
    expect(satirKaldir(f, k).satirlar).toHaveLength(0)
  })

  it('ürün seçili alanda büyük/küçük harf duyarsız (tr) tam eşleşir', () => {
    const katalog = [urun({ uid: 'x', kod: 'İPEK-1', barkod: '869000', ureticiKodu: 'mfr-9' })]
    expect(urunBul(katalog, StokFisAramaAlani.UrunKodu, 'ipek-1')?.uid).toBe('x')
    expect(urunBul(katalog, StokFisAramaAlani.Barkod, ' 869000 ')?.uid).toBe('x')
    expect(urunBul(katalog, StokFisAramaAlani.UreticiKodu, 'MFR-9')?.uid).toBe('x')
    expect(urunBul(katalog, StokFisAramaAlani.Barkod, '8690')).toBeNull()
    expect(urunBul(katalog, StokFisAramaAlani.Barkod, '')).toBeNull()
  })

  it('Ürün Ara kelimeleri ayrı ayrı arar', () => {
    const katalog = [urun({ uid: 'a', ad: 'Kırmızı Kalem' }), urun({ uid: 'b', ad: 'Mavi Kalem' }), urun({ uid: 'c', ad: 'Silgi' })]
    expect(urunAra(katalog, 'kalem kır').map(u => u.uid)).toEqual(['a'])
    expect(urunAra(katalog, '').map(u => u.uid)).toEqual(['a', 'b', 'c'])
  })

  it('barkod adayları: GS1 karekodda GTIN ve sıfırsız hâli, düz barkodda kendisi', () => {
    expect(barkodAdaylari(' 8690000000017 ')).toEqual(['8690000000017'])
    expect(barkodAdaylari('010869000000001721SERI1')).toEqual(['08690000000017', '8690000000017'])
    expect(barkodAdaylari('')).toEqual([])
  })

  it('hücre sayısı: tr ve nokta biçimi okunur, eksi ve bozuk metin reddedilir', () => {
    expect(hucreSayisi('1.234,5', false, 3)?.metin()).toBe('1234.5')
    expect(hucreSayisi('2.25', false, 3)?.metin()).toBe('2.25')
    expect(hucreSayisi('', true, 4)).toBeNull()
    expect(hucreSayisi('', false, 3)).toBeUndefined()
    expect(hucreSayisi('-1', false, 3)).toBeUndefined()
    expect(hucreSayisi('abc', true, 4)).toBeUndefined()
  })

  it('tarih okuması geçersiz günü reddeder', () => {
    expect(tarihOku('2026-02-28T10:00:00Z')).toBe('2026-02-28')
    expect(tarihOku('2026-02-30')).toBeNull()
    expect(tarihOku(null)).toBeNull()
  })
})

describe('seri takipli satır', () => {
  const seriliUrun = urun({ uid: 's', takipYontemi: 1 })

  it('seri sayacı ve eksik denetimi', () => {
    let f = urunEkle(yeniStokFisi('2026-12-04'), seriliUrun, P('2')).form
    const s = f.satirlar[0]
    expect(seriSayaciMetni(s)).toBe('0 / 2')
    expect(seriEksikMi(s)).toBe(true)
    expect(stokFisiKayitHatasi(f)).toContain('seri numarası zorunludur')
    f = satirDegistir(f, s.anahtar, { seriler: ['A1', 'A2'] })
    expect(seriEksikMi(f.satirlar[0])).toBe(false)
    expect(stokFisiKayitHatasi(f)).toBeNull()
  })

  it('serisiz ürünün sayacı boştur', () => {
    const { satir } = urunEkle(yeniStokFisi('2026-12-04'), urun({ uid: 'n' }))
    expect(seriSayaciMetni(satir)).toBe('')
    expect(seriEksikMi(satir)).toBe(false)
  })
})

describe('düzeltme ve tel girdisi', () => {
  it('okunan fiş kataloğa bağlanır; çözülmeyen kart kaydı engeller', () => {
    const katalog = [urun({ uid: 'u1', barkod: '111', takipYontemi: 1 })]
    const f = stokFisiDuzelt(
      {
        uid: 'f1',
        belgeNo: 'M-SG-2026-1',
        islemTuru: 1091,
        tarih: '2026-03-04T00:00:00Z',
        not: 'n',
        satirlar: [
          { urunUid: 'u1', urunKod: 'U1', urunAd: 'Bir', stokYeriUid: 'd1', miktar: P('1'), birim: 'Adet', fiyat: P('0'), satirNotu: '' },
          { urunUid: 'yok', urunKod: 'Y', urunAd: 'Yok', stokYeriUid: 'd1', miktar: P('1'), birim: 'Adet', fiyat: P('3'), satirNotu: '' },
        ],
      },
      katalog,
      '2026-12-04',
    )
    expect(f).toMatchObject({ duzeltilenUid: 'f1', duzeltilenNo: 'M-SG-2026-1', giris: false, tarih: '2026-03-04', stokYeriUid: 'd1' })
    expect(f.satirlar[0]).toMatchObject({ barkod: '111', takipYontemi: 1, fiyat: null })
    const seriliOk = satirDegistir(f, f.satirlar[0].anahtar, { seriler: ['S1'] })
    expect(stokFisiKayitHatasi(seriliOk)).toContain('ürün kartı çözülemedi')
  })

  it('girdi miktarı ve fiyatı biçimsiz metinle, not ve satır notu kırpılmış gider', () => {
    let f = { ...yeniStokFisi('2026-12-04'), stokYeriUid: 'd2', not: '  devir  ' }
    f = urunEkle(f, urun({ uid: 'u1', alisFiyati: P('1234.5') }), P('2.5')).form
    f = urunEkle(f, urun({ uid: 'u2' })).form
    f = satirDegistir(f, f.satirlar[1].anahtar, { satirNotu: ' fire ' })
    expect(stokFisiGirdisi(f)).toEqual({
      issueDate: '2026-12-04',
      stockStoreUid: 'd2',
      docNote: 'devir',
      lines: [
        { productUid: 'u1', quantity: '2.5', price: '1234.5', lineNote: '', serialNos: [] },
        { productUid: 'u2', quantity: '1', price: '', lineNote: 'fire', serialNos: [] },
      ],
    })
  })
})

describe('stok yerleri', () => {
  const yerler: StokYeri[] = [
    { uid: 'd1', ad: 'Arka Depo', magazaUid: 'm1', magazaAdi: 'Merkez' },
    { uid: 'm2', ad: 'Şube', magazaUid: 'm2', magazaAdi: 'Şube' },
    { uid: 'm1', ad: 'Merkez', magazaUid: 'm1', magazaAdi: 'Merkez' },
  ]

  it('kullanıcının mağazası kendisiyle başlar, depoları ardından gelir', () => {
    expect(stokYerleriSirala(yerler, 'm1').map(y => y.uid)).toEqual(['m1', 'd1'])
    expect(stokYeriEtiketi(yerler[0])).toBe('Merkez · Arka Depo')
  })

  it('yeni fiş mağazanın kendisiyle açılır; liste kendisini taşımıyorsa boş seçenek başa gelir', () => {
    const sirali = stokYerleriSirala(yerler, 'm1')
    expect(stokYeriSecenekleri(sirali, '', 'Mağazanın kendisi').stokYeriUid).toBe('m1')
    const depolar = sirali.filter(y => y.uid === 'd1')
    const s = stokYeriSecenekleri(depolar, '', 'Mağazanın kendisi')
    expect(s.secenekler[0]).toEqual({ uid: '', etiket: 'Mağazanın kendisi' })
    expect(stokYeriSecenekleri(depolar, 'eski', 'K').secenekler.at(-1)).toEqual({ uid: 'eski', etiket: 'eski' })
  })
})
