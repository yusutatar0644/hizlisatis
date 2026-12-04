import { describe, expect, it } from 'vitest'

import { Para } from '../../ortak/para'
import { faturaFisVerisi, paraMetni, type FaturaFisGirdisi } from '../fis-verisi'
import { baskiSablonu, degisken, FIS_SABLON_TURU, fisSablonYaz, fisSatirlari, sablonCoz, sar, sutunSayisi, tasarimdanSablon, ustYazi, varsayilanSablon } from './fis-sablon'

/** Hızlı Satış'ın yazdığı fiş şablonu: camelCase alanlar + metin sıralamalar (adım 24'ün LayoutJson'u olduğu gibi taşıdığı biçim). */
const KASA_TASARIMI = JSON.stringify({
  genislikMm: 58,
  header: { satirlar: [{ tip: 'Metin', sol: '[MAGAZA_ADI]', sag: '', hizalama: 'Orta', kalin: true, buyuk: false }] },
  content: { satirlar: [{ tip: 'Metin', sol: '[URUN_ADI]', sag: '[SATIR_TOPLAM]', hizalama: 'Sol', kalin: false, buyuk: false }] },
  footer: { satirlar: [{ tip: 'Ayrac' }, { tip: 'Metin', sol: 'KDV', sag: '[KDV_TOPLAM]' }, { tip: 'Barkod', sol: '#[FIS_NO]' }] },
})

describe('fiş tasarımı şablon ailesinden (pos_receipt / pos_return_receipt)', () => {
  it('tür sözlüğü: satış pos_receipt, iade pos_return_receipt', () => {
    expect(FIS_SABLON_TURU).toEqual({ satis: 'pos_receipt', iade: 'pos_return_receipt' })
  })

  it('varsayılan kayıt seçilir; varsayılan yoksa ilki', () => {
    const diger = JSON.stringify({ genislikMm: 80, ustYazi: 'DİĞER', altYazi: '' })
    const s = baskiSablonu([{ isDefault: false, design: diger }, { isDefault: true, design: KASA_TASARIMI }], 'satis')
    expect(s.genislikMm).toBe(58)
    expect(s.footer.satirlar[2].tip).toBe('Barkod')
    expect(baskiSablonu([{ isDefault: false, design: diger }, { isDefault: false, design: KASA_TASARIMI }], 'satis').header.satirlar[0].sol).toBe('DİĞER')
  })

  it('bant taşımayan eski üç alanlı düzenden varsayılan şablon üretilir (eski Data.GenislikMm/UstYazi/AltYazi gibi)', () => {
    const s = tasarimdanSablon(JSON.stringify({ genislikMm: 58, ustYazi: 'MAĞAZA FİŞİ', altYazi: 'İyi günler' }), 'satis')
    expect(s).toEqual(varsayilanSablon('satis', 58, 'MAĞAZA FİŞİ', 'İyi günler'))
    // PascalCase da okunur; boş üst yazı başlık satırı üretmez.
    const p = tasarimdanSablon(JSON.stringify({ GenislikMm: 80, UstYazi: '', AltYazi: 'Yine bekleriz' }), 'iade')
    expect(p).toEqual(varsayilanSablon('iade', 80, '', 'Yine bekleriz'))
    // Alanı olmayan düzen türün varsayılan yazılarını alır.
    expect(tasarimdanSablon('{}', 'iade').header.satirlar[0].sol).toBe('İADE FİŞİ')
  })

  it('okunamayan tasarım varsayılana düşer (fiş yine basılır)', () => {
    expect(tasarimdanSablon('{bozuk', 'satis')).toEqual(varsayilanSablon('satis', 80, 'SATIŞ FİŞİ', 'Teşekkür ederiz!'))
    const hatali = JSON.stringify({ genislikMm: 58, header: { satirlar: [{ tip: 'Resim' }] } })
    expect(tasarimdanSablon(hatali, 'satis')).toEqual(varsayilanSablon('satis', 58, 'SATIŞ FİŞİ', 'Teşekkür ederiz!'))
  })

  it('kayıt yoksa türün varsayılanı; iade listesi boşsa satışa düşülmez', () => {
    expect(baskiSablonu([], 'satis').header.satirlar[0].sol).toBe('SATIŞ FİŞİ')
    expect(baskiSablonu([], 'iade').header.satirlar[0].sol).toBe('İADE FİŞİ')
  })

  it('kâğıt 58 değilse 80; bozuk şablon null', () => {
    expect(sablonCoz('{"genislikMm":76}')?.genislikMm).toBe(80)
    expect(sablonCoz('[]')).toBeNull()
    expect(sablonCoz('')).toBeNull()
  })
})

