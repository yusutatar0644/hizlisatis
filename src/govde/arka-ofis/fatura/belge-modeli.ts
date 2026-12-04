// BELGE FORMU MODELİ — Hızlı Satış `BelgeSayfaModeli` + `FaturaSayfaModeli` + `PosEvrakSayfaModeli` /
// `SatisFaturaSayfaModeli` karşılığı (saf TypeScript, DOM bilmez — Y3).
//
// Açılış tohumları (ödeme koşulları, döviz birimleri, firma kurları, kasa/banka) okunur; düşen okuma
// açılış hatası olur ve KAYDI KİLİTLER (sessiz boş katalog yok). Yeni belgede cari tohumlanır,
// düzeltmede kesin belge okunur. Tutarlar sunucu önizlemesinden gelir (G2/G7): form her değişiklikte
// hesap girdisini kurar, girdi değiştiyse önizleme yeniden sorulur; kayıt yalnız önizlenen girdiyle
// ve önizlenen sayılarla yapılır (`hesapSonucunuUygula`). Belirsiz sonuçta kayıt yinelenmez.
//
// Varyant: 'pos' (POS evrakı düzeltmesi; carisiz okunan belge carisiz kalır) · 'satis' (satış faturası).
import { Para } from '@/govde/ortak/para'
import type { FaturaGirdisi, FaturaHesabi, FaturaOdemeGirdisi, FaturaSatirGirdisi, InvoiceWire, IskontoArtirimBeyani, SatirHesapBeyani } from '@/tel/api/fatura'
import { girdiSatirHesaplari, hesapSonucunuUygula } from '@/tel/api/fatura'
import type { BelgeEtiketi } from '@/tel/api/belge-etiketi'
import {
  KDV_DURUMU, ODEME_DURUMU, ODEME_TIPI, KAPIDA_YONTEMI, URUN_ALANI, LISTE_ISKONTOSU_ETIKETI,
  altIskontoEngeli, evrakKuruSec, kdvModuCoz, listeOnerisiUygula, odemeHesapTipi, odemeTipi, odemeYontemi, paraGoster,
  seriListesi, seriTakipli, telUrunAlanlari, yeniSatir, birimSecenekleriKur,
  type EvrakAltIskontosu, type EvrakIskontosu, type EvrakSatiri, type EvrakVergisi, type FaturaOdemesi, type KdvModu,
  type ListeIskontoOnerisi, type OdemeTipi, type BirimSecenegi,
} from './belge-tipleri'

// ── kaynak sözleşmesi (tel uygular) ─────────────────────────────────────────────────────────────

export interface OdemeKosulu {
  uid: string
  ad: string
  vadeGunu: number
  sira: number
  varsayilan: boolean
  aktif: boolean
}

export interface DovizBirimi {
  /** curCode (1 = TL). */
  kod: number
  ad: string
  secili: boolean
}

export interface FirmaKuru {
  kod: number
  alis: Para
  satis: Para
}

export interface OdemeHesabi {
  uid: string
  ad: string
  tip: 'kasa' | 'banka'
}

export interface BelgeCarisi {
  uid: string
  ad: string
  vergiNo: string
  vergiDairesi: string
  adres: string
  ilce: string
  sehir: string
  postaKodu: string
  ulke: string
  gsm: string
  eposta: string
  odemeKosuluUid: string
  sorumluPersonelUid: string
}

export type BarkodAlani = 'barkod' | 'urunKodu' | 'ureticiKodu'

/** Okutma/kod/Ürün Ara ile çözülen kart. */
export interface CozulenUrun {
  uid: string
  ad: string
  urunKodu: string
  marka: string
  model: string
  ureticiKodu: string
  barkod: string
  /** Okutulan birim (koli barkodunda Koli) ve taban birime çarpanı. */
  birim: string
  carpan: number
  tabanBirim: string
  kdv: number | null
  kartTipi: number
  aktif: boolean
  takipYontemi: number | null
}

export interface FiyatBaglami {
  partnerUid: string
  paymentTermUid: string
  date: string
  kdvDahil: boolean
  /** 0 = kartın parasında (döviz modülü açık), 1 = TL. */
  curCode: number
}

export interface SatirFiyatCozumu {
  /** null = çözülemedi. */
  fiyat: Para | null
  /** Fiyatın parası (kod adı: "TL", "USD"). */
  para: string
  listeIskontosu: ListeIskontoOnerisi | null
}

export interface BelgeKaynagi {
  odemeKosullari(): Promise<OdemeKosulu[]>
  dovizBirimleri(): Promise<DovizBirimi[]>
  dovizKurlari(): Promise<FirmaKuru[]>
  odemeHesaplari(): Promise<OdemeHesabi[]>
  cariGetir(uid: string): Promise<BelgeCarisi | null>
  belgeGetir(uid: string): Promise<InvoiceWire | null>
  hesapla(g: FaturaGirdisi): Promise<FaturaHesabi>
  /** Yeni (uid null) ya da düzeltme kaydı; hata fırlatır. */
  kaydet(g: FaturaGirdisi, uid: string | null): Promise<{ uid: string; belgeNo: string }>
  /** Hata sonucu belirsiz mi (yanıt kayboldu — sunucuda uygulanmış olabilir). */
  belirsizMi(e: unknown): boolean
  urunCoz(alan: BarkodAlani, deger: string): Promise<CozulenUrun | null>
  /** Girdiyle hizalı; çözülemeyen satır fiyatı null. */
  fiyatCoz(urunler: { uid: string; miktar: number }[], baglam: FiyatBaglami): Promise<SatirFiyatCozumu[]>
  urunBirimleri(urunUid: string): Promise<BirimSecenegi[]>
  cariOdemeKosuluAta(cariUid: string, kosulUid: string): Promise<void>
}

export type BildirimTuru = 'hata' | 'uyari' | 'basari' | 'bilgi'

export interface BelgeAcilisi {
  kip: 'yeni' | 'duzeltme'
  tur: number
  cariUid?: string
  belgeUid?: string
}

export interface BelgeModeliSecenekleri {
  varyant: 'pos' | 'satis'
  acilis: BelgeAcilisi
  kaynak: BelgeKaynagi
  /** Döviz modülü açık mı (G69). */
  dovizAcik: boolean
  /** Tür adı (katalogdan). */
  turAdi: (tur: number) => string | undefined
  bildir?: (tur: BildirimTuru, mesaj: string) => void
  /** Önizleme gecikmesi (ms). */
  gecikme?: number
  bugun?: () => Date
  yeniUid?: () => string
}

export interface KosulOnayi {
  uid: string
  ad: string
  yenilenecek: number
  korunan: number
  hatirlanabilir: boolean
}

export interface AcilisHatasi {
  kaynak: string
  mesaj: string
  kayit: boolean
}

export type OnizlemeDurumu =
  | { durum: 'yok' }
  | { durum: 'bekliyor'; ozet: string }
  | { durum: 'hazir'; ozet: string; sonuc: FaturaHesabi }
  | { durum: 'hata'; ozet: string; hata: string }

/** Satırın gösterilen sunucu kırılımı. */
export interface SatirKirilimi {
  brut: Para
  iskonto: Para
  artirim: Para
  matrah: Para
  ekVergi: Para
  kdv: Para
  tevkifat: Para
  netVergili: Para
}

export interface BelgeKirilimi extends SatirKirilimi {
  /** KDV oranı → tutar (oran sırasıyla). */
  kdvOranlari: { oran: number; tutar: Para }[]
}

/** Uygunluk (D29): uygun değilse kayıt kilitlidir. */
export interface HesapUygunlugu {
  sorunlar: string[]
}

export const POS_EVRAKI_TURLERI: ReadonlySet<number> = new Set([1021, 1044, 1117, 1045])
export const POS_FATURALARI: ReadonlySet<number> = new Set([1021, 1117])
/** Carisiz düzeltilebilen türler (Core `CarisizKapaliFaturaSQL`). */
export const CARISIZ_TURLER: ReadonlySet<number> = new Set([1019, 1021, 1117, 1044, 1045])

const BIR = Para.oku('1')
const DORT_HANE = /^[0-9]{4}$/

function ikiHane(n: number): string {
  return String(n).padStart(2, '0')
}

function isoTarih(d: Date): string {
  return `${d.getFullYear()}-${ikiHane(d.getMonth() + 1)}-${ikiHane(d.getDate())}`
}

