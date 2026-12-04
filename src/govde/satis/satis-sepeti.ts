// Gözlemlenebilir satış sepeti — Hızlı Satış Programı'nın SatisSepeti/
// SepetKalemi karşılığı. Ekran `degisti` olayına abone olur ve görüntüyü
// yeniden çizer; kurallar burada, ekranda değil (Y3).
//
// Satır başına TEK indirim kaydı (IndirimTip/Deger/Kaynak) tutulur; liste
// iskontosu, kampanya payı ve elle indirim aynı yuvayı kurallı paylaşır.
import { Para } from '@/govde/ortak/para'
import { fiyatHata, fiyatTamam, FiyatHataTuru, FIYAT_KAYNAGI_LISTE, FIYAT_KAYNAGI_TEMEL, ilkHataliSatir, SATIR_HATALARI, teklifSatiri } from './fiyat-teklifi'
import type { FiyatTeklifi, FiyatUygulamaSonucu, SatirFiyati } from './fiyat-teklifi'
import { tlKarsiligi, type KurTanimi } from './kur-tanimi'
import {
  adetSayisi,
  araToplam,
  birlestirmeIndeksi,
  brutToplam,
  fisIndirim,
  kapsamDisi,
  listeIskontosuUygula,
  satirBrut,
  satirIndirim,
  satirTutar,
  siralariTamamla,
  sonrakiSira,
  toplam,
  toplamIndirim,
  yuvarla,
} from './sepet-hesap'
import { SERI_CARPIM_KAPALI, SERI_MIKTAR_KAPALI, SERI_SATIR_MIKTARI, sepettekiSeriler, seriDenetle, seriMiktarKilitli, seriSatiriMi, serileriAyir } from './seri'
import {
  dovizliMuhtelif,
  IndirimKaynak,
  IndirimTip,
  KasaFiyatDurumu,
  PosIptalTuru,
  satirKur,
  sepetKur,
  urunFiyatDurumu,
  urunFiyati,
  yeniKimlik,
  YUZ,
  type ListeIskontosu,
  type MusteriOzeti,
  type PosIptali,
  type Sepet,
  type SepetPromosyonu,
  type SepetSatiri,
  type TahsilatDamgasi,
  type UrunOzeti,
} from './tipler'

/** Dövizli muhtelif satıra TL tutar indirimi verilmez (G59/10). */
export function dovizliTutarIndirimiMesaji(ad: string): string {
  return `"${ad}" dövizli satırında tutar indirimi verilemez; yüzde indirim kullanın.`
}

export const KILIT_MESAJI =
  'Bu sepetin tahsilatı sürüyor veya faturası kaydedildi — satış tamamlanmadan sepet değiştirilemez. Tahsilatı yeniden deneyin.'

/** Askıya alınırken yazılan tahsilat planı (para el değiştirmez). */
export interface OdemeNiyeti {
  readonly tur: string
  readonly tutar: Para
}

type Dinleyici<T extends unknown[] = []> = (...a: T) => void

/** Basit olay yayıcı; `dinle` aboneliği kaldıran işlevi döner. */
export class Olay<T extends unknown[] = []> {
  private readonly dinleyiciler = new Set<Dinleyici<T>>()
  dinle(d: Dinleyici<T>): () => void {
    this.dinleyiciler.add(d)
    return () => this.dinleyiciler.delete(d)
  }
  yay(...a: T): void {
    for (const d of [...this.dinleyiciler]) d(...a)
  }
}

/** Sepetin bir satırı. Miktar, fiyat ve indirim yalnız sepet üzerinden değişir. */
export class SepetKalemi {
  private s: SepetSatiri
  /** Son ekleme/birleşme anı (müşteri ekranı ve son satır vurgusu). */
  sonEklemeAni: Date | null = null
  /** @internal Sepetin toplam bildirimi. */
  bildir: () => void = () => {}

  constructor(satir: SepetSatiri) {
    this.s = satir
  }

  satir(): SepetSatiri {
    return this.s
  }

  get kimlik() {
    return this.s.kimlik
  }
  get urunUid() {
    return this.s.urunUid
  }
  get ad() {
    return this.s.ad
  }
  get kod() {
    return this.s.kod
  }
  get barkod() {
    return this.s.barkod
  }
  get birim() {
    return this.s.birim
  }
  get fiyat() {
    return this.s.fiyat
  }
  get miktar() {
    return this.s.miktar
  }
  get kdvOrani() {
    return this.s.kdvOrani
  }
  get kdvIstisnaKodu() {
    return this.s.kdvIstisnaKodu
  }
  get indirimTip() {
    return this.s.indirimTip
  }
  get indirimDeger() {
    return this.s.indirimDeger
  }
  get indirimKaynak() {
    return this.s.indirimKaynak
  }
  get kampanyaUid() {
    return this.s.kampanyaUid
  }
  get lotNo() {
    return this.s.lotNo
  }
  get skt() {
    return this.s.skt
  }
  get seriNolar() {
    return this.s.seriNolar
  }
  get personelUid() {
    return this.s.personelUid
  }
  get personelAd() {
    return this.s.personelAd
  }
  get kaynakSatirUid() {
    return this.s.kaynakSatirUid
  }
  get fiyatKaynagi() {
    return this.s.fiyatKaynagi
  }
  get listeIskontosuReddedildi() {
    return this.s.listeIskontosuReddedildi
  }
  get dovizKodu() {
    return this.s.dovizKodu
  }
  get dovizFiyati() {
    return this.s.dovizFiyati
  }
  get kur() {
    return this.s.kur
  }
  get dovizliMuhtelif(): boolean {
    return dovizliMuhtelif(this.s)
  }
  get indirimVar(): boolean {
    return this.s.indirimTip !== IndirimTip.Yok
  }
  get brut(): Para {
    return satirBrut(this.s)
  }
  get indirim(): Para {
    return satirIndirim(this.s)
  }
  get tutar(): Para {
    return satirTutar(this.s)
  }

