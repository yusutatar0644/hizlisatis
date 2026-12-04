// SATIŞ EKRANININ DENETÇİSİ — Hızlı Satış `SatisGorunumu.axaml.cs` (+ .FiyatListesi, .Kur, .Seri) davranışının
// React'ten bağımsız yarısı. Sepet kümesi, fiyatlayıcı, tamamlayıcı, okutma önbelleği, kur yenilemesi, kampanya
// ve kurtarma zamanlayıcıları buradadır; kural gövdededir (`@/govde/satis`, Y3), burası akışı sürer ve sonucu
// kasiyere söyler. Ekran `dinle`/`surum` ile yeniden çizilir; kasiyere konuşan yüzeyler (uyarı, soru, bulunamadı
// penceresi, ses) `SatisKapilari` ile verilir — testler sahtesini verir.
//
// Yalnız çevrimiçi (Y1): ürün her okutmada sunucudan çözülür (oturum önbelleği aynı barkodu ikinci kez sormaz),
// satır iptali izi ve askı anında sunucuya yazılır; yazılamazsa satır değişmez. Ağ hatası "sunucuya ulaşılamadı"
// uyarısıdır ve iş durur; sunucu reddi nedeniyle ayrı söylenir (G35).
import { Para } from '@/govde/ortak/para'
import {
  BarkodTipi,
  IndirimKaynak,
  IndirimTip,
  IzlemeYontemi,
  KasaFiyatDurumu,
  KurTanimi,
  KurYenilemesi,
  MusteriEkraniYayini,
  OdemeYontemi,
  OturumUrunOnbellegi,
  SatisTamamlayici,
  SepetFiyatlayici,
  SepetKumesi,
  SonlandirmaAsamasi,
  SonlandirmaTuru,
  SALT_OKUNUR_SATIS_YOK,
  SERI_MIKTAR_KAPALI,
  SERI_TEKRAR_KAPALI,
  VARSAYILAN_BARKOD_AYARLARI,
  FiyatHataTuru,
  acikSepetleriOku,
  acikSepetleriSil,
  acikSepetleriYaz,
  askidanAcilacakYontem,
  askidanTahsilatPlani,
  azaltmaGirdisi,
  barkodCoz,
  fiyatBasarili,
  fiyatListesiBaslangiciCoz,
  hizliMi,
  iptalGerekceIstegi,
  iptalIziniYaz,
  kalemAciklamasi,
  kampanyaAdayi,
  kampanyaImzasi,
  kampanyaIstegi,
  kampanyaPaylari,
  kampanyaPromosyonu,
  kdvIstisnalariniSor,
  kurtarmaKarari,
  okutulanUrunuCoz,
  paraGoster,
  sepettekileriDus,
  seriEksikleri,
  seriSatiriMi,
  seriYontemiMi,
  silmeGirdisi,
  tamEslesenSeri,
  urunFiyatDurumu,
  type BarkodAyarlari,
  type FiyatListesiBaslangici,
  type FiyatListesiSecenekleri,
  type FiyatSorgusu,
  type FiyatUygulamaSonucu,
  type GosterimKuru,
  type HesapOzeti,
  type IptalGerekcesi,
  type IptalIzYazici,
  type IptalSebebi,
  type KampanyaIstegi,
  type KdvIstisnaSecenegi,
  type KurtarmaDeposu,
  type MusteriOzeti,
  type PosIptalGirdisi,
  type SatilabilirSeri,
  type SatisKayitSunucusu,
  type SatisSepeti,
  type SatisTamamlamaSonucu,
  type Sepet,
  type SepetKalemi,
  type SonlandirmaIslemi,
  type SunucuAski,
  type UrunOzeti,
  type UrunSorgulari,
} from '@/govde/satis'
import { BOS_FIYAT_LISTESI_SECENEKLERI } from '@/govde/satis/fiyat-teklifi'
import { VARSAYILAN_FIYAT_LISTESI_BASLANGICI } from '@/govde/satis/fiyat-listesi-baslangici'
import type { Onem } from '@/bilesen'
import { FIRMA_MODULU } from '@/govde/yetki/firma-modulu'
import type { OturumDurumu } from '@/kabuk/oturum/baglam'
import { t, type MetinAnahtari } from '@/metin'
import { AgHatasi } from '@/tel/api/istemci'
import type { PriceResolverBasketPromotionResolveResponse } from '@/tel/rpc/ticari/v1/satispolitikalari/fiyat_cozucu_pb'
import type { SatisDiyalogu } from './diyalog/diyalog-ac'
import { BOS_KURLAR, type SatisKurlari } from './tel/satis-tel'
import { BOS_TAHSILAT_FORM_AYARI, type TahsilatFormAyari } from './tahsilat/tahsilat-formu'

// ─────────── ortam ve kapılar ───────────

/** Sunucu ve yerel depo bağları (`satisOrtamiKur` gerçeğini, testler sahtesini verir). */
export interface SatisOrtami {
  readonly urunSorgulari: UrunSorgulari
  readonly fiyatSorgusu: FiyatSorgusu
  readonly kayitSunucusu: SatisKayitSunucusu
  readonly iptalIzYazici: IptalIzYazici
  readonly kampanyaCoz: (istek: KampanyaIstegi) => Promise<PriceResolverBasketPromotionResolveResponse>
  readonly kdvIstisnaKatalogu: () => Promise<readonly KdvIstisnaSecenegi[]>
  readonly iptalSebepleri: () => Promise<readonly IptalSebebi[]>
  readonly askilar: () => SunucuAski
  readonly musteriKodlaBul: (kod: string) => Promise<MusteriOzeti | null>
  readonly satilabilirSeriler: (suzgec: { urunUid?: string; seriNo?: string }) => Promise<SatilabilirSeri[]>
  readonly depo: KurtarmaDeposu
  readonly saat?: () => Date
}

/** Kasiyere konuşan yüzeyler. */
export interface SatisKapilari {
  uyar(mesaj: string, onem: Onem, eylem?: { metin: string; calistir: () => void }): void
  sor(baslik: string, soru: string): Promise<boolean>
  /** Okutulan ürün bulunamadı: önce ses, sonra iri yazılı pencere. */
  bulunamadi(arama: string): Promise<void>
  /** Satır silme/azaltma gerekçesi; vazgeçte null. */
  gerekce(baslik: MetinAnahtari, aciklama: string, sebepler: readonly IptalSebebi[], sebepZorunlu: boolean, hizli: boolean): Promise<IptalGerekcesi | null>
  /** Seri takipli ürünün satılabilir serisi (liste) ya da elle seri; vazgeçte null. */
  seriSec(urun: UrunOzeti, liste: readonly SatilabilirSeri[]): Promise<string[] | null>
  /** Barkod kutusuna dön. */
  barkodaDon(): void
}

/** Sepete bağlı panel (tahsilat, müşteri seçimi, askıya al, KDV istisna, e-Fatura): yalnız kendi sepetinde görünür. */
export interface PanelKaydi {
  readonly kimlik: number
  readonly Bilesen: SatisDiyalogu<unknown, unknown>
  readonly secenek: unknown
  readonly bitir: (sonuc: unknown) => void
}

/** Tahsilat panelinin sonucu. */
export type TahsilatPanelSonucu =
  | {
      readonly tur: 'tamam'
      readonly sonuc: SatisTamamlamaSonucu
      readonly cariyeBorc: Para | null
      /** Borcun yazıldığı carinin adı; tamamlayıcı sepeti (müşterisiyle) boşalttığı için panel kayıttan önce alır. */
      readonly cariAdi: string
      readonly fisBas: boolean
    }
  | { readonly tur: 'musteriDegisti' }

/** Tahsilat panelinin seçeneği (panel kendi formunu çizer; tamamlamayı tamamlayıcıyla yürütür). */
export interface TahsilatPanelSecenegi {
  readonly denetci: SatisDenetcisi
  readonly islem: SonlandirmaIslemi
  readonly sepet: SatisSepeti
  readonly yontem: OdemeYontemi
  readonly cariliKip: boolean
}

let panelSayaci = 0
const BIR = Para.oku('1')

/** Hata metni: ağ hatası "sunucuya ulaşılamadı", öteki hata kendi nedeniyle (G35, Y1). */
export function hataMetni(e: unknown): string {
  if (e instanceof AgHatasi) return t('Sunucu.Basarisiz', e.message)
  return e instanceof Error && e.message ? e.message : String(e)
}

export function agHatasiMi(e: unknown): boolean {
  return e instanceof AgHatasi
}