function gunEkle(tarih: string, gun: number): string {
  const [y, a, g] = tarih.split('-').map(Number)
  return isoTarih(new Date(y, a - 1, g + gun))
}

function kurParasi(metin: string | undefined, sayi: number): Para {
  if (metin) return Para.oku(metin)
  return Number.isFinite(sayi) && sayi > 0 ? Para.oku(String(sayi)) : Para.SIFIR
}

function paraAdi(kod: number, katalog: (kod: number) => string): string {
  const a = katalog(kod)
  return !a || a === 'TRY' ? 'TL' : a
}

/** Tek bilinmeyen kodlu evrak ayrımı yerine sınır: büyük harf ilk harf. */
function buyukBas(s: string): string {
  return s.length ? s[0].toLocaleUpperCase('tr-TR') + s.slice(1) : s
}

function bigintJson(_: string, v: unknown): unknown {
  return typeof v === 'bigint' ? v.toString() : v
}

/** Kod adı ↔ curCode kataloğu (enjekte; tel `doviz.ts` aynası). */
export interface DovizKatalogu {
  ad(kod: number): string
  kod(ad: string): number
}

export class BelgeModeli {
  readonly varyant: 'pos' | 'satis'
  readonly kip: 'yeni' | 'duzeltme'
  tur: number
  belgeUid: string | null
  belgeRevizyonu: bigint | undefined
  cariUid = ''
  vardiyaUid = ''
  private readonly acilisCariUid: string | null
  private readonly kaynak: BelgeKaynagi
  private readonly katalog: DovizKatalogu
  private readonly secenek: BelgeModeliSecenekleri
  readonly istemciUid: string

  meta = {
    tarih: '', saat: '', evrakNo: '', kdvDurumu: KDV_DURUMU.Haric as string, odemeKosuluUid: '', para: 'TL',
    not: '', saticiUid: '', istisnaKodu: '', vadeTarihi: '' as string,
  }
  etiketler: BelgeEtiketi[] = []
  cari = { unvan: '', vergiNo: '', vergiDairesi: '', adres: '', ilce: '', sehir: '', postaKodu: '', ulke: 'Türkiye' }
  sevk = { farkli: false, adres: '', ilce: '', sehir: '', postaKodu: '', ulke: 'Türkiye' }
  iletisim = { telefon: '', eposta: '', kargoFirma: '', kargoKod: '', kargoNot: '' }
  notlar: string[] = []
  satirlar: EvrakSatiri[] = []
  altIskontolar: EvrakAltIskontosu[] = []
  kurlar: Record<string, { alis: Para; satis: Para }> = {}
  odemeler: FaturaOdemesi[] = []
  odemeDurumu: string = ODEME_DURUMU.Acik

  odemeKosullari: OdemeKosulu[] = []
  dovizAdlari: string[] = ['TL']
  odemeHesaplari: OdemeHesabi[] = []
  cariKaydi: BelgeCarisi | null = null
  /** Okunan belgede korunan ve aynen geri giden damgalar. */
  private korunan: { posSessionUid?: string; salesChannelUid?: string; orderingUid?: string } = {}

  acilisHatalari: AcilisHatasi[] = []
  yukleniyor = false
  mesgul = false
  goruntuleme = false
  sonucBelirsiz: string | null = null
  onizleme: OnizlemeDurumu = { durum: 'yok' }
  uygunluk: HesapUygunlugu = { sorunlar: [] }
  private gosterilenHesap: FaturaHesabi | null = null
  private kayitliHesap: FaturaHesabi | null = null
  private okunanCarisiz = false
  private temizImza = ''
  private sonId = 0
  private sonOdemeId = 5000
  private nesil = 0
  private zamanlayici: ReturnType<typeof setTimeout> | null = null
  private yerlesmeBekleyenleri: (() => void)[] = []
  private dinleyiciler = new Set<() => void>()
  private surumNo = 0
  private atildi = false

  constructor(secenek: BelgeModeliSecenekleri, katalog: DovizKatalogu) {
    this.secenek = secenek
    this.varyant = secenek.varyant
    this.kip = secenek.acilis.kip
    this.tur = secenek.acilis.tur
    this.kaynak = secenek.kaynak
    this.katalog = katalog
    this.belgeUid = secenek.acilis.kip === 'duzeltme' ? secenek.acilis.belgeUid ?? null : null
    this.acilisCariUid = secenek.acilis.kip === 'yeni' ? secenek.acilis.cariUid ?? null : null
    if (this.varyant === 'pos' && this.kip !== 'duzeltme') throw new Error('POS evrakı yalnız düzeltme kipinde açılır.')
    this.istemciUid = this.kip === 'duzeltme' ? '' : (secenek.yeniUid ?? (() => crypto.randomUUID()))()
    const bugun = (secenek.bugun ?? (() => new Date()))()
    this.meta.tarih = isoTarih(bugun)
    this.meta.saat = `${ikiHane(bugun.getHours())}:${ikiHane(bugun.getMinutes())}`
  }

  // ── abonelik ────────────────────────────────────────────────────────────────────────────────

  abone(f: () => void): () => void {
    this.dinleyiciler.add(f)
    return () => this.dinleyiciler.delete(f)
  }

  get surum(): number {
    return this.surumNo
  }

  private bildirimYenile(): void {
    this.surumNo++
    for (const f of this.dinleyiciler) f()
  }

  private bildir(tur: BildirimTuru, mesaj: string): void {
    this.secenek.bildir?.(tur, mesaj)
  }

  dispose(): void {
    this.atildi = true
    if (this.zamanlayici) clearTimeout(this.zamanlayici)
    this.dinleyiciler.clear()
  }

  // ── adlar ───────────────────────────────────────────────────────────────────────────────────

  get turAdi(): string {
    const ad = this.secenek.turAdi(this.tur)
    if (this.varyant === 'pos') return ad ?? 'POS Evrakı'
    return ad ?? 'Satış Faturası'
  }

  get kayitAdi(): string {
    return this.varyant === 'pos' ? 'POS evrakı' : 'fatura'
  }

  get kdvModu(): KdvModu {
    return kdvModuCoz(this.meta.kdvDurumu)
  }

  /** Bu formun türleri (`SATIS_YONLU_TURLER`) satış ailesindedir (G3): evrak kuru SATIŞ kurudur. */
  get kurAlisYonu(): boolean {
    return false
  }

  /** Ödeme bloğunun başlığı: cari alacaklanıyorsa ya da borcun iadesiyse "Ödeme", aksi "Tahsilat". */
  get odemePaneliEtiketi(): string {
    return this.tur === 1020 || this.tur === 1117 || this.tur === 1045 ? 'Ödeme' : 'Tahsilat'
  }

  get carisizKalir(): boolean {
    return this.varyant === 'pos' && this.cariUid.length === 0 && this.okunanCarisiz && CARISIZ_TURLER.has(this.tur)
  }

  private get carisizKayitKabul(): boolean {
    return this.varyant === 'pos' && this.kip === 'duzeltme' && this.carisizKalir
  }

  get acilisEksik(): boolean {
    return this.acilisHatalari.length > 0
  }

  get acilisKilidi(): string | null {
    if (!this.acilisHatalari.length) return null
    return this.acilisHatalari.map(h => h.mesaj).join(' ')
  }

  get goruntulemeUyarisi(): string | null {
    return this.goruntuleme ? "Bu belge kapıda ödeme taşıdığı için Ticari'den düzeltilir." : null
  }

  // ── açılış ──────────────────────────────────────────────────────────────────────────────────

  async acilis(): Promise<void> {
    this.yukleniyor = true
    this.bildirimYenile()
    try {
      await this.tohumlar(false)
      await this.kayitYukle()
      this.varsayilanlar()
      if (this.kip === 'duzeltme') this.temizle()
    } finally {
      this.yukleniyor = false
      this.degisiklik()
    }
  }

  /** Düşen okumaları yeniden dener; okunmuş belge yeniden okunmaz (kullanıcının değişikliği ezilmez). */
  async acilisYenidenDene(): Promise<void> {
    if (this.yukleniyor || !this.acilisHatalari.length) return
    const kayitDahil = this.acilisHatalari.some(h => h.kayit)
    this.acilisHatalari = []
    const dokunulmadi = this.imza() === this.temizImza
    this.yukleniyor = true
    this.bildirimYenile()
    try {
      await this.tohumlar(true)
      if (kayitDahil) await this.kayitYukle()
      this.varsayilanlar()
      if (this.kip === 'duzeltme' && (kayitDahil || dokunulmadi)) this.temizle()
    } finally {
      this.yukleniyor = false
      this.degisiklik()
    }
  }