  /** @internal */
  miktarYaz(m: Para): void {
    if (m.esit(this.s.miktar)) return
    // Seri adedi miktarla uyuşmazsa seriler düşer.
    const seriNolar = this.s.seriNolar.length > 0 && !Para.sayidan(this.s.seriNolar.length).esit(m) ? [] : this.s.seriNolar
    this.s = { ...this.s, miktar: m, seriNolar }
    this.bildir()
  }

  /** @internal */
  alanYaz(y: Partial<SepetSatiri>): void {
    const once = this.s
    this.s = { ...this.s, ...y }
    if (
      !once.fiyat.esit(this.s.fiyat) ||
      once.indirimTip !== this.s.indirimTip ||
      !once.indirimDeger.esit(this.s.indirimDeger) ||
      !once.miktar.esit(this.s.miktar)
    )
      this.bildir()
  }

  /** @internal */
  listeIskontosunuYaz(oneri: ListeIskontosu | null): void {
    this.indirimYaz(listeIskontosuUygula(this.s, oneri))
  }

  /** @internal Kasiyerin elle indirimi: liste kaydı aynı oranla onaylanırsa değişmez, aksi öneri reddedilmiş sayılır. */
  elleIndirimYaz(tip: IndirimTip, deger: Para): void {
    if (this.s.indirimKaynak === IndirimKaynak.FiyatListesi && tip === IndirimTip.Yuzde && deger.esit(this.s.indirimDeger)) return
    const reddet = this.s.listeIskontosuReddedildi || this.s.indirimKaynak === IndirimKaynak.FiyatListesi
    this.indirimYaz({
      ...this.s,
      indirimTip: tip,
      indirimDeger: tip === IndirimTip.Yok ? Para.SIFIR : deger,
      indirimKaynak: IndirimKaynak.Manuel,
      kampanyaUid: undefined,
      listeIskontoListeUid: undefined,
      listeIskontoSatirUid: undefined,
      listeIskontosuReddedildi: reddet,
    })
  }

  private indirimYaz(y: SepetSatiri): void {
    this.alanYaz({
      listeIskontoListeUid: y.listeIskontoListeUid,
      listeIskontoSatirUid: y.listeIskontoSatirUid,
      listeIskontosuReddedildi: y.listeIskontosuReddedildi,
      kampanyaUid: y.kampanyaUid,
      indirimKaynak: y.indirimKaynak,
      indirimDeger: y.indirimDeger,
      indirimTip: y.indirimTip,
    })
  }

  /** @internal */
  kurYaz(kur: Para, fiyat: Para): void {
    this.alanYaz({ kur, fiyat })
  }

  /** @internal */
  fiyatYaz(fiyat: Para, kaynak: string | undefined): void {
    this.alanYaz({ fiyat, fiyatKaynagi: kaynak })
  }
}

export interface SatisSepetiSecenekleri {
  /** Saat (testte sabitlenir). */
  saat?: () => Date
  /** Kullanıcının indirim yetkisi (`pos.discount`); yoksa liste önerisi uygulanmaz. */
  indirimYetkisi?: () => boolean
}

export class SatisSepeti {
  private readonly saat: () => Date
  private readonly indirimYetkisi: () => boolean
  private readonly iptaller: PosIptali[] = []
  private readonly kalemlerDizi: SepetKalemi[] = []
  private fiyatKilidi = 0
  private tahsilatAnahtariDegeri: string | undefined
  private topluYazim = false
  private revizyonDondur = false
  private musteriDegeri: MusteriOzeti | null = null
  private iadeDegeri = false
  private kuponDegeri = ''

  /** Sepet değişti (satır, toplam, kilit, iade, kupon). */
  readonly degisti = new Olay()
  /** Açık sepet kurtarma kaydı yazılmalı. */
  readonly kaliciKayitIstendi = new Olay()
  /** Fiyat kilidi tamamen açıldı (bekleyen kur yenilemesi uygulanabilir). */
  readonly fiyatKilidiAcildi = new Olay()
  /** Sepet temizlendi: önceki fiyat listesi seçimi. */
  readonly temizlendi = new Olay<[string | undefined, string | undefined]>()

  baslik = 'Sepet'
  indirimTip: IndirimTip = IndirimTip.Yok
  indirimDeger: Para = Para.SIFIR
  askiNo: string | undefined
  askiUid: string | undefined
  askiOdemeNiyeti: readonly OdemeNiyeti[] = []
  promosyon: SepetPromosyonu | undefined
  readonly sepetAnahtari = yeniKimlik()
  fiyatListesiUid: string | undefined
  fiyatListesiAdi: string | undefined
  fiyatRevizyonu = 0
  tahsilat: TahsilatDamgasi | undefined
  kurImzasi: string | undefined