/** Fiyat sonucunun kasiyer metni (Hızlı Satış FiyatHatasiniGoster). */
export function fiyatHataMetni(s: FiyatUygulamaSonucu, urunAdi = ''): string {
  const ad = s.satirAdi ?? urunAdi
  switch (s.tur) {
    case FiyatHataTuru.AgHatasi:
      return t('Sunucu.Basarisiz', s.mesaj)
    case FiyatHataTuru.YetkiYok:
      return t('FiyatListesi.YetkiYok')
    case FiyatHataTuru.ListeGecersiz:
      return listeNedeni(s)
    case FiyatHataTuru.SatirCozulemedi:
      return t('FiyatListesi.SatirCozulemedi', ad, satirNedeni(s))
    case FiyatHataTuru.Bayat:
      return t('FiyatListesi.Bayat')
    case FiyatHataTuru.Kilitli:
      return t('FiyatListesi.Kilitli')
    case FiyatHataTuru.IndirimAsimi:
      return t('FiyatListesi.IndirimAsimi', ad)
    case FiyatHataTuru.IadeKapali:
      return t('FiyatListesi.IadeKapali')
    case FiyatHataTuru.SatirEksik:
      return t('FiyatListesi.SatirEksik', ad)
    default:
      return t('FiyatListesi.Sunucu', s.mesaj)
  }
}

function listeNedeni(s: FiyatUygulamaSonucu): string {
  switch (s.neden) {
    case 'LIST_NOT_FOUND':
      return t('FiyatListesi.Neden.LIST_NOT_FOUND')
    case 'LIST_INACTIVE':
      return t('FiyatListesi.Neden.LIST_INACTIVE')
    case 'LIST_OUT_OF_PERIOD':
      return t('FiyatListesi.Neden.LIST_OUT_OF_PERIOD')
    case 'LIST_NOT_OFFERED':
      return t('FiyatListesi.Neden.LIST_NOT_OFFERED')
    default:
      return t('FiyatListesi.Sunucu', s.mesaj)
  }
}

function satirNedeni(s: FiyatUygulamaSonucu): string {
  switch (s.neden) {
    case 'PRICE_UNRESOLVED':
      return t('FiyatListesi.Neden.PRICE_UNRESOLVED')
    case 'FORMULA_ERROR':
      return t('FiyatListesi.Neden.FORMULA_ERROR')
    case 'ZERO_PRICE':
      return t('FiyatListesi.Neden.ZERO_PRICE')
    default:
      return s.mesaj
  }
}

/** Sonlandırma aşamasının sekme işareti. */
export function asamaMetni(a: SonlandirmaAsamasi): string {
  switch (a) {
    case SonlandirmaAsamasi.MusteriSecimi:
      return t('Sonlandirma.Asama.MusteriSecimi')
    case SonlandirmaAsamasi.Askiya:
      return t('Sonlandirma.Asama.Askiya')
    case SonlandirmaAsamasi.Hata:
      return t('Sonlandirma.Asama.Hata')
    default:
      return t('Sonlandirma.Asama.Tahsilatta')
  }
}

// ─────────── denetçi ───────────

export class SatisDenetcisi {
  readonly ortam: SatisOrtami
  kapilar: SatisKapilari
  readonly kume: SepetKumesi
  readonly fiyatlayici: SepetFiyatlayici
  readonly tamamlayici: SatisTamamlayici
  readonly musteriEkrani: MusteriEkraniYayini
  private readonly onbellek = new OturumUrunOnbellegi()
  private readonly kurYenilemesi = new KurYenilemesi()
  private oturumDegeri: OturumDurumu
  private surumDegeri = 0
  private readonly dinleyiciler = new Set<() => void>()
  private readonly sepetAbonelikleri = new Map<SatisSepeti, () => void>()
  private readonly abonelikler: (() => void)[] = []
  private readonly paneller = new Map<SatisSepeti, PanelKaydi[]>()

  /** Etkin sepetin odaktaki satırı (klavye ↑/↓, Delete, Ctrl+M); null = son satır. */
  odakKimlik: string | null = null
  barkodAyarlari: BarkodAyarlari = VARSAYILAN_BARKOD_AYARLARI
  tahsilatFormAyari: TahsilatFormAyari = BOS_TAHSILAT_FORM_AYARI
  hesaplar: readonly HesapOzeti[] = []
  kurlar: SatisKurlari = BOS_KURLAR
  etkinDoviz = 'TL'
  fiyatListeleri: FiyatListesiSecenekleri = BOS_FIYAT_LISTESI_SECENEKLERI
  fiyatListesiBaslangici: FiyatListesiBaslangici = VARSAYILAN_FIYAT_LISTESI_BASLANGICI
  /** Fiyat listesi düğmesine basıldı, teklif bekleniyor (panelde "Hesaplanıyor…"). */
  hesaplananListe: string | null = null
  /** Son başlatılan iş — testler bekler. */
  sonIs: Promise<unknown> = Promise.resolve()

  private kampanyaZamani: ReturnType<typeof setTimeout> | null = null
  private kampanyaImzasiDegeri = ''
  private sonKampanya: Promise<void> | null = null
  private kurtarmaZamani: ReturnType<typeof setTimeout> | null = null
  /** Kurtarma sorusu cevaplanana dek (ya da kayıt korunacaksa) yerel kayıt yazılmaz. */
  private kurtarmaKilidi = true
  private sonKurFiyatlamasi: Promise<void> | null = null
  private kurYenidenSor = false
  private kapandi = false

  constructor(ortam: SatisOrtami, oturum: OturumDurumu, kapilar: SatisKapilari) {
    this.ortam = ortam
    this.oturumDegeri = oturum
    this.kapilar = kapilar
    this.kume = new SepetKumesi({ saat: ortam.saat, indirimYetkisi: () => this.oturumDegeri.yetkili('pos.discount') })
    this.fiyatlayici = new SepetFiyatlayici(ortam.fiyatSorgusu)
    this.tamamlayici = new SatisTamamlayici({ sunucu: ortam.kayitSunucusu, saltOkunur: () => this.oturumDegeri.hak.saltOkunur, saat: ortam.saat, kanalUid: () => '' })
    this.musteriEkrani = new MusteriEkraniYayini(this.kume)
    this.abonelikler.push(
      this.kume.degisti.dinle(() => {
        this.sepetleriBagla()
        this.degisti()
      }),
      this.kume.etkinDegisti.dinle(() => {
        this.odakKimlik = null
        this.klavyeOdagi = false
        this.kampanyaImzasiDegeri = ''
        this.kampanyaSor()
        void this.kurlariDenetle()
        this.degisti()
      }),
      this.kume.islemDegisti.dinle(() => this.degisti()),
      this.kume.kaliciKayitIstendi.dinle(() => this.kurtarmayiZamanla()),
      this.kume.sepetFiyatKilidiAcildi.dinle(() => void this.bekleyenKurlariUygula(true)),
        this.fiyatlayici.mesgulDinle(() => this.degisti()),
    )
    this.sepetleriBagla()
  }

  // ─────────── yayın ───────────

  get surum(): number {
    return this.surumDegeri
  }

  dinle = (d: () => void): (() => void) => {
    this.dinleyiciler.add(d)
    return () => this.dinleyiciler.delete(d)
  }

  degisti(): void {
    this.surumDegeri++
    for (const d of [...this.dinleyiciler]) d()
  }

  get oturum(): OturumDurumu {
    return this.oturumDegeri
  }

  oturumYaz(o: OturumDurumu): void {
    this.oturumDegeri = o
  }

  get sepet(): SatisSepeti {
    return this.kume.etkin
  }

  /** Ekranın kapanışı: zamanlayıcılar durur, abonelikler düşer. */
  kapat(): void {
    this.kapandi = true
    if (this.kampanyaZamani) clearTimeout(this.kampanyaZamani)
    if (this.kurtarmaZamani) clearTimeout(this.kurtarmaZamani)
    for (const a of this.abonelikler) a()
    for (const a of this.sepetAbonelikleri.values()) a()
    this.sepetAbonelikleri.clear()
    this.musteriEkrani.kapat()
    this.dinleyiciler.clear()
  }

  private sepetleriBagla(): void {
    const sepetler = new Set(this.kume.sepetler)
    for (const [s, a] of this.sepetAbonelikleri) {
      if (sepetler.has(s)) continue
      a()
      this.sepetAbonelikleri.delete(s)
    }
    for (const s of sepetler) {
      if (this.sepetAbonelikleri.has(s)) continue
      const a1 = s.degisti.dinle(() => {
        if (s === this.kume.etkin) this.kampanyaSor()
        this.kurtarmayiZamanla()
        this.degisti()
      })
      const a2 = s.kaliciKayitIstendi.dinle(() => this.kurtarmayiZamanla())
      const a3 = s.temizlendi.dinle((uid, ad) => this.temizlenenSepeteBaslangic(s, uid, ad))
      this.sepetAbonelikleri.set(s, () => {
        a1()
        a2()
        a3()
      })
    }
  }

  // ─────────── uyarı ve kilitler ───────────

  uyar(mesaj: string, onem: Onem = 'uyari', eylem?: { metin: string; calistir: () => void }): void {
    this.kapilar.uyar(mesaj, onem, eylem)
  }

