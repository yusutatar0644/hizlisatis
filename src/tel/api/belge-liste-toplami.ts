/**
 * BELGE LİSTESİ ALT TOPLAMI — tel → görünüm modeli (G34).
 *
 * Farklı dövizler doğrudan toplanmaz (G62 §4): sunucu para birimi başına
 * kırılım (`currencyTotals`) ve her belgenin kendi kuruyla bütün kümenin TL
 * karşılığını (`localTotal`) verir. Ekran kırılımı kendisi toplamaz (G41);
 * düz `sumGross` kullanımdan kalktığı için burada okunmaz.
 */
import { Para } from '@/govde/ortak/para'

/** Bir para birimindeki belgelerin toplamı; tutarlar belge parasında. */
export interface BelgeParaToplami {
  curCode: number
  paraKodu: string
  hane: number
  adet: number
  matrah: Para
  kdv: Para
  genel: Para
  /** Aynı belgelerin kur damgasıyla TL karşılığı (bilgi ekseni). */
  tlGenel: Para
}

/** Süzgece uyan bütün belgelerin para kırılımı ve TL karşılığı. */
export interface BelgeListeToplamlari {
  paralar: BelgeParaToplami[]
  tl: { matrah: Para; kdv: Para; genel: Para }
}

export const BOS_BELGE_TOPLAMLARI: BelgeListeToplamlari = {
  paralar: [],
  tl: { matrah: Para.SIFIR, kdv: Para.SIFIR, genel: Para.SIFIR },
}

interface BelgeToplamTeli {
  currencyTotals: readonly {
    curCode: number; currencyCode: string; minorUnits: number; count: bigint
    sumTaxExc: string; sumTax: string; sumGross: string; localGross: string
  }[]
  localTotal?: { sumTaxExc: string; sumTax: string; sumGross: string }
}

/** Dört belge listesi yanıtının ortak toplam eşleyicisi. */
export function belgeListeToplamlari(y: BelgeToplamTeli): BelgeListeToplamlari {
  return {
    paralar: y.currencyTotals.map((t) => ({
      curCode: t.curCode, paraKodu: t.currencyCode, hane: t.minorUnits, adet: Number(t.count),
      matrah: Para.oku(t.sumTaxExc), kdv: Para.oku(t.sumTax), genel: Para.oku(t.sumGross),
      tlGenel: Para.oku(t.localGross),
    })),
    tl: {
      matrah: Para.oku(y.localTotal?.sumTaxExc),
      kdv: Para.oku(y.localTotal?.sumTax),
      genel: Para.oku(y.localTotal?.sumGross),
    },
  }
}

/** Bir para birimindeki taslakların toplamı; tutar taslak parasında. */
export interface TaslakParaToplami {
  curCode: number
  paraKodu: string
  hane: number
  adet: number
  tutar: Para
  tlTutar: Para
}

/** Süzgece uyan bütün taslakların para kırılımı ve TL karşılığı. */
export interface TaslakListeToplamlari {
  paralar: TaslakParaToplami[]
  tlTutar: Para
}

export const BOS_TASLAK_TOPLAMLARI: TaslakListeToplamlari = { paralar: [], tlTutar: Para.SIFIR }

interface TaslakToplamTeli {
  currencyTotals: readonly {
    curCode: number; currencyCode: string; minorUnits: number; count: bigint
    sumAmount: string; localAmount: string
  }[]
  localSumAmount: string
}

/** Taslak listesi yanıtının toplam eşleyicisi. */
export function taslakListeToplamlari(y: TaslakToplamTeli): TaslakListeToplamlari {
  return {
    paralar: y.currencyTotals.map((t) => ({
      curCode: t.curCode, paraKodu: t.currencyCode, hane: t.minorUnits, adet: Number(t.count),
      tutar: Para.oku(t.sumAmount), tlTutar: Para.oku(t.localAmount),
    })),
    tlTutar: Para.oku(y.localSumAmount),
  }
}
