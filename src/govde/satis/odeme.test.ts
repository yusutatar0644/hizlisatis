import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { KurTanimi } from './kur-tanimi'
import {
  belgeOdemeleri,
  dovizliTahsilatKur,
  kurusPayi,
  kurusToleransi,
  nakitDisiFazla,
  nakitOnSecimi,
  paraUstu,
  paraUstuBirimde,
  sunucuYontemi,
  tahsilatHesaplariKur,
  tahsilatKalan,
  tahsilatKapandi,
  tldenDoviz,
  type HesapOzeti,
} from './odeme'
import { satisFaturasiKur } from './satis-faturasi'
import { odemeKur, OdemeYontemi, satirKur, sepetKur, seceneklerKur, type OdemeSatiri } from './tipler'

const p = (v: string | number) => Para.oku(String(v))
const m = (x: Para) => x.metin()

const hesap = (uid: string, kod: string, ad: string, tip: number, aktif: boolean, paraKodu: number): HesapOzeti => ({ uid, kod, ad, tip, aktif, paraKodu })
const TlKasa = hesap('h1', 'KASA', 'Ana Kasa', 1, true, 1)
const UsdKasa = hesap('h9', 'USDK', 'Dolar Kasası', 1, true, 2)
const TlBanka = hesap('h2', 'POS', 'Banka POS', 2, true, 1)
const EurBanka = hesap('h7', 'EURB', 'Euro Banka', 2, true, 3)
const PasifUsd = hesap('h8', 'USD2', 'Eski Dolar Kasası', 1, false, 2)

const kurlar = (usd = '41.62', eur = '') =>
  new KurTanimi([
    { kod: 'TL', kurKodu: 1, alis: '', satis: '', secili: true },
    { kod: 'USD', kurKodu: 2, alis: '41.20', satis: usd, secili: true },
    { kod: 'EUR', kurKodu: 3, alis: '', satis: eur, secili: true },
  ])

const usd = (tutar: string | number, k: KurTanimi): OdemeSatiri => dovizliTahsilatKur(OdemeYontemi.Nakit, UsdKasa, p(tutar), 'USD', Para.SIFIR, k)
const tl = (tutar: string | number, yontem: OdemeYontemi = OdemeYontemi.Nakit): OdemeSatiri =>
  odemeKur({ yontem, tutar: p(tutar), hesapUid: yontem === OdemeYontemi.Nakit ? 'h1' : 'h2' })

describe('tahsilat hesapları (G69)', () => {
  it('modül kapalıyken döviz hesapları ve kurlar yok, yalnız TL hesaplar', () => {
    const h = tahsilatHesaplariKur([TlKasa, UsdKasa, TlBanka, EurBanka], false, kurlar())
    expect(h.kasalar.map((k) => k.uid)).toEqual(['h1'])
    expect(h.bankalar.map((k) => k.uid)).toEqual(['h2'])
    expect(h.kurlar).toBe(KurTanimi.Bos)
    expect(m(h.kurlar.satisKuru('USD'))).toBe('1')
  })

  it('modül açıkken döviz hesapları ve satış kurları var, pasif hesap yok', () => {
    const h = tahsilatHesaplariKur([TlKasa, UsdKasa, TlBanka, EurBanka, PasifUsd], true, kurlar('41.62', '48.10'))
    expect(h.kasalar.map((k) => k.uid)).toEqual(['h1', 'h9'])
    expect(h.bankalar.map((k) => k.uid)).toEqual(['h2', 'h7'])
    expect([m(h.kurlar.satisKuru('USD')), m(h.kurlar.satisKuru('EUR'))]).toEqual(['41.62', '48.1'])
  })

  it('nakit ön seçimi: mağazanın yıldızlı kasası, kullanıcının varsayılanı, ilk kasa', () => {
    expect(nakitOnSecimi([TlKasa, UsdKasa], 'h9', 'h1')?.uid).toBe('h9')
    expect(nakitOnSecimi([TlKasa, UsdKasa], '', 'h9')?.uid).toBe('h9')
    expect(nakitOnSecimi([TlKasa, UsdKasa], 'yok', '')?.uid).toBe('h1')
    expect(nakitOnSecimi([], '', '')).toBeNull()
  })
})