  /** Admin satış yapamaz (Hızlı Satış SatisKilitli). */
  get satisKilitli(): boolean {
    return this.oturumDegeri.kullanici.rolTipi === 1
  }

  kilitliyseUyar(mesaj?: string): boolean {
    if (!this.satisKilitli) return false
    this.uyar(mesaj ?? t('Satis.Kilitli'))
    return true
  }

  /** Sonlandırması süren ya da tahsilatı damgalanmış sepet değişmez. */
  sepetKilidindeyseUyar(sepet: SatisSepeti = this.sepet): boolean {
    if (this.kume.korunuyor(sepet) || sepet.tahsilatKilitli) {
      this.uyar(t('Sonlandirma.SepetKilitli'))
      return true
    }
    return false
  }

  bosUyar(): boolean {
    if (!this.sepet.bos) return false
    this.uyar(t('Satis.SepetBosUyari'))
    return true
  }

  islemYetkisiVar(kod: string): boolean {
    if (this.oturumDegeri.yetkili(kod)) return true
    const anahtar: MetinAnahtari = kod === 'pos.discount' ? 'Yetki.IndirimYok' : kod === 'pos.return' ? 'Yetki.IadeYok' : kod === 'pos.park' ? 'Yetki.AskiYok' : 'Yetki.IslemYok'
    this.uyar(t(anahtar))
    return false
  }

  fiyatHatasiniGoster(s: FiyatUygulamaSonucu, urunAdi = ''): void {
    this.uyar(fiyatHataMetni(s, urunAdi), s.tur === FiyatHataTuru.Bayat ? 'bilgi' : 'uyari')
  }

  private saat(): Date {
    return this.ortam.saat?.() ?? new Date()
  }

  // ─────────── para ───────────

  get gosterimKurlari(): readonly GosterimKuru[] {
    return this.kurlar.gosterim
  }

  /** TL tutarı etkin dövizde biçimler. */
  para = (tl: Para): string => paraGoster(tl, this.etkinDoviz, this.kurlar.gosterim)

  dovizSec(kod: string): void {
    this.etkinDoviz = kod.toUpperCase()
    this.degisti()
    this.kapilar.barkodaDon()
  }

  // ─────────── paneller ───────────

  /** Sepetin üstteki paneli (yalnız etkin sepetinki çizilir). */
  panel(sepet: SatisSepeti = this.sepet): PanelKaydi | null {
    return this.paneller.get(sepet)?.at(-1) ?? null
  }

  panelAcikMi(sepet: SatisSepeti = this.sepet): boolean {
    return (this.paneller.get(sepet)?.length ?? 0) > 0
  }

  /** Sepete bağlı paneli açar; kapanınca sonucu (vazgeçte null) verir. Sepet değişince panel gizlenir, kapanmaz. */
  panelAc<S, R>(sepet: SatisSepeti, Bilesen: SatisDiyalogu<S, R>, secenek: S): Promise<R | null> {
    return new Promise<R | null>((coz) => {
      const kimlik = ++panelSayaci
      let bitti = false
      const kayit: PanelKaydi = {
        kimlik,
        Bilesen: Bilesen as SatisDiyalogu<unknown, unknown>,
        secenek,
        bitir: (sonuc) => {
          if (bitti) return
          bitti = true
          const liste = (this.paneller.get(sepet) ?? []).filter((p) => p.kimlik !== kimlik)
          if (liste.length > 0) this.paneller.set(sepet, liste)
          else this.paneller.delete(sepet)
          this.degisti()
          coz((sonuc ?? null) as R | null)
        },
      }
      this.paneller.set(sepet, [...(this.paneller.get(sepet) ?? []), kayit])
      this.degisti()
    })
  }

  // ─────────── sonlandırma kapısı ───────────

  private islemBaslat(sepet: SatisSepeti, tur: SonlandirmaTuru, asama: SonlandirmaAsamasi): SonlandirmaIslemi | null {
    const engel = this.kume.engel()
    if (engel) {
      const hedef = engel.sepet
      this.uyar(t('Sonlandirma.Suruyor', hedef.baslik), 'uyari', { metin: t('Sonlandirma.SepeteGit', hedef.baslik), calistir: () => this.sepeteGit(hedef) })
      return null
    }
    return this.kume.baslat(sepet, tur, asama)
  }

  sepeteGit(sepet: SatisSepeti): void {
    const sira = this.kume.sepetler.indexOf(sepet)
    if (sira >= 0) this.kume.sec(sira)
  }

  // ─────────── okutma ───────────

  /** Barkod kutusuna yazılan/okutulan metni işler (ekspres karakterler dahil). */
  barkodIsle(ham: string): Promise<void> {
    const is = this.barkodIsleAsync(ham)
    this.sonIs = is
    return is
  }

  private async barkodIsleAsync(ham: string): Promise<void> {
    if (!ham.trim()) return
    if (this.kilitliyseUyar() || this.sepetKilidindeyseUyar()) return
    const s = barkodCoz(ham, this.barkodAyarlari, this.saat())
    switch (s.tip) {
      case BarkodTipi.YokSay:
        return
      case BarkodTipi.Musteri:
        return this.musteriCagir(s.arama)
      case BarkodTipi.AskidanCagir:
        return this.askidanCagir(s.no)
      case BarkodTipi.AskiyaEkle:
        return this.askiyaEkle(s.no)
      case BarkodTipi.FisCagir:
        return this.fisBul(s.no)
    }
    const r = await okutulanUrunuCoz(s, this.ortam.urunSorgulari, this.onbellek, this.barkodAyarlari.kodArama)
    if (r.tur === 'hata') {
      this.uyar(hataMetni(r.hata), agHatasiMi(r.hata) ? 'hata' : 'uyari')
      return
    }
    if (r.tur === 'bulunamadi') {
      if (r.seriDenenebilir && (await this.okutulanSeriyiEkle(r.arama, null))) return
      await this.bulunamadiBildir(r.arama)
      return
    }
    if (seriYontemiMi(r.urun.takipYontemi) && r.seri) {
      await this.okutulanSeriyiEkle(r.seri, r.urun)
      return
    }
    await this.urunEkle(r.urun, r.miktar, r.lot ?? undefined, r.skt ?? undefined)
  }

  private async bulunamadiBildir(arama: string): Promise<void> {
    await this.kapilar.bulunamadi(arama)
    this.kapilar.barkodaDon()
  }

  /**
   * BÜTÜN ÜRÜN GİRİŞ YOLLARININ KAPISI (barkod, birim barkodu, terazi, ekspres çarpan, hızlı tuş, arama).
   * Standart ve müşterisiz sepette sunucunun çözdüğü kasa fiyatıyla eklenir; liste ya da müşteri bağlamında
   * fiyat sunucudan sorulur, alınamazsa ürün eklenmez. Fiyatsız ya da çözülemeyen ürün sepete girmez.
   */
  urunEkle(u: UrunOzeti, miktar: Para = BIR, lot?: string, skt?: string, seri?: string): Promise<void> {
    const is = this.urunEkleAsync(u, miktar, lot, skt, seri)
    this.sonIs = is
    return is
  }

  private async urunEkleAsync(u: UrunOzeti, miktar: Para, lot?: string, skt?: string, seri?: string): Promise<void> {
    if (this.kilitliyseUyar() || this.sepetKilidindeyseUyar()) return
    if (u.takipYontemi !== IzlemeYontemi.Lot) {
      lot = undefined
      skt = undefined
    }
    if (seri === undefined && seriYontemiMi(u.takipYontemi)) {
      await this.seriSecVeEkle(u)
      return
    }
    if (seri !== undefined) {
      seri = seri.trim()
      miktar = BIR
      if (this.sepet.seriler().has(seri)) {
        this.uyar(t('Seri.Sepette', seri))
        return
      }
    }
    const sepet = this.sepet
    if (sepet.anlikFiyatYeterli) {
      const durum = urunFiyatDurumu(u)
      if (durum === KasaFiyatDurumu.Cozulemedi) {
        this.uyar(t('Satis.FiyatCozulemedi', u.ad))
        return
      }
      if (durum === KasaFiyatDurumu.Fiyatsiz) {
        this.uyar(t('Satis.Fiyatsiz', u.ad))
        return
      }
    }
    const { kalem, sonuc } = await this.fiyatlayici.ekle(sepet, u, miktar, lot, skt, seri)
    if (!kalem) {
      this.fiyatHatasiniGoster(sonuc, u.ad)
      return
    }
    if (sepet === this.sepet) this.odagaGetir(kalem)
  }

  odagaGetir(k: SepetKalemi, klavye = false): void {
    this.odakKimlik = k.kimlik
    this.klavyeOdagi = klavye
    this.degisti()
  }

