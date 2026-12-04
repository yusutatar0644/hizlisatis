// Satış gövdesinin veri tipleri — Hızlı Satış Programı'nın sepet kaydı
// (Sepet, SepetSatiri) ile aynı alanlar ve aynı anlam. Kayıtlar değişmezdir:
// her değişiklik yeni nesne üretir; gözlemlenebilir sepet `satis-sepeti.ts`'dedir.
//
// Para alanları `Para`'dır (G5/Y6); KDV oranı 0–99 tam sayıdır (G60).
import { Para } from '@/govde/ortak/para'

export const IndirimTip = { Yok: 0, Yuzde: 1, Tutar: 2, Bedava: 3 } as const
export type IndirimTip = (typeof IndirimTip)[keyof typeof IndirimTip]

/**
 * İndirimin kaynağı: kasiyerin elle girdiği, sunucunun çözdüğü kampanya payı ya
 * da fiyat listesinin önerdiği iskonto. Satır tek indirim kaydı taşır.
 */
export const IndirimKaynak = { Manuel: 0, Kampanya: 1, FiyatListesi: 2 } as const
export type IndirimKaynak = (typeof IndirimKaynak)[keyof typeof IndirimKaynak]

/** Fiyat listesinin satıra önerdiği iskonto (G10): oran (0,100) aralığında, kaynak liste ve satır UID'siyle. */
export interface ListeIskontosu {
  readonly oran: Para
  readonly listeUid: string
  readonly satirUid: string
}

/** Tel alanlarından öneri; alan yok/boş, liste boş ya da oran (0,100) dışıysa null. */
export function listeIskontosuOku(
  var_: boolean,
  oran: string | null | undefined,
  listeUid: string | null | undefined,
  satirUid: string | null | undefined,
): ListeIskontosu | null {
  if (!var_ || !oran?.trim() || !listeUid?.trim()) return null
  let o: Para
  try {
    o = Para.oku(oran.trim())
  } catch {
    return null
  }
  return o.pozitifMi() && o.kucuk(YUZ) ? { oran: o, listeUid, satirUid: satirUid ?? '' } : null
}

export const PosIptalTuru = { Silindi: 'silindi', Azaltildi: 'azaltildi' } as const
export type PosIptalTuru = (typeof PosIptalTuru)[keyof typeof PosIptalTuru]

/**
 * Sepetten silinen ya da azaltılan satırın izi. Anında sunucuya yazılır
 * (`hizlisatis.IptalServisi/SatirOlustur`); satışla giden kopya aynı
 * `clientUid`'yi taşır ve sunucuda tek iz kalır.
 */
export interface PosIptali {
  readonly ad: string
  readonly tur: PosIptalTuru
  readonly miktar: Para
  readonly tutar: Para
  /** ISO-8601 an. */
  readonly an: string
  readonly clientUid: string
}

/** Sepete uygulanmış tek promosyon (G17). */
export interface SepetPromosyonu {
  readonly uid: string
  readonly ad: string
  readonly indirim: Para
}

export interface SepetSatiri {
  readonly kimlik: string
  readonly dagitimSirasi: number
  readonly urunUid: string
  readonly kod: string
  readonly barkod: string
  readonly ad: string
  /** KDV dahil birim fiyat (TL). */
  readonly fiyat: Para
  readonly miktar: Para
  readonly kdvOrani: number
  readonly kdvIstisnaKodu: string
  /** undefined = bilinmiyor, '' = departmansız, dolu = departman UID'si. */
  readonly kdvDepartmani?: string
  readonly birim: string
  readonly indirimTip: IndirimTip
  readonly indirimDeger: Para
  readonly indirimKaynak: IndirimKaynak
  readonly kampanyaUid?: string
  readonly lotNo?: string
  readonly skt?: string
  readonly seriNolar: readonly string[]
  readonly takipYontemi?: number
  readonly personelUid?: string
  readonly personelAd?: string
  /** İade satırının kaynak fatura satırı. */
  readonly kaynakSatirUid?: string
  readonly kaynakCariUid: string
  /** Fiyatın kaynağı: 'liste' | 'temel' | yok (Standart). */
  readonly fiyatKaynagi?: string
  readonly listeIskontoListeUid?: string
  readonly listeIskontoSatirUid?: string
  /** Kasiyer liste önerisini kaldırdı ya da değiştirdi; öneri bu satıra geri gelmez. */
  readonly listeIskontosuReddedildi: boolean
  /** Dövizli muhtelif beyan (G59/10): beyan dövizi, para kodu, döviz fiyatı ve satır kuru. */
  readonly dovizKodu?: string
  readonly dovizParaKodu?: number
  readonly dovizFiyati?: Para
  readonly kur?: Para
}

/** Satır kurucusunun zorunlu alanları; kalanlar varsayılana düşer. */
export type SatirGirdisi = Pick<SepetSatiri, 'ad' | 'fiyat' | 'miktar' | 'kdvOrani'> & Partial<SepetSatiri>

/** Tire'siz 32 haneli yeni kimlik. */
export function yeniKimlik(): string {
  return crypto.randomUUID().replaceAll('-', '')
}

