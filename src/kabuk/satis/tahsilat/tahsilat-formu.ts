// Tahsilat formunun saf kuralları (Hızlı Satış `TahsilatDialog` + `TahsilatFormAyari`): kısa hesap
// listesi ve yıldızlı hesaplar, ödeme satırının alınan ödemeye çevrimi, döviz değişiminde tutar
// çevrimi, özet satırı (para üstü / kalan / cariye borç / fazla ödeme) ve tamamlama denetimi.
// Hesap kuralları gövdededir (`@/govde/satis/odeme`); burada formun durumu ve metni vardır.
import { bolum, demetAc, liste, metin } from '@/govde/ayar/demet'
import { paraMetni } from '@/govde/ortak/bicim'
import { Para } from '@/govde/ortak/para'
import { kucukBirimHanesi, KurTanimi, paraKoduAdtan, tlKarsiligi } from '@/govde/satis/kur-tanimi'
import {
  dovizliTahsilatKur,
  hesapTlMi,
  nakitDisiFazla,
  nakitOnSecimi,
  odenen,
  paraUstu,
  paraUstuBirimde,
  tahsilatKalan,
  tldenDoviz,
  type HesapOzeti,
} from '@/govde/satis/odeme'
import { tlBicim, yabanciBicim } from '@/govde/satis/para-gosterimi'
import { odemeKur, OdemeYontemi, tlMi, type OdemeSatiri } from '@/govde/satis/tipler'
import { DOVIZ_KATALOG } from '@/tel/api/doviz'
import { t, type MetinAnahtari } from '@/metin'

// ─────────── form ayarı (mağaza demeti `TahsilatFormu`) ───────────

export interface TahsilatFormAyari {
  readonly nakitHesaplar: readonly string[]
  readonly bankaHesaplar: readonly string[]
  readonly varsayilanNakit: string
  readonly varsayilanBanka: string
}

export const BOS_TAHSILAT_FORM_AYARI: TahsilatFormAyari = { nakitHesaplar: [], bankaHesaplar: [], varsayilanNakit: '', varsayilanBanka: '' }

export function tahsilatFormAyariOku(magazaDemeti: string | null | undefined): TahsilatFormAyari {
  const b = bolum(demetAc(magazaDemeti), 'TahsilatFormu')
  return {
    nakitHesaplar: liste(b, 'NakitHesaplar'),
    bankaHesaplar: liste(b, 'BankaHesaplar'),
    varsayilanNakit: metin(b, 'VarsayilanNakit'),
    varsayilanBanka: metin(b, 'VarsayilanBanka'),
  }
}

/**
 * Kısa liste: seçim boşsa hesapların tamamı; doluysa seçim sırasıyla seçilenler. Seçilenlerin
 * hiçbiri kalmamışsa (hesap silinmiş) yine tamamı — kasiyer hesapsız formla kalmaz.
 */
export function kisaListe<T extends { uid: string }>(hesaplar: readonly T[], secim: readonly string[]): readonly T[] {
  if (secim.length === 0) return hesaplar
  const dar = secim.map((u) => hesaplar.find((h) => h.uid === u)).filter((h): h is T => h !== undefined)
  return dar.length > 0 ? dar : hesaplar
}

// ─────────── ödeme satırı ───────────

/** Tutar başka dövizden çevrildiyse TL değeri; kasiyer tutara dokunmadıkça bu değer kullanılır (kuruş kaymaz). */
export interface Cevrim {
  readonly tl: Para
  readonly tutar: Para
  readonly doviz: string
}

export interface OdemeTaslagi {
  readonly kimlik: string
  readonly yontem: OdemeYontemi
  readonly hesapUid: string | null
  /** Girilen tutar (satırın dövizinde); boş = null. */
  readonly tutar: Para | null
  /** Satırın dövizi ("TL", "USD"). */
  readonly doviz: string
  readonly cevrim: Cevrim | null
}

let sayac = 0
const kimlik = (): string => `o${++sayac}`

export function paraKoduAdi(paraKodu: number): string {
  return DOVIZ_KATALOG.find((d) => d.id === paraKodu)?.code ?? 'TL'
}

/** Satırın dövizdeki tutarının TL değeri. */
export function satirTl(s: OdemeTaslagi, kurlar: KurTanimi): Para {
  const girilen = s.tutar ?? Para.SIFIR
  if (s.cevrim && s.cevrim.tutar.esit(girilen) && s.cevrim.doviz.toUpperCase() === s.doviz.toUpperCase()) return s.cevrim.tl
  if (tlMi(s.doviz)) return girilen
  return tlKarsiligi(girilen, kurlar.satisKuru(s.doviz))
}

/**
 * Satırın alınan ödemesi. Döviz hesabında ödeme o dövizdedir; TL hesabında ödeme TL'dir, tutar
 * dövizde girildiyse TL karşılığı alınır, döviz ve kur açıklamaya yazılır.
 */
