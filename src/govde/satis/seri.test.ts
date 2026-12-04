import { create } from '@bufbuild/protobuf'
import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { SerialListItemSchema } from '@/tel/rpc/ticari/v1/stok/seri_pb'
import { satisFaturasiKur } from './satis-faturasi'
import { SatisSepeti } from './satis-sepeti'
import { SepetFiyatlayici, type FiyatSorgusu } from './sepet-fiyatlama'
import { PriceResolverPosBasketResolveResponseSchema } from '@/tel/rpc/ticari/v1/satispolitikalari/fiyat_cozucu_pb'
import {
  izliYontemMi,
  IzlemeYontemi,
  okutulanSeri,
  satisSeriDegerlendir,
  satisSeriUyariMetni,
  SERI_SORGU_YETKISI,
  seriAra,
  seriDenetle,
  SeriDurumUyarisi,
  seriEksikleri,
  seriEksikSatirMesaji,
  seriEngelMesaji,
  SeriGirisListesi,
  seriKaydiEslesen,
  seriMiktarKilitli,
  seriNoIstegi,
  seriSatiriMi,
  serileriAyir,
  serileriAyristir,
  sepettekileriDus,
  seriUrunIstegi,
  seriYontemiMi,
  tamEslesenSeri,
  type SatilabilirSeri,
} from './seri'
import { odemeKur, OdemeYontemi, satirKur, seceneklerKur, type SepetSatiri, type UrunOzeti } from './tipler'

const p = (v: string | number) => Para.oku(String(v))
const satir = (miktar: string | number, yontem: number | undefined, ...seriler: string[]): SepetSatiri =>
  satirKur({ urunUid: 'u7', ad: 'Telefon', fiyat: p(1000), miktar: p(miktar), kdvOrani: 20, takipYontemi: yontem, seriNolar: seriler })
const telefon = (takip: number = IzlemeYontemi.Seri): UrunOzeti => ({
  uid: 'u7',
  kod: 'TEL',
  ad: 'Telefon',
  barkod: '8690000000099',
  posFiyat: '1000',
  kdvOrani: 20,
  kdvDepartmanUid: 'd1',
  birim: 'Adet',
  tartili: false,
  listeIskontosu: null,
  takipYontemi: takip,
})
const S = (seri: string, uid = 'u7'): SatilabilirSeri => ({ seriNo: seri, urunUid: uid, urunKodu: 'TEL', urunAdi: 'Telefon' })

describe('seri kuralı', () => {
  it('izleme yöntemi düz seçenektir; parti seri değildir', () => {
    expect(seriYontemiMi(1)).toBe(true)
    expect(seriYontemiMi(3)).toBe(false)
    expect(izliYontemMi(2)).toBe(true)
    expect(izliYontemMi(3)).toBe(true)
    expect(izliYontemMi(1)).toBe(false)
    expect(seriYontemiMi(undefined)).toBe(false)
  })

  it('seri adedi miktara eşit ve tekil olmalı; tam adet', () => {
    expect(seriDenetle(['A1', 'A2'], p(2))).toBeNull()
    expect(seriDenetle(['A1'], p(2))).not.toBeNull()
    expect(seriDenetle(['A1', 'A1'], p(2))).not.toBeNull()
    expect(seriDenetle(['A1'], p('1.5'))).toContain('1,5')
    expect(seriDenetle([], p(1))).not.toBeNull()
    expect(seriDenetle([' '], p(1))).toBe('Boş seri numarası olamaz.')
  })

  it('eksikler yalnız seri takipli ve tutmayan satırdır; yöntem katalogdan tamamlanır', () => {
    const eksik = seriEksikleri([satir(1, 1), satir(1, 1, 'S1'), satir(2, 3), satir(1, 0), satir(1, undefined)], () => 1)
    expect(eksik).toHaveLength(2)
    expect(seriEngelMesaji(eksik)).toContain('Telefon')
    expect(seriEksikleri([satir(1, undefined)])).toHaveLength(0)
    expect(seriEksikSatirMesaji([satir(1, 1), satir(1, 1), satir(1, 1), satir(1, 1)])).toContain('ve 1 ürün daha')
  })

  it('ayrıştırma okutma ve yazıyı böler, karekodun seri alanını alır', () => {
    expect(serileriAyristir('S1, S2\nS3')).toEqual(['S1', 'S2', 'S3'])
    expect(serileriAyristir('010869000000001721SN-77')).toEqual(['SN-77'])
    expect(serileriAyristir(null)).toEqual([])
  })

  it('sepet serileri yazar, satış girdisine gider; seri satırının miktarı değişmez', () => {
    const sepet = new SatisSepeti()
    const k = sepet.urunEkle(telefon(), p(2))
    expect(k.satir().takipYontemi).toBe(IzlemeYontemi.Seri)
    expect(seriEksikleri(sepet.goruntu().satirlar)).toHaveLength(1)
    expect(() => sepet.serileriYaz(k.kimlik, ['S1'])).toThrow()
    sepet.serileriYaz(k.kimlik, ['S1', 'S2'])
    expect(seriEksikleri(sepet.goruntu().satirlar)).toHaveLength(0)
    const g = satisFaturasiKur(sepet.goruntu(), [odemeKur({ yontem: OdemeYontemi.Nakit, tutar: p(2000), hesapUid: 'h5' })], seceneklerKur({ musteriUid: 'm1' }), 'seri-1')
    expect(g.lines).toHaveLength(1)
    expect(g.lines[0].serialNos).toEqual(['S1', 'S2'])
    expect(() => sepet.miktarYaz(k.kimlik, p(3))).toThrow()
    expect(k.seriNolar).toEqual(['S1', 'S2'])
  })
})