  private acilisHatasiYaz(kaynak: string, mesaj: string, kayit = false): void {
    this.acilisHatalari = [...this.acilisHatalari, { kaynak, mesaj, kayit }]
    this.bildirimYenile()
  }

  private async oku<T>(kaynak: string, getir: () => Promise<T[]>): Promise<T[]> {
    try {
      return await getir()
    } catch (e) {
      this.acilisHatasiYaz(kaynak, `${buyukBas(kaynak)} okunamadı: ${(e as Error).message ?? String(e)}`)
      return []
    }
  }

  private async tohumlar(yeniden: boolean): Promise<void> {
    const [kosullar, birimler, kurlar, hesaplar] = await Promise.all([
      this.oku('ödeme koşulları', () => this.kaynak.odemeKosullari()),
      this.oku('döviz birimleri', () => this.kaynak.dovizBirimleri()),
      this.oku('döviz kurları', () => this.kaynak.dovizKurlari()),
      this.oku('kasa/banka listesi', () => this.kaynak.odemeHesaplari()),
    ])
    this.odemeKosullari = kosullar.filter(k => k.aktif).sort((a, b) => a.sira - b.sira)
    this.odemeHesaplari = hesaplar
    const secili = birimler.filter(b => b.secili).sort((a, b) => a.kod - b.kod).map(b => (b.ad === 'TRY' ? 'TL' : b.ad))
    this.dovizAdlari = !this.secenek.dovizAcik || secili.length === 0 ? ['TL'] : [...new Set(secili)]
    if (Object.keys(this.kurlar).length === 0 || yeniden) {
      if (!this.kurlar.TL) this.kurlar.TL = { alis: BIR, satis: BIR }
      const firma = new Map(kurlar.map(k => [k.kod, k]))
      for (const b of birimler.filter(b => b.secili || firma.has(b.kod))) {
        const kod = b.ad === 'TRY' ? 'TL' : b.ad
        const mevcut = this.kurlar[kod]
        if (kod === 'TL' || (mevcut && (!mevcut.alis.sifirMi() || !mevcut.satis.sifirMi()))) continue
        const f = firma.get(b.kod)
        this.kurlar[kod] = f ? { alis: f.alis, satis: f.satis } : { alis: Para.SIFIR, satis: Para.SIFIR }
      }
    }
  }

  private async kayitYukle(): Promise<void> {
    if (this.kip === 'yeni' && this.acilisCariUid) await this.cariTohumla(this.acilisCariUid)
    else if (this.kip === 'duzeltme' && this.belgeUid) await this.belgeYukle(this.belgeUid)
  }

  private async cariTohumla(uid: string): Promise<void> {
    let m: BelgeCarisi | null
    try {
      m = await this.kaynak.cariGetir(uid)
    } catch (e) {
      const mesaj = 'Cari yüklenemedi: ' + (e as Error).message
      this.acilisHatasiYaz('cari kartı', mesaj, true)
      this.bildir('hata', mesaj)
      return
    }
    if (!m) {
      const mesaj = 'Cari bulunamadı — kart silinmiş olabilir.'
      this.acilisHatasiYaz('cari kartı', mesaj, true)
      this.bildir('hata', mesaj)
      return
    }
    this.cariKaydi = m
    this.cariUid = m.uid
    Object.assign(this.cari, {
      unvan: m.ad, vergiNo: m.vergiNo, vergiDairesi: m.vergiDairesi, adres: m.adres, ilce: m.ilce, sehir: m.sehir,
      postaKodu: m.postaKodu, ulke: m.ulke || 'Türkiye',
    })
    this.iletisim.telefon = m.gsm
    this.iletisim.eposta = m.eposta
  }

  private async belgeYukle(uid: string): Promise<void> {
    let b: InvoiceWire | null
    try {
      b = await this.kaynak.belgeGetir(uid)
    } catch (e) {
      const mesaj = `${this.turAdi} yüklenemedi: ` + (e as Error).message
      this.acilisHatasiYaz(this.turAdi.toLocaleLowerCase('tr-TR'), mesaj, true)
      this.bildir('hata', mesaj)
      return
    }
    if (!b) {
      const mesaj = `${this.turAdi} bulunamadı — silinmiş olabilir.`
      this.acilisHatasiYaz(this.turAdi.toLocaleLowerCase('tr-TR'), mesaj, true)
      this.bildir('hata', mesaj)
      return
    }
    this.belgeOku(b)
  }

  /** Okunan belgenin aileye uygunluğu: POS formu POS dışı belgeyi, fatura formu POS belgesini açmaz. */
  private belgeOku(b: InvoiceWire): void {
    const tur = b.transType
    if (this.varyant === 'pos') {
      const carisizKapali = !b.partnerUid && CARISIZ_TURLER.has(tur)
      if (tur > 0 && !POS_EVRAKI_TURLERI.has(tur) && !carisizKapali) {
        const mesaj = `Bu belge POS evrakı değil (${this.secenek.turAdi(tur) ?? tur}) — kendi formunda açın.`
        this.acilisHatasiYaz('POS evrakı', mesaj, true)
        this.bildir('hata', mesaj)
        return
      }
      this.okunanCarisiz = !b.partnerUid
    } else if (POS_EVRAKI_TURLERI.has(tur)) {
      const mesaj = `${this.secenek.turAdi(tur) ?? tur} fatura formunda açılmaz — POS evrakı düzeltme formunda açılır.`
      this.acilisHatasiYaz(this.turAdi.toLocaleLowerCase('tr-TR'), mesaj, true)
      this.bildir('uyari', mesaj)
      return
    }
    this.belgeyiForma(b)
    this.odemeDurumu = ODEME_DURUMU.Acik
    this.goruntuleme = b.payments.some(p => p.method === KAPIDA_YONTEMI)
    this.odemeler = b.payments.map(p => ({
      id: ++this.sonOdemeId,
      tip: odemeTipi(p.method),
      hesapUid: p.payAccountUid,
      hesap: this.odemeHesaplari.find(h => h.uid === p.payAccountUid)?.ad ?? '',
      aciklama: p.description,
      tutar: p.amount,
      doviz: paraAdi(p.curCode, this.katalog.ad),
      kur: p.exchRateText || (p.exchRate ? String(p.exchRate) : null),
      kurParasi: paraAdi(p.curCode, this.katalog.ad),
      kaynakKimligi: p.uid ?? '',
      kaynakRevizyonu: p.documentRevision,
      kargoCariAdi: p.carrierPartnerName ?? '',
    }))
  }