  constructor(s: SatisSepetiSecenekleri = {}) {
    this.saat = s.saat ?? (() => new Date())
    this.indirimYetkisi = s.indirimYetkisi ?? (() => true)
  }

  get kalemler(): readonly SepetKalemi[] {
    return this.kalemlerDizi
  }

  get iade(): boolean {
    return this.iadeDegeri
  }
  set iade(v: boolean) {
    this.iadeDegeri = v
    this.degisti.yay()
  }

  get kuponKod(): string {
    return this.kuponDegeri
  }
  set kuponKod(v: string) {
    this.kuponDegeri = v
    this.degisti.yay()
  }

  get musteri(): MusteriOzeti | null {
    return this.musteriDegeri
  }
  /** Müşteri değişince fiyat bağlamı değişir (B2B listesi): revizyon artar. */
  set musteri(m: MusteriOzeti | null) {
    this.musteriDegeri = m
    this.fiyatRevizyonu++
    if (!this.tahsilatKilitli) this.tahsilatAnahtariDegeri = undefined
    this.degisti.yay()
  }

  get standartKip(): boolean {
    return !this.fiyatListesiUid
  }
  get fiyatKilitli(): boolean {
    return this.fiyatKilidi > 0
  }
  get tahsilatKilitli(): boolean {
    return this.tahsilat !== undefined
  }
  get icerikKilitli(): boolean {
    return this.fiyatKilitli || this.tahsilatKilitli
  }

  /** Tahsilatın idempotency anahtarı (G59/2): sepet değişince yenilenir, tahsilat kilitliyken sabittir. */
  get tahsilatAnahtari(): string {
    this.tahsilatAnahtariDegeri ??= crypto.randomUUID()
    return this.tahsilatAnahtariDegeri
  }

  get bos(): boolean {
    return this.kalemlerDizi.length === 0
  }
  get araToplam(): Para {
    return araToplam(this.goruntu())
  }
  get fisIndirimTutari(): Para {
    return fisIndirim(this.goruntu())
  }
  get toplam(): Para {
    return toplam(this.goruntu())
  }
  get brutToplam(): Para {
    return brutToplam(this.goruntu())
  }
  get toplamIndirim(): Para {
    return toplamIndirim(this.goruntu())
  }
  get adetSayisi(): Para {
    return adetSayisi(this.goruntu())
  }
  get posIptalleri(): readonly PosIptali[] {
    return this.iptaller
  }

  /** Standart kip ve müşterisiz sepette ürünün kendi kasa fiyatı yeterlidir; aksi sunucuya sorulur. */
  get anlikFiyatYeterli(): boolean {
    return this.standartKip && !this.musteriDegeri?.uid
  }

  kaliciKaydiYaz(): void {
    this.kaliciKayitIstendi.yay()
  }

  /** Tahsilat başladı: sepet kilitlenir, anahtar damgaya bağlanır. */
  tahsilatiDamgala(damga: TahsilatDamgasi): void {
    this.tahsilat = { ...damga, odemeler: [...damga.odemeler] }
    this.tahsilatAnahtariDegeri = damga.anahtar
    this.kaliciKayitIstendi.yay()
    this.degisti.yay()
  }

  /** Damgadaki kayıtlı fatura iptal edildiyse sepet temizlenir. */
  kayitliFaturaIptalEdildi(belgeUid: string): boolean {
    if (!belgeUid || this.tahsilat?.fatura?.uid !== belgeUid) return false
    this.temizle()
    this.kaliciKaydiYaz()
    return true
  }

  /** Kayıtlı faturası geri alınan sepetin damgası kalkar; sepet yeniden düzenlenebilir. */
  geriAlinanFaturaninDamgasiniKaldir(belgeUid: string): boolean {
    if (!belgeUid || this.tahsilat?.fatura?.uid !== belgeUid) return false
    this.tahsilat = undefined
    this.tahsilatAnahtariDegeri = undefined
    this.kaliciKayitIstendi.yay()
    this.degisti.yay()
    return true
  }

  /** Tahsilat damgası olmadan bırakılan tahsilatın (ağ hatası değil, vazgeçme) damgası kalkar. */
  tahsilatDamgasiniKaldir(): void {
    if (this.tahsilat === undefined || this.tahsilat.fatura) return
    this.tahsilat = undefined
    this.kaliciKayitIstendi.yay()
    this.degisti.yay()
  }

  private degisiklikDenetle(): void {
    if (this.icerikKilitli) throw new Error(KILIT_MESAJI)
  }

  /** Tahsilat formu açıldı: fiyat ve içerik kilitlenir (G59/6). */
  fiyatKilitle(): void {
    this.fiyatKilidi++
    this.degisti.yay()
  }

  fiyatKilidiniAc(): void {
    if (this.fiyatKilidi === 0) return
    this.fiyatKilidi--
    this.degisti.yay()
    if (this.fiyatKilidi === 0) this.fiyatKilidiAcildi.yay()
  }