  /** Satır odağı klavyeyle (↑/↓) ya da satıra dokunarak seçildi mi; yalnız o zaman kenar çizilir. */
  klavyeOdagi = false

  /** Odaktaki satır: seçili yoksa son satır. */
  get odakKalem(): SepetKalemi | null {
    const k = this.odakKimlik ? this.sepet.bul(this.odakKimlik) : undefined
    return k ?? this.sepet.kalemler.at(-1) ?? null
  }

  /** ↑/↓ satır odağı. */
  odakKaydir(yon: -1 | 1): void {
    const liste = this.sepet.kalemler
    if (liste.length === 0) return
    const simdiki = this.odakKalem ? liste.indexOf(this.odakKalem) : liste.length - 1
    const adim = this.klavyeOdagi ? yon : 0
    const yeni = Math.min(Math.max(simdiki + adim, 0), liste.length - 1)
    this.odakKimlik = liste[yeni].kimlik
    this.klavyeOdagi = true
    this.degisti()
  }

  // ─────────── seri ───────────

  /** Seri takipli ürün: satılabilir seriler listesinden seçilir (her seri 1 adetli satır). */
  private async seriSecVeEkle(u: UrunOzeti): Promise<void> {
    let liste: SatilabilirSeri[]
    try {
      liste = await this.ortam.satilabilirSeriler({ urunUid: u.uid })
    } catch (e) {
      this.uyar(agHatasiMi(e) ? t('Seri.CevrimiciKip', u.ad) : hataMetni(e), agHatasiMi(e) ? 'hata' : 'uyari')
      return
    }
    if (liste.length === 0) {
      this.uyar(t('Seri.SatilabilirYok', u.ad))
      return
    }
    const kalan = sepettekileriDus(liste, this.sepet.goruntu().satirlar)
    if (kalan.length === 0) {
      this.uyar(t('Seri.HepsiSepette', u.ad))
      return
    }
    const secilen = await this.kapilar.seriSec(u, kalan)
    if (!secilen) return
    for (const seri of secilen) await this.urunEkleAsync(u, BIR, undefined, undefined, seri)
  }

  /**
   * Okutulan değer tam seri no: satılabilirse ürünüyle tek satır eklenir. `urun` biliniyorsa (karekod) seri o ürünün
   * olmalıdır. true = seri bulundu (eklendi ya da nedeni söylendi).
   */
  private async okutulanSeriyiEkle(seriNo: string, urun: UrunOzeti | null): Promise<boolean> {
    let liste: SatilabilirSeri[]
    try {
      liste = await this.ortam.satilabilirSeriler({ seriNo })
    } catch (e) {
      if (urun) this.uyar(hataMetni(e), agHatasiMi(e) ? 'hata' : 'uyari')
      return urun !== null
    }
    const bulunan = tamEslesenSeri(urun ? liste.filter((s) => s.urunUid === urun.uid) : liste, seriNo)
    if (!bulunan) {
      if (urun) this.uyar(t('Seri.SatilabilirDegil', seriNo, urun.ad))
      return urun !== null
    }
    let hedef = urun
    if (!hedef) {
      try {
        hedef = await this.ortam.urunSorgulari.kodla(bulunan.urunKodu)
      } catch (e) {
        this.uyar(hataMetni(e), agHatasiMi(e) ? 'hata' : 'uyari')
        return true
      }
    }
    if (!hedef) {
      this.uyar(t('Seri.UrunYok', bulunan.seriNo))
      return true
    }
    await this.urunEkleAsync(hedef, BIR, undefined, undefined, bulunan.seriNo)
    return true
  }

  // ─────────── müşteri ───────────

  /** Ekspres müşteri barkodu (+KOD): sunucuda tam kodla aranır; sepet müşteri bağlamıyla yeniden fiyatlanır. */
  private async musteriCagir(kod: string): Promise<void> {
    let m: MusteriOzeti | null
    try {
      m = await this.ortam.musteriKodlaBul(kod)
    } catch (e) {
      this.uyar(hataMetni(e), agHatasiMi(e) ? 'hata' : 'uyari')
      return
    }
    if (!m) {
      this.uyar(t('Satis.MusteriYok', kod))
      return
    }
    const sepet = this.sepet
    const onceki = sepet.musteri
    sepet.musteri = m
    this.uyar(t('Satis.MusteriSecildi', m.ad), 'bilgi')
    if (!(await this.musteriIcinFiyatla(sepet))) sepet.musteri = onceki
  }

  /** Müşteri değişti: sepet müşteri bağlamıyla yeniden fiyatlanır. false = reddedildi, sepet aynen kaldı. */
  async musteriIcinFiyatla(sepet: SatisSepeti): Promise<boolean> {
    if (sepet.bos || sepet.iade) return true
    this.hesaplananListe = sepet.fiyatListesiUid ?? ''
    this.degisti()
    const sonuc = await this.fiyatlayici.yenidenFiyatla(sepet, sepet.fiyatListesiUid, sepet.fiyatListesiAdi)
    this.hesaplananListe = null
    this.degisti()
    if (fiyatBasarili(sonuc)) return true
    this.fiyatHatasiniGoster(sonuc)
    return false
  }

  // ─────────── satır işlemleri ───────────

  /** Miktar (Ctrl+M, satır eylemi): yeni miktarın kademe fiyatı önce sunucudan alınır; azaltma gerekçe kapısından geçer. */
  async miktar(kalem: SepetKalemi | null, sor: (ad: string, mevcut: Para) => Promise<Para | null>): Promise<void> {
    if (this.kilitliyseUyar() || this.sepetKilidindeyseUyar()) return
    const k = kalem ?? this.odakKalem
    if (!k) return
    if (seriSatiriMi(k.satir())) {
      this.uyar(SERI_MIKTAR_KAPALI)
      return
    }
    const sepet = this.sepet
    const yeni = await sor(k.ad, k.miktar)
    if (!yeni || sepet.bul(k.kimlik) === undefined) return
    const r = await this.fiyatlayici.miktarFiyati(sepet, k.kimlik, yeni)
    if (!fiyatBasarili(r.sonuc)) {
      this.fiyatHatasiniGoster(r.sonuc, k.ad)
      return
    }
    if (yeni.kucuk(k.miktar)) await this.miktarAzalt(sepet, k, yeni, r.fiyat, r.revizyon)
    else if (r.fiyat === null) sepet.miktarYaz(k.kimlik, yeni)
    else if (!sepet.fiyatliMiktarYaz(k.kimlik, yeni, r.fiyat, r.revizyon)) this.uyar(t('FiyatListesi.Bayat'), 'bilgi')
    this.kapilar.barkodaDon()
  }

  private silmeKapaliysaUyar(): boolean {
    if (this.oturumDegeri.yetkili('pos.delete')) return false
    this.uyar(t('Gerekce.YetkiYok'))
    return true
  }

  private async iptalSebepleri(): Promise<readonly IptalSebebi[]> {
    try {
      return await this.ortam.iptalSebepleri()
    } catch {
      return []
    }
  }

  private async gerekceSor(baslik: MetinAnahtari, aciklama: string, hizli: boolean): Promise<IptalGerekcesi | null> {
    const zorunlu = this.oturumDegeri.gerekceGerekli('pos.delete')
    const sebepler = await this.iptalSebepleri()
    const istek = iptalGerekceIstegi(aciklama, sebepler, zorunlu, hizli)
    return this.kapilar.gerekce(baslik, istek.aciklama, istek.sebepler, istek.sebepZorunlu, istek.hizli)
  }

  /** İz anında sunucuya yazılır (Y1); yazılamazsa false — çağıran satıra dokunmaz. */
  private async izYaz(girdiler: readonly PosIptalGirdisi[]): Promise<boolean> {
    const r = await iptalIziniYaz(this.ortam.iptalIzYazici, girdiler)
    if (!r.tamam) {
      this.uyar(hataMetni(r.hata), 'hata')
      return false
    }
    if (r.sonuc.bildirildi) this.uyar(t('Gerekce.Bildirildi'), 'bilgi')
    return true
  }

  /** Satırı siler (Delete, kaydırma eylemi): yetki → gerekçe → sunucuya iz → satır. */
  satirSil(kalem: SepetKalemi | null = null): Promise<void> {
    const is = this.satirSilAsync(kalem)
    this.sonIs = is
    return is
  }

  private async satirSilAsync(kalem: SepetKalemi | null): Promise<void> {
    if (this.kilitliyseUyar() || this.sepetKilidindeyseUyar()) return
    const k = kalem ?? this.odakKalem
    if (!k) return
    if (this.silmeKapaliysaUyar()) return
    const sepet = this.sepet
    const g = await this.gerekceSor('Gerekce.SatirSil', kalemAciklamasi(k.ad, k.miktar), hizliMi(k.sonEklemeAni, this.saat()))
    if (!g || sepet.bul(k.kimlik) === undefined) return
    const girdi = silmeGirdisi(k.satir(), g, this.saat())
    if (!(await this.izYaz([girdi])) || sepet.bul(k.kimlik) === undefined) return
    sepet.kalemSil(k.kimlik, girdi.clientUid)
    this.kapilar.barkodaDon()
  }