  private belgeyiForma(b: InvoiceWire): void {
    this.belgeRevizyonu = b.documentRevision
    if (b.transType > 0) this.tur = b.transType
    this.cariUid = b.partnerUid ?? ''
    this.vardiyaUid = b.posSessionUid ?? ''
    this.korunan = { posSessionUid: b.posSessionUid, salesChannelUid: b.salesChannelUid, orderingUid: b.orderingUid }
    const m = this.meta
    m.evrakNo = b.docNum
    if (b.issueDate) m.tarih = b.issueDate
    if (b.issueTime) m.saat = b.issueTime.slice(0, 5)
    m.vadeTarihi = b.dueDate ?? ''
    m.kdvDurumu = b.vatIncluded ? KDV_DURUMU.Dahil : KDV_DURUMU.Haric
    m.odemeKosuluUid = b.paymentTermUid ?? ''
    m.para = paraAdi(b.curCode, this.katalog.ad)
    m.not = b.docNote
    m.saticiUid = b.personnelUid ?? ''
    m.istisnaKodu = b.lines.find(l => l.hesap?.istisnaKodu)?.hesap?.istisnaKodu ?? ''
    this.etiketler = b.etiketler ?? []
    Object.assign(this.cari, {
      unvan: b.partnerName || b.compName, vergiNo: b.taxNumber, vergiDairesi: b.taxOffice, adres: b.invoiceAddress,
      ilce: b.invoiceDistrict, sehir: b.invoiceCity, postaKodu: b.invoicePostalCode, ulke: b.invoiceCountry || 'Türkiye',
    })
    Object.assign(this.sevk, {
      farkli: !!b.despatchAddress, adres: b.despatchAddress, ilce: b.despatchDistrict, sehir: b.despatchCity,
      postaKodu: b.despatchPostalCode, ulke: b.despatchCountry || 'Türkiye',
    })
    Object.assign(this.iletisim, {
      telefon: b.phone, eposta: b.email, kargoFirma: b.shipperCompName, kargoKod: b.trackingCode, kargoNot: b.shippingNote,
    })
    this.notlar = b.notes.map(n => n.note)
    this.altIskontolar = (b.belgeKayitlari ?? []).map(k => ({
      id: ++this.sonId, oranli: k.oranli, deger: Para.oku(k.deger || '0'), artirim: !!k.artirim, gerekce: k.gerekce ?? '',
    }))
    for (const k of b.exchRates) {
      const kod = paraAdi(k.curCode, this.katalog.ad)
      const kur = kurParasi(k.exchRateText, k.exchRate)
      this.kurlar[kod] = { alis: kur, satis: kur }
    }
    this.satirlar = b.lines.map((l, i) => {
      const s = yeniSatir(++this.sonId, 'Ticari Mal')
      const h = l.hesap
      const parametreli = (l.params?.length ?? 0) > 0
      Object.assign(s, {
        sira: i + 1, urunUid: l.productUid, barkod: l.barcode, ad: l.productName, urunKodu: l.productCode ?? '',
        miktar: l.quantity, birim: l.unit, carpim: l.multiply || 1,
        fiyat: parametreli ? l.priceBase ?? l.price : l.price,
        bilesikFiyat: parametreli ? l.price : null,
        doviz: paraAdi(l.curCode, this.katalog.ad),
        satirKuru: kurParasi(l.exchRateText, l.exchRate),
        kurKaynagi: l.kurKaynagi ?? 0,
        kdv: h ? Number(h.kdvOrani) : kdvOraniTuret(l.taxAmount, l.taxExclAmount),
        tevkifatKodu: h?.tevkifatKodu ?? null,
        setGrubu: l.bundleUid ?? '', setUrunUid: l.bundleProductUid ?? '',
        setPayi: l.bundleUid ? l.taxInclAmount : null,
        faturaSatirUid: l.uid, dagitimSirasi: l.allocationSequence ?? 0,
        siparisSatirUid: l.orderLineUid ?? '', irsaliyeSatirUid: l.despatchLineUid ?? '',
        kaynakFaturaSatirUid: l.srcInvoiceLineUid ?? '', kaynakli: !!l.kaynakli,
        istisnaKodu: l.kaynakli ? h?.istisnaKodu ?? '' : '',
        marka: l.brandName ?? '', model: l.modelName ?? '', ureticiKodu: l.mfrCode ?? '', urunAlaniGonder: URUN_ALANI.Hepsi,
        parametreler: (l.params ?? []).map(p => ({ paramKey: p.paramKey, numValue: p.numValue })),
      } satisfies Partial<EvrakSatiri>)
      if (h) {
        s.iskontolar = h.kayitlar.map((k, j) => ({
          id: ++this.sonId,
          etiket: k.fiyatListesiUid ? LISTE_ISKONTOSU_ETIKETI : `İsk ${j + 1}`,
          oranli: k.oranli, deger: Para.oku(k.deger || '0'),
          fiyatListesiUid: k.fiyatListesiUid ?? '', fiyatListesiSatirUid: k.fiyatListesiSatirUid ?? '',
        }))
        s.vergiler = (h.vergiler ?? []).map(v => ({
          id: ++this.sonId, kod: v.kod, etiket: v.kod, bicim: v.bicim, deger: Para.oku(v.deger || '0'),
          vergiMiktari: v.miktar ?? null, istisnaKodu: v.istisnaKodu ?? null,
        }))
      }
      return s
    })
    // Kayıtlı kırılım: önizleme gelene dek ekranda belgenin sunucudaki damgası yazar (istemci ön hesabı yok).
    const tevkifatToplam = (b.vergiOzeti ?? []).filter(v => v.tur === 3).reduce((a, v) => a.topla(v.tutar), Para.SIFIR)
    this.kayitliHesap = {
      donustu: false,
      belgeKayitTutarlari: undefined,
      satirlar: b.lines.map(l => ({
        brut: l.amount, iskonto: l.discountAmount, artirim: l.chargeAmount ?? Para.SIFIR, matrah: l.taxExclAmount,
        kdv: l.taxAmount, vergiDahil: l.taxInclAmount, odenecek: l.payableAmount ?? l.taxInclAmount, tevkifat: Para.SIFIR,
      })),
      toplam: {
        brut: b.taxExcTotalAmount, iskonto: b.discountAmount, artirim: b.chargeAmount ?? Para.SIFIR, matrah: b.taxExcAmount,
        kdv: b.taxAmount, vergiDahil: b.taxIncAmount, odenecek: b.payableAmount ?? b.taxIncAmount, tevkifat: tevkifatToplam,
      },
    }
    this.gosterilenHesap = this.kayitliHesap
  }

  /** Ayrı kur komutundan sonra kayıtlı belgeyi yeniden okur (yalnız temiz formda). */
  kurKomutuSonucunuOku(b: InvoiceWire): void {
    if (this.kirliMi() || b.uid !== this.belgeUid) throw new Error('Kur komutu sonucu bu faturaya uygulanamıyor. Faturayı yeniden açın.')
    this.belgeOku(b)
    this.temizle()
    this.degisiklik()
  }

  private varsayilanlar(): void {
    if (this.kip !== 'duzeltme' && !this.meta.odemeKosuluUid && this.odemeKosullari.length > 0) {
      const ck = this.cariKaydi?.odemeKosuluUid ?? ''
      this.meta.odemeKosuluUid = ck && this.odemeKosullari.some(k => k.uid === ck)
        ? ck
        : this.odemeKosullari.find(k => k.varsayilan)?.uid ?? ''
    }
    if (!this.meta.saticiUid && this.cariKaydi?.sorumluPersonelUid) this.meta.saticiUid = this.cariKaydi.sorumluPersonelUid
  }

  // ── satırlar ────────────────────────────────────────────────────────────────────────────────

  yeniId(): number {
    return ++this.sonId
  }

  yeniSatir(cins = 'Ticari Mal'): EvrakSatiri {
    const s = yeniSatir(++this.sonId, cins)
    s.faturaSatirUid = (this.secenek.yeniUid ?? (() => crypto.randomUUID()))()
    s.sira = this.satirlar.length + 1
    return s
  }

  satirEkle(satir: EvrakSatiri): void {
    if (satir.dagitimSirasi < 0) throw new Error('Satır dağıtım sırası geçersiz')
    if (satir.dagitimSirasi === 0) satir.dagitimSirasi = this.satirlar.reduce((m, s) => Math.max(m, s.dagitimSirasi), 0) + 1
    if (!satir.faturaSatirUid) satir.faturaSatirUid = (this.secenek.yeniUid ?? (() => crypto.randomUUID()))()
    satir.sira = this.satirlar.length + 1
    this.satirlar = [...this.satirlar, satir]
    this.degisiklik()
  }

  serbestSatirEkle(ad?: string): EvrakSatiri {
    const s = this.yeniSatir('Ticari Mal')
    if (ad && ad.trim()) s.ad = ad.trim()
    this.satirEkle(s)
    return s
  }

  satirSil(satir: EvrakSatiri): void {
    const i = this.satirlar.indexOf(satir)
    if (i < 0) return
    this.satirlar = this.satirlar.filter(s => s !== satir).map((s, j) => {
      s.sira = j + 1
      return s
    })
    this.degisiklik()
  }

  /** Satırdaki bir alan değişti (kabuk satırı yerinde düzenler, sonra çağırır). */
  satirDegisti(): void {
    this.satirlar = [...this.satirlar]
    this.degisiklik()
  }

  yeniIskonto(sira: number): EvrakIskontosu {
    return { id: ++this.sonId, etiket: `İsk ${sira + 1}`, oranli: true, deger: Para.SIFIR, fiyatListesiUid: '', fiyatListesiSatirUid: '' }
  }

  yeniVergi(): EvrakVergisi {
    return { id: ++this.sonId, kod: '0074', etiket: 'ÖTV 4. Liste', bicim: 1, deger: Para.oku('20'), vergiMiktari: null, istisnaKodu: null }
  }

  /** Birim seçildi: seçeneğin adı ve çarpanı yazılır; seçeneklerde olmayan ad ×1. */
  birimYaz(s: EvrakSatiri, birim: string, secenekler: readonly BirimSecenegi[]): void {
    const sec = secenekler.find(x => x.birim.toLocaleLowerCase('tr-TR') === birim.toLocaleLowerCase('tr-TR'))
    s.birim = sec?.birim ?? birim
    s.carpim = sec?.carpan ?? 1
    this.satirDegisti()
  }