  /** Boş, kilitsiz, iade olmayan sepette liste seçimi doğrudan yazılır. */
  fiyatSeciminiYaz(listeUid: string | null | undefined, listeAdi: string | null | undefined): boolean {
    if (!this.bos || this.icerikKilitli || this.iade) return false
    this.fiyatListesiUid = listeUid || undefined
    this.fiyatListesiAdi = this.fiyatListesiUid === undefined ? undefined : (listeAdi ?? undefined)
    this.toplamlarDegisti()
    return true
  }

  kurImzasiniYaz(imza: string): void {
    this.kurImzasi = imza
  }

  private izinliOneri(oneri: ListeIskontosu | null | undefined): ListeIskontosu | null {
    return oneri && !this.indirimYetkisi() ? null : (oneri ?? null)
  }

  goruntu(): Sepet {
    return sepetKur({
      satirlar: this.kalemlerDizi.map((k) => k.satir()),
      indirimTip: this.indirimTip,
      indirimDeger: this.indirimDeger,
      iade: this.iadeDegeri,
      baslik: this.baslik,
      posIptalleri: [...this.iptaller],
      askiUid: this.askiUid,
      kuponKod: this.kuponDegeri,
      promosyon: this.promosyon,
      fiyatListesiUid: this.fiyatListesiUid,
      fiyatListesiAdi: this.fiyatListesiAdi,
      fiyatRevizyonu: this.fiyatRevizyonu,
      tahsilatAnahtari: this.tahsilatAnahtariDegeri,
      tahsilat: this.tahsilat,
      kurImzasi: this.kurImzasi,
    })
  }

  /**
   * Kayıttan (askı, kurtarma) sepeti birebir kurar. İndirim yetkisi olmayan
   * kullanıcıda liste iskontosu kayıtları düşer; düşen sayısı döner.
   */
  yukle(s: Sepet): number {
    let dusen = 0
    let satirlar = s.satirlar
    if (s.tahsilat === undefined && satirlar.some((x) => x.indirimKaynak === IndirimKaynak.FiyatListesi) && !this.indirimYetkisi()) {
      satirlar = satirlar.map((x) => {
        if (x.indirimKaynak !== IndirimKaynak.FiyatListesi) return x
        dusen++
        return {
          ...x,
          indirimTip: IndirimTip.Yok,
          indirimDeger: Para.SIFIR,
          indirimKaynak: IndirimKaynak.Manuel,
          listeIskontoListeUid: undefined,
          listeIskontoSatirUid: undefined,
          listeIskontosuReddedildi: true,
        }
      })
    }
    const sirali = siralariTamamla(satirlar)
    this.kalemlerDizi.length = 0
    for (const satir of sirali) this.kalemlerDizi.push(this.bagla(new SepetKalemi(satir)))
    this.indirimTip = s.indirimTip
    this.indirimDeger = s.indirimDeger
    this.iadeDegeri = s.iade
    this.baslik = s.baslik
    this.askiUid = s.askiUid
    this.kuponDegeri = s.kuponKod
    this.promosyon = s.promosyon
    this.fiyatListesiUid = s.fiyatListesiUid || undefined
    this.fiyatListesiAdi = this.fiyatListesiUid === undefined ? undefined : s.fiyatListesiAdi
    this.fiyatRevizyonu = Math.max(this.fiyatRevizyonu + 1, s.fiyatRevizyonu)
    this.iptaller.length = 0
    this.iptaller.push(...s.posIptalleri)
    this.tahsilat = undefined
    this.toplamlarDegisti()
    this.tahsilatAnahtariDegeri = dusen > 0 ? undefined : s.tahsilatAnahtari
    this.kurImzasi = s.kurImzasi
    this.tahsilat = s.tahsilat
    return dusen
  }

  /**
   * Ürünü ürünün kendi kasa fiyatıyla ekler (Standart kip, müşterisiz). Fiyatı
   * çözülmemiş ya da sıfır ürün satılmaz.
   */
  urunEkle(u: UrunOzeti, miktar: Para = Para.oku('1'), lotNo?: string, skt?: string, seriNo?: string): SepetKalemi {
    const seriler = this.seriNoDenetle(seriNo, miktar)
    const fiyat = urunFiyati(u)
    const durum = urunFiyatDurumu(u)
    if (durum !== KasaFiyatDurumu.Satilir || fiyat === null) throw new Error(`'${u.ad}' satılamaz: kasa fiyatı ${durum === KasaFiyatDurumu.Fiyatsiz ? 'sıfır' : 'çözülemedi'}.`)
    this.degisiklikDenetle()
    const oneri = this.izinliOneri(u.listeIskontosu)
    const satir = listeIskontosuUygula(
      satirKur({
        urunUid: u.uid,
        kod: u.kod,
        barkod: u.barkod,
        ad: u.ad,
        fiyat,
        miktar,
        kdvOrani: u.kdvOrani,
        kdvDepartmani: u.kdvDepartmanUid,
        birim: u.birim,
        lotNo,
        skt,
        takipYontemi: u.takipYontemi,
        seriNolar: seriler,
      }),
      oneri,
    )
    const k = this.kalemEkle(satir)
    if (k.kimlik !== satir.kimlik) k.listeIskontosunuYaz(oneri)
    return k
  }

