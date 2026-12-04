// Fiş yer tutucuları ve tasarımcının örnek fiş verisi (Hızlı Satış `FisYerTutuculari`,
// `FisVerisi.Ornek`). Liste ortak altın dosyasına (test/altin/fis-yer-tutuculari.txt) testle
// çivilidir.
import type { FisVerisi } from '../fis/cizim/fis-sablon'

/** Fiş tasarımının türü: paleti (askı alanları), varsayılanı ve şablon ailesini belirler. */
export type FisTasarimTuru = 'satis' | 'iade' | 'aski'

export const FIS_TASARIM_TURLERI: readonly FisTasarimTuru[] = ['satis', 'iade', 'aski']

/** Türün şablon ailesi (`kind`). */
export const FIS_TASARIM_AILESI = {
  satis: 'pos_receipt',
  iade: 'pos_return_receipt',
  aski: 'pos_suspended_receipt',
} as const satisfies Record<FisTasarimTuru, string>

/** Metin anahtarlarının tür adı (`FisTasarim.Baslik.<Ad>`, `FisTasarim.Cip.<Ad>`). */
export const FIS_TUR_ADI = { satis: 'Satis', iade: 'Iade', aski: 'Aski' } as const satisfies Record<FisTasarimTuru, string>

export interface FisYerTutucusu {
  belirtec: string
  etiket: string
}

const Y = (belirtec: string, etiket: string): FisYerTutucusu => ({ belirtec, etiket })

export const FIS_SEVIYESI: readonly FisYerTutucusu[] = [
  Y('MAGAZA_ADI', 'Mağaza adı'),
  Y('VERGI_NO', 'Vergi no'),
  Y('VERGI_DAIRESI', 'Vergi dairesi'),
  Y('MAGAZA_TELEFON', 'Telefon'),
  Y('MAGAZA_GSM', 'GSM'),
  Y('MAGAZA_EMAIL', 'E-posta'),
  Y('MAGAZA_ADRES', 'Adres'),
  Y('MAGAZA_IL_ILCE', 'İl / İlçe'),
  Y('KASIYER_ADI', 'Kasiyer'),
  Y('TARIH', 'Tarih'),
  Y('SAAT', 'Saat'),
  Y('FIS_NO', 'Fiş no'),
  Y('Z_NO', 'Z no'),
  Y('ARA_TOPLAM', 'Ara toplam'),
  Y('KDV_TOPLAM', 'KDV toplam'),
  Y('TOPLAM', 'Genel toplam'),
  Y('NAKIT', 'Nakit'),
  Y('KART', 'Kart'),
  Y('ADET_SAYISI', 'Kalem/adet'),
  Y('PARA_BIRIMI', 'Para birimi'),
  Y('MUSTERI_ADI', 'Müşteri adı'),
  Y('MUSTERI_KODU', 'Müşteri kodu'),
  Y('MUSTERI_TELEFON', 'Müşteri telefon'),
  Y('MUSTERI_EMAIL', 'Müşteri e-posta'),
  Y('MUSTERI_ADRES', 'Müşteri adres'),
]

/** Yalnız askı fişinde anlamlı alanlar. */
export const ASKI_SEVIYESI: readonly FisYerTutucusu[] = [Y('ASKI_NO', 'Askı no'), Y('ASKI_ACIKLAMA', 'Askı açıklaması')]

export const URUN_SEVIYESI: readonly FisYerTutucusu[] = [
  Y('URUN_ADI', 'Ürün adı'),
  Y('URUN_KODU', 'Ürün kodu'),
  Y('BARKOD', 'Barkod'),
  Y('ADET', 'Adet'),
  Y('BIRIM', 'Birim'),
  Y('BIRIM_FIYAT', 'Birim fiyat'),
  Y('SATIR_TOPLAM', 'Satır toplam'),
  Y('KDV_ORANI', 'KDV oranı'),
]

/** Tasarımcı paleti: kalem bandı ürün + fiş, ötekiler yalnız fiş; askı tasarımında askı alanları başta. */
export function fisPaleti(kalemBandi: boolean, tur: FisTasarimTuru): FisYerTutucusu[] {
  const fis = tur === 'aski' ? [...ASKI_SEVIYESI, ...FIS_SEVIYESI] : [...FIS_SEVIYESI]
  return kalemBandi ? [...URUN_SEVIYESI, ...fis] : fis
}

/**
 * Önizlemenin örnek fişi (Hızlı Satış `FisVerisi.Ornek`): üç kalemli sepet, kartla ödenmiş.
 * Değerler sunucu biçimindeki sabit metinlerdir; burada hesap yapılmaz (G5).
 */
export function fisOrnekVerisi(): FisVerisi {
  const fis: Record<string, string> = {
    MAGAZA_ADI: 'DEMO MARKET',
    VERGI_NO: '1234567890',
    VERGI_DAIRESI: 'Merkez',
    MAGAZA_TELEFON: '0212 000 00 00',
    MAGAZA_GSM: '0530 000 00 00',
    MAGAZA_EMAIL: 'info@demo.com',
    MAGAZA_ADRES: 'Atatürk Cad. No:1',
    MAGAZA_IL_ILCE: 'İstanbul Kadıköy',
    KASIYER_ADI: 'Ahmet Yılmaz',
    TARIH: '29.06.2026',
    SAAT: '14:35',
    FIS_NO: '000123',
    Z_NO: '0042',
    ARA_TOPLAM: '151,65',
    KDV_TOPLAM: '25,25',
    TOPLAM: '176,90',
    NAKIT: '0,00',
    KART: '176,90',
    ADET_SAYISI: '4',
    PARA_BIRIMI: 'TL',
    MUSTERI_ADI: 'Ayşe Demir',
    MUSTERI_KODU: 'CR-0001',
    MUSTERI_TELEFON: '0532 000 00 00',
    MUSTERI_EMAIL: 'ayse@ornek.com',
    MUSTERI_ADRES: 'Bağdat Cad. No:5 Kadıköy',
    ASKI_NO: '42',
    ASKI_ACIKLAMA: 'Öğleden sonra gelecek',
  }
  const urun = (kod: string, barkod: string, ad: string, adet: string, fiyat: string, toplam: string, kdv: string) => ({
    URUN_ADI: ad,
    URUN_KODU: kod,
    BARKOD: barkod,
    ADET: adet,
    BIRIM: 'Adet',
    BIRIM_FIYAT: fiyat,
    SATIR_TOPLAM: toplam,
    KDV_ORANI: kdv,
  })
  return {
    fis,
    urunler: [
      urun('1001', '8690000000011', 'Su 0.5 LT', '2', '7,50', '15,00', '%1'),
      urun('1002', '8690000000028', 'Ekmek', '1', '12,00', '12,00', '%1'),
      urun('1003', '8690000000035', 'Deterjan 2.5 KG', '1', '149,90', '149,90', '%20'),
    ],
    vergiKirilimi: [
      { ad: 'KDV', oran: '1', tutar: '0,27' },
      { ad: 'KDV', oran: '20', tutar: '24,98' },
    ],
  }
}