  /** Satır parası değişti: kayıtlı kur beyanı düşer (G3). */
  satirDovizYaz(s: EvrakSatiri, doviz: string): void {
    if (s.doviz === doviz) return
    s.doviz = doviz
    s.satirKuru = null
    s.kurKaynagi = 0
    this.satirDegisti()
  }

  /** Ürün satırının birim seçeneklerini kurar (ekleme anında ya da detay ilk açıldığında). */
  async birimleriHazirla(satir: EvrakSatiri): Promise<boolean> {
    if (!satir.urunUid || satir.birimSecenekleri) return false
    if (!satir.tabanBirim) satir.tabanBirim = satir.carpim === 1 ? satir.birim : ''
    let tanimli: BirimSecenegi[] = []
    try {
      tanimli = await this.kaynak.urunBirimleri(satir.urunUid)
    } catch {
      return false // birimler okunamadı — satır yine eklenir
    }
    const mevcut = { birim: satir.birim, carpan: satir.carpim }
    satir.birimSecenekleri = birimSecenekleriKur(satir.tabanBirim ? { birim: satir.tabanBirim, carpan: 1 } : mevcut, tanimli, mevcut)
    this.bildirimYenile()
    return true
  }

  fiyatBaglami(): FiyatBaglami {
    return {
      partnerUid: this.cariUid,
      paymentTermUid: this.meta.odemeKosuluUid,
      date: this.meta.tarih,
      kdvDahil: this.kdvModu === 'dahil',
      curCode: this.secenek.dovizAcik ? 0 : 1,
    }
  }

  /** Okutma/kod girişi: kartı çözer ve satırı HAZIRLAR (eklemez — hareket giriş kutularında bekler). */
  async barkodHazirla(alan: BarkodAlani, deger: string): Promise<EvrakSatiri | null> {
    const d = deger.trim()
    if (!d) return null
    let u: CozulenUrun | null
    try {
      u = await this.kaynak.urunCoz(alan, d)
    } catch (e) {
      this.bildir('hata', 'Ürün kataloğu okunamadı: ' + (e as Error).message)
      return null
    }
    if (!u) {
      this.bildir('hata', `Ürün bulunamadı: ${d}`)
      return null
    }
    return this.cozulenSatirHazirla(u)
  }

  /** Çözülen karttan satır: fiyat sunucu çözücüsünden (belgenin KDV düzeninde, miktar 1), birimler, liste önerisi. */
  async cozulenSatirHazirla(u: CozulenUrun): Promise<EvrakSatiri | null> {
    if (u.kartTipi === 3) {
      this.bildir('uyari', `"${u.ad}" bir varyant atasıdır — belgede kullanılamaz; varyantını barkodu ya da koduyla girin`)
      return null
    }
    if (!u.aktif) {
      this.bildir('hata', `Ürün pasif: ${u.ad}`)
      return null
    }
    let cozum: SatirFiyatCozumu | null = null
    try {
      cozum = (await this.kaynak.fiyatCoz([{ uid: u.uid, miktar: 1 }], this.fiyatBaglami()))[0] ?? null
    } catch {
      cozum = null // çözülemedi — satır fiyatsız eklenir, uyarılır
    }
    const fiyat = cozum?.fiyat ?? null
    if (!fiyat) this.bildir('uyari', `${u.ad} fiyatı çözülemedi — fiyatsız eklendi, elle girin.`)
    const s = this.yeniSatir('Ticari Mal')
    Object.assign(s, {
      urunUid: u.uid, ad: u.ad, urunKodu: u.urunKodu, marka: u.marka, model: u.model, ureticiKodu: u.ureticiKodu,
      urunAlaniGonder: URUN_ALANI.Yok, barkod: u.barkod, birim: u.birim, carpim: u.carpan || 1,
      tabanBirim: u.tabanBirim || (u.carpan === 1 ? u.birim : ''), fiyat: fiyat ?? Para.SIFIR, otoFiyat: fiyat ?? Para.SIFIR,
      doviz: fiyat ? cozum!.para : 'TL', takipYontemi: u.takipYontemi, setKarti: u.kartTipi === 5,
    } satisfies Partial<EvrakSatiri>)
    if (u.kdv !== null) s.kdv = u.kdv
    await this.birimleriHazirla(s)
    if (cozum) listeOnerisiUygula(s, cozum.listeIskontosu, () => ++this.sonId)
    return s
  }

  // ── ödeme koşulu ────────────────────────────────────────────────────────────────────────────

  yenilenebilirSatirlar(): EvrakSatiri[] {
    return this.satirlar.filter(l => l.urunUid && l.otoFiyat !== null && l.fiyat.esit(l.otoFiyat))
  }

  /** Koşul hemen yazılır; yenilenebilir satır varsa ya da carinin kartındakinden farklıysa onay sorulur. */
  odemeKosuluSec(uid: string): KosulOnayi | null {
    this.meta.odemeKosuluUid = uid
    const kosul = this.odemeKosullari.find(k => k.uid === uid)
    if (kosul && kosul.vadeGunu > 0 && this.meta.tarih) this.meta.vadeTarihi = gunEkle(this.meta.tarih, kosul.vadeGunu)
    this.degisiklik()
    const uygun = this.yenilenebilirSatirlar()
    const korunan = this.satirlar.filter(l => l.urunUid).length - uygun.length
    const cariKosulu = this.cariKaydi?.odemeKosuluUid ?? ''
    const hatirlanabilir = this.cariUid.length > 0 && uid.length > 0 && cariKosulu !== uid
    if (uygun.length === 0 && !hatirlanabilir) return null
    return { uid, ad: kosul?.ad ?? 'Koşulsuz', yenilenecek: uygun.length, korunan, hatirlanabilir }
  }

  /** Onaylanan koşulu uygular: önce "hatırla" carine yazılır, sonra uygun satırlar tek turda yeniden fiyatlanır. */
  async kosulUygula(onay: KosulOnayi, hatirla: boolean): Promise<void> {
    if (hatirla && onay.hatirlanabilir && this.cariUid) {
      try {
        await this.kaynak.cariOdemeKosuluAta(this.cariUid, onay.uid)
        if (this.cariKaydi) this.cariKaydi = { ...this.cariKaydi, odemeKosuluUid: onay.uid }
      } catch (e) {
        this.bildir('hata', 'Cari ödeme koşulu yazılamadı: ' + (e as Error).message)
      }
    }
    const uygun = this.yenilenebilirSatirlar()
    if (!uygun.length) return
    let yeni: SatirFiyatCozumu[]
    try {
      yeni = await this.kaynak.fiyatCoz(uygun.map(l => ({ uid: l.urunUid, miktar: l.miktar * (l.carpim || 1) })), this.fiyatBaglami())
    } catch (e) {
      this.bildir('hata', (e as Error).message)
      return
    }
    let sayi = 0
    uygun.forEach((l, i) => {
      const v = yeni[i]
      if (!v || !v.fiyat) return
      if (l.doviz !== v.para) {
        l.doviz = v.para
        l.satirKuru = null
        l.kurKaynagi = 0
      }
      l.fiyat = v.fiyat
      l.otoFiyat = v.fiyat
      listeOnerisiUygula(l, v.listeIskontosu, () => ++this.sonId)
      sayi++
    })
    if (sayi === 0) this.bildir('bilgi', 'Bu koşul için fiyat çözülemedi — satırlar değişmedi.')
    else {
      this.bildir('basari', `${sayi} satır yeniden fiyatlandı.`)
      this.satirDegisti()
    }
  }

  // ── ödeme bloğu ─────────────────────────────────────────────────────────────────────────────

  odemeEkle(): FaturaOdemesi {
    const o: FaturaOdemesi = {
      id: ++this.sonOdemeId, tip: ODEME_TIPI.Nakit, hesapUid: '', hesap: '', aciklama: '', tutar: Para.SIFIR, doviz: 'TL',
      kur: null, kurParasi: '', kaynakKimligi: '', kaynakRevizyonu: undefined, kargoCariAdi: '',
    }
    this.odemeler = [...this.odemeler, o]
    this.degisiklik()
    return o
  }

  odemeSil(o: FaturaOdemesi): void {
    this.odemeler = this.odemeler.filter(x => x !== o)
    this.degisiklik()
  }