  /**
   * Sunucunun çözdüğü fiyatla ekler. Teklif sorulduktan sonra sepet değiştiyse
   * (revizyon) ya da sepet kilitlendiyse null döner.
   */
  fiyatliEkle(
    u: UrunOzeti,
    miktar: Para,
    fiyat: SatirFiyati,
    lotNo: string | undefined,
    skt: string | undefined,
    hedefKimlik: string | null,
    revizyon: number,
    seriNo?: string,
  ): SepetKalemi | null {
    if (!miktar.pozitifMi()) throw new Error('Miktar pozitif olmalı.')
    const seriler = this.seriNoDenetle(seriNo, miktar)
    if (seriler.length > 0 && hedefKimlik !== null) throw new Error('Seri satırı başka satırla birleşmez.')
    if (!fiyat.fiyat.pozitifMi()) throw new Error(`'${u.ad}' sıfır fiyatla sepete giremez.`)
    if (revizyon !== this.fiyatRevizyonu || this.icerikKilitli) return null
    if (hedefKimlik !== null) {
      const k = this.bul(hedefKimlik)
      if (!k) return null
      this.topluYazim = true
      try {
        k.miktarYaz(k.miktar.topla(miktar))
        k.fiyatYaz(fiyat.fiyat, fiyat.kaynak)
        k.listeIskontosunuYaz(this.izinliOneri(fiyat.oneri)) // kademe değişti: öneri de o kademeninki
        k.sonEklemeAni = this.saat()
      } finally {
        this.topluYazim = false
      }
      this.toplamlarDegisti()
      return k
    }
    const yeni = this.bagla(
      new SepetKalemi(
        listeIskontosuUygula(
          satirKur({
            dagitimSirasi: sonrakiSira(this.satirlar()),
            urunUid: u.uid,
            kod: u.kod,
            barkod: u.barkod,
            ad: u.ad,
            fiyat: fiyat.fiyat,
            miktar,
            kdvOrani: u.kdvOrani,
            kdvDepartmani: u.kdvDepartmanUid,
            birim: u.birim,
            lotNo,
            skt,
            fiyatKaynagi: fiyat.kaynak,
            takipYontemi: u.takipYontemi,
            seriNolar: seriler,
          }),
          this.izinliOneri(fiyat.oneri),
        ),
      ),
    )
    yeni.sonEklemeAni = this.saat()
    this.kalemlerDizi.push(yeni)
    this.toplamlarDegisti()
    return yeni
  }

  /** Sunucu fiyatlı eklemede birleşilecek satır: aynı ürün ve lot, seri değil, iade satırı değil, elle indirimsiz. */
  fiyatliBirlesmeHedefi(urunUid: string, lotNo: string | undefined): SepetKalemi | null {
    if (!urunUid) return null
    const lot = lotNo ?? ''
    return (
      this.kalemlerDizi.find(
        (k) =>
          k.urunUid === urunUid &&
          (k.lotNo ?? '') === lot &&
          !seriSatiriMi(k.satir()) &&
          k.kaynakSatirUid === undefined &&
          !(k.indirimTip !== IndirimTip.Yok && k.indirimKaynak === IndirimKaynak.Manuel),
      ) ?? null
    )
  }

  /** Miktar değişimi kademeli fiyat getirdiyse miktar ve fiyat birlikte yazılır. */
  fiyatliMiktarYaz(kimlik: string, miktar: Para, fiyat: SatirFiyati, revizyon: number, clientUid?: string): boolean {
    const k = this.bul(kimlik)
    if (revizyon !== this.fiyatRevizyonu || this.icerikKilitli || !k || !miktar.pozitifMi() || !fiyat.fiyat.pozitifMi()) return false
    if (seriMiktarKilitli(k.satir(), miktar)) throw new Error(SERI_MIKTAR_KAPALI)
    this.topluYazim = true
    try {
      this.miktarYaz(kimlik, miktar, clientUid)
      k.fiyatYaz(fiyat.fiyat, fiyat.kaynak)
      k.listeIskontosunuYaz(this.izinliOneri(fiyat.oneri))
    } finally {
      this.topluYazim = false
    }
    this.toplamlarDegisti()
    return true
  }

