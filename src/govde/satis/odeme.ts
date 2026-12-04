// Tahsilat kuralları: nakit, kart, karma, veresiye ve döviz; para üstü ve
// kuruş farkı kapanışı (G59/10). Para üstü kasanın ekran hesabıdır; belgeye
// fişe düşen net ödeme yazılır.
import { Para } from '@/govde/ortak/para'
import { DOVIZ_KATALOG } from '@/tel/api/doviz'
import { etkinKur, kucukBirimHanesi, KurTanimi, tlKarsiligi } from './kur-tanimi'
import { yuvarla } from './sepet-hesap'
import { odemeDovizliMi, odemeKur, OdemeYontemi, tlMi, type OdemeSatiri } from './tipler'

/** Kasa ya da banka hesabı (tahsilat hesap seçimi). */
export interface HesapOzeti {
  readonly uid: string
  readonly kod: string
  readonly ad: string
  /** 1 kasa, 2 banka. */
  readonly tip: number
  readonly aktif: boolean
  /** Para kodu; 0 ya da 1 TL. */
  readonly paraKodu: number
}

export function hesapTlMi(h: HesapOzeti): boolean {
  return h.paraKodu <= 1
}

/** TL yarım kuruşu: TL ödemede kabul edilen tek fark. */
export const TL_YARIM_KURUS = Para.oku('0.005')

/** Para kodunun küçük birimi (USD 0,01; KWD 0,001; JPY 1). */
export function kucukBirim(paraKodu: number): Para {
  return Para.oku('1').bolYuvarla(Para.oku('1' + '0'.repeat(kucukBirimHanesi(paraKodu))), 8)
}

function kodAdi(paraKodu: number): string {
  return DOVIZ_KATALOG.find((d) => d.id === paraKodu)?.code ?? 'TL'
}

/**
 * Döviz hesabına tahsilat satırı: tutar satış kuruyla TL'ye çevrilir, kur
 * açıkça yazılır. Hesap TL ise TL tutarla düz satır.
 * `girilen`/`girilenDoviz` kasiyerin yazdığı tutar ve birimi; birim hesabın
 * dövizi değilse `girilenTl` kurla hesabın dövizine çevrilir.
 */
export function dovizliTahsilatKur(
  yontem: OdemeYontemi,
  hesap: HesapOzeti | null,
  girilen: Para,
  girilenDoviz: string,
  girilenTl: Para,
  kurlar: KurTanimi,
  aciklama = '',
): OdemeSatiri {
  if (hesap === null || hesapTlMi(hesap)) return odemeKur({ yontem, tutar: girilenTl, hesapUid: hesap?.uid ?? '', aciklama })
  const kod = kodAdi(hesap.paraKodu)
  const kur = kurlar.satisKuru(kod)
  const hane = kucukBirimHanesi(hesap.paraKodu)
  const doviz = girilenDoviz.toUpperCase() === kod ? girilen.yuvarla(hane) : girilenTl.bolYuvarla(kur, hane)
  return odemeKur({ yontem, tutar: tlKarsiligi(doviz, kur), hesapUid: hesap.uid, aciklama, dovizKodu: hesap.paraKodu, dovizTutari: doviz, kur })
}

/** TL tutarın döviz karşılığı (küçük birime). */
export function tldenDoviz(tl: Para, kod: string, kurlar: KurTanimi): Para {
  if (tlMi(kod)) return yuvarla(tl)
  return tl.bolYuvarla(kurlar.satisKuru(kod), kucukBirimHanesi(kurlar.kurKodu(kod)))
}

/**
 * Nakit kasasının ön seçimi: mağazanın yıldızlı kasası, kullanıcının
 * varsayılan kasası, ilk kasa.
 */
export function nakitOnSecimi(kasalar: readonly HesapOzeti[], magazaYildizliUid: string, kullaniciVarsayilanUid: string): HesapOzeti | null {
  return (
    kasalar.find((h) => !!magazaYildizliUid && h.uid === magazaYildizliUid) ??
    kasalar.find((h) => !!kullaniciVarsayilanUid && h.uid === kullaniciVarsayilanUid) ??
    kasalar[0] ??
    null
  )
}