  /** Tip değişti: seçili hesap yeni tipe uymuyorsa temizlenir. */
  odemeTipiYaz(o: FaturaOdemesi, tip: OdemeTipi): void {
    const gecerli = this.odemeHesaplari.some(h => h.uid === o.hesapUid && h.tip === odemeHesapTipi(tip))
    o.tip = tip
    if (!gecerli) {
      o.hesapUid = ''
      o.hesap = ''
    }
    this.odemeDegisti()
  }

  odemeHesabiYaz(o: FaturaOdemesi, hesapUid: string): void {
    const h = this.odemeHesaplari.find(x => x.uid === hesapUid)
    o.hesapUid = h?.uid ?? ''
    o.hesap = h?.ad ?? ''
    this.odemeDegisti()
  }

  tipHesaplari(tip: string): OdemeHesabi[] {
    const t = odemeHesapTipi(tip)
    return this.odemeHesaplari.filter(h => h.tip === t)
  }

  odemeDegisti(): void {
    this.odemeler = [...this.odemeler]
    this.degisiklik()
  }

  get odenenToplam(): Para {
    return Para.topla(this.odemeler.map(o => o.tutar))
  }

  get kalanBakiye(): Para {
    return this.toplamlar.netVergili.cikar(this.odenenToplam)
  }

  // ── alt iskonto ─────────────────────────────────────────────────────────────────────────────

  get altIskontoEngeli(): string | null {
    return altIskontoEngeli(this.satirlar)
  }

  altIskontoEkle(): EvrakAltIskontosu | null {
    if (this.altIskontoEngeli) return null
    const k: EvrakAltIskontosu = { id: ++this.sonId, oranli: true, deger: Para.SIFIR, artirim: false, gerekce: '' }
    this.altIskontolar = [...this.altIskontolar, k]
    this.degisiklik()
    return k
  }

  altIskontoSil(k: EvrakAltIskontosu): void {
    this.altIskontolar = this.altIskontolar.filter(x => x !== k)
    this.degisiklik()
  }

  altIskontoDegisti(): void {
    this.altIskontolar = [...this.altIskontolar]
    this.degisiklik()
  }

  /** Alt iskontonun sunucu tutarı (beyan sırasıyla eşlenir); hesap yoksa null. */
  altIskontoTutari(k: EvrakAltIskontosu): Para | null {
    const tutarlar = this.gosterilenHesap?.belgeKayitTutarlari
    if (!tutarlar || !this.satirlar.length || !k.deger.pozitifMi()) return null
    const i = this.altIskontolar.filter(x => x.deger.pozitifMi()).indexOf(k)
    return i >= 0 && i < tutarlar.length ? tutarlar[i] : null
  }

  // ── kurlar ──────────────────────────────────────────────────────────────────────────────────

  evrakKuruCoz(kod: string): Para {
    return evrakKuruSec(kod, this.kurlar, this.kurAlisYonu)
  }

  satirKurunuCoz(s: EvrakSatiri): Para {
    const k = s.satirKuru
    if (!k || k.sifirMi()) return this.evrakKuruCoz(s.doviz)
    if (k.negatifMi() || ((s.doviz === 'TL' || s.doviz === 'TRY') && !k.esit(BIR))) throw new Error('Satırın kayıtlı kuru geçersiz.')
    return k
  }

  kurlariYaz(kurlar: Record<string, { alis: Para; satis: Para }>): void {
    this.kurlar = { ...kurlar }
    this.degisiklik()
  }

  // ── hesap girdisi ───────────────────────────────────────────────────────────────────────────

  private satirBeyani(l: EvrakSatiri, mod: KdvModu): SatirHesapBeyani {
    const kdv = mod === 'yok' ? 0 : l.kdv
    const kod = l.istisnaKodu || this.meta.istisnaKodu
    const kayitlar: IskontoArtirimBeyani[] = l.kaynakli ? [] : l.iskontolar.filter(d => d.deger.pozitifMi()).map(d => (d.fiyatListesiUid
      ? { oranli: d.oranli, deger: d.deger.metin(), fiyatListesiUid: d.fiyatListesiUid, fiyatListesiSatirUid: d.fiyatListesiSatirUid || undefined }
      : { oranli: d.oranli, deger: d.deger.metin() }))
    return {
      kdvOrani: String(kdv),
      istisnaKodu: kdv === 0 && kod ? kod : undefined,
      kayitlar,
      vergiler: l.kaynakli ? undefined : l.vergiler.map(v => ({
        kod: v.kod, bicim: v.bicim, deger: v.deger.metin(),
        miktar: v.bicim === 3 && v.vergiMiktari === null ? String(l.miktar * l.carpim) : v.vergiMiktari ?? undefined,
        istisnaKodu: v.istisnaKodu || undefined,
      })),
      tevkifatKodu: l.kaynakli || !l.tevkifatKodu ? undefined : l.tevkifatKodu,
    }
  }

  /** Satırın kayıt girdisi: miktar/çarpım/fiyat + hesap beyanı; tutarlar boş (önizleme doldurur). */
  satirGirdisi(s: EvrakSatiri, mod: KdvModu = this.kdvModu): FaturaSatirGirdisi {
    const bilesen = s.setGrubu.length > 0
    const kur = this.satirKurunuCoz(s)
    const alanlar = telUrunAlanlari(s)
    return {
      satirUid: s.faturaSatirUid || undefined,
      allocationSequence: s.dagitimSirasi || undefined,
      productUid: s.urunUid || undefined,
      barcode: s.barkod,
      productName: s.ad,
      brandName: alanlar.marka,
      modelName: alanlar.model,
      mfrCode: alanlar.ureticiKodu,
      quantity: s.miktar,
      unit: s.birim,
      multiply: s.carpim,
      price: s.fiyat,
      vatIncPrice: mod === 'dahil' ? s.fiyat : Para.SIFIR,
      taxInclAmount: bilesen ? s.setPayi ?? Para.SIFIR : Para.SIFIR,
      curCode: this.katalog.kod(s.doviz),
      exchRateText: kur.metin(),
      exchRate: kur.sayi(),
      kurKaynagi: s.satirKuru === null ? 1 : s.kurKaynagi,
      orderLineUid: s.siparisSatirUid || undefined,
      despatchLineUid: s.irsaliyeSatirUid || undefined,
      srcInvoiceLineUid: s.kaynakFaturaSatirUid || undefined,
      bundleUid: bilesen ? s.setGrubu : undefined,
      bundleProductUid: bilesen ? s.setUrunUid : undefined,
      serialNos: seriListesi(s),
      params: [...s.parametreler].sort((a, b) => (a.paramKey < b.paramKey ? -1 : a.paramKey > b.paramKey ? 1 : 0)),
      hesap: this.satirBeyani(s, mod),
    }
  }

  private baslikGirdisi(): FaturaGirdisi {
    const m = this.meta
    const evrakKuru = this.evrakKuruCoz(m.para)
    const odemeler: FaturaOdemeGirdisi[] = this.odemeler
      .filter(o => o.hesapUid && o.tutar.pozitifMi() && odemeYontemi(o.tip) > 0)
      .map(o => {
        const kur = o.kurParasi === o.doviz && o.kur ? Para.oku(o.kur) : this.evrakKuruCoz(o.doviz)
        return {
          uid: o.kaynakKimligi || undefined,
          documentRevision: o.kaynakRevizyonu,
          method: odemeYontemi(o.tip),
          payAccountUid: o.hesapUid,
          amount: o.tutar,
          curCode: this.katalog.kod(o.doviz),
          exchRate: kur.sayi(),
          exchRateText: kur.metin(),
          amountLocal: Para.SIFIR,
          description: o.aciklama,
        }
      })
    return {
      docNum: m.evrakNo,
      clientUid: this.istemciUid || undefined,
      issueDate: m.tarih,
      issueTime: m.saat,
      dueDate: m.vadeTarihi || m.tarih,
      transType: this.tur,
      partnerUid: this.cariUid || undefined,
      partnerName: this.cari.unvan,
      compName: this.cari.unvan,
      taxNumber: this.cari.vergiNo,
      taxOffice: this.cari.vergiDairesi,
      phone: this.iletisim.telefon,
      email: this.iletisim.eposta,
      invoiceAddress: this.cari.adres,
      invoiceDistrict: this.cari.ilce,
      invoiceCity: this.cari.sehir,
      invoiceCountry: this.cari.ulke,
      invoicePostalCode: this.cari.postaKodu,
      despatchAddress: this.sevk.farkli ? this.sevk.adres : '',
      despatchDistrict: this.sevk.farkli ? this.sevk.ilce : '',
      despatchCity: this.sevk.farkli ? this.sevk.sehir : '',
      despatchCountry: this.sevk.farkli ? this.sevk.ulke : '',
      despatchPostalCode: this.sevk.farkli ? this.sevk.postaKodu : '',
      curCode: this.katalog.kod(m.para),
      exchRateText: evrakKuru.metin(),
      exchRate: evrakKuru.sayi(),
      paymentTermUid: m.odemeKosuluUid || undefined,
      orderingUid: this.korunan.orderingUid || undefined,
      salesChannelUid: this.korunan.salesChannelUid || undefined,
      posSessionUid: this.korunan.posSessionUid || undefined,
      docNote: m.not,
      shipperCompName: this.iletisim.kargoFirma,
      trackingCode: this.iletisim.kargoKod,
      shippingNote: this.iletisim.kargoNot,
      personnelUid: m.saticiUid || undefined,
      etiketler: this.etiketler.map(e => ({ slot: e.slot, degerUid: e.degerUid })),
      exchRates: Object.entries(this.kurlar)
        .filter(([, v]) => (this.kurAlisYonu ? v.alis : v.satis).pozitifMi())
        .map(([kod]) => {
          const k = this.evrakKuruCoz(kod)
          return { curCode: this.katalog.kod(kod), exchRate: k.sayi(), exchRateText: k.metin() }
        }),
      notes: this.notlar.map(n => ({ title: '', note: n })),
      payments: odemeler,
      lines: [],
    }
  }