  /**
   * Sunucu teklifini BÜTÜN sepete atomik uygular (G59/6): ya bütün kapsam içi
   * satırlar yeni fiyatı alır ya hiçbiri. Kampanya payı düşer, liste önerisi
   * yeniden yazılır; dövizli muhtelif satırlar verilen kurla çevrilir.
   */
  fiyatlariUygula(teklif: FiyatTeklifi, istenenListeUid: string | null | undefined, kurlar?: KurTanimi): FiyatUygulamaSonucu {
    const istenen = istenenListeUid ?? ''
    if (teklif.sepetAnahtari !== this.sepetAnahtari || teklif.revizyon !== this.fiyatRevizyonu || teklif.listeUid !== istenen) return fiyatHata(FiyatHataTuru.Bayat)
    if (this.icerikKilitli) return fiyatHata(FiyatHataTuru.Kilitli)
    if (this.iade) return fiyatHata(FiyatHataTuru.IadeKapali)
    if (!teklif.uygulanabilir) {
      const ilk = ilkHataliSatir(teklif)
      return teklif.neden === SATIR_HATALARI || teklif.neden === ''
        ? fiyatHata(FiyatHataTuru.SatirCozulemedi, ilk?.neden ?? teklif.neden, ilk?.mesaj ?? teklif.mesaj, ilk ? this.bul(ilk.anahtar)?.ad : undefined)
        : fiyatHata(FiyatHataTuru.ListeGecersiz, teklif.neden, teklif.mesaj)
    }
    const plan: [SepetKalemi, SatirFiyati][] = []
    const kurPlani: [SepetKalemi, Para, Para][] = []
    let disarida = 0
    for (const k of this.kalemlerDizi) {
      if (kapsamDisi(k.satir())) {
        disarida++
        if (kurlar) {
          const kp = dovizliKurPlani(k, kurlar)
          if (kp) {
            if (kp.hata) return kp.hata
            kurPlani.push([k, kp.kur, kp.fiyat])
          }
        }
        continue
      }
      const t = teklifSatiri(teklif, k.kimlik)
      if (!t) return fiyatHata(FiyatHataTuru.SatirEksik, '', '', k.ad)
      if (t.neden.length > 0 || t.fiyat === null || !t.fiyat.pozitifMi()) return fiyatHata(FiyatHataTuru.SatirCozulemedi, t.neden, t.mesaj, k.ad)
      if (k.indirimTip === IndirimTip.Tutar && k.indirimKaynak === IndirimKaynak.Manuel && k.indirimDeger.buyuk(t.fiyat.carp(k.miktar)))
        return fiyatHata(FiyatHataTuru.IndirimAsimi, '', '', k.ad)
      plan.push([k, { fiyat: t.fiyat, kaynak: t.kaynak, oneri: this.izinliOneri(t.oneri) }])
    }
    this.topluYazim = true
    try {
      for (const [k, f] of plan) {
        k.fiyatYaz(f.fiyat, f.kaynak)
        if (k.indirimKaynak === IndirimKaynak.Kampanya) {
          k.alanYaz({ indirimTip: IndirimTip.Yok, indirimDeger: Para.SIFIR, indirimKaynak: IndirimKaynak.Manuel, kampanyaUid: undefined })
        }
        k.listeIskontosunuYaz(f.oneri)
      }
      for (const [k, kur, fiyat] of kurPlani) k.kurYaz(kur, fiyat)
      this.promosyon = undefined
      this.fiyatListesiUid = teklif.listeUid.length === 0 ? undefined : teklif.listeUid
      this.fiyatListesiAdi = this.fiyatListesiUid === undefined ? undefined : teklif.listeAdi
    } finally {
      this.topluYazim = false
    }
    this.toplamlarDegisti()
    return fiyatTamam(plan.length, disarida)
  }

  /** Yalnız dövizli muhtelif satırları yeni kurla çevirir (iade ya da yalnız muhtelif sepet). */
  dovizliSatirlariKurla(kurlar: KurTanimi): FiyatUygulamaSonucu {
    if (this.icerikKilitli) return fiyatHata(FiyatHataTuru.Kilitli)
    const plan: [SepetKalemi, Para, Para][] = []
    for (const k of this.kalemlerDizi) {
      const kp = dovizliKurPlani(k, kurlar)
      if (!kp) continue
      if (kp.hata) return kp.hata
      if (k.kur !== undefined && kp.kur.esit(k.kur) && kp.fiyat.esit(k.fiyat)) continue
      plan.push([k, kp.kur, kp.fiyat])
    }
    if (plan.length === 0) return fiyatTamam()
    this.topluYazim = true
    try {
      for (const [k, kur, fiyat] of plan) k.kurYaz(kur, fiyat)
      if (!this.iade) this.promosyon = undefined
    } finally {
      this.topluYazim = false
    }
    this.toplamlarDegisti()
    return fiyatTamam(plan.length)
  }

  /** Teklif uygulanırsa sepetin toplamı (onay penceresi için); uygulanamazsa null. */
  teklifToplami(teklif: FiyatTeklifi): Para | null {
    if (!teklif.uygulanabilir) return null
    const satirlar: SepetSatiri[] = []
    for (const k of this.kalemlerDizi) {
      const s = k.satir()
      if (kapsamDisi(s)) {
        satirlar.push(s)
        continue
      }
      const t = teklifSatiri(teklif, k.kimlik)
      if (!t || t.fiyat === null || t.neden.length > 0 || !t.fiyat.pozitifMi()) return null
      const yeni = t.fiyat
      satirlar.push(
        listeIskontosuUygula(
          s.indirimKaynak === IndirimKaynak.Kampanya
            ? { ...s, fiyat: yeni, indirimTip: IndirimTip.Yok, indirimDeger: Para.SIFIR, indirimKaynak: IndirimKaynak.Manuel, kampanyaUid: undefined }
            : { ...s, fiyat: yeni },
          this.izinliOneri(t.oneri),
        ),
      )
    }
    return toplam({ ...this.goruntu(), satirlar })
  }

  fiyatKaynakSayilari(): { listeden: number; temelden: number } {
    return {
      listeden: this.kalemlerDizi.filter((k) => k.fiyatKaynagi === FIYAT_KAYNAGI_LISTE).length,
      temelden: this.kalemlerDizi.filter((k) => k.fiyatKaynagi === FIYAT_KAYNAGI_TEMEL).length,
    }
  }