export function taslakOdemesi(s: OdemeTaslagi, hesaplar: readonly HesapOzeti[], kurlar: KurTanimi): OdemeSatiri {
  const girilen = s.tutar ?? Para.SIFIR
  const hesap = hesaplar.find((h) => h.uid === s.hesapUid) ?? null
  if (hesap && !hesapTlMi(hesap)) return dovizliTahsilatKur(s.yontem, hesap, girilen, s.doviz, satirTl(s, kurlar), kurlar)
  if (tlMi(s.doviz)) return odemeKur({ yontem: s.yontem, tutar: girilen, hesapUid: hesap?.uid ?? '' })
  const aciklama = t('Tahsilat.DovizAciklama', paraMetni(girilen, 2), s.doviz.toUpperCase(), paraMetni(kurlar.satisKuru(s.doviz), 4))
  return odemeKur({ yontem: s.yontem, tutar: satirTl(s, kurlar), hesapUid: hesap?.uid ?? '', aciklama })
}

/** Formun alınan ödemeleri (sıfır tutarlılar hariç). */
export function taslakOdemeleri(satirlar: readonly OdemeTaslagi[], hesaplar: readonly HesapOzeti[], kurlar: KurTanimi): OdemeSatiri[] {
  return satirlar.map((s) => taslakOdemesi(s, hesaplar, kurlar)).filter((o) => o.tutar.pozitifMi())
}

export interface SatirEkleGirdisi {
  readonly yontem: OdemeYontemi
  /** TL tutar; satır dövizdeyse dövize çevrilip yazılır. */
  readonly tlTutar: Para
  readonly kasalar: readonly HesapOzeti[]
  readonly bankalar: readonly HesapOzeti[]
  readonly ayar: TahsilatFormAyari
  readonly kullaniciVarsayilanKasa: string
  /** Ekranın etkin dövizi; döviz listesi boşsa TL. */
  readonly etkinDoviz: string
  readonly dovizVar: boolean
  readonly kurlar: KurTanimi
}

/**
 * Yeni ödeme satırı. Nakitte mağazanın yıldızladığı kasa, sonra kullanıcının varsayılanı, sonra
 * ilk kasa ön seçilir; kart/havalede banka yalnız yıldızlıysa ön seçilir — yoksa bilerek boş kalır.
 */
export function satirKur(g: SatirEkleGirdisi): OdemeTaslagi {
  const nakit = g.yontem === OdemeYontemi.Nakit
  const hesaplar = nakit ? g.kasalar : g.bankalar
  const hesap = nakit
    ? hesaplar.length > 0
      ? nakitOnSecimi(hesaplar, g.ayar.varsayilanNakit, g.kullaniciVarsayilanKasa)
      : null
    : g.ayar.varsayilanBanka
      ? (hesaplar.find((h) => h.uid === g.ayar.varsayilanBanka) ?? null)
      : null
  const doviz = g.dovizVar && !tlMi(g.etkinDoviz) ? g.etkinDoviz.toUpperCase() : 'TL'
  const dovizli = !tlMi(doviz)
  const tutar = dovizli ? tldenDoviz(g.tlTutar, doviz, g.kurlar) : g.tlTutar
  const taslak: OdemeTaslagi = { kimlik: kimlik(), yontem: g.yontem, hesapUid: hesap?.uid ?? null, tutar, doviz, cevrim: dovizli ? { tl: g.tlTutar, tutar, doviz } : null }
  return hesap ? hesapDegisti(taslak, hesap) : taslak
}

/** Döviz hesabında satırın dövizi hesabın dövizine kilitlenir (G59/10). */
export function hesapDovizKilitli(hesap: HesapOzeti | null | undefined): boolean {
  return !!hesap && !hesapTlMi(hesap)
}

/** Hesap değişti: döviz hesabında satırın dövizi hesabın dövizine çekilir (tutar çevrilir). */
export function hesapDegisti(s: OdemeTaslagi, hesap: HesapOzeti | null, kurlar: KurTanimi = KurTanimi.Bos): OdemeTaslagi {
  const yeni = { ...s, hesapUid: hesap?.uid ?? null }
  if (hesap && !hesapTlMi(hesap)) return dovizDegisti(yeni, paraKoduAdi(hesap.paraKodu), kurlar)
  return yeni
}

/** Satırın dövizi değişti: tutar satırın TL değerinden yeni dövize çevrilir; Ödenen yerinde kalır. */
export function dovizDegisti(s: OdemeTaslagi, yeni: string, kurlar: KurTanimi): OdemeTaslagi {
  const kod = yeni.toUpperCase()
  if (kod === s.doviz.toUpperCase()) return s
  if (s.tutar === null) return { ...s, doviz: kod, cevrim: null }
  const tl = satirTl(s, kurlar)
  const tutar = tlMi(kod) ? tl : tldenDoviz(tl, kod, kurlar)
  return { ...s, doviz: kod, tutar, cevrim: { tl, tutar, doviz: kod } }
}

/** Kasiyer tutarı yazdı: çevrim, yazılan tutar çevrimle aynı değilse düşer (satirTl kendisi karar verir). */
export function tutarDegisti(s: OdemeTaslagi, tutar: Para | null): OdemeTaslagi {
  return { ...s, tutar }
}

