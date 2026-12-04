import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import {
  donemEtiketi,
  donemMetni,
  fiyatListesiFormuCoz,
  fiyatListesiGirdisi,
  hizliSatisDolu,
  ilkSecim,
  iskontoFormulsuz,
  listeGecerli,
  listeSuz,
  magazaMetni,
  seciciAdi,
  yeniFiyatListesiFormu,
  type FiyatListesiTanimi,
} from './fiyat-listesi'
import {
  anaSatir,
  durumGorunumu,
  durumSay,
  gosterilenFiyat,
  kademeVar,
  satirDurumu,
  satirFormuCoz,
  satirIskontoMetni,
  satirIstegi,
  satirSuz,
  type FiyatKademesi,
  type FiyatSatiri,
} from './fiyat-satiri'
import { iskontoOraniCoz, iskontoOraniMetni, ondalikOku } from './iskonto-orani'
import { isEtkilenen, ornekIskontoMetni, topluGecerli, topluImza, topluIstegi, type FiyatTopluFormu } from './toplu-islem'

const p = (s: string) => Para.oku(s)

function liste(uid: string, ek: Partial<FiyatListesiTanimi> = {}): FiyatListesiTanimi {
  return {
    uid,
    ad: 'Liste ' + uid,
    aciklama: '',
    durum: true,
    baslangic: '',
    bitis: '',
    fiyatSayisi: 0,
    varsayilanFormul: '',
    hizliSatistaGoster: false,
    hizliSatisSirasi: 0,
    listeIskontosu: null,
    magazaUid: '',
    magazaAdi: '',
    ...ek,
  }
}

function satir(urunUid: string, ek: Partial<FiyatSatiri> = {}): FiyatSatiri {
  return {
    urunUid,
    kod: urunUid.toUpperCase(),
    ad: 'Ürün ' + urunUid,
    kartFiyati: p('100'),
    kartAlisi: p('60'),
    satirVar: false,
    satirUid: '',
    fiyatTuru: 0,
    sabitFiyat: null,
    formul: '',
    karsilastirmaFiyati: null,
    efektifFiyat: null,
    efektifKatman: 'yok',
    kademeSayisi: 0,
    kdvOrani: '20',
    kdvDahil: true,
    fiyatKdvDahil: null,
    fiyatKdvHaric: null,
    formulHatasi: '',
    iskontoOrani: null,
    ...ek,
  }
}

describe('iskonto oranı', () => {
  it('boş, yüzde işaretli ve Türkçe ondalık', () => {
    expect(iskontoOraniCoz('')).toEqual({ oran: '', hata: null })
    expect(iskontoOraniCoz('% 12,5').oran).toBe(Para.oku('12.5').metin())
    expect(iskontoOraniCoz('0').oran).toBe(Para.oku('0').metin())
  })

  it('aralık, hane ve okunamayan metin reddedilir', () => {
    expect(iskontoOraniCoz('100').hata).toBe('İskonto oranı 0 ile 100 arasında olmalı (100 hariç).')
    expect(iskontoOraniCoz('-1').hata).toBe('İskonto oranı 0 ile 100 arasında olmalı (100 hariç).')
    expect(iskontoOraniCoz('1,123456789').hata).toBe('İskonto oranı en çok 8 ondalık hane taşır.')
    expect(iskontoOraniCoz('abc').hata).toBe('İskonto oranı geçerli bir sayı olmalı.')
  })

  it('gösterim Türkçe; boş metin sıfır okunur', () => {
    expect(iskontoOraniMetni('12.5')).toBe('12,5')
    expect(iskontoOraniMetni(null)).toBe('')
    expect(ondalikOku(' ').sifirMi()).toBe(true)
    expect(ondalikOku('1.234,50').esit(p('1234.5'))).toBe(true)
  })
})