  /** Satırı ekler ya da birleşebilen satırla birleştirir. */
  kalemEkle(satir: SepetSatiri): SepetKalemi {
    if (satir.dagitimSirasi < 0) throw new Error('Dağıtım sırası negatif olamaz.')
    if (!satir.miktar.pozitifMi()) throw new Error('Miktar pozitif olmalı.')
    this.degisiklikDenetle()
    if (satir.seriNolar.length > 0) {
      const { sepette } = serileriAyir(satir.seriNolar, this.satirlar())
      if (sepette.length > 0) throw new Error(`Seri ${sepette[0]} sepette zaten var.`)
    }
    const ix = birlestirmeIndeksi(this.satirlar(), satir)
    if (ix >= 0) {
      const k = this.kalemlerDizi[ix]
      this.topluYazim = true
      try {
        k.miktarYaz(k.miktar.topla(satir.miktar))
        k.sonEklemeAni = this.saat()
      } finally {
        this.topluYazim = false
      }
      this.toplamlarDegisti()
      return k
    }
    const sirali = satir.dagitimSirasi === 0 ? { ...satir, dagitimSirasi: sonrakiSira(this.satirlar()) } : satir
    const yeni = this.bagla(new SepetKalemi(sirali))
    yeni.sonEklemeAni = this.saat()
    this.kalemlerDizi.push(yeni)
    this.toplamlarDegisti()
    return yeni
  }

  bul(kimlik: string): SepetKalemi | undefined {
    return this.kalemlerDizi.find((k) => k.kimlik === kimlik)
  }

  seriler(): Set<string> {
    return sepettekiSeriler(this.satirlar())
  }

  private satirlar(): SepetSatiri[] {
    return this.kalemlerDizi.map((k) => k.satir())
  }

  private seriNoDenetle(seriNo: string | undefined, miktar: Para): string[] {
    if (seriNo === undefined) return []
    const seri = seriNo.trim()
    if (seri.length === 0) throw new Error('Boş seri numarası olamaz.')
    if (!miktar.esit(SERI_SATIR_MIKTARI)) throw new Error(SERI_CARPIM_KAPALI)
    if (this.seriler().has(seri)) throw new Error(`Seri ${seri} sepette zaten var.`)
    return [seri]
  }

  serileriYaz(kimlik: string, seriler: readonly string[]): void {
    if (this.tahsilatKilitli || this.fiyatKilitli) throw new Error('Kilitli satışın serileri değiştirilemez.')
    const k = this.bul(kimlik)
    if (!k) throw new Error('Satır bulunamadı.')
    const hata = seriDenetle(seriler, k.miktar)
    if (hata) throw new Error(hata)
    k.alanYaz({ seriNolar: [...seriler] })
    this.degisti.yay()
    this.kaliciKaydiYaz()
  }

  /** KDV %0 satıra istisna kodu yazar (KDV istisna paneli). */
  istisnaKodunuYaz(kimlik: string, kod: string): void {
    if (this.tahsilatKilitli || this.fiyatKilitli) throw new Error('Kilitli satışın istisna kodu değiştirilemez.')
    const k = this.bul(kimlik)
    if (!k) throw new Error('Satır bulunamadı.')
    if (k.kdvOrani !== 0 || !kod.trim()) throw new Error('Kod yalnız KDV %0 satıra yazılır.')
    k.alanYaz({ kdvIstisnaKodu: kod.trim() })
    this.degisti.yay()
    this.kaliciKaydiYaz()
  }

  /**
   * Miktarı yazar. 0 ya da eksi satırı siler; azalış iz bırakır (`clientUid`
   * sunucuya anında yazılan iptal izinin anahtarıdır).
   */
  miktarYaz(kimlik: string, miktar: Para, clientUid?: string): void {
    const k = this.bul(kimlik)
    if (!k) return
    this.degisiklikDenetle()
    if (!miktar.pozitifMi()) {
      this.kalemSil(kimlik, clientUid)
      return
    }
    if (seriMiktarKilitli(k.satir(), miktar)) throw new Error(SERI_MIKTAR_KAPALI)
    if (miktar.kucuk(k.miktar)) {
      const fark = k.miktar.cikar(miktar)
      this.iptaller.push({ ad: k.ad, tur: PosIptalTuru.Azaltildi, miktar: fark, tutar: yuvarla(k.fiyat.carp(fark)), an: this.saat().toISOString(), clientUid: clientUid ?? '' })
    }
    k.miktarYaz(miktar)
    this.toplamlarDegisti()
  }

  kalemSil(kimlik: string, clientUid?: string): void {
    const k = this.bul(kimlik)
    if (!k) return
    this.degisiklikDenetle()
    this.iptaller.push({ ad: k.ad, tur: PosIptalTuru.Silindi, miktar: k.miktar, tutar: yuvarla(k.fiyat.carp(k.miktar)), an: this.saat().toISOString(), clientUid: clientUid ?? '' })
    this.kalemlerDizi.splice(this.kalemlerDizi.indexOf(k), 1)
    this.toplamlarDegisti()
  }

  /** Satıra elle indirim (dövizli muhtelif satırda tutar indirimi yok). */
  kalemIndirimi(kimlik: string, tip: IndirimTip, deger: Para): void {
    const k = this.bul(kimlik)
    if (!k) return
    if (k.dovizliMuhtelif && tip === IndirimTip.Tutar) throw new Error(dovizliTutarIndirimiMesaji(k.ad))
    this.degisiklikDenetle()
    this.topluYazim = true
    try {
      k.elleIndirimYaz(tip, deger)
    } finally {
      this.topluYazim = false
    }
    this.toplamlarDegisti()
  }