export function satirKur(g: SatirGirdisi): SepetSatiri {
  return {
    kimlik: g.kimlik ?? yeniKimlik(),
    dagitimSirasi: g.dagitimSirasi ?? 0,
    urunUid: g.urunUid ?? '',
    kod: g.kod ?? '',
    barkod: g.barkod ?? '',
    ad: g.ad,
    fiyat: g.fiyat,
    miktar: g.miktar,
    kdvOrani: g.kdvOrani,
    kdvIstisnaKodu: g.kdvIstisnaKodu ?? '',
    kdvDepartmani: g.kdvDepartmani,
    birim: g.birim ?? 'Adet',
    indirimTip: g.indirimTip ?? IndirimTip.Yok,
    indirimDeger: g.indirimDeger ?? Para.SIFIR,
    indirimKaynak: g.indirimKaynak ?? IndirimKaynak.Manuel,
    kampanyaUid: g.kampanyaUid,
    lotNo: g.lotNo,
    skt: g.skt,
    seriNolar: g.seriNolar ?? [],
    takipYontemi: g.takipYontemi,
    personelUid: g.personelUid,
    personelAd: g.personelAd,
    kaynakSatirUid: g.kaynakSatirUid,
    kaynakCariUid: g.kaynakCariUid ?? '',
    fiyatKaynagi: g.fiyatKaynagi,
    listeIskontoListeUid: g.listeIskontoListeUid,
    listeIskontoSatirUid: g.listeIskontoSatirUid,
    listeIskontosuReddedildi: g.listeIskontosuReddedildi ?? false,
    dovizKodu: g.dovizKodu,
    dovizParaKodu: g.dovizParaKodu,
    dovizFiyati: g.dovizFiyati,
    kur: g.kur,
  }
}

export function tlMi(kod: string): boolean {
  const k = kod.toUpperCase()
  return k === 'TL' || k === 'TRY'
}

/** Ürünsüz (muhtelif) satır dövizli beyan taşıyor mu. */
export function dovizliMuhtelif(s: SepetSatiri): boolean {
  return s.urunUid.length === 0 && !!s.dovizKodu && !!s.dovizFiyati?.pozitifMi() && !tlMi(s.dovizKodu)
}

/** Satırın etkin liste iskontosu kaydı (kaynak liste ve yüzde) — yoksa null. */
export function satirListeIskontosu(s: SepetSatiri): ListeIskontosu | null {
  return s.indirimKaynak === IndirimKaynak.FiyatListesi && s.indirimTip === IndirimTip.Yuzde
    ? { oran: s.indirimDeger, listeUid: s.listeIskontoListeUid ?? '', satirUid: s.listeIskontoSatirUid ?? '' }
    : null
}

/** Ödeme yöntemleri (kasanın sözlüğü; sunucu yöntemi `odeme.ts`'de çevrilir). */
export const OdemeYontemi = { Nakit: 0, Kart: 1, Veresiye: 2, HediyeCeki: 3, YemekKarti: 4, Havale: 5 } as const
export type OdemeYontemi = (typeof OdemeYontemi)[keyof typeof OdemeYontemi]

/** Tahsilat satırı. Dövizli ödemede `tutar` TL karşılığıdır, `dovizTutari` ödenen döviz miktarıdır. */
export interface OdemeSatiri {
  readonly yontem: OdemeYontemi
  readonly tutar: Para
  readonly hesapUid: string
  readonly aciklama: string
  /** Para kodu (1 = TL). */
  readonly dovizKodu: number
  readonly dovizTutari: Para
  readonly kur: Para
}

export function odemeKur(
  g: Pick<OdemeSatiri, 'yontem' | 'tutar'> & Partial<OdemeSatiri>,
): OdemeSatiri {
  return {
    yontem: g.yontem,
    tutar: g.tutar,
    hesapUid: g.hesapUid ?? '',
    aciklama: g.aciklama ?? '',
    dovizKodu: g.dovizKodu ?? 1,
    dovizTutari: g.dovizTutari ?? Para.SIFIR,
    kur: g.kur ?? BIR,
  }
}

export function odemeDovizliMi(o: OdemeSatiri): boolean {
  return o.dovizKodu > 1
}

/** Fiş alıcısı — faturalı satışta alıcı künyesi. */
export interface FisAlicisi {
  readonly ad: string
  readonly unvan: string
  readonly vergiNo: string
  readonly vergiDairesi: string
  readonly telefon: string
  readonly eposta: string
  readonly adres: string
}

export function fisAlicisiKur(g: Partial<FisAlicisi> = {}): FisAlicisi {
  return { ad: g.ad ?? '', unvan: g.unvan ?? '', vergiNo: g.vergiNo ?? '', vergiDairesi: g.vergiDairesi ?? '', telefon: g.telefon ?? '', eposta: g.eposta ?? '', adres: g.adres ?? '' }
}

export function fisAlicisiBos(a: FisAlicisi): boolean {
  return [a.ad, a.unvan, a.vergiNo, a.vergiDairesi, a.telefon, a.eposta, a.adres].every((v) => !v.trim())
}