describe('para üstü', () => {
  it('aynı birimde belgeye net döviz gider, para üstü döviz olarak gösterilir', () => {
    const k = kurlar()
    const alinan = usd(30, k)
    expect([m(alinan.dovizTutari), m(alinan.tutar)]).toEqual(['30', '1248.6'])
    const belge = belgeOdemeleri(p(1000), [alinan])
    expect(belge).toHaveLength(1)
    expect([m(belge[0].dovizTutari), m(belge[0].tutar), m(belge[0].kur)]).toEqual(['24.03', '1000.13', '41.62'])
    expect(m(paraUstuBirimde(p(1000), [alinan], 'USD', k))).toBe('5.97')
    expect(tahsilatKalan(p(1000), [alinan]).sifirMi()).toBe(true)
    expect(tahsilatKapandi(p(1000), belge)).toBe(true)
    const sepet = sepetKur({ satirlar: [satirKur({ ad: 'Ürün', fiyat: p(1000), miktar: p(1), kdvOrani: 20, kdvDepartmani: 'd1' })] })
    const g = satisFaturasiKur(sepet, belge, seceneklerKur(), crypto.randomUUID())
    expect(g.payments).toHaveLength(1)
    const o = g.payments[0]
    expect([o.curCode, m(p(o.amount)), o.exchRate, m(p(o.amountLocal))]).toEqual([2, '24.03', '41.62', '1000.13'])
  })

  it('farklı birimde döviz ödemesi fişin kalanını karşılar, fazlası gösterim biriminde para üstüdür', () => {
    const k = kurlar()
    const alinan = usd(30, k)
    expect(m(paraUstuBirimde(p(1000), [alinan], 'TL', k))).toBe('248.47')
    expect(m(paraUstu(p(1000), [alinan]))).toBe('248.47')
    expect(m(paraUstuBirimde(p(1000), [tl(1100)], 'USD', k))).toBe('2.4')
    expect(m(belgeOdemeleri(p(1000), [tl(1100)])[0].tutar)).toBe('1000')
    const karma = belgeOdemeleri(p(1000), [alinan, tl(600, OdemeYontemi.Kart)])
    expect([m(karma[0].dovizTutari), m(karma[0].tutar)]).toEqual(['9.61', '399.97'])
    expect(m(karma[1].tutar)).toBe('600')
    expect(tahsilatKalan(p(1000), [alinan, tl(600, OdemeYontemi.Kart)]).sifirMi()).toBe(true)
    expect(m(paraUstuBirimde(p(1000), [alinan, tl(600, OdemeYontemi.Kart)], 'USD', k))).toBe('20.39')
    const iki = belgeOdemeleri(p(1000), [usd('24.03', k), tl(50)])
    expect([m(iki[0].dovizTutari), m(iki[1].tutar)]).toEqual(['24.03', '0'])
    expect(m(paraUstu(p(1000), [usd('24.03', k), tl(50)]))).toBe('50')
  })
})

describe('kuruş kuralı (G59/10)', () => {
  it('dövizde yarım küçük birim × kur + yarım kuruş kabul, fazlası ret', () => {
    const k = kurlar()
    expect(m(kurusPayi(usd(1, k)))).toBe('0.2081')
    const tam = usd('24.03', k)
    expect(m(tam.tutar)).toBe('1000.13')
    const belge = belgeOdemeleri(p(1000), [tam])
    expect(belge[0]).toBe(tam)
    expect(tahsilatKalan(p(1000), [tam]).sifirMi()).toBe(true)
    expect(paraUstuBirimde(p(1000), [tam], 'USD', k).sifirMi()).toBe(true)
    expect(tahsilatKapandi(p(1000), [tam])).toBe(true)
    const eksik = usd(24, k)
    expect(m(tahsilatKalan(p(1000), [eksik]))).toBe('1.12')
    expect(tahsilatKapandi(p(1000), [eksik])).toBe(false)
    expect(m(kurusToleransi([tam]))).toBe('0.2131')
    expect(m(kurusToleransi([usd(10, k), usd('14.03', k)]))).toBe('0.4212')
    expect(tahsilatKapandi(p('999.92'), [usd('24.02', k)])).toBe(true)
    expect(tahsilatKapandi(p('999.92'), [usd('24.03', k)])).toBe(true)
    expect(tahsilatKalan(p('999.92'), [usd('24.02', k)]).sifirMi()).toBe(true)
    const buyuk = belgeOdemeleri(p('999.92'), [usd(30, k)])[0]
    expect([m(buyuk.dovizTutari), m(buyuk.tutar)]).toEqual(['24.02', '999.71'])
    expect(tahsilatKalan(p('999.92'), [usd(30, k)]).sifirMi()).toBe(true)
    expect(m(paraUstuBirimde(p('999.92'), [usd(30, k)], 'USD', k))).toBe('5.98')
    expect(m(belgeOdemeleri(p('999.92'), [usd('24.03', k)])[0].dovizTutari)).toBe('24.03')
    expect(m(usd('24.0269', k).dovizTutari)).toBe('24.03')
    expect(m(tldenDoviz(p(1000), 'USD', k))).toBe('24.03')
  })

  it('yalnız TL ödemede kuruş farkı kabul edilmez', () => {
    expect(m(kurusToleransi([tl('999.99')]))).toBe('0.005')
    expect(m(tahsilatKalan(p(1000), [tl('999.99')]))).toBe('0.01')
    expect(tahsilatKapandi(p(1000), [tl('999.99')])).toBe(false)
    expect(tahsilatKapandi(p(1000), [tl('1000.01', OdemeYontemi.Kart)])).toBe(false)
    expect(m(nakitDisiFazla(p(1000), [tl('1000.01', OdemeYontemi.Kart)]))).toBe('0.01')
    expect(tahsilatKapandi(p(1000), [tl(1000)])).toBe(true)
  })

  it('TL hesaba tahsilat dövizsiz düz satırdır', () => {
    const o = dovizliTahsilatKur(OdemeYontemi.Nakit, TlKasa, p(30), 'USD', p('1248.6'), kurlar())
    expect([m(o.tutar), o.dovizKodu, o.dovizTutari.sifirMi()]).toEqual(['1248.6', 1, true])
  })
})

describe('sunucu ödeme yöntemi', () => {
  it('nakit ve hediye çeki 1, kart ve yemek kartı 2, havale 3; veresiye ödeme satırı değildir', () => {
    expect(sunucuYontemi(OdemeYontemi.Nakit)).toBe(1)
    expect(sunucuYontemi(OdemeYontemi.HediyeCeki)).toBe(1)
    expect(sunucuYontemi(OdemeYontemi.Kart)).toBe(2)
    expect(sunucuYontemi(OdemeYontemi.YemekKarti)).toBe(2)
    expect(sunucuYontemi(OdemeYontemi.Havale)).toBe(3)
    expect(sunucuYontemi(OdemeYontemi.Veresiye)).toBeNull()
  })
})