  kalemPersoneli(kimlik: string, personelUid: string | undefined, personelAd: string | undefined): void {
    const k = this.bul(kimlik)
    if (!k) return
    k.alanYaz({ personelUid, personelAd })
    this.degisti.yay()
  }

  /** Fiş (başlık) indirimi. */
  fisIndirimi(tip: IndirimTip, deger: Para): void {
    this.degisiklikDenetle()
    this.indirimTip = tip
    this.indirimDeger = tip === IndirimTip.Yok ? Para.SIFIR : deger
    this.toplamlarDegisti()
  }

  /** Son satırın miktarını bir artırır (F4); seri satırında kullanılmaz. */
  sonKalemiTekrarla(): SepetKalemi | null {
    const son = this.kalemlerDizi.at(-1)
    if (!son || seriSatiriMi(son.satir())) return null
    this.degisiklikDenetle()
    this.topluYazim = true
    try {
      son.miktarYaz(son.miktar.topla(Para.oku('1')))
      son.sonEklemeAni = this.saat()
    } finally {
      this.topluYazim = false
    }
    this.toplamlarDegisti()
    return son
  }

  /**
   * Sunucunun çözdüğü tek promosyonun KDV hariç satır paylarını yazar (G17).
   * Pay KDV dahil tutar indirimi olur; elle ya da liste indirimli satıra
   * dokunulmaz. Revizyon artmaz (fiyat bağlamı değişmedi).
   */
  kampanyaUygula(netPaylar: ReadonlyMap<string, Para>, promosyon: SepetPromosyonu | null): void {
    if (this.icerikKilitli) return
    this.revizyonDondur = true
    this.topluYazim = true
    try {
      for (const k of this.kalemlerDizi) {
        const pay = netPaylar.get(k.kimlik) ?? Para.SIFIR
        if (!pay.pozitifMi() || promosyon === null) {
          if (k.indirimKaynak !== IndirimKaynak.Kampanya) continue
          k.alanYaz({ indirimTip: IndirimTip.Yok, indirimDeger: Para.SIFIR, indirimKaynak: IndirimKaynak.Manuel, kampanyaUid: undefined })
          continue
        }
        if (k.indirimTip !== IndirimTip.Yok && k.indirimKaynak !== IndirimKaynak.Kampanya) continue
        k.alanYaz({
          indirimKaynak: IndirimKaynak.Kampanya,
          indirimTip: IndirimTip.Tutar,
          indirimDeger: pay.carpBolYuvarla(YUZ.topla(Para.sayidan(k.kdvOrani)), YUZ, 2),
          kampanyaUid: promosyon.uid,
        })
      }
      this.promosyon = promosyon ?? undefined
    } finally {
      this.topluYazim = false
    }
    try {
      this.toplamlarDegisti()
    } finally {
      this.revizyonDondur = false
    }
  }

  /** Satış bitti ya da vazgeçildi: sepet ve bütün damgalar temizlenir. */
  temizle(): void {
    const oncekiListe = this.fiyatListesiUid
    const oncekiAd = this.fiyatListesiAdi
    this.kalemlerDizi.length = 0
    this.iptaller.length = 0
    this.indirimTip = IndirimTip.Yok
    this.indirimDeger = Para.SIFIR
    this.askiUid = undefined
    this.askiNo = undefined
    this.askiOdemeNiyeti = []
    this.kuponDegeri = ''
    this.promosyon = undefined
    this.musteriDegeri = null
    this.fiyatListesiUid = undefined
    this.fiyatListesiAdi = undefined
    this.tahsilat = undefined
    this.toplamlarDegisti()
    this.tahsilatAnahtariDegeri = undefined
    this.temizlendi.yay(oncekiListe, oncekiAd)
  }

  private bagla(k: SepetKalemi): SepetKalemi {
    k.bildir = () => this.toplamlarDegisti()
    return k
  }

  private toplamlarDegisti(): void {
    if (this.topluYazim) return
    if (!this.revizyonDondur) this.fiyatRevizyonu++
    if (!this.tahsilatKilitli) this.tahsilatAnahtariDegeri = undefined
    this.degisti.yay()
  }
}

/** Dövizli muhtelif satırın yeni kurla planı; satır dövizli muhtelif değilse null. */
function dovizliKurPlani(k: SepetKalemi, kurlar: KurTanimi): { kur: Para; fiyat: Para; hata: FiyatUygulamaSonucu | null } | null {
  const s = k.satir()
  if (!dovizliMuhtelif(s) || !s.dovizFiyati) return null
  const kur = kurlar.satisKuru(s.dovizKodu)
  const fiyat = tlKarsiligi(s.dovizFiyati, kur)
  if (!fiyat.pozitifMi()) return { kur, fiyat, hata: fiyatHata(FiyatHataTuru.SatirCozulemedi, 'ZERO_PRICE', '', k.ad) }
  if (k.indirimTip === IndirimTip.Tutar && k.indirimKaynak === IndirimKaynak.Manuel && k.indirimDeger.buyuk(fiyat.carp(k.miktar)))
    return { kur, fiyat, hata: fiyatHata(FiyatHataTuru.IndirimAsimi, '', '', k.ad) }
  return { kur, fiyat, hata: null }
}