export interface SatisSecenekleri {
  readonly musteriUid: string
  readonly iade: boolean
  readonly musteriAd: string
  readonly posOturumUid: string
  /** ISO-8601 kesim anı; boşsa kayıt anı. */
  readonly kesimAni: string
  readonly kanalUid: string
  readonly alici?: FisAlicisi
  readonly aciklama: string
  readonly personelUid?: string
}

export function seceneklerKur(g: Partial<SatisSecenekleri> = {}): SatisSecenekleri {
  return {
    musteriUid: g.musteriUid ?? '',
    iade: g.iade ?? false,
    musteriAd: g.musteriAd ?? '',
    posOturumUid: g.posOturumUid ?? '',
    kesimAni: g.kesimAni ?? '',
    kanalUid: g.kanalUid ?? '',
    alici: g.alici,
    aciklama: g.aciklama ?? '',
    personelUid: g.personelUid,
  }
}

/** Kaydedilmiş belgenin sunucu sonucu. */
export interface KayitSonucu {
  readonly uid: string
  readonly belgeNo: string
}

/**
 * Tahsilat damgası: tahsilat başladığında sepete yazılır ve sepeti kilitler
 * (G59/6: tahsilattan sonra yeniden fiyatlama yok). Kayıtlı faturanın sonucu
 * da burada tutulur.
 */
export interface TahsilatDamgasi {
  readonly anahtar: string
  readonly odemeler: readonly OdemeSatiri[]
  readonly secenekler: SatisSecenekleri
  readonly fatura?: KayitSonucu
}

export interface Sepet {
  readonly satirlar: readonly SepetSatiri[]
  readonly indirimTip: IndirimTip
  readonly indirimDeger: Para
  readonly iade: boolean
  readonly baslik: string
  readonly posIptalleri: readonly PosIptali[]
  readonly askiUid?: string
  readonly kuponKod: string
  readonly promosyon?: SepetPromosyonu
  readonly fiyatListesiUid?: string
  readonly fiyatListesiAdi?: string
  readonly fiyatRevizyonu: number
  readonly tahsilatAnahtari?: string
  readonly tahsilat?: TahsilatDamgasi
  readonly kurImzasi?: string
}

export function sepetKur(g: Partial<Sepet> = {}): Sepet {
  return {
    satirlar: g.satirlar ?? [],
    indirimTip: g.indirimTip ?? IndirimTip.Yok,
    indirimDeger: g.indirimDeger ?? Para.SIFIR,
    iade: g.iade ?? false,
    baslik: g.baslik ?? 'Sepet',
    posIptalleri: g.posIptalleri ?? [],
    askiUid: g.askiUid,
    kuponKod: g.kuponKod ?? '',
    promosyon: g.promosyon,
    fiyatListesiUid: g.fiyatListesiUid,
    fiyatListesiAdi: g.fiyatListesiAdi,
    fiyatRevizyonu: g.fiyatRevizyonu ?? 0,
    tahsilatAnahtari: g.tahsilatAnahtari,
    tahsilat: g.tahsilat,
    kurImzasi: g.kurImzasi,
  }
}

/** Ürün özeti: sunucunun çözdüğü kasa fiyatıyla satışa giren kart (G2). */
export interface UrunOzeti {
  readonly uid: string
  readonly kod: string
  readonly ad: string
  readonly barkod: string
  /** Sunucunun çözdüğü kasa fiyatı (`pos_price`); '' = çözülemedi. */
  readonly posFiyat: string
  readonly kdvOrani: number
  readonly kdvDepartmanUid: string
  readonly birim: string
  readonly tartili: boolean
  readonly listeIskontosu: ListeIskontosu | null
  /** 0 normal, 1 seri, 2 lot, 3 parti. */
  readonly takipYontemi: number
}

export const KasaFiyatDurumu = { Satilir: 'satilir', Fiyatsiz: 'fiyatsiz', Cozulemedi: 'cozulemedi' } as const
export type KasaFiyatDurumu = (typeof KasaFiyatDurumu)[keyof typeof KasaFiyatDurumu]

export function urunFiyati(u: UrunOzeti): Para | null {
  return u.posFiyat.length > 0 ? Para.oku(u.posFiyat) : null
}

/** Sunucu pozitif fiyat çözdüyse satılır; 0 fiyatsız; fiyat yoksa çözülemedi (kart fiyatına düşülmez). */
export function urunFiyatDurumu(u: UrunOzeti): KasaFiyatDurumu {
  const f = urunFiyati(u)
  if (f === null) return KasaFiyatDurumu.Cozulemedi
  return f.pozitifMi() ? KasaFiyatDurumu.Satilir : KasaFiyatDurumu.Fiyatsiz
}

/** Müşteri özeti (satış ekranının cari bağı). */
export interface MusteriOzeti {
  readonly uid: string
  readonly kod: string
  readonly ad: string
  readonly telefon: string
  readonly eposta: string
  readonly bakiye: string
}

export const YUZ = Para.oku('100')
export const BIR = Para.oku('1')