describe('liste tanımı', () => {
  it('dönem, mağaza ve seçici metinleri', () => {
    expect(donemMetni('2026-01-01', '')).toBe('01.01.2026 → …')
    expect(donemEtiketi(liste('a'))).toBe('Süresiz')
    expect(magazaMetni(liste('a'))).toBe('Ortak')
    expect(magazaMetni(liste('a', { magazaUid: 'm', magazaAdi: 'Merkez' }))).toBe('Merkez')
    expect(seciciAdi(liste('a', { durum: false }))).toBe('Liste a (pasif)')
  })

  it('geçerlilik, arama, ilk seçim ve hızlı satış sınırı', () => {
    expect(listeGecerli(liste('a', { baslangic: '2026-12-05' }), '2026-12-04')).toBe(false)
    expect(listeGecerli(liste('a', { bitis: '2026-12-04' }), '2026-12-04')).toBe(true)
    expect(listeGecerli(liste('a', { durum: false }), '2026-12-04')).toBe(false)
    const ls = [liste('a', { durum: false }), liste('b', { varsayilanFormul: 'a*1,2' }), liste('c')]
    expect(listeSuz(ls, 'A*1').map(l => l.uid)).toEqual(['b'])
    expect(ilkSecim(ls, 'c')?.uid).toBe('c')
    expect(ilkSecim(ls, 'yok')?.uid).toBe('b')
    expect(ilkSecim([], null)).toBeNull()
    const bes = ['1', '2', '3', '4', '5'].map(u => liste(u, { hizliSatistaGoster: true }))
    expect(hizliSatisDolu(bes, null)).toBe(true)
    expect(hizliSatisDolu(bes, '1')).toBe(false)
  })

  it('form girdisi: doğrulama, oran ve işaretin yalnız değişince gitmesi', () => {
    const f = yeniFiyatListesiFormu()
    expect(() => fiyatListesiGirdisi(f)).toThrow('Liste adı zorunludur.')
    expect(() => fiyatListesiGirdisi({ ...f, ad: 'X', baslangic: '2026-02-01', bitis: '2026-01-01' })).toThrow('Bitiş tarihi başlangıçtan önce olamaz.')
    expect(() => fiyatListesiGirdisi({ ...f, ad: 'X', listeIskontosu: '150' })).toThrow('İskonto oranı 0 ile 100 arasında olmalı (100 hariç).')
    const yeni = fiyatListesiGirdisi({ ...f, ad: ' X ', listeIskontosu: '5', hizliSatistaGoster: true, magazayaOzel: true })
    expect(yeni).toMatchObject({ name: 'X', defaultDiscountPercent: Para.oku('5').metin(), showInQuickSale: true, storeOnly: true })
    const duz = fiyatListesiFormuCoz(liste('a', { hizliSatistaGoster: true, listeIskontosu: '2.5' }))
    expect(duz.listeIskontosu).toBe('2,5')
    const g = fiyatListesiGirdisi(duz)
    expect(g.showInQuickSale).toBeUndefined()
    expect(g.storeOnly).toBeUndefined()
    expect(fiyatListesiGirdisi({ ...duz, hizliSatistaGoster: false }).showInQuickSale).toBe(false)
    expect(iskontoFormulsuz('5', '')).toBe(true)
    expect(iskontoFormulsuz('5', 'p')).toBe(false)
    expect(iskontoFormulsuz('', '')).toBe(false)
  })
})

