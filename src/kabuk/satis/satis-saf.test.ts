// Satış ekranının saf yardımcıları: tahsilat formu kuralları, kur tanımı, müşteri ekranı verisi, bilgi fişi
// ve bağlam fiyatı isteği.
import { create } from '@bufbuild/protobuf'
import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { KurTanimi, OdemeYontemi, SatisSepeti, odemeKur, type HesapOzeti, type MusteriEkraniDurumu, type PosSepetIstegi, type UrunOzeti } from '@/govde/satis'
import { PriceResolverPosBasketResolveResponseSchema } from '@/tel/rpc/ticari/v1/satispolitikalari/fiyat_cozucu_pb'
import { baglamFiyatlari } from './ekran/baglam-fiyati'
import { BOS_MUSTERI_EKRANI, musteriEkraniOku, musteriEkraniVerisi, musteriEkraniYaz } from './ekran/musteri-ekrani-veri'
import { sepetFisVerisi } from './ekran/sepet-fisi'
import { BOS_TAHSILAT_FORM_AYARI, kisaListe, satirKur, tahsilatOzeti, tamamlamaDenetimi } from './tahsilat/tahsilat-formu'
import { satisKurlariKur } from './tel/satis-tel'

const p = (x: string) => Para.oku(x)
const KASA1: HesapOzeti = { uid: 'k1', kod: 'K1', ad: 'Kasa 1', tip: 1, aktif: true, paraKodu: 1 }
const KASA2: HesapOzeti = { uid: 'k2', kod: 'K2', ad: 'Kasa 2', tip: 1, aktif: true, paraKodu: 1 }
const BANKA: HesapOzeti = { uid: 'b1', kod: 'B1', ad: 'Banka', tip: 2, aktif: true, paraKodu: 1 }

const urun = (uid: string, fiyat: string, kdv: number): UrunOzeti => ({
  uid,
  kod: uid.toUpperCase(),
  ad: 'Ürün ' + uid,
  barkod: '869' + uid,
  posFiyat: fiyat,
  kdvOrani: kdv,
  kdvDepartmanUid: 'd',
  birim: 'Adet',
  tartili: false,
  listeIskontosu: null,
  takipYontemi: 0,
})

describe('tahsilat formu', () => {
  const ozet = (toplam: string, odemeler: ReturnType<typeof odemeKur>[], cariliKip = false, carili = false) =>
    tahsilatOzeti({ toplam: p(toplam), odemeler, cariliKip, carili, etkinDoviz: 'TL', kurlar: KurTanimi.Bos })

  it('nakit fazlası para üstüdür; eksik ödeme kalan olarak kırmızı görünür', () => {
    const ustu = ozet('87.50', [odemeKur({ yontem: OdemeYontemi.Nakit, tutar: p('100') })])
    expect(ustu.paraUstu.metin()).toBe('12.5')
    expect(ustu.etiket).toBe('Para Üstü:')
    expect(ustu.renk).toBe('basari')
    const eksik = ozet('87.50', [odemeKur({ yontem: OdemeYontemi.Nakit, tutar: p('50') })])
    expect(eksik.kalan.metin()).toBe('37.5')
    expect(eksik.renk).toBe('tehlike')
  })

  it('müşteriye satışta kalan cariye borçtur ve tehlike sayılmaz', () => {
    const o = ozet('100', [odemeKur({ yontem: OdemeYontemi.Nakit, tutar: p('40') })], true, true)
    expect(o.etiket).toBe('Cariye borç:')
    expect(o.renk).toBe('basari')
  })

  it('tamamlama denetimi: eksik carisiz ödeme, kart fazlası ve hesapsız satır reddedilir', () => {
    const g = { cariliKip: false, carili: false, etkinDoviz: 'TL', kurlar: KurTanimi.Bos, damgali: false, hesapsizSatir: false }
    expect(tamamlamaDenetimi({ ...g, toplam: p('10'), odemeler: [odemeKur({ yontem: OdemeYontemi.Nakit, tutar: p('5'), hesapUid: 'k1' })] })).toContain('5,00')
    expect(tamamlamaDenetimi({ ...g, toplam: p('10'), odemeler: [odemeKur({ yontem: OdemeYontemi.Kart, tutar: p('12'), hesapUid: 'b1' })] })).toContain('fazla çekilemez')
    expect(tamamlamaDenetimi({ ...g, hesapsizSatir: true, toplam: p('10'), odemeler: [odemeKur({ yontem: OdemeYontemi.Nakit, tutar: p('10') })] })).toContain('hesabı seçin')
    expect(tamamlamaDenetimi({ ...g, toplam: p('10'), odemeler: [odemeKur({ yontem: OdemeYontemi.Nakit, tutar: p('20'), hesapUid: 'k1' })] })).toBeNull()
  })

  it('yeni satır: nakitte yıldızlı kasa, sonra kullanıcının kasası; kartta banka yalnız yıldızlıysa seçilir', () => {
    const ortak = { tlTutar: p('10'), kasalar: [KASA1, KASA2], bankalar: [BANKA], etkinDoviz: 'TL', dovizVar: false, kurlar: KurTanimi.Bos }
    expect(satirKur({ ...ortak, yontem: OdemeYontemi.Nakit, ayar: BOS_TAHSILAT_FORM_AYARI, kullaniciVarsayilanKasa: 'k2' }).hesapUid).toBe('k2')
    expect(satirKur({ ...ortak, yontem: OdemeYontemi.Nakit, ayar: { ...BOS_TAHSILAT_FORM_AYARI, varsayilanNakit: 'k1' }, kullaniciVarsayilanKasa: 'k2' }).hesapUid).toBe('k1')
    expect(satirKur({ ...ortak, yontem: OdemeYontemi.Kart, ayar: BOS_TAHSILAT_FORM_AYARI, kullaniciVarsayilanKasa: '' }).hesapUid).toBeNull()
    expect(satirKur({ ...ortak, yontem: OdemeYontemi.Kart, ayar: { ...BOS_TAHSILAT_FORM_AYARI, varsayilanBanka: 'b1' }, kullaniciVarsayilanKasa: '' }).hesapUid).toBe('b1')
  })

  it('kısa liste seçimi bulunamazsa bütün hesaplar gelir', () => {
    expect(kisaListe([KASA1, KASA2], ['k2']).map((h) => h.uid)).toEqual(['k2'])
    expect(kisaListe([KASA1, KASA2], ['yok']).map((h) => h.uid)).toEqual(['k1', 'k2'])
  })
})