  private async miktarAzalt(sepet: SatisSepeti, k: SepetKalemi, yeni: Para, fiyat: Parameters<SatisSepeti['fiyatliMiktarYaz']>[2] | null, revizyon: number): Promise<void> {
    if (this.silmeKapaliysaUyar()) return
    const g = await this.gerekceSor('Gerekce.MiktarAzalt', kalemAciklamasi(k.ad, k.miktar.cikar(yeni)), hizliMi(k.sonEklemeAni, this.saat()))
    if (!g || sepet.bul(k.kimlik) === undefined || !yeni.kucuk(k.miktar)) return
    const girdi = azaltmaGirdisi(k.satir(), yeni, g, this.saat())
    if (!(await this.izYaz([girdi])) || sepet.bul(k.kimlik) === undefined) return
    if (fiyat === null || !sepet.fiyatliMiktarYaz(k.kimlik, yeni, fiyat, revizyon, girdi.clientUid)) sepet.miktarYaz(k.kimlik, yeni, girdi.clientUid)
  }

  /** Sepeti boşaltan her yol (temizle, sekme kapatma): tek gerekçe, her satır bir iz. */
  private async sepetleriBosalt(sepetler: readonly SatisSepeti[], baslik: MetinAnahtari): Promise<boolean> {
    const kalemler = sepetler.flatMap((s) => s.kalemler.map((k) => ({ sepet: s, kalem: k })))
    if (kalemler.length === 0) return true
    if (this.kilitliyseUyar() || this.silmeKapaliysaUyar()) return false
    if (sepetler.some((s) => this.kume.korunuyor(s))) {
      this.uyar(t('Sonlandirma.Kapatilamaz'))
      return false
    }
    if (sepetler.some((s) => s.tahsilatKilitli)) {
      this.uyar(t('Sonlandirma.SepetKilitli'))
      return false
    }
    const g = await this.gerekceSor(baslik, t('Gerekce.SatirSayisi', kalemler.length), false)
    if (!g) return false
    const an = this.saat()
    const girdiler = kalemler.map((x) => silmeGirdisi(x.kalem.satir(), g, an))
    if (!(await this.izYaz(girdiler))) return false
    kalemler.forEach((x, i) => x.sepet.kalemSil(x.kalem.kimlik, girdiler[i].clientUid))
    return true
  }

  /** Sepeti temizle (Ctrl+Delete): gerekçe penceresi onayın kendisidir. */
  async temizle(): Promise<void> {
    if (this.sepet.bos) return
    const sepet = this.sepet
    if (!(await this.sepetleriBosalt([sepet], 'Gerekce.SepetTemizle'))) return
    this.askiKilidiniBirak(sepet)
    sepet.temizle()
    sepet.musteri = null
    this.kapilar.barkodaDon()
  }

  /** Son ürünü bir adet daha (F4). */
  sonUrunTekrar(): void {
    if (this.kilitliyseUyar() || this.sepetKilidindeyseUyar()) return
    const sepet = this.sepet
    const son = sepet.kalemler.at(-1)
    if (!son) {
      this.uyar(t('Satis.TekrarYok'))
      return
    }
    if (seriSatiriMi(son.satir())) {
      this.uyar(SERI_TEKRAR_KAPALI)
      return
    }
    if (!sepet.anlikFiyatYeterli) {
      const is = (async () => {
        const r = await this.fiyatlayici.miktarFiyati(sepet, son.kimlik, son.miktar.topla(BIR))
        if (!fiyatBasarili(r.sonuc)) {
          this.fiyatHatasiniGoster(r.sonuc, son.ad)
          return
        }
        if (r.fiyat === null) sepet.sonKalemiTekrarla()
        else if (!sepet.fiyatliMiktarYaz(son.kimlik, son.miktar.topla(BIR), r.fiyat, r.revizyon)) this.uyar(t('FiyatListesi.Bayat'), 'bilgi')
        this.uyar(t('Satis.TekrarEklendi', son.ad), 'bilgi')
        this.odagaGetir(son)
      })()
      this.sonIs = is
      return
    }
    const k = sepet.sonKalemiTekrarla()
    if (k) {
      this.uyar(t('Satis.TekrarEklendi', k.ad), 'bilgi')
      this.odagaGetir(k)
    }
  }

  /** İndirim: satır (kaydırma eylemi) ya da fiş (İndirim hapı, F3). Liste iskontosunu silmek yetki istemez. */
  async indirim(
    satir: SepetKalemi | null,
    sor: (altYazi: string, tip: IndirimTip, deger: Para) => Promise<{ tip: IndirimTip; deger: Para } | null>,
  ): Promise<void> {
    const listeKaydi = satir?.indirimKaynak === IndirimKaynak.FiyatListesi
    if (!listeKaydi && !this.islemYetkisiVar('pos.discount')) return
    if (this.sepetKilidindeyseUyar()) return
    if (satir === null && this.bosUyar()) return
    const sepet = this.sepet
    const d = satir === null ? await sor(t('Indirim.FisAlt'), sepet.indirimTip, sepet.indirimDeger) : await sor(t('Indirim.SatirAlt', satir.ad), satir.indirimTip, satir.indirimDeger)
    if (!d) return
    if (listeKaydi && satir && d.tip !== IndirimTip.Yok && !(d.tip === IndirimTip.Yuzde && d.deger.esit(satir.indirimDeger)) && !this.islemYetkisiVar('pos.discount')) return
    try {
      if (satir === null) sepet.fisIndirimi(d.tip, d.deger)
      else sepet.kalemIndirimi(satir.kimlik, d.tip, d.deger)
    } catch (e) {
      this.uyar(hataMetni(e))
    }
    this.kapilar.barkodaDon()
  }

  /** Kupon kodu (F10): kampanya sunucuda yeniden çözülür. */
  kuponYaz(kod: string): void {
    this.sepet.kuponKod = kod
    this.kapilar.barkodaDon()
  }

  // ─────────── kampanya ───────────

  private get promosyonAcik(): boolean {
    return this.oturumDegeri.modulAcik(FIRMA_MODULU.Promosyon)
  }

  /** Kampanyayı etkileyen bir şey değiştiyse çözüm 250 ms sonra sunucuya sorulur. */
  kampanyaSor(): void {
    if (this.kapandi) return
    const sepet = this.sepet
    const imza = kampanyaImzasi(sepet.goruntu(), sepet.musteri?.uid ?? '')
    if (imza === this.kampanyaImzasiDegeri) return
    this.kampanyaImzasiDegeri = imza
    if (this.kampanyaZamani) clearTimeout(this.kampanyaZamani)
    this.kampanyaZamani = setTimeout(() => {
      this.kampanyaZamani = null
      this.sonKampanya = this.kampanyaCoz(sepet)
    }, 250)
  }

  /** Kampanyayı sunucudan çözer ve payları satırlara yazar; çözülemezse paylar temizlenir. */
  async kampanyaCoz(sepet: SatisSepeti): Promise<void> {
    const goruntu = sepet.goruntu()
    const cariUid = sepet.musteri?.uid ?? ''
    const temizle = () => {
      if (goruntu.promosyon !== undefined || goruntu.satirlar.some((s) => s.indirimKaynak === IndirimKaynak.Kampanya)) sepet.kampanyaUygula(new Map(), null)
    }
    if (goruntu.iade || goruntu.satirlar.length === 0 || !goruntu.satirlar.some(kampanyaAdayi) || !this.promosyonAcik) {
      temizle()
      return
    }
    const imza = kampanyaImzasi(goruntu, cariUid)
    try {
      const y = await this.ortam.kampanyaCoz(kampanyaIstegi(goruntu, '', cariUid))
      if (sepet.icerikKilitli || kampanyaImzasi(sepet.goruntu(), sepet.musteri?.uid ?? '') !== imza) return
      sepet.kampanyaUygula(kampanyaPaylari(y), kampanyaPromosyonu(y))
      if (y.couponEntered && !y.couponValid) this.uyar(t('Kupon.Gecersiz'))
    } catch {
      temizle()
      this.uyar(t('Kupon.Cozulemedi'))
    }
  }

  /** Tahsilattan önce bekleyen kampanya çözümü biter; tahsilat sepetin son hâliyle açılır. */
  private async kampanyayiBitir(sepet: SatisSepeti): Promise<void> {
    if (sepet === this.sepet) {
      if (this.kampanyaZamani) {
        clearTimeout(this.kampanyaZamani)
        this.kampanyaZamani = null
        this.sonKampanya = this.kampanyaCoz(sepet)
      }
      if (this.sonKampanya) await this.sonKampanya
    } else {
      await this.kampanyaCoz(sepet)
    }
  }