describe('fiş çizici (FisCizici.cs aynası)', () => {
  it('belirteç harf duyarsız; bilinmeyen olduğu gibi kalır', () => {
    expect(degisken('No: [fis_no] [YOK]', { FIS_NO: '42' })).toBe('No: 42 [YOK]')
  })

  it('sarma: kelime kelime, uzun kelime sert bölünür', () => {
    expect(sar('abc defgh ij', 5)).toEqual(['abc', 'defgh', 'ij'])
    expect(sar('abcdefghijk', 4)).toEqual(['abcd', 'efgh', 'ijk'])
  })

  it('sol + sağ alan sütuna dolgulanır, sol kırpılır; orta hiza; ayraç tam genişlik', () => {
    const s = varsayilanSablon('satis', 58, 'SATIŞ FİŞİ', 'Teşekkür ederiz!')
    const v = {
      fis: { MAGAZA_ADI: 'DEMO', TARIH: '20.10.2026', SAAT: '14:35', FIS_NO: 'MRK-1', KASIYER_ADI: 'Ali', ARA_TOPLAM: '10,00', KDV_TOPLAM: '2,00', TOPLAM: '12,00', PARA_BIRIMI: 'TL', NAKIT: '12,00', KART: '0,00', MAGAZA_ADRES: '', MAGAZA_IL_ILCE: '', MAGAZA_TELEFON: '' },
      urunler: [{ URUN_ADI: 'Çok uzun bir ürün adı ki sığmaz kesinlikle', SATIR_TOPLAM: '12,00', ADET: '1', BIRIM: 'Adet', BIRIM_FIYAT: '12,00' }],
      vergiKirilimi: [{ ad: 'KDV', oran: '20', tutar: '2,00' }],
    }
    const sat = fisSatirlari(s, v)
    expect(sutunSayisi(58)).toBe(32)
    // başlık: çift boy → 16 sütunda ortalı
    expect(sat[0]).toEqual({ metin: 'SATIŞ FİŞİ'.padStart(10 + 3), kalin: true, buyuk: true })
    const kalem = sat.find((x) => x.metin.endsWith('12,00') && x.metin.startsWith('Çok'))!
    expect(kalem.metin.length).toBe(32)
    // sol 32 − 5 − 1 = 26 karaktere kırpılır, tek boşluk, sağda tutar
    expect(kalem.metin).toBe('Çok uzun bir ürün adı ki s 12,00')
    expect(sat.some((x) => x.metin === '-'.repeat(32))).toBe(true)
    // KDV kırılımı varsayılan şablonun VergiKirilimi satırıyla, [KDV_TOPLAM] satırının hemen altında
    const i = sat.findIndex((x) => x.metin.startsWith('KDV '))
    expect(sat[i + 1].metin).toBe('KDV %20' + ' '.repeat(32 - 7 - 4) + '2,00')
    expect(sat[i + 2].metin.startsWith('TOPLAM')).toBe(true)
    // Kırılım satırı olmayan (eski) tasarımda kırılım KENDİLİĞİNDEN basılmaz.
    const eski = { ...s, footer: { satirlar: s.footer.satirlar.filter((x) => x.tip !== 'VergiKirilimi') } }
    expect(fisSatirlari(eski, v).some((x) => x.metin.startsWith('KDV %'))).toBe(false)
  })

  it('varsayılan satış ve iade şablonu kasa altın kaydıyla aynı: [KDV_TOPLAM] altında VergiKirilimi, altı anahtar', () => {
    for (const tur of ['satis', 'iade'] as const) {
      const s = varsayilanSablon(tur, 80, ustYazi(tur), 'Teşekkür ederiz!')
      const kdv = s.footer.satirlar.findIndex((x) => x.sag === '[KDV_TOPLAM]')
      expect(s.footer.satirlar[kdv + 1]).toEqual({ tip: 'VergiKirilimi', sol: '', sag: '', hizalama: 'Sol', kalin: false, buyuk: false })
      const yazili = JSON.parse(fisSablonYaz(s)) as { footer: { satirlar: Record<string, unknown>[] } }
      expect(Object.keys(yazili.footer.satirlar[kdv + 1])).toEqual(['tip', 'sol', 'sag', 'hizalama', 'kalin', 'buyuk'])
      expect(sablonCoz(fisSablonYaz(s))).toEqual(s)
    }
  })

  it('satış fişi okuyucusu: tanınmayan tip ya da sütunu aşan Kolonlar bozuk sayılır (varsayılana düşer)', () => {
    expect(sablonCoz(JSON.stringify({ genislikMm: 58, header: { satirlar: [{ tip: 'Kolonlar', kolonlar: [{ metin: 'a', genislik: 33 }] }] } }))).toBeNull()
    expect(sablonCoz(JSON.stringify({ genislikMm: 80, header: { satirlar: [{ tip: 'Karekod' }] } }))).toBeNull()
    // Kasa sayıyı da sıra olarak kabul eder (JsonStringEnumConverter); bilinmeyen alan korunur.
    const s = sablonCoz(JSON.stringify({ genislikMm: 80, gelecek: 1, footer: { satirlar: [{ tip: 5, yeni: true }] } }))
    expect(s?.footer.satirlar[0].tip).toBe('VergiKirilimi')
    expect(JSON.parse(fisSablonYaz(s!))).toMatchObject({ gelecek: 1, footer: { satirlar: [{ tip: 'VergiKirilimi', yeni: true }] } })
  })

  it('kalem notu yalnız fiyat basan kalem bandında; boş barkod basılmaz', () => {
    const s = sablonCoz(KASA_TASARIMI)!
    const v = { fis: { FIS_NO: '' }, urunler: [{ URUN_ADI: 'A', SATIR_TOPLAM: '1,00' }], kalemNotlari: [{ sol: '  İskonto', sag: '-1,00' }] }
    const sat = fisSatirlari(s, v)
    expect(sat.some((x) => x.metin.startsWith('  İskonto'))).toBe(true)
    // FIS_NO boş değil: '#' kalır → barkod satırı basılır
    expect(sat.at(-1)).toEqual({ metin: '#', kalin: false, buyuk: false, barkod: true })
    const hediye = { ...s, content: { satirlar: [{ tip: 'Metin' as const, sol: '[URUN_ADI]', sag: '', hizalama: 'Sol' as const, kalin: false, buyuk: false }] } }
    expect(fisSatirlari(hediye, v).some((x) => x.metin.includes('İskonto'))).toBe(false)
  })
})

