// Ekranda para gösterimi (tr-TR): TL biçimi, seçili dövizde gösterim ve cari
// bakiye yönü. Gösterim hesabı belgeye yazılmaz.
import { paraMetni } from '@/govde/ortak/bicim'
import { Para } from '@/govde/ortak/para'
import { tlMi } from './tipler'

export interface GosterimKuru {
  readonly kod: string
  /** Kurun birimi (100 JPY gibi); 0 ya da eksi 1 sayılır. */
  readonly birim: Para
  readonly kur: Para
}

const iki = (p: Para): string => paraMetni(p.yuvarla(2), 2)

export function tlBicim(tutar: Para): string {
  return `₺ ${iki(tutar)}`
}

const SEMBOLLER: Readonly<Record<string, string>> = { USD: '$', EUR: '€', GBP: '£', JPY: '¥', CNY: '¥', CHF: '₣', RUB: '₽', KRW: '₩' }

export function yabanciBicim(kod: string, tutar: Para): string {
  return `${SEMBOLLER[kod.toUpperCase()] ?? kod} ${iki(tutar)}`
}

const etkin = (p: Para): Para => (p.pozitifMi() ? p : Para.oku('1'))

export function gosterimKuruBul(kod: string, kurlar: readonly GosterimKuru[]): GosterimKuru {
  return kurlar.find((k) => k.kod.toUpperCase() === kod.toUpperCase()) ?? { kod: kod.toUpperCase(), birim: Para.oku('1'), kur: Para.oku('1') }
}

/** TL tutarın dövize çevrimi: tl × birim ÷ kur, 2 hane. */
export function gosterimCevir(tl: Para, kur: GosterimKuru): Para {
  return tl.carpBolYuvarla(etkin(kur.birim), etkin(kur.kur), 2)
}

/** Döviz tutarın TL karşılığı: döviz × kur ÷ birim, 2 hane. */
export function gosterimTlKarsiligi(yabanci: Para, kur: GosterimKuru): Para {
  return yabanci.carpBolYuvarla(etkin(kur.kur), etkin(kur.birim), 2)
}

/** Seçili dövizde gösterim; boş ya da TL ise TL biçimi. */
export function paraGoster(tl: Para, etkinDoviz: string | null | undefined, kurlar: readonly GosterimKuru[]): string {
  if (!etkinDoviz?.trim() || tlMi(etkinDoviz)) return tlBicim(tl)
  return yabanciBicim(etkinDoviz.toUpperCase(), gosterimCevir(tl, gosterimKuruBul(etkinDoviz, kurlar)))
}

/** Miktar gösterimi: tamsa kesirsiz, değilse en çok üç hane ("1,5"). */
export function miktarGoster(m: Para): string {
  const [tam, kesir = ''] = m.yuvarla(3).metin().split('.')
  return kesir ? `${tam},${kesir}` : tam
}

export const BakiyeYonu = { Kapali: 'kapali', Borc: 'borc', Alacak: 'alacak' } as const
export type BakiyeYonu = (typeof BakiyeYonu)[keyof typeof BakiyeYonu]

const BAKIYE_ESIGI = Para.oku('0.005')

export function bakiyeYonu(bakiye: Para): BakiyeYonu {
  if (bakiye.mutlak().kucuk(BAKIYE_ESIGI)) return BakiyeYonu.Kapali
  return bakiye.pozitifMi() ? BakiyeYonu.Borc : BakiyeYonu.Alacak
}

export function bakiyeMetni(bakiye: Para, borc: string, alacak: string): string {
  switch (bakiyeYonu(bakiye)) {
    case BakiyeYonu.Borc:
      return `${tlBicim(bakiye)} ${borc}`
    case BakiyeYonu.Alacak:
      return `${tlBicim(bakiye.eksi())} ${alacak}`
    default:
      return tlBicim(Para.SIFIR)
  }
}