  /** Kaydın TAM girdisi; önizleme de BU girdiyle sorulur. */
  tamGirdi(): FaturaGirdisi {
    const mod = this.kdvModu
    return {
      ...this.baslikGirdisi(),
      documentUid: this.kip === 'duzeltme' ? this.belgeUid ?? '' : undefined,
      documentRevision: this.kip === 'duzeltme' ? this.belgeRevizyonu : undefined,
      vatIncluded: mod === 'dahil',
      calcVersion: 1,
      belgeKayitlari: this.altIskontolar.filter(k => k.deger.pozitifMi()).map(k => ({
        oranli: k.oranli, deger: k.deger.metin(), artirim: k.artirim || undefined, gerekce: k.gerekce || undefined,
      })),
      lines: this.satirlar.map(s => this.satirGirdisi(s, mod)),
    }
  }

  /** Belgenin hesap sözleşmesine uygunluğu (nedenleriyle). */
  uygunlukDenetle(): HesapUygunlugu {
    const sorunlar: string[] = []
    const mod = this.kdvModu
    this.satirlar.forEach((l, i) => {
      const no = i + 1
      if (l.vergiler.some(v => !DORT_HANE.test(v.kod))) sorunlar.push(`Satır ${no}: GİB kodu olmayan eski vergi türü var — vergiyi katalogdan yeniden seçin.`)
      const kdv = mod === 'yok' ? 0 : l.kdv
      if (kdv <= 0 && !(l.istisnaKodu || this.meta.istisnaKodu)) sorunlar.push(`Satır ${no}: KDV %0 için istisna kodu seçin.`)
    })
    return { sorunlar }
  }

  // ── önizleme ────────────────────────────────────────────────────────────────────────────────

  /** Önizlemenin karşılaştırma özeti: hesaba giren alanlar. */
  private ozetle(g: FaturaGirdisi): string {
    return JSON.stringify({
      t: g.transType, c: g.curCode, k: g.exchRateText, v: g.vatIncluded, b: g.belgeKayitlari, e: g.exchRates,
      d: g.documentUid, l: g.lines,
    }, bigintJson)
  }

  /** Form değişti: uygunluk denetlenir, girdi değiştiyse önizleme yeniden sorulur, arayüz tazelenir. */
  degisiklik(): void {
    if (this.atildi) return
    this.uygunluk = this.uygunlukDenetle()
    let girdi: FaturaGirdisi | null = null
    if (this.satirlar.length > 0 && this.uygunluk.sorunlar.length === 0) {
      try {
        girdi = this.tamGirdi()
      } catch (e) {
        this.onizleme = { durum: 'hata', ozet: '', hata: (e as Error).message }
        this.nesil++
        this.yerlesti()
        this.bildirimYenile()
        return
      }
    }
    this.onizlemeIste(girdi)
    this.bildirimYenile()
  }

  private onizlemeIste(girdi: FaturaGirdisi | null): void {
    if (!girdi) {
      this.nesil++
      if (this.zamanlayici) clearTimeout(this.zamanlayici)
      this.zamanlayici = null
      this.onizleme = { durum: 'yok' }
      if (this.satirlar.length === 0) this.gosterilenHesap = null
      this.yerlesti()
      return
    }
    const ozet = this.ozetle(girdi)
    const o = this.onizleme
    if ((o.durum === 'hazir' || o.durum === 'bekliyor') && o.ozet === ozet) return
    this.nesil++
    const nesil = this.nesil
    if (this.zamanlayici) clearTimeout(this.zamanlayici)
    this.onizleme = { durum: 'bekliyor', ozet }
    this.zamanlayici = setTimeout(() => {
      this.zamanlayici = null
      this.kaynak.hesapla(girdi).then(
        h => {
          if (nesil !== this.nesil || this.atildi) return
          this.onizleme = { durum: 'hazir', ozet, sonuc: h }
          this.gosterilenHesap = h
        },
        e => {
          if (nesil !== this.nesil || this.atildi) return
          this.onizleme = { durum: 'hata', ozet, hata: (e as Error).message ?? String(e) }
        },
      ).finally(() => {
        if (nesil !== this.nesil || this.atildi) return
        this.yerlesti()
        this.bildirimYenile()
      })
    }, this.secenek.gecikme ?? 300)
  }

  private yerlesti(): void {
    const b = this.yerlesmeBekleyenleri
    this.yerlesmeBekleyenleri = []
    for (const f of b) f()
  }

  /** Önizleme yerleşene (bekleyen istek kalmayana) dek bekler. */
  yerlesmeyiBekle(): Promise<void> {
    if (this.onizleme.durum !== 'bekliyor') return Promise.resolve()
    return new Promise(r => this.yerlesmeBekleyenleri.push(r))
  }

  /** Kaydı kilitleyen hesap nedeni; null = kayıt açık. */
  get hesapKilidi(): string | null {
    if (this.satirlar.length === 0) return 'Hesap için belgede en az bir satır olmalı.'
    if (this.uygunluk.sorunlar.length) return [...new Set(this.uygunluk.sorunlar)].join(' ')
    const o = this.onizleme
    if (o.durum === 'bekliyor') return 'Hesap sunucudan alınıyor — bekleyin.'
    if (o.durum === 'hata') return `Hesap sunucudan alınamadı: ${o.hata}`
    if (o.durum !== 'hazir') return 'Hesap hazır değil.'
    return null
  }

  /** Kaydın girdisi: önizlenen girdiyle birebir aynı olmalı; önizlenen sayılar girdiye yazılır. */
  private kaydaHazirla(g: FaturaGirdisi): FaturaGirdisi {
    const o = this.onizleme
    if (o.durum !== 'hazir') throw new Error(this.hesapKilidi ?? 'Hesap hazır değil.')
    if (o.ozet !== this.ozetle(g)) throw new Error('Belge önizlemeden sonra değişti — hesap yenilenene dek kayıt yapılamaz.')
    return hesapSonucunuUygula(g, o.sonuc)
  }

  get guncelHesap(): boolean {
    return this.onizleme.durum === 'hazir' || (this.gosterilenHesap !== null && this.gosterilenHesap === this.kayitliHesap && !this.kirliMi())
  }

  private girdiHesaplari() {
    const h = this.gosterilenHesap
    if (!h || !this.satirlar.length) return null
    try {
      const s = girdiSatirHesaplari(h, this.satirlar.length)
      return { satirlar: s, toplam: h.toplam }
    } catch {
      return null
    }
  }

  /** Satırın sunucu kırılımı; hesap yoksa null ("—"). */
  satirHesabi(satir: EvrakSatiri): SatirKirilimi | null {
    const g = this.girdiHesaplari()
    const i = this.satirlar.indexOf(satir)
    if (!g || i < 0) return null
    const s = g.satirlar[i]
    return {
      brut: s.brut, iskonto: s.iskonto, artirim: s.artirim, matrah: s.matrah, kdv: s.kdv, tevkifat: s.tevkifat,
      ekVergi: s.vergiDahil.cikar(s.matrah).cikar(s.kdv), netVergili: s.odenecek,
    }
  }