describe('çalışma sayfası', () => {
  const satirlar = [
    satir('a', { efektifKatman: 'liste', efektifFiyat: p('90'), fiyatKdvDahil: p('90'), fiyatKdvHaric: p('75') }),
    satir('b'),
    satir('c', { satirVar: true, fiyatTuru: 1, formul: 'a*1,5', efektifFiyat: p('90'), kademeSayisi: 2, formulHatasi: 'x' }),
    satir('d', { satirVar: true, sabitFiyat: p('120'), efektifFiyat: p('120'), iskontoOrani: '10' }),
  ]

  it('dört hâl, sayım ve süzgeç', () => {
    expect(satirlar.map(satirDurumu)).toEqual(['miras', 'tanimsiz', 'formul', 'ozel'])
    expect(durumSay(satirlar)).toEqual({ miras: 1, tanimsiz: 1, formul: 1, ozel: 1 })
    expect(satirSuz(satirlar, 'ozel', '').map(s => s.urunUid)).toEqual(['d'])
    expect(satirSuz(satirlar, null, 'ÜRÜN C').map(s => s.urunUid)).toEqual(['c'])
    expect(durumGorunumu(satirlar[2], '')).toBe('ƒ Formül · 2 kademe · ⚠ hesaplanamadı')
    expect(durumGorunumu(satirlar[0], 'p')).toBe('Miras')
    expect(durumGorunumu(satirlar[0], 'a*2')).toBe('Liste formülü')
  })

  it('fiyat sunucunun üç değerinden seçilir; tanımsızda yok', () => {
    expect(gosterilenFiyat(satirlar[0], 'haric')?.esit(p('75'))).toBe(true)
    expect(gosterilenFiyat(satirlar[0], 'orijinal')?.esit(p('90'))).toBe(true)
    expect(gosterilenFiyat(satirlar[1], 'dahil')).toBeNull()
  })

  it('iskonto önerisi: satırın kendisi, liste geneli ya da yok', () => {
    const l = liste('l', { listeIskontosu: '5', varsayilanFormul: 'p' })
    expect(satirIskontoMetni(satirlar[3], l)).toBe('%10')
    expect(satirIskontoMetni(satirlar[0], l)).toBe('%5')
    expect(satirIskontoMetni(satirlar[0], { ...l, varsayilanFormul: '' })).toBe('—')
  })

  it('kademe ve ana satır', () => {
    const k = (minMiktar: string, baslangic = ''): FiyatKademesi => ({ satirUid: 'x', minMiktar, sabitFiyat: null, formul: '', baslangic, bitis: '', karsilastirmaFiyati: null, iskontoOrani: null })
    expect(kademeVar(k('0.000'))).toBe(false)
    expect(kademeVar(k('2'))).toBe(true)
    expect(anaSatir(k(''))).toBe(true)
    expect(anaSatir(k('', '2026-01-01'))).toBe(false)
  })
})

describe('satır isteği', () => {
  it('ön değerler: sabit yoksa efektif fiyat önerilir', () => {
    const f = satirFormuCoz(satir('a', { efektifKatman: 'liste', efektifFiyat: p('90') }))
    expect(f).toMatchObject({ ifadeli: false, deger: '90,00', iskonto: '' })
    expect(satirFormuCoz(satir('b', { satirVar: true, fiyatTuru: 1, formul: 'a*2' })).ifadeli).toBe(true)
  })

  it('sabit fiyat: kanonik metin, üstü çizili ve kademe', () => {
    const r = satirIstegi({ ifadeli: false, deger: '1.234,50', ifade: '', karsilastirma: '1500', kademe: '2,5', baslangic: '', bitis: '', iskonto: '' }, 'L', 'U')
    expect(r).toMatchObject({ listUid: 'L', productUid: 'U', kind: 'net', formula: '', discountPercent: '' })
    expect(p(r.value).esit(p('1234.5'))).toBe(true)
    expect(p(r.compareAtPrice).esit(p('1500'))).toBe(true)
    expect(p(r.minQuantity).esit(p('2.5'))).toBe(true)
  })

  it('ret sırası: iskonto, fiyat/ifade, dönem', () => {
    const bos = { ifadeli: false, deger: '10', ifade: '', karsilastirma: '', kademe: '', baslangic: '', bitis: '', iskonto: '' }
    expect(() => satirIstegi({ ...bos, iskonto: '100', deger: 'x' }, 'L', 'U')).toThrow('İskonto oranı 0 ile 100 arasında olmalı (100 hariç).')
    expect(() => satirIstegi({ ...bos, deger: 'abc' }, 'L', 'U')).toThrow('Geçerli bir fiyat girin (negatif olamaz).')
    expect(() => satirIstegi({ ...bos, deger: '-1' }, 'L', 'U')).toThrow('Geçerli bir fiyat girin (negatif olamaz).')
    expect(() => satirIstegi({ ...bos, ifadeli: true, ifade: '  ' }, 'L', 'U')).toThrow('İfade boş olamaz.')
    expect(() => satirIstegi({ ...bos, baslangic: '2026-02-01', bitis: '2026-01-01' }, 'L', 'U')).toThrow('Bitiş tarihi başlangıçtan önce olamaz.')
    const r = satirIstegi({ ...bos, ifadeli: true, ifade: ' a*1,2 ', deger: 'okunmaz' }, 'L', 'U')
    expect(r).toMatchObject({ kind: 'formul', formula: 'a*1,2', value: '0' })
  })
})