  // ─────────── fiyat listesi ───────────

  /** Panel düğmesi: dolu sepette teklif alınır, onaylanırsa bütün sepet tek işlemde yeni fiyata geçer. */
  fiyatListesiSec(listeUid: string, listeAdi: string, onay: (eski: string, yeni: string, listeden: number, temelden: number) => Promise<boolean>): Promise<void> {
    const is = (async () => {
      if (this.kilitliyseUyar() || this.sepetKilidindeyseUyar()) return
      const sepet = this.sepet
      if (this.fiyatlayici.mesgulSepet !== null) {
        this.uyar(t('FiyatListesi.Mesgul'))
        return
      }
      this.hesaplananListe = listeUid
      this.degisti()
      const uid = listeUid.length === 0 ? null : listeUid
      const ad = uid === null ? null : listeAdi
      const eski = sepet.toplam
      const sonuc = await this.fiyatlayici.yenidenFiyatla(sepet, uid, ad, async (teklif) => {
        const yeni = sepet.teklifToplami(teklif)
        return onay(this.para(eski), yeni ? this.para(yeni) : '—', teklif.listedenSayisi, teklif.temeldenSayisi)
      })
      this.hesaplananListe = null
      this.degisti()
      if (fiyatBasarili(sonuc)) {
        if (sonuc.kapsamDisi > 0 && sonuc.uygulanan > 0) this.uyar(t('FiyatListesi.KapsamDisiKaldi', sonuc.kapsamDisi), 'bilgi')
      } else if (sonuc.tur !== FiyatHataTuru.Vazgecildi) {
        this.fiyatHatasiniGoster(sonuc)
      }
      this.kampanyaSor()
      this.kapilar.barkodaDon()
    })()
    this.sonIs = is
    return is
  }

  /** Satış bitti ya da sepet temizlendi: kasa ayarına göre başlangıç listesi yazılır. */
  private temizlenenSepeteBaslangic(sepet: SatisSepeti, oncekiUid: string | undefined, oncekiAd: string | undefined): void {
    const b = fiyatListesiBaslangiciCoz(this.fiyatListesiBaslangici, oncekiUid, oncekiAd, this.fiyatListeleri)
    sepet.fiyatSeciminiYaz(b.uid, b.ad)
    if (b.uygulanamayanAd) this.uyar(t('FiyatListesi.BaslangicUygulanamadi', b.uygulanamayanAd))
  }

  // ─────────── kur ───────────

  /** Döviz Kurları tanımı (yeniden) okundu: imza değiştiyse dolu sepetler yeni kurla yeniden fiyatlanır (G59/10). */
  kurlariYaz(k: SatisKurlari): void {
    const eski = this.kurlar.tanim.satisImzasi()
    this.kurlar = k
    if (!this.kurlar.kodlar.includes(this.etkinDoviz) && this.etkinDoviz !== 'TL') this.etkinDoviz = 'TL'
    this.degisti()
    if (eski === k.tanim.satisImzasi() && !this.kurYenilemesi.bekliyor) {
      void this.kurlariDenetle()
      return
    }
    this.kurYenilemesi.isaretle(this.kume.sepetler, k.tanim.satisImzasi())
    void this.bekleyenKurlariUygula(true)
  }

  /** Sepetlerin kur damgasını güncel imzayla karşılaştırır (askı/kurtarma yüklemesi, sepet değişimi). */
  kurlariDenetle(bildir = false): Promise<void> {
    this.kurYenilemesi.isaretle(this.kume.sepetler, this.kurlar.tanim.satisImzasi(), true)
    return this.bekleyenKurlariUygula(bildir)
  }

  private bekleyenKurlariUygula(bildir: boolean): Promise<void> {
    if (!this.kurYenilemesi.bekliyor) return this.sonKurFiyatlamasi ?? Promise.resolve()
    if (this.sonKurFiyatlamasi) {
      this.kurYenidenSor = true
      return this.sonKurFiyatlamasi
    }
    const is = (async () => {
      try {
        do {
          this.kurYenidenSor = false
          const sonuclar = await this.kurYenilemesi.uygula([...this.kume.sepetler], this.kurlar.tanim, this.fiyatlayici)
          this.kurSonucunuGoster(sonuclar, bildir)
        } while (this.kurYenidenSor && this.kurYenilemesi.bekliyor)
      } finally {
        this.sonKurFiyatlamasi = null
      }
    })()
    this.sonKurFiyatlamasi = is
    return is
  }

  private kurSonucunuGoster(sonuclar: readonly { sepet: SatisSepeti; sonuc: FiyatUygulamaSonucu }[], bildir: boolean): void {
    this.degisti()
    if (sonuclar.some((s) => s.sepet === this.sepet && fiyatBasarili(s.sonuc))) this.kampanyaSor()
    const kalici = sonuclar.find((s) => !fiyatBasarili(s.sonuc) && !KurYenilemesi.tekrarlanir(s.sonuc.tur))
    if (kalici) {
      this.fiyatHatasiniGoster(kalici.sonuc)
      return
    }
    if (sonuclar.some((s) => fiyatBasarili(s.sonuc) && s.sonuc.uygulanan > 0)) {
      this.uyar(t('Kur.SepetYenidenFiyatlandi'), 'bilgi')
      return
    }
    if (!bildir) return
    const ag = sonuclar.find((s) => s.sonuc.tur === FiyatHataTuru.AgHatasi)
    if (ag) this.fiyatHatasiniGoster(ag.sonuc)
    else if (sonuclar.some((s) => s.sonuc.tur === FiyatHataTuru.Kilitli)) this.uyar(t('Kur.TahsilatBekliyor'), 'bilgi')
  }

  // ─────────── sepetler ───────────

  /** İade sepeti (F8): iade yetkisi ister. */
  iade(): void {
    if (this.kilitliyseUyar(t('Satis.IadeKilitli'))) return
    if (!this.islemYetkisiVar('pos.return')) return
    this.kume.iadeSepeti()
    this.kapilar.barkodaDon()
  }

  /** Sekme seçimi; İade sekmesi iade yetkisi ister (F8 ile aynı kapı). */
  sekmeSec(sira: number): void {
    if (this.kume.sepetler[sira]?.iade) {
      this.iade()
      return
    }
    this.kume.sec(sira)
    this.kapilar.barkodaDon()
  }

  // ─────────── askı ───────────

  private askiKilidiniBirak(sepet: SatisSepeti): void {
    const uid = sepet.askiUid
    if (uid) void this.ortam.askilar().geriBirak(uid).catch(() => undefined)
  }

  /** Askıya al (F9): sunucunun ortak listesine; künye formu sepetin panelidir. */
  async askiyaAl(
    sor: (sepet: SatisSepeti) => Promise<{ aciklama: string; musteri: string; secilenMusteri: MusteriOzeti | null; telefon: string; yazdir: boolean } | null>,
    fisBas?: (sepet: Sepet, no: string, aciklama: string) => Promise<void>,
  ): Promise<void> {
    if (!this.islemYetkisiVar('pos.park')) return
    if (this.kilitliyseUyar() || this.sepetKilidindeyseUyar() || this.bosUyar()) return
    const sepet = this.sepet
    if (sepet.iade) {
      this.uyar(t('Aski.IadeOlmaz'))
      return
    }
    const islem = this.islemBaslat(sepet, SonlandirmaTuru.Askiya, SonlandirmaAsamasi.Askiya)
    if (!islem) return
    try {
      const d = await sor(sepet)
      if (!d) return
      const goruntu = sepet.goruntu()
      const musteri = d.secilenMusteri ? { uid: d.secilenMusteri.uid, unvan: d.secilenMusteri.ad } : null
      let no: string
      try {
        no = (await this.ortam.askilar().askiyaAl(goruntu, sepet.askiUid ?? null, d.aciklama, musteri, d.telefon, musteri ? '' : d.musteri, this.saat())).no
      } catch (e) {
        this.uyar(agHatasiMi(e) ? t('Aski.Alinamadi', hataMetni(e)) : hataMetni(e), 'hata')
        return
      }
      if (d.yazdir && fisBas) await fisBas(goruntu, no, d.aciklama)
      sepet.temizle()
      sepet.musteri = null
      this.uyar(t('Aski.Alindi', no), 'basari')
      if (sepet === this.sepet) this.kapilar.barkodaDon()
    } finally {
      islem.bitir()
    }
  }

