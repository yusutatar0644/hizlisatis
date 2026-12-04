// Fiş şablonu seçimi: satış, iade ve askı fişi üç ayrı şablon
// ailesidir (Hızlı Satış `FisSablonDeposu` / `VarsayilanSablon`). Sunucudaki
// varsayılan (yoksa ilk) tasarım kullanılır; okunamayan ya da yoksa türün
// varsayılan düzeni basılır — fiş YİNE basılır. Okunan tasarım kısa süre
// bellekte tutulur: satış anında her fiş için ağ beklenmez.
import { baskiSablonu, fisSatiri, kagitMm, sablonCoz, VARSAYILAN_ALT_YAZI, varsayilanSablon, type FisSablon, type FisSatir } from '../fis/cizim/fis-sablon'

export type FisBasimTuru = 'satis' | 'iade' | 'aski'

export type FisSablonAilesi = 'pos_receipt' | 'pos_return_receipt' | 'pos_suspended_receipt'

export const FIS_SABLON_AILESI: Record<FisBasimTuru, FisSablonAilesi> = {
  satis: 'pos_receipt',
  iade: 'pos_return_receipt',
  aski: 'pos_suspended_receipt',
}

export interface SablonKaydi {
  uid: string
  name: string
  isDefault: boolean
  design: string
}

/** Şablon ailesini listeleyen kaynak (varsayılanı `listFisSablonlari`). */
export type SablonListeleyici = (aile: FisSablonAilesi) => Promise<readonly SablonKaydi[]>

export function ustYazi(tur: FisBasimTuru): string {
  return tur === 'iade' ? 'İADE FİŞİ' : tur === 'aski' ? 'ASKI FİŞİ' : 'SATIŞ FİŞİ'
}

const S = (sol = '', sag = '', hiza: FisSatir['hizalama'] = 'Sol', kalin = false, buyuk = false, tip: FisSatir['tip'] = 'Metin') =>
  fisSatiri(sol, sag, hiza, kalin, buyuk, tip)
const ayrac = () => S('', '', 'Sol', false, false, 'Ayrac')
const bosluk = () => S('', '', 'Sol', false, false, 'Bosluk')
const kalemler = () => [S('[URUN_ADI]', '[SATIR_TOPLAM]'), S('  [ADET] [BIRIM] x [BIRIM_FIYAT]')]

/**
 * Türün varsayılan şablonu. Askı fişinde ödeme/KDV bölümü yoktur ve "satış belgesi
 * değildir" notu vardır; değişim (hediye) fişinde FİYAT YOKTUR ve fiş numarası
 * önekli barkod basılır ('#': okutulunca Fiş Bul o numarayla açılır).
 */
export function varsayilanFisSablonu(tur: FisBasimTuru, genislikMm: number): FisSablon {
  const g = kagitMm(genislikMm)
  if (tur === 'satis' || tur === 'iade') return varsayilanSablon(tur, g, ustYazi(tur), VARSAYILAN_ALT_YAZI)
  if (tur === 'aski') {
    return {
      genislikMm: g,
      header: {
        satirlar: [
          S('ASKI FİŞİ', '', 'Orta', true, true),
          S('[MAGAZA_ADI]', '', 'Orta'),
          ayrac(),
          S('ASKI NO: [ASKI_NO]', '', 'Orta', true, true),
          ayrac(),
          S('Tarih: [TARIH]', '[SAAT]'),
          S('Müşteri: [MUSTERI_ADI]'),
          S('Tel: [MUSTERI_TELEFON]'),
          S('Not: [ASKI_ACIKLAMA]'),
          ayrac(),
        ],
      },
      content: { satirlar: kalemler() },
      footer: {
        satirlar: [ayrac(), S('TOPLAM', '[TOPLAM] [PARA_BIRIMI]', 'Sol', true), ayrac(), S('Bu fiş satış belgesi değildir.', '', 'Orta'), bosluk()],
      },
    }
  }
  return {
    genislikMm: g,
    header: {
      satirlar: [
        S('DEĞİŞİM FİŞİ', '', 'Orta', true, true),
        S('[MAGAZA_ADI]', '', 'Orta', true),
        S('[MAGAZA_ADRES]', '', 'Orta'),
        S('[MAGAZA_IL_ILCE]', '', 'Orta'),
        S('Tel: [MAGAZA_TELEFON]', '', 'Orta'),
        ayrac(),
        S('Tarih: [TARIH]', '[SAAT]'),
        S('BELGE NO', '', 'Orta'),
        S('[FIS_NO]', '', 'Orta', true, true),
        S('#[FIS_NO]', '', 'Sol', false, false, 'Barkod'),
        ayrac(),
      ],
    },
    content: { satirlar: [S('[URUN_ADI]'), S('  [ADET] [BIRIM]')] },
    footer: {
      satirlar: [ayrac(), S('Bu fiş satış belgesi değildir.', '', 'Orta'), S('Değişimde bu fişi getiriniz.', '', 'Orta'), S(VARSAYILAN_ALT_YAZI, '', 'Orta'), bosluk()],
    },
  }
}

/** Sunucudaki tasarımlardan baskı şablonu: varsayılan, yoksa ilk, yoksa türün varsayılan düzeni. */
export function sablonSec(kayitlar: readonly SablonKaydi[], tur: FisBasimTuru, genislikMm: number): FisSablon {
  const secili = kayitlar.find((k) => k.isDefault) ?? kayitlar[0]
  if (!secili) return varsayilanFisSablonu(tur, genislikMm)
  if (tur === 'satis' || tur === 'iade') return baskiSablonu(kayitlar, tur)
  return sablonCoz(secili.design) ?? varsayilanFisSablonu(tur, genislikMm)
}

const TAZELIK_MS = 4 * 60 * 1000

/** Şablon kaynağı: bellekte tutar; okunamazsa son bilinen ya da varsayılanla devam eder. */
export function sablonKaynagi(liste: SablonListeleyici, simdi: () => number = Date.now) {
  const onbellek = new Map<FisBasimTuru, { zaman: number; kayitlar: readonly SablonKaydi[] }>()
  return {
    async sablon(tur: FisBasimTuru, genislikMm: number): Promise<FisSablon> {
      const o = onbellek.get(tur)
      if (o && simdi() - o.zaman < TAZELIK_MS) return sablonSec(o.kayitlar, tur, genislikMm)
      try {
        const kayitlar = await liste(FIS_SABLON_AILESI[tur])
        onbellek.set(tur, { zaman: simdi(), kayitlar })
        return sablonSec(kayitlar, tur, genislikMm)
      } catch {
        return sablonSec(o?.kayitlar ?? [], tur, genislikMm)
      }
    },
    temizle(): void {
      onbellek.clear()
    },
  }
}