describe('seri satışı', () => {
  it('satılabilir listeden sepettekiler ve tekrarlar düşer, sıra korunur', () => {
    const sepet = new SatisSepeti()
    sepet.urunEkle(telefon(), p(1), undefined, undefined, 'S2')
    expect(sepettekileriDus([S('S1'), S('S2'), S('S3'), S('S1'), S('')], sepet.goruntu().satirlar).map((s) => s.seriNo)).toEqual(['S1', 'S3'])
  })

  it('ayır sepettekini uyarır, boş ve tekrarı atar', () => {
    const sepet = new SatisSepeti()
    sepet.urunEkle(telefon(), p(1), undefined, undefined, 'S1')
    expect(serileriAyir([' S1 ', 'S2', '', 'S2', 'S3', 'S1'], sepet.goruntu().satirlar)).toEqual({ eklenecek: ['S2', 'S3'], sepette: ['S1'] })
  })

  it('arama ve tam eşleşme karekodun seri alanını okur', () => {
    const liste = [S('SN-77'), S('SN-78'), { seriNo: 'ABC1', urunUid: 'u8', urunKodu: 'KLY', urunAdi: 'Kulaklık' }]
    expect(seriAra(liste, 'sn-7')).toHaveLength(2)
    expect(seriAra(liste, 'kulak')).toHaveLength(1)
    expect(seriAra(liste, ' ')).toHaveLength(3)
    expect(seriAra(liste, 'KULAKLIK')).toHaveLength(1)
    expect(tamEslesenSeri(liste, '010869000000001721SN-77')?.seriNo).toBe('SN-77')
    expect(tamEslesenSeri(liste, 'SN-7')).toBeNull()
    expect(tamEslesenSeri(liste, '')).toBeNull()
    expect(okutulanSeri('  SN-77 ')).toBe('SN-77')
    expect(seriUrunIstegi('u7')).toEqual({ productUid: 'u7' })
    expect(seriNoIstegi(' X1 ')).toEqual({ serialNo: 'X1' })
  })

  it('her seri ayrı 1 adetli satırdır, birleşmez; aynı seri ikinci kez girmez; çarpım kapalı', () => {
    const sepet = new SatisSepeti()
    const a = sepet.urunEkle(telefon(), p(1), undefined, undefined, 'S1')
    const b = sepet.urunEkle(telefon(), p(1), undefined, undefined, 'S2')
    expect(a.kimlik).not.toBe(b.kimlik)
    expect(sepet.kalemler.map((k) => k.miktar.metin())).toEqual(['1', '1'])
    expect([a.seriNolar, b.seriNolar]).toEqual([['S1'], ['S2']])
    expect(seriEksikleri(sepet.goruntu().satirlar)).toHaveLength(0)
    expect(() => sepet.urunEkle(telefon(), p(1), undefined, undefined, 'S1')).toThrow()
    expect(() => sepet.urunEkle(telefon(), p(2), undefined, undefined, 'S3')).toThrow()
    expect(() => sepet.urunEkle(telefon(), p(1), undefined, undefined, ' ')).toThrow()
    expect(sepet.kalemler).toHaveLength(2)
    expect(sepet.seriler()).toEqual(new Set(['S1', 'S2']))
  })

  it('seri satırında miktar ve F4 kapalı, silme serbest', () => {
    const sepet = new SatisSepeti()
    const k = sepet.urunEkle(telefon(), p(1), undefined, undefined, 'S1')
    expect(seriMiktarKilitli(k.satir(), p(2))).toBe(true)
    expect(seriMiktarKilitli(k.satir(), p(0))).toBe(false)
    expect(seriMiktarKilitli(k.satir(), p(1))).toBe(false)
    expect(() => sepet.miktarYaz(k.kimlik, p(2))).toThrow()
    expect(() => sepet.fiyatliMiktarYaz(k.kimlik, p(2), { fiyat: p(1000), kaynak: 'liste', oneri: null }, sepet.fiyatRevizyonu)).toThrow()
    expect(sepet.sonKalemiTekrarla()).toBeNull()
    expect(k.miktar.metin()).toBe('1')
    expect(sepet.fiyatliBirlesmeHedefi('u7', undefined)).toBeNull()
    sepet.miktarYaz(k.kimlik, p(0))
    expect(sepet.bos).toBe(true)
    expect(sepet.posIptalleri).toHaveLength(1)
  })

  it('seri takipli serisiz satır da kilitlidir; normal ürün ve yöntemsiz iade satırı değil', () => {
    const sepet = new SatisSepeti()
    const normal = sepet.urunEkle(telefon(IzlemeYontemi.Normal))
    sepet.miktarYaz(normal.kimlik, p(3))
    expect(normal.miktar.metin()).toBe('3')
    expect(sepet.sonKalemiTekrarla()).toBe(normal)
    const iade = sepet.kalemEkle(satirKur({ urunUid: 'u9', ad: 'İade', fiyat: p(5), miktar: p(2), kdvOrani: 20, kaynakSatirUid: 'fs-1' }))
    expect(seriSatiriMi(iade.satir())).toBe(false)
    expect(seriSatiriMi(iade.satir(), () => IzlemeYontemi.Seri)).toBe(true)
  })

  it('fiyatlayıcı liste bağlamında seri satırını 1 adet ve ayrı fiyatlar', async () => {
    const sepet = new SatisSepeti()
    sepet.fiyatSeciminiYaz('l1', 'Toptan')
    const istekler: string[] = []
    const sorgu: FiyatSorgusu = async (r) => {
      istekler.push(r.lines?.[0]?.productUid ?? '')
      return create(PriceResolverPosBasketResolveResponseSchema, {
        basketKey: r.basketKey,
        revision: r.revision,
        applicable: true,
        priceListUid: 'l1',
        lines: (r.lines ?? []).map((l) => ({ key: l.key, productUid: l.productUid, price: '900', source: 'liste' })),
      })
    }
    const f = new SepetFiyatlayici(sorgu)
    const a = await f.ekle(sepet, telefon(), p(1), undefined, undefined, 'S1')
    const b = await f.ekle(sepet, telefon(), p(1), undefined, undefined, 'S2')
    expect(a.kalem && b.kalem && a.kalem.kimlik !== b.kalem.kimlik).toBe(true)
    expect(sepet.kalemler.map((k) => [k.miktar.metin(), k.fiyat.metin()])).toEqual([
      ['1', '900'],
      ['1', '900'],
    ])
    expect(sepet.kalemler.flatMap((k) => k.seriNolar)).toEqual(['S1', 'S2'])
    expect(istekler).toEqual(['u7', 'u7'])
  })

  it('cihaz seri listesi: yapıştırma, GS1, mükerrer, silme ve sayaç', () => {
    const l = new SeriGirisListesi(p(3), ['A1'])
    expect(l.sayac).toBe('1 / 3')
    expect(l.adetTamam).toBe(false)
    const r = l.ekle('A2\nA1\r\n010869000000001721A3')
    expect(r).toEqual({ eklenen: ['A2', 'A3'], mukerrer: ['A1'] })
    expect(SeriGirisListesi.mukerrerMesaji(r.mukerrer)).toContain('A1')
    expect(SeriGirisListesi.mukerrerMesaji(['A1', 'A2'])).toBe('2 seri listede zaten var: A1, A2')
    expect(l.adetTamam).toBe(true)
    expect(l.hata).toBeNull()
    expect(l.sil('A2')).toBe(true)
    expect(l.sil('YOK')).toBe(false)
    expect(l.sayac).toBe('2 / 3')
    expect(l.hata).not.toBeNull()
  })

  it('satışta seri durumu: stokta olmalı ve mağazanın stok yerinde olmalı', () => {
    const K = (durum: number, yer = 's3') => create(SerialListItemSchema, { serialNo: 'S1', status: durum, stockStoreUid: yer, stockStoreName: 'Depo 2' })
    expect(satisSeriDegerlendir(null, 's3')).toBe(SeriDurumUyarisi.StoktaDegil)
    expect(satisSeriDegerlendir(K(2), 's3')).toBe(SeriDurumUyarisi.StoktaDegil)
    expect(satisSeriDegerlendir(K(1), 's3')).toBe(SeriDurumUyarisi.Yok)
    expect(satisSeriDegerlendir(K(1, ''), 's3')).toBe(SeriDurumUyarisi.Yok)
    expect(satisSeriDegerlendir(K(1, 's12'), 's3')).toBe(SeriDurumUyarisi.BaskaStokYerinde)
    expect(satisSeriUyariMetni(SeriDurumUyarisi.StoktaDegil, 'S1', K(2))).toBe('S1 stokta değil (satıldı).')
    expect(satisSeriUyariMetni(SeriDurumUyarisi.StoktaDegil, 'S1', null)).toContain('kayıtlı değil')
    expect(satisSeriUyariMetni(SeriDurumUyarisi.BaskaStokYerinde, 'S1', K(1, 's12'))).toBe('S1 başka stok yerinde (Depo 2).')
    expect(satisSeriUyariMetni(SeriDurumUyarisi.Yok, 'S1', null)).toBe('')
    expect(seriKaydiEslesen([create(SerialListItemSchema, { serialNo: 'S10' }), create(SerialListItemSchema, { serialNo: 'S1 ' })], 'S1')?.serialNo).toBe('S1 ')
    expect(SERI_SORGU_YETKISI).toBe('stock.read')
  })
})