describe('toplu işlem', () => {
  const temel: FiyatTopluFormu = {
    kapsam: 'tumu',
    kategoriUid: '',
    seciliUrunler: ['u1', 'u2'],
    islem: 'formul',
    formul: '-%10',
    tutar: false,
    deger: '',
    yuvarlama: 0,
    iskonto: '',
  }

  it('geçerlilik: formül, seçim ve kategori', () => {
    expect(topluGecerli(temel)).toBe(true)
    expect(topluGecerli({ ...temel, formul: ' ' })).toBe(false)
    expect(topluGecerli({ ...temel, islem: 'miras', formul: '' })).toBe(true)
    expect(topluGecerli({ ...temel, kapsam: 'secili', seciliUrunler: [] })).toBe(false)
    expect(topluGecerli({ ...temel, kapsam: 'kategori' })).toBe(false)
    expect(topluGecerli({ ...temel, kapsam: 'kategori', kategoriUid: 'k' })).toBe(true)
  })

  it('imza form değişince değişir, boşluk değişimi değiştirmez', () => {
    expect(topluImza(temel)).toBe(topluImza({ ...temel, formul: ' -%10 ' }))
    expect(topluImza(temel)).not.toBe(topluImza({ ...temel, yuvarlama: 90 }))
    expect(topluImza(temel)).not.toBe(topluImza({ ...temel, seciliUrunler: ['u1'] }))
  })

  it('istek kapsamı ve değer', () => {
    expect(topluIstegi(temel, 'L')).toMatchObject({ listUid: 'L', categoryUid: '', productUids: [], operation: 'formul', formula: '-%10', valueKind: 'yuzde', discountPercent: '' })
    expect(topluIstegi({ ...temel, kapsam: 'secili' }, 'L').productUids).toEqual(['u1', 'u2'])
    expect(topluIstegi({ ...temel, kapsam: 'kategori', kategoriUid: 'k' }, 'L').categoryUid).toBe('k')
    const s = topluIstegi({ ...temel, islem: 'sabitle', tutar: true, deger: '2,5', yuvarlama: 99 }, 'L')
    expect(s).toMatchObject({ operation: 'sabitle', valueKind: 'tutar', rounding: 99 })
    expect(p(s.value).esit(p('2.5'))).toBe(true)
    expect(p(topluIstegi(temel, 'L').value).sifirMi()).toBe(true)
  })

  it('istek retleri; iskonto yalnız iskonto işleminde çözülür', () => {
    expect(() => topluIstegi({ ...temel, formul: '' }, 'L')).toThrow('Toplu işlem eksik: kapsamı ve işlemi tamamlayın.')
    expect(() => topluIstegi({ ...temel, islem: 'sabitle', deger: 'x' }, 'L')).toThrow('Geçerli bir sayı girin.')
    expect(() => topluIstegi({ ...temel, islem: 'iskonto', iskonto: '120' }, 'L')).toThrow('İskonto oranı 0 ile 100 arasında olmalı (100 hariç).')
    expect(topluIstegi({ ...temel, iskonto: '120' }, 'L').discountPercent).toBe('')
    expect(topluIstegi({ ...temel, islem: 'iskonto', iskonto: '7,5' }, 'L').discountPercent).toBe(Para.oku('7.5').metin())
  })

  it('iş sonucu ve örnek metni', () => {
    expect(isEtkilenen('{"affected":12}')).toBe(12)
    expect(isEtkilenen('')).toBe(0)
    expect(isEtkilenen('bozuk')).toBe(0)
    expect(isEtkilenen('{"affected":"3"}')).toBe(0)
    expect(ornekIskontoMetni(null)).toBe('liste')
    expect(ornekIskontoMetni('12.5')).toBe('%12,5')
  })
})