  /** "!7": sepet 7 numaralı askıya eklenir; "!" boş sepette askı listesi, dolu sepette askıya al. */
  private async askiyaEkle(no: string): Promise<void> {
    if (no.length === 0) {
      if (this.sepet.bos) await this.askiListesiIstendi?.()
      else await this.askiyaAlIstendi?.()
      return
    }
    if (this.bosUyar()) return
    const sepet = this.sepet
    if (sepet.iade) {
      this.uyar(t('Aski.IadeOlmaz'))
      return
    }
    const islem = this.islemBaslat(sepet, SonlandirmaTuru.Askiya, SonlandirmaAsamasi.Askiya)
    if (!islem) return
    try {
      const askilar = this.ortam.askilar()
      const kayit = await askilar.noIleBul(no)
      if (!kayit) {
        this.uyar(t('Aski.Yok', no))
        return
      }
      await askilar.ekle(kayit.uid, sepet.goruntu(), this.saat())
      this.askiKilidiniBirak(sepet)
      sepet.temizle()
      sepet.musteri = null
      this.uyar(t('Aski.Eklendi', no), 'basari')
    } catch (e) {
      this.uyar(hataMetni(e))
    } finally {
      islem.bitir()
    }
  }

  /** Ekranın bağladığı askı penceresi ve askıya alma akışı (ekspres "!" karakteri buraya düşer). */
  askiListesiIstendi: (() => Promise<void>) | null = null
  askiyaAlIstendi: (() => Promise<void>) | null = null
  fisBulIstendi: ((no: string) => Promise<void>) | null = null

  /** "/7": askı numarayla çağrılır; numarasız liste penceresi. */
  async askidanCagir(no: string): Promise<void> {
    if (!this.islemYetkisiVar('pos.park')) return
    if (this.kilitliyseUyar() || this.sepetKilidindeyseUyar()) return
    if (no.length === 0) {
      await this.askiListesiIstendi?.()
      return
    }
    let ozet
    try {
      ozet = await this.ortam.askilar().noIleBul(no)
    } catch (e) {
      this.uyar(hataMetni(e))
      return
    }
    if (!ozet) {
      this.uyar(t('Aski.Yok', no))
      return
    }
    await this.askiyiYukle(ozet.uid, ozet.no, ozet.acikMi, null, false)
  }

  /** Askıyı çağırıp sepete yükler; listeden F5/F6 ile gelindiyse tahsilat o yöntemle açılır. */
  async askiyiYukle(uid: string, no: string, acik: boolean, tahsilat: OdemeYontemi | null, listeden: boolean): Promise<void> {
    if (acik && !(await this.kapilar.sor(t('Aski.Baslik'), t('Aski.BaskaKasadaAcik', no)))) return
    try {
      const askilar = this.ortam.askilar()
      const detay = await askilar.cagir(uid, this.saat())
      if (!detay) {
        this.uyar(t('Aski.Yok', no))
        return
      }
      const hedef = this.kume.askiIcinSepet()
      if (!hedef) {
        void askilar.geriBirak(uid).catch(() => undefined)
        this.uyar(t('Aski.BosKasaYok'))
        return
      }
      if (hedef.askiUid && hedef.askiUid !== uid) this.askiKilidiniBirak(hedef)
      const dusen = hedef.yukle({ ...detay.sepet, askiUid: uid, iade: false, baslik: hedef.baslik })
      hedef.askiOdemeNiyeti = askidanTahsilatPlani(tahsilat, detay.odemeNiyeti)
      hedef.musteri = detay.musteri ? { uid: detay.musteri.uid, kod: '', ad: detay.musteri.unvan, telefon: detay.telefon, eposta: '', bakiye: '0' } : null
      await this.kurlariDenetle(true)
      this.uyar(t('Aski.Cagrildi', no), 'basari')
      if (dusen > 0) this.uyar(t('Aski.ListeIskontosuYetkisiz'))
      const yontem = askidanAcilacakYontem(tahsilat, detay.odemeNiyeti, listeden)
      if (yontem !== null) {
        await this.tahsilat(yontem)
        return
      }
      if (detay.odemeNiyeti.length > 0) this.uyar(t('Aski.PlanVar'), 'bilgi')
      this.kapilar.barkodaDon()
    } catch (e) {
      this.uyar(hataMetni(e), 'hata')
    }
  }

  /** Fiş Bul (Ctrl+F8, fiş barkodu): iade sepeti açılır, pencere ekranın bağladığı açıcıdan. */
  async fisBul(no: string): Promise<void> {
    if (this.kilitliyseUyar() || this.sepetKilidindeyseUyar()) return
    if (!this.sepet.iade) this.kume.iadeSepeti()
    await this.fisBulIstendi?.(no)
  }

  // ─────────── tahsilat ───────────

  /** Yeni satış başlatılabilir mi (ticari vade dolunca yalnız damgalı yarım satış tamamlanır — G55, G59/8). */
  private get tahsilatAcilabilir(): boolean {
    return !this.oturumDegeri.hak.saltOkunur || this.sepet.tahsilat !== undefined
  }

  /** Tahsilat (F5/F6): işlemi alır, paneli açar; satış tamamlandıysa true. */
  tahsilat(yontem: OdemeYontemi): Promise<boolean> {
    const is = this.tahsilatAsync(yontem)
    this.sonIs = is
    return is
  }

  private async tahsilatAsync(yontem: OdemeYontemi): Promise<boolean> {
    if (this.kilitliyseUyar() || this.bosUyar()) return false
    if (!this.tahsilatAcilabilir) {
      this.uyar(SALT_OKUNUR_SATIS_YOK)
      return false
    }
    const sepet = this.sepet
    if (this.fiyatlayici.mesgulSepet === sepet) {
      this.uyar(t('FiyatListesi.Mesgul'))
      return false
    }
    const islem = this.islemBaslat(sepet, SonlandirmaTuru.Tahsilat, SonlandirmaAsamasi.Odeme)
    if (!islem) return false
    try {
      return await this.tahsilatAkisi(islem, yontem, false, sepet.musteri)
    } finally {
      islem.bitir()
    }
  }

  /** Müşteriye satış (F7): müşteri seçilir (sepette varsa atlanır), tahsilat cariye borç bırakabilen kipte açılır. */
  /**
   * Sepetin müşterisini satış başlatmadan değiştirir; `null` perakendedir. Sepet yeni müşteri
   * bağlamıyla yeniden fiyatlanır; fiyatlama reddedilirse önceki müşteri kalır.
   */
  async musteriDegistir(sec: (sepet: SatisSepeti) => Promise<{ musteri: MusteriOzeti | null } | null>): Promise<void> {
    if (this.kilitliyseUyar() || this.sepetKilidindeyseUyar()) return
    const sepet = this.sepet
    if (this.fiyatlayici.mesgulSepet === sepet) {
      this.uyar(t('FiyatListesi.Mesgul'))
      return
    }
    const r = await sec(sepet)
    if (!r || (r.musteri?.uid ?? '') === (sepet.musteri?.uid ?? '')) return
    const onceki = sepet.musteri
    sepet.musteri = r.musteri
    if (!(await this.musteriIcinFiyatla(sepet))) sepet.musteri = onceki
    this.degisti()
  }

  musteriyeSatis(sec: (sepet: SatisSepeti) => Promise<MusteriOzeti | null>): Promise<void> {
    const is = (async () => {
      if (this.kilitliyseUyar() || this.bosUyar()) return
      if (this.sepet.tahsilatKilitli && this.sepet.musteri === null && this.sepetKilidindeyseUyar()) return
      if (!this.tahsilatAcilabilir) {
        this.uyar(SALT_OKUNUR_SATIS_YOK)
        return
      }
      const sepet = this.sepet
      if (this.fiyatlayici.mesgulSepet === sepet) {
        this.uyar(t('FiyatListesi.Mesgul'))
        return
      }
      const onceki = sepet.musteri
      const islem = this.islemBaslat(sepet, SonlandirmaTuru.MusteriyeSatis, onceki === null ? SonlandirmaAsamasi.MusteriSecimi : SonlandirmaAsamasi.Odeme)
      if (!islem) return
      try {
        if (onceki === null) {
          islem.asamaYaz(SonlandirmaAsamasi.MusteriSecimi)
          const m = await sec(sepet)
          if (!m) return
          sepet.musteri = m
          if (!(await this.musteriIcinFiyatla(sepet))) {
            sepet.musteri = onceki
            return
          }
        }
        await this.tahsilatAkisi(islem, OdemeYontemi.Nakit, true, onceki)
      } finally {
        islem.bitir()
      }
    })()
    this.sonIs = is
    return is
  }

  /** Ekranın bağladığı tahsilat ve KDV istisna panelleri ve fiş basımı. */
  tahsilatPaneli: SatisDiyalogu<TahsilatPanelSecenegi, TahsilatPanelSonucu> | null = null
  kdvIstisnaPaneli: SatisDiyalogu<{ satirAdi: string; kodlar: readonly KdvIstisnaSecenegi[] }, string> | null = null
  seriPaneli: SatisDiyalogu<{ urun: string; miktar: Para; mevcut: readonly string[] }, string[]> | null = null
  fisBas: ((sonuc: SatisTamamlamaSonucu) => Promise<void>) | null = null