export function odenen(odemeler: readonly OdemeSatiri[]): Para {
  return Para.topla(odemeler.map((o) => o.tutar))
}

/** Dövizli ödemenin kuruş payı: dövizin yarım küçük biriminin kurla TL karşılığı. */
export function kurusPayi(o: OdemeSatiri): Para {
  return odemeDovizliMi(o) && o.dovizTutari.pozitifMi() ? kucukBirim(o.dovizKodu).carp(etkinKur(o.kur)).bolYuvarla(2, 12) : Para.SIFIR
}

/** Kapanış toleransı: TL yarım kuruşu + dövizli ödemelerin kuruş payları (G59/10). */
export function kurusToleransi(belgeOdemeleri: readonly OdemeSatiri[]): Para {
  return TL_YARIM_KURUS.topla(Para.topla(belgeOdemeleri.filter((o) => o.tutar.pozitifMi()).map(kurusPayi)))
}

/**
 * Fiş kapandı mı (G59/10): ödeme toplamının TL karşılığı fişten en çok döviz
 * ödemelerinin yarım küçük biriminin kurla karşılığı ile TL yarım kuruşunun
 * toplamı kadar ayrışabilir. Yalnız TL ödemede fark kabul edilmez.
 */
export function tahsilatKapandi(toplam: Para, belgeOdemeleri: readonly OdemeSatiri[]): boolean {
  return toplam.cikar(odenen(belgeOdemeleri.filter((o) => o.tutar.pozitifMi()))).mutlak().kucukEsit(kurusToleransi(belgeOdemeleri))
}

/** Kalan tutar; tolerans içindeyse 0. */
export function tahsilatKalan(toplam: Para, odemeler: readonly OdemeSatiri[]): Para {
  const belge = belgeOdemeleri(toplam, odemeler)
  const kalan = yuvarla(toplam.cikar(odenen(belge.filter((o) => o.tutar.pozitifMi()))))
  return kalan.buyuk(kurusToleransi(belge)) ? kalan : Para.SIFIR
}

const nakitMi = (o: OdemeSatiri): boolean => o.yontem === OdemeYontemi.Nakit && o.tutar.pozitifMi()

/** Para üstü (TL). Belgeye yazılmaz. */
export function paraUstu(toplam: Para, odemeler: readonly OdemeSatiri[]): Para {
  const belge = belgeOdemeleri(toplam, odemeler)
  let ustu = Para.SIFIR
  odemeler.forEach((o, i) => {
    if (nakitMi(o)) ustu = ustu.topla(o.tutar.cikar(belge[i].tutar))
  })
  return yuvarla(ustu)
}

/** Para üstü seçili gösterim biriminde; TL ya da boş birim TL hesabıdır. */
export function paraUstuBirimde(toplam: Para, odemeler: readonly OdemeSatiri[], gosterim: string | null | undefined, kurlar: KurTanimi): Para {
  if (!gosterim?.trim() || tlMi(gosterim.trim())) return paraUstu(toplam, odemeler)
  const belge = belgeOdemeleri(toplam, odemeler)
  const kodu = kurlar.kurKodu(gosterim.trim())
  const kur = kurlar.satisKuru(gosterim.trim())
  let ustu = Para.SIFIR
  odemeler.forEach((o, i) => {
    if (!nakitMi(o)) return
    ustu = ustu.topla(
      odemeDovizliMi(o) && o.dovizKodu === kodu ? o.dovizTutari.cikar(belge[i].dovizTutari) : o.tutar.cikar(belge[i].tutar).bolYuvarla(kur, 12),
    )
  })
  return ustu.yuvarla(kucukBirimHanesi(kodu))
}