  /** Toplam şeridi — SUNUCUNUN toplamı (G7); hesap yokken sıfır. */
  get toplamlar(): BelgeKirilimi {
    const g = this.girdiHesaplari()
    if (!g) {
      const z = Para.SIFIR
      return { brut: z, iskonto: z, artirim: z, matrah: z, ekVergi: z, kdv: z, tevkifat: z, netVergili: z, kdvOranlari: [] }
    }
    const oranlar = new Map<number, Para>()
    const mod = this.kdvModu
    g.satirlar.forEach((s, i) => {
      const oran = mod === 'yok' ? 0 : this.satirlar[i].kdv
      oranlar.set(oran, (oranlar.get(oran) ?? Para.SIFIR).topla(s.kdv))
    })
    const t = g.toplam
    return {
      brut: t.brut, iskonto: t.iskonto, artirim: t.artirim, matrah: t.matrah, kdv: t.kdv, tevkifat: t.tevkifat,
      ekVergi: t.vergiDahil.cikar(t.matrah).cikar(t.kdv), netVergili: t.odenecek,
      kdvOranlari: [...oranlar.entries()].sort((a, b) => a[0] - b[0]).map(([oran, tutar]) => ({ oran, tutar })),
    }
  }

  // ── kirlilik ────────────────────────────────────────────────────────────────────────────────

  doluMu(): boolean {
    return this.satirlar.length > 0 || this.cari.unvan.trim().length > 0 || this.odemeler.length > 0
  }

  imza(): string {
    const satirlar = this.satirlar.map(s => {
      const { birimSecenekleri: _b, tabanBirim: _t, takipYontemi: _y, sira: _s, ...kalan } = s
      return kalan
    })
    return JSON.stringify({
      m: this.meta, e: this.etiketler, c: this.cari, s: this.sevk, i: this.iletisim, n: this.notlar, a: this.altIskontolar,
      k: this.kurlar, l: satirlar, o: this.odemeler.map(({ id: _id, ...o }) => o), d: this.odemeDurumu,
    }, bigintJson)
  }

  kirliMi(): boolean {
    return this.doluMu() && this.imza() !== this.temizImza
  }

  temizle(): void {
    this.temizImza = this.imza()
  }

  // ── kayıt ───────────────────────────────────────────────────────────────────────────────────

  /** İstemci denetimleri: cari · satır · seri. İlk hatanın metni ya da null. */
  kayitDenetimi(): string | null {
    if (!this.cariUid && !this.carisizKayitKabul) return `Cari seçili değil — ${this.kayitAdi} kaydedilemez.`
    if (this.satirlar.length === 0) return 'En az bir hareket satırı ekleyin.'
    return seriDenetimi(this.satirlar)
  }

  /** Önizlenen (taahhüt edilecek) sayılarla yapılan denetim. */
  kayitHesapDenetimi(kayit: FaturaGirdisi): string | null {
    const odenen = this.odenenToplam.yuvarla(2)
    const toplam = (kayit.payableAmount ?? Para.SIFIR).yuvarla(2)
    if (this.odemeDurumu === ODEME_DURUMU.Kapali && !odenen.esit(toplam)) {
      return `Ödeme durumu "Kapalı" — ödeme toplamı (${paraGoster(odenen, this.meta.para)}) fatura toplamına (${paraGoster(toplam, this.meta.para)}) eşit olmalı.`
    }
    if (this.varyant !== 'pos') return null
    if (this.odemeler.some(o => o.tutar.pozitifMi() && o.doviz !== this.meta.para)) return null
    if (this.carisizKalir && !odenen.esit(toplam)) {
      return `Carisiz satış peşindir: tahsilat toplamı (${paraGoster(odenen)}) ödenecek tutara (${paraGoster(toplam)}) eşit olmalı — açık bakiye için müşteri seçin.`
    }
    if (POS_FATURALARI.has(this.tur) && this.vardiyaUid && odenen.buyuk(toplam)) {
      return `Tahsilat toplamı (${paraGoster(odenen)}) fiş tutarını (${paraGoster(toplam)}) aşamaz — para üstü belgeye yazılmaz.`
    }
    return null
  }

  private kayitBasariMetni(belgeNo: string): string {
    if (this.varyant === 'pos') return `${this.turAdi} güncellendi.`
    return this.kip === 'duzeltme' ? 'Fatura güncellendi.' : `Fatura kaydedildi${belgeNo ? ` (${belgeNo})` : ''}.`
  }

  get kayitAcik(): boolean {
    return !this.goruntuleme && !this.mesgul && !this.yukleniyor && this.sonucBelirsiz === null && !this.acilisEksik && this.hesapKilidi === null
  }

  /** Bantta gösterilecek kalıcı kilit nedeni (belirsiz sonuç · açılış · hesap). */
  get kilitNedeni(): string | null {
    return this.sonucBelirsiz ?? this.acilisKilidi ?? (this.satirlar.length ? this.hesapKilidi : null)
  }

  /** Kesin kayıt. Başarıda {uid, belgeNo}; aksi null (neden bildirildi). */
  async kaydet(): Promise<{ uid: string; belgeNo: string } | null> {
    if (this.mesgul || this.goruntuleme) return null
    if (this.sonucBelirsiz) {
      this.bildir('uyari', this.sonucBelirsiz)
      return null
    }
    if (this.acilisKilidi) {
      this.bildir('hata', this.acilisKilidi)
      return null
    }
    const hata = this.kayitDenetimi()
    if (hata) {
      this.bildir('hata', hata)
      return null
    }
    this.mesgul = true
    this.bildirimYenile()
    try {
      await this.yerlesmeyiBekle()
      if (this.hesapKilidi) {
        this.bildir('hata', this.hesapKilidi)
        return null
      }
      const kayit = this.kaydaHazirla(this.tamGirdi())
      const hesapHatasi = this.kayitHesapDenetimi(kayit)
      if (hesapHatasi) {
        this.bildir('hata', hesapHatasi)
        return null
      }
      let s: { uid: string; belgeNo: string }
      try {
        s = await this.kaynak.kaydet(kayit, this.kip === 'duzeltme' ? this.belgeUid : null)
      } catch (e) {
        if (this.kaynak.belirsizMi(e)) {
          this.sonucBelirsiz = `Sonuç belirsiz — ${this.turAdi} sunucuda kaydedilmiş olabilir; otomatik yeniden kaydedilmedi, listeyi kontrol edin.`
          this.bildir('uyari', `${(e as Error).message ?? ''} ${this.turAdi} otomatik yeniden kaydedilmedi — listeyi kontrol edin.`.trim())
          return null
        }
        throw e
      }
      this.bildir('basari', this.kayitBasariMetni(s.belgeNo))
      this.temizle()
      return s
    } catch (e) {
      this.bildir('hata', `${buyukBas(this.kayitAdi)} kaydedilemedi: ` + ((e as Error).message ?? String(e)))
      return null
    } finally {
      this.mesgul = false
      this.bildirimYenile()
    }
  }
}

/** KDV oranını kayıtlı tutarlardan türetir (hesap beyanı olmayan eski satır): kdv ÷ matrah × 100, tam sayı. */
export function kdvOraniTuret(kdv: Para, matrah: Para): number {
  if (matrah.sifirMi()) return 0
  return kdv.carp(100).bolYuvarla(matrah, 0).sayi()
}

/**
 * SERİ ZORUNLULUĞU: seri takipli ürünün her stok hareketi seri taşır; seri adedi satırın taban miktarına
 * eşittir. İrsaliyeden devreden satır istenmez; yöntemi bilinmeyen satır atlanır (son kapı sunucudur).
 */
export function seriDenetimi(satirlar: readonly EvrakSatiri[]): string | null {
  for (const s of satirlar) {
    if (!seriTakipli(s.takipYontemi) || s.irsaliyeSatirUid) continue
    const taban = Para.oku(String(s.miktar)).carp(Para.oku(String(s.carpim || 1)))
    const adet = seriListesi(s).length
    if (!taban.esit(Para.oku(String(adet)))) {
      const tabanMetni = taban.yuvarla(3).metin().replace('.', ',')
      return `Seri takipli üründe seri no zorunludur: ${s.ad} — ${tabanMetni} adet için ${adet} seri girildi. Satır detayındaki Seri No'lar alanına her birim için bir seri yazın.`
    }
  }
  return null
}