describe('satış kurları', () => {
  it('TL atlanır; seçili dövizler hap olur, kur satış kurudur', () => {
    const k = satisKurlariKur(
      [
        { kod: 1, kodAdi: 'TL', secili: true },
        { kod: 2, kodAdi: 'usd', secili: true },
        { kod: 3, kodAdi: 'EUR', secili: false },
      ],
      [{ kod: 2, alis: '32.10', satis: '32.50' }],
    )
    expect(k.kodlar).toEqual(['USD'])
    expect(k.tanim.satisKuru('USD').metin()).toBe('32.5')
    expect(k.gosterim.map((g) => g.kod)).toEqual(['USD'])
  })
})

describe('müşteri ekranı verisi', () => {
  const durum = (ek: Partial<MusteriEkraniDurumu> = {}): MusteriEkraniDurumu => ({
    satirlar: [
      { ad: 'Su', miktar: p('2'), birim: 'Adet', tutar: p('10') },
      { ad: 'Peynir', miktar: p('0.75'), birim: 'Kg', tutar: p('150') },
    ],
    toplam: p('160'),
    indirim: Para.SIFIR,
    iade: false,
    mesaj: null,
    ...ek,
  })

  it('metne çevrilir ve geri okunur; Adet yazılmaz, öteki birim yazılır', () => {
    const v = musteriEkraniOku(musteriEkraniYaz(durum({ indirim: p('5') })))
    expect(v.satirlar.map((s) => s.miktar)).toEqual(['× 2', '× 0,75 Kg'])
    expect(v.toplam).toContain('160,00')
    expect(v.indirim).toContain('5,00')
    expect(v.karsilama).toBe(false)
  })

  it('boş sepet karşılamadır; bozuk veri karşılamaya düşer', () => {
    expect(musteriEkraniVerisi(durum({ satirlar: [], toplam: Para.SIFIR })).karsilama).toBe(true)
    expect(musteriEkraniOku('{bozuk')).toEqual(BOS_MUSTERI_EKRANI)
    expect(musteriEkraniOku('')).toEqual(BOS_MUSTERI_EKRANI)
  })
})

describe('açık sepetin bilgi fişi', () => {
  it('tutarlar sepet kırılımından gelir; KDV oranı başına tek satır', () => {
    const s = new SatisSepeti()
    s.urunEkle(urun('a', '120', 20))
    s.urunEkle(urun('b', '110', 10), p('2'))
    const v = sepetFisVerisi(s.goruntu(), { kasiyerAd: 'Kasiyer', askiNo: '7', an: new Date(2026, 11, 4, 9, 5) })
    expect(v.fis.TOPLAM).toContain('340')
    expect(v.fis.TARIH).toBe('04.12.2026')
    expect(v.fis.SAAT).toBe('09:05')
    expect(v.fis.ASKI_NO).toBe('7')
    expect(v.urunler).toHaveLength(2)
    expect(v.vergiKirilimi?.map((k) => k.oran)).toHaveLength(2)
  })
})

describe('bağlam fiyatı', () => {
  it('tek toplu istek kurar; çözülemeyen ürün null döner', async () => {
    let istek: PosSepetIstegi | null = null
    const sonuc = await baglamFiyatlari(
      async (r) => {
        istek = r
        return create(PriceResolverPosBasketResolveResponseSchema, { lines: [{ key: 'u1', productUid: 'u1', price: '9.90' }, { key: 'u2', productUid: 'u2', reason: 'NO_PRICE' }] })
      },
      { listeUid: 'L1', cariUid: 'C1' },
      ['u1', 'u2', 'u1', ''],
    )
    expect(istek!.priceListUid).toBe('L1')
    expect(istek!.partnerUid).toBe('C1')
    expect(istek!.lines?.map((l) => l.productUid)).toEqual(['u1', 'u2'])
    expect(sonuc.get('u1')?.metin()).toBe('9.9')
    expect(sonuc.get('u2')).toBeNull()
  })
})