  /** Tahsilattan önce seri takipli satırların seri bekçisi: eksik seriler sepetin panelinde sorulur. */
  private async seriBekcisi(islemSepeti: SatisSepeti, sepet: SatisSepeti): Promise<boolean> {
    const eksik = seriEksikleri(sepet.goruntu().satirlar)
    if (eksik.length === 0) return true
    if (!this.seriPaneli) return false
    for (const s of eksik) {
      const seriler = await this.panelAc(islemSepeti, this.seriPaneli, { urun: s.ad, miktar: s.miktar, mevcut: s.seriNolar })
      if (!seriler || sepet.bul(s.kimlik) === undefined) return false
      try {
        sepet.serileriYaz(s.kimlik, seriler)
      } catch (e) {
        this.uyar(hataMetni(e))
        return false
      }
    }
    return true
  }

  private async kdvIstisnalari(sepet: SatisSepeti): Promise<boolean> {
    const panel = this.kdvIstisnaPaneli
    try {
      return await kdvIstisnalariniSor(
        sepet,
        () => this.ortam.kdvIstisnaKatalogu(),
        (satirAdi, kodlar) => (panel ? this.panelAc(sepet, panel, { satirAdi, kodlar }) : Promise.resolve(null)),
        () => this.kume.sepetler.includes(sepet),
      )
    } catch (e) {
      this.uyar(e instanceof Error && e.message === 'KDV istisna kataloğu yok; sunucuya bağlanıp tekrar deneyin.' ? t('KdvIstisna.KatalogYok') : hataMetni(e))
      return false
    }
  }

  /** TAHSİLAT AKIŞI — işlemin sepetiyle; formda müşteri değişirse sepet yeniden fiyatlanır ve form yeniden açılır. */
  private async tahsilatAkisi(islem: SonlandirmaIslemi, yontem: OdemeYontemi, carili: boolean, oncekiMusteri: MusteriOzeti | null): Promise<boolean> {
    const sepet = islem.sepet
    const panel = this.tahsilatPaneli
    if (!panel) return false
    for (;;) {
      islem.asamaYaz(SonlandirmaAsamasi.Odeme)
      await this.kampanyayiBitir(sepet)
      if (!(await this.seriBekcisi(sepet, sepet))) return false
      if (!(await this.kdvIstisnalari(sepet))) return false
      sepet.fiyatKilitle()
      let sonuc: TahsilatPanelSonucu | null
      try {
        sonuc = await this.panelAc(sepet, panel, { denetci: this, islem, sepet, yontem, cariliKip: carili })
      } finally {
        sepet.fiyatKilidiniAc()
      }
      void this.kurlariDenetle(true)
      if (sonuc?.tur === 'musteriDegisti') {
        if (await this.musteriIcinFiyatla(sepet)) continue
        sepet.musteri = oncekiMusteri
        return false
      }
      if (!sonuc) {
        sepet.musteri = oncekiMusteri
        this.kapilar.barkodaDon()
        return false
      }
      await this.tahsilatSonrasi(islem, sonuc)
      return true
    }
  }

  /** SATIŞ KAYDEDİLDİ — müşteri ekranına teşekkür, sekme boşalır (yerinde kalır), kasiyere sonuç ve fiş. */
  private async tahsilatSonrasi(islem: SonlandirmaIslemi, s: Extract<TahsilatPanelSonucu, { tur: 'tamam' }>): Promise<void> {
    const sepet = islem.sepet
    const kasiyerBuradaydi = sepet === this.sepet
    this.musteriEkrani.satisTamamlandi(t('MusteriEkrani.Tesekkur'))
    sepet.musteri = null
    let mesaj = t('Satis.Kaydedildi', s.sonuc.belgeNo)
    if (s.sonuc.mesaj) mesaj += ' · ' + s.sonuc.mesaj
    // Metin "{0} carisine borç yazıldı ({1})": {0} carinin adı, {1} borç tutarıdır.
    if (s.cariyeBorc) mesaj += ' · ' + t('Tahsilat.CariyeYazildi', s.cariAdi, this.para(s.cariyeBorc))
    this.uyar(mesaj, s.sonuc.mesaj ? 'uyari' : 'basari')
    if (s.fisBas && this.fisBas) await this.fisBas(s.sonuc)
    if (kasiyerBuradaydi || sepet === this.sepet) this.kapilar.barkodaDon()
  }

  // ─────────── kurtarma ───────────

  private get kurtarmaKimligi(): { firma: string; kullanici: string } {
    return { firma: this.oturumDegeri.firmaUid, kullanici: this.oturumDegeri.kullanici.uid }
  }

  private kurtarmayiZamanla(): void {
    if (this.kurtarmaKilidi || this.kapandi) return
    if (this.kurtarmaZamani) clearTimeout(this.kurtarmaZamani)
    this.kurtarmaZamani = setTimeout(() => {
      this.kurtarmaZamani = null
      void this.kurtarmayiYaz()
    }, 700)
  }

  /** Açık sepetleri hemen yazar (kapanış, testler). */
  async kurtarmayiYaz(): Promise<void> {
    if (this.kurtarmaKilidi) return
    const { firma, kullanici } = this.kurtarmaKimligi
    try {
      await acikSepetleriYaz(
        this.ortam.depo,
        firma,
        kullanici,
        this.kume.sepetler.map((s) => s.goruntu()),
      )
    } catch (e) {
      this.uyar(hataMetni(e), 'hata')
    }
  }

  /**
   * Açılışta yarım kalan satış: tahsilatı damgalı sepet sorulmadan yüklenir; değilse sorulur. Vazgeçmek
   * satırları silmektir — iz sunucuya yazılmadan kayıt silinmez, bir sonraki açılışta yeniden sorulur.
   */
  async kurtarmaSor(): Promise<void> {
    const { firma, kullanici } = this.kurtarmaKimligi
    let kayitlar: Sepet[]
    try {
      kayitlar = await acikSepetleriOku(this.ortam.depo, firma, kullanici)
    } catch (e) {
      if (!this.kapandi) this.uyar(hataMetni(e), 'hata')
      return
    }
    if (this.kapandi) return
    if (kayitlar.length === 0) {
      this.kurtarmaKilidi = false
      return
    }
    const karar = kurtarmaKarari(kayitlar)
    const yukle = karar.sormadanYukle || (await this.kapilar.sor(t('Kurtarma.Baslik'), t('Kurtarma.Soru', karar.sepetSayisi, karar.satirSayisi)))
    if (yukle) {
      const sigmayan = this.kume.kurtar(kayitlar)
      if (sigmayan.length > 0 && !(await this.kurtarmadanVazgec(sigmayan))) {
        // Sığmayan kaydın satırları iz yazılmadan silinmez: kayıt yazımı kilitli kalır, sonraki açılışta yeniden sorulur.
        this.uyar(t('Kurtarma.Silinemedi'))
        return
      }
      this.kurtarmaKilidi = false
      this.uyar(t('Kurtarma.Yuklendi'), 'bilgi')
      await this.kurlariDenetle(true)
      this.kapilar.barkodaDon()
      return
    }
    if (!(await this.kurtarmadanVazgec(kayitlar))) {
      this.uyar(t('Kurtarma.Silinemedi'))
      return
    }
    try {
      await acikSepetleriSil(this.ortam.depo, firma, kullanici)
    } catch (e) {
      this.uyar(hataMetni(e), 'hata')
      return
    }
    this.kurtarmaKilidi = false
  }

  private async kurtarmadanVazgec(kayitlar: readonly Sepet[]): Promise<boolean> {
    const satirlar = kayitlar.flatMap((s) => s.satirlar)
    if (satirlar.length === 0) return true
    if (!this.oturumDegeri.yetkili('pos.delete')) return false
    const g = await this.gerekceSor('Gerekce.Kurtarma', t('Gerekce.SatirSayisi', satirlar.length), false)
    if (!g) return false
    const an = this.saat()
    return this.izYaz(satirlar.map((s) => silmeGirdisi(s, g, an)))
  }

  // ─────────── kapanış bekçisi ───────────

  kapanisDurumu(): { sonlandirilan: string | null; dolu: string[]; sonlandirilanaGec?: () => void; doluSepeteGec?: () => void } {
    const islem = this.kume.islem
    const dolu = this.kume.sepetler.filter((s) => !s.bos)
    return {
      sonlandirilan: islem ? islem.sepet.baslik : null,
      dolu: dolu.map((s) => s.baslik),
      sonlandirilanaGec: islem ? () => this.sepeteGit(islem.sepet) : undefined,
      doluSepeteGec: dolu.length > 0 ? () => this.sepeteGit(dolu[0]) : undefined,
    }
  }
}

/** Kurlar yeniden okunmadan önceki boş tanım (testler). */
export const BOS_KUR_TANIMI = KurTanimi.Bos