describe('fatura → fiş verisi', () => {
  const f: FaturaFisGirdisi = {
    docNum: 'MRK-POS-2026-42', issueDate: '2026-10-20T00:00:00Z', issueTime: '14:35:10', partnerName: 'PERAKENDE', partnerCode: 'P', compName: '', phone: '', email: '',
    invoiceAddress: '', invoiceDistrict: '', invoiceCity: '',
    taxExcAmount: Para.oku('1041.58'), taxAmount: Para.oku('208.32'), taxIncAmount: Para.oku('1249.9'),
    lines: [
      { productName: 'Deterjan', mfrCode: 'D1', barcode: '869', quantity: 2.5, unit: 'Kg', vatIncPrice: Para.oku('499.96'), taxInclAmount: Para.oku('1249.9'), discountAmount: Para.oku('10'), vatRate: '20.00' },
    ],
    vergiOzeti: [{ tur: 1, oran: '20', matrah: Para.oku('1041.58'), tutar: Para.oku('208.32') }, { tur: 3, oran: '5', tutar: Para.oku('1') }],
    payments: [
      { method: 1, amount: Para.oku('1000'), amountLocal: Para.SIFIR },
      { method: 2, amount: Para.oku('249.9'), amountLocal: Para.oku('249.9') },
    ],
  }

  it('tutarlar sunucudan, Türk yazımıyla; yöntem toplamı ödemelerden', () => {
    const v = faturaFisVerisi(f, { ad: 'DEMO', vergiNo: '', vergiDairesi: '', telefon: '', gsm: '', email: '', adres: '', ilIlce: '' }, 'Ayşe', 'TL')
    expect(v.fis).toMatchObject({ TOPLAM: '1.249,90', KDV_TOPLAM: '208,32', ARA_TOPLAM: '1.041,58', NAKIT: '1.000,00', KART: '249,90', TARIH: '20.10.2026', SAAT: '14:35', KASIYER_ADI: 'Ayşe', ADET_SAYISI: '2,5', MUSTERI_ADI: 'PERAKENDE' })
    expect(v.urunler[0]).toMatchObject({ BIRIM_FIYAT: '499,96', SATIR_TOPLAM: '1.249,90', ADET: '2,5', KDV_ORANI: '%20' })
    expect(v.kalemNotlari?.[0]).toEqual({ sol: '  İskonto (KDV hariç)', sag: '-10,00' })
    // Vergi kırılımı yalnız KDV özetinden, sunucunun tutarıyla (istemci hesaplamaz).
    expect(v.vergiKirilimi).toEqual([{ ad: 'KDV', oran: '20', tutar: '208,32' }])
  })

  it('para metni', () => {
    expect(['0', '-0.001', '12.5', '-1234567.891', '1000'].map((x) => paraMetni(Para.oku(x)))).toEqual(['0,00', '0,00', '12,50', '-1.234.567,89', '1.000,00'])
  })
})