/** Nakit dışı ödemeler fişi aşıyorsa fazla (kartla para üstü verilmez). */
export function nakitDisiFazla(toplam: Para, odemeler: readonly OdemeSatiri[]): Para {
  const nakitDisi = odemeler.filter((o) => o.tutar.pozitifMi() && o.yontem !== OdemeYontemi.Nakit)
  const fazla = yuvarla(odenen(nakitDisi).cikar(toplam))
  return fazla.buyuk(kurusToleransi(nakitDisi)) ? fazla : Para.SIFIR
}

/**
 * Belgeye yazılacak ödemeler: nakit dışı ödemeler önce fişe düşer, nakitler
 * satır sırasıyla kalanı karşılar; para üstü düşülür. Dövizli nakitte döviz
 * tutarı yeniden hesaplanır, yerel tutar döviz × kur kalır.
 */
export function belgeOdemeleri(toplam: Para, odemeler: readonly OdemeSatiri[]): OdemeSatiri[] {
  let kalan = toplam.cikar(odenen(odemeler.filter((o) => o.tutar.pozitifMi() && o.yontem !== OdemeYontemi.Nakit)))
  return odemeler.map((o) => {
    if (!nakitMi(o)) return o
    const net = fiseDusen(o, kalan)
    kalan = kalan.cikar(net.tutar)
    return net
  })
}

function fiseDusen(o: OdemeSatiri, kalan: Para): OdemeSatiri {
  if (!odemeDovizliMi(o)) return o.tutar.kucukEsit(kalan) ? o : { ...o, tutar: yuvarla(kalan.enBuyuk(Para.SIFIR)) }
  const pay = kurusPayi(o).topla(TL_YARIM_KURUS)
  if (o.tutar.kucukEsit(kalan.topla(pay))) return o
  if (!kalan.pozitifMi()) return { ...o, tutar: Para.SIFIR, dovizTutari: Para.SIFIR }
  const kur = etkinKur(o.kur)
  let doviz = kalan.bolYuvarla(kur, kucukBirimHanesi(o.dovizKodu))
  if (tlKarsiligi(doviz, kur).buyuk(kalan.topla(pay))) doviz = doviz.cikar(kucukBirim(o.dovizKodu))
  doviz = doviz.enBuyuk(Para.SIFIR).enKucuk(o.dovizTutari)
  return { ...o, tutar: tlKarsiligi(doviz, kur), dovizTutari: doviz }
}

/** Sunucunun ödeme yöntemi: 1 nakit, 2 kart, 3 havale; veresiye ödeme satırı değildir (null). */
export function sunucuYontemi(y: OdemeYontemi): number | null {
  switch (y) {
    case OdemeYontemi.Nakit:
    case OdemeYontemi.HediyeCeki:
      return 1
    case OdemeYontemi.Kart:
    case OdemeYontemi.YemekKarti:
      return 2
    case OdemeYontemi.Havale:
      return 3
    default:
      return null
  }
}

/** Banka hesabına giden yöntem mi. */
export function kartMi(y: OdemeYontemi): boolean {
  return y === OdemeYontemi.Kart || y === OdemeYontemi.YemekKarti || y === OdemeYontemi.Havale
}

/** Tahsilatta görünen hesaplar: aktif; döviz hesapları yalnız döviz modülü açıkken (G69). */
export interface TahsilatHesaplari {
  readonly kasalar: readonly HesapOzeti[]
  readonly bankalar: readonly HesapOzeti[]
  readonly kurlar: KurTanimi
}

export function tahsilatHesaplariKur(hesaplar: readonly HesapOzeti[], dovizModuluAcik: boolean, kurlar: KurTanimi): TahsilatHesaplari {
  const gorunur = hesaplar.filter((h) => h.aktif && (hesapTlMi(h) || dovizModuluAcik))
  return {
    kasalar: gorunur.filter((h) => h.tip === 1),
    bankalar: gorunur.filter((h) => h.tip === 2),
    kurlar: dovizModuluAcik ? kurlar : KurTanimi.Bos,
  }
}