/** Döviz hesabının satırındaki küçük birim hanesi (tutar kutusu). */
export function satirHanesi(s: OdemeTaslagi): number {
  return tlMi(s.doviz) ? 2 : kucukBirimHanesi(paraKoduAdtan(s.doviz))
}

// ─────────── özet ve denetim ───────────

export type OzetRengi = 'tehlike' | 'basari'

export interface TahsilatOzeti {
  readonly odenen: Para
  readonly kalan: Para
  readonly paraUstu: Para
  readonly etiket: string
  readonly metin: string
  readonly renk: OzetRengi
}

export interface OzetGirdisi {
  readonly toplam: Para
  readonly odemeler: readonly OdemeSatiri[]
  /** Müşteriye satış kipi (F7): fazla ödeme yoktur, kalan cariye borç kalır. */
  readonly cariliKip: boolean
  /** Sepette müşteri var ya da carili kip; değişimde false. */
  readonly carili: boolean
  readonly etkinDoviz: string
  readonly kurlar: KurTanimi
}

/** Web gibi: para üstü varsa onu, yoksa kalanı (müşterili satışta "Cariye borç") gösterir. */
export function tahsilatOzeti(g: OzetGirdisi): TahsilatOzeti {
  const ustu = paraUstu(g.toplam, g.odemeler)
  const kalan = tahsilatKalan(g.toplam, g.odemeler)
  let etiket: MetinAnahtari
  let deger: string
  if (g.cariliKip && ustu.pozitifMi()) {
    etiket = 'Tahsilat.FazlaOdeme'
    deger = tlBicim(ustu)
  } else if (ustu.pozitifMi()) {
    etiket = 'Tahsilat.ParaUstu'
    deger = tlMi(g.etkinDoviz) ? tlBicim(ustu) : `${yabanciBicim(g.etkinDoviz.toUpperCase(), paraUstuBirimde(g.toplam, g.odemeler, g.etkinDoviz, g.kurlar))} (${tlBicim(ustu)})`
  } else {
    etiket = g.carili ? 'Tahsilat.CariyeBorc' : 'Tahsilat.Kalan'
    deger = tlBicim(kalan)
  }
  const tehlike = (ustu.pozitifMi() && g.cariliKip) || (!ustu.pozitifMi() && kalan.pozitifMi() && !g.carili)
  return { odenen: odenen(g.odemeler), kalan, paraUstu: ustu, etiket: `${t(etiket)}:`, metin: deger, renk: tehlike ? 'tehlike' : 'basari' }
}

export interface DenetimGirdisi extends OzetGirdisi {
  readonly damgali: boolean
  /** Tutarı olan ama hesabı seçilmemiş satır var mı. */
  readonly hesapsizSatir: boolean
}

/** Tamamlama denetimi: geçerse null, değilse kasiyere gösterilecek uyarı. */
export function tamamlamaDenetimi(g: DenetimGirdisi): string | null {
  const kalan = tahsilatKalan(g.toplam, g.odemeler)
  if (!g.damgali && kalan.pozitifMi() && !g.carili) return t('Tahsilat.EksikMusteriSec', paraMetni(kalan, 2))
  const ustu = paraUstu(g.toplam, g.odemeler)
  if (g.cariliKip && ustu.pozitifMi()) return t('Tahsilat.MusteriFazla', paraMetni(ustu, 2))
  const fazla = nakitDisiFazla(g.toplam, g.odemeler)
  if (fazla.pozitifMi()) return t('Tahsilat.KartFazla', paraMetni(fazla, 2))
  if (g.hesapsizSatir) return t('Tahsilat.HesapYok')
  return null
}

/** Ödeme satırının yöntem adı ("Tahsilat.Nakit"). */
export function yontemAnahtari(y: OdemeYontemi): MetinAnahtari {
  switch (y) {
    case OdemeYontemi.Kart:
      return 'Tahsilat.Kart'
    case OdemeYontemi.Havale:
      return 'Tahsilat.Havale'
    case OdemeYontemi.Veresiye:
      return 'Tahsilat.Veresiye'
    case OdemeYontemi.HediyeCeki:
      return 'Tahsilat.HediyeCeki'
    case OdemeYontemi.YemekKarti:
      return 'Tahsilat.YemekKarti'
    default:
      return 'Tahsilat.Nakit'
  }
}

/** Damgalı ödemenin salt okunur metni. */
export function damgaSatiri(o: OdemeSatiri, hesaplar: readonly HesapOzeti[]): string {
  const hesap = hesaplar.find((h) => h.uid === o.hesapUid)
  const tutar =
    o.dovizKodu > 1 && o.dovizTutari ? `${yabanciBicim(paraKoduAdi(o.dovizKodu), o.dovizTutari)} (${tlBicim(o.tutar)})` : tlBicim(o.tutar)
  return `${t(yontemAnahtari(o.yontem))} · ${hesap?.ad ?? o.hesapUid} — ${tutar}`
}
