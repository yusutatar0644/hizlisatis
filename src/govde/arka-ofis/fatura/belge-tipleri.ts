// Belge formunun (POS evrakı ve satış faturası) görünüm modelleri ve küçük saf kuralları — Hızlı Satış
// `Uygulama/Belge` (EvrakSatiri, EvrakIskontosu, EvrakVergisi, BelgeMetaAlanlari…, UrunBirimSecenekleri,
// ListeIskontosu, AltIskonto, KurYonu) karşılığı. Hesap YOKTUR: tutarları sunucunun önizlemesi verir (G2/G7).
import { Para } from '@/govde/ortak/para'

/** "KDV Durumu" seçenekleri (metinler taslak şemasıyla aynen). */
export const KDV_DURUMU = {
  Haric: 'KDV Hariç',
  Dahil: 'KDV Dahil',
  Istisna: "KDV'siz (İstisna)",
} as const
export type KdvDurumu = (typeof KDV_DURUMU)[keyof typeof KDV_DURUMU]
export const KDV_DURUMLARI: readonly KdvDurumu[] = [KDV_DURUMU.Haric, KDV_DURUMU.Dahil, KDV_DURUMU.Istisna]

export type KdvModu = 'haric' | 'dahil' | 'yok'

/** Bilinmeyen durum hariçtir. */
export function kdvModuCoz(durum: string): KdvModu {
  if (durum === KDV_DURUMU.Dahil) return 'dahil'
  if (durum === KDV_DURUMU.Istisna) return 'yok'
  return 'haric'
}

/** Satır iskontosu: oranlı (yüzde) ya da tutar. Fiyat listesi kaydı (kaynak 5) kaynak UID'lerini taşır. */
export interface EvrakIskontosu {
  id: number
  etiket: string
  oranli: boolean
  deger: Para
  fiyatListesiUid: string
  fiyatListesiSatirUid: string
}

/** Vergi giriş biçimi: 1 oran · 2 tutar · 3 birim tutar. */
export type VergiBicimi = 1 | 2 | 3

/** KDV dışı vergi beyanı (GİB kodlu). */
export interface EvrakVergisi {
  id: number
  kod: string
  etiket: string
  bicim: VergiBicimi
  deger: Para
  /** Birim tutarlı vergide vergi birimindeki miktar; null = satırın taban miktarı. */
  vergiMiktari: string | null
  istisnaKodu: string | null
}

/** Satırın birim seçeneği: ad, taban birime çarpan. */
export interface BirimSecenegi {
  birim: string
  carpan: number
  barkod?: string
}

/** Ürün alanlarından tele yazılacaklar (bit): 1 marka · 2 model · 4 üretici kodu. */
export const URUN_ALANI = { Yok: 0, Marka: 1, Model: 2, UreticiKodu: 4, Hepsi: 7 } as const

/** Belge editörünün hareket satırı. Fiyat belgenin KDV rejimindeki taban birim fiyatıdır. */
export interface EvrakSatiri {
  id: number
  faturaSatirUid: string
  dagitimSirasi: number
  sira: number
  cins: string
  barkod: string
  urunKodu: string
  marka: string
  model: string
  ureticiKodu: string
  urunAlaniGonder: number
  ad: string
  miktar: number
  birim: string
  carpim: number
  fiyat: Para
  /** Çözücünün verdiği fiyat (koşul değişince yeniden fiyatlanabilir mi); elle değişince null. */
  otoFiyat: Para | null
  doviz: string
  /** Kayıtlı satırın kendi kuru; para değişince bırakılır. */
  satirKuru: Para | null
  kurKaynagi: number
  kdv: number
  vergiler: EvrakVergisi[]
  tevkifatKodu: string | null
  iskontolar: EvrakIskontosu[]
  listeOnerisiKapali: boolean
  urunUid: string
  setKarti: boolean
  setPayi: Para | null
  setGrubu: string
  setUrunUid: string
  siparisSatirUid: string
  irsaliyeSatirUid: string
  kaynakFaturaSatirUid: string
  kaynakli: boolean
  istisnaKodu: string
  seriler: string
  birimSecenekleri: BirimSecenegi[] | null
  tabanBirim: string
  takipYontemi: number | null
  /** Parametreli satırın kayıtlı değerleri (aynen geri gider). */
  parametreler: { paramKey: string; numValue: number }[]
  bilesikFiyat: Para | null
}

export function yeniSatir(id: number, cins = 'Ticari Mal'): EvrakSatiri {
  return {
    id, faturaSatirUid: '', dagitimSirasi: 0, sira: 0, cins, barkod: '', urunKodu: '', marka: '', model: '',
    ureticiKodu: '', urunAlaniGonder: URUN_ALANI.Yok, ad: '', miktar: 1, birim: 'Adet', carpim: 1, fiyat: Para.SIFIR,
    otoFiyat: null, doviz: 'TL', satirKuru: null, kurKaynagi: 0, kdv: 20, vergiler: [], tevkifatKodu: null,
    iskontolar: [], listeOnerisiKapali: false, urunUid: '', setKarti: false, setPayi: null, setGrubu: '', setUrunUid: '',
    siparisSatirUid: '', irsaliyeSatirUid: '', kaynakFaturaSatirUid: '', kaynakli: false, istisnaKodu: '', seriler: '',
    birimSecenekleri: null, tabanBirim: '', takipYontemi: null, parametreler: [], bilesikFiyat: null,
  }
}

/** Satırın seri listesi (virgül, noktalı virgül, boşluk ya da satır sonuyla ayrılmış). */
export function seriListesi(s: Pick<EvrakSatiri, 'seriler'>): string[] {
  return s.seriler.split(/[,;\s]+/).filter(x => x.length > 0)
}

/** Seri izlemesi (bit 1 seri). */
export function seriTakipli(yontem: number | null): boolean {
  return yontem === 1
}

/** Tele yazılacak ürün alanları: işaretli olanlar (yeni satırda sunucu karttan doldurur). */
export function telUrunAlanlari(s: EvrakSatiri): { marka?: string; model?: string; ureticiKodu?: string } {
  return {
    marka: s.urunAlaniGonder & URUN_ALANI.Marka ? s.marka : undefined,
    model: s.urunAlaniGonder & URUN_ALANI.Model ? s.model : undefined,
    ureticiKodu: s.urunAlaniGonder & URUN_ALANI.UreticiKodu ? s.ureticiKodu : undefined,
  }
}

/** Kullanıcı bir ürün alanını düzeltti: değer yazılır, alan tele işaretlenir (değişmediyse dokunulmaz). */
export function urunAlaniDuzelt(s: EvrakSatiri, alan: 'marka' | 'model' | 'ureticiKodu', deger: string): void {
  if (s[alan] === deger) return
  s[alan] = deger
  s.urunAlaniGonder |= alan === 'marka' ? URUN_ALANI.Marka : alan === 'model' ? URUN_ALANI.Model : URUN_ALANI.UreticiKodu
}

// ── birim seçenekleri ───────────────────────────────────────────────────────────────────────────

/** Ürünsüz (serbest) satırın genel birim listesi. */
export const GENEL_BIRIMLER = ['Adet', 'Kg', 'Lt', 'Mt', 'Paket', 'Koli', 'Kutu', 'Çift', 'Saat'] as const

function birimAnahtari(b: string | null | undefined): string {
  return (b ?? '').trim().toLocaleLowerCase('tr-TR')
}

function birimDuzelt(s: BirimSecenegi): BirimSecenegi {
  return { birim: s.birim.trim(), carpan: s.carpan === 0 ? 1 : s.carpan, barkod: (s.barkod ?? '').trim() }
}

/** Adı eşleşen seçenek (tr-TR, büyük/küçük harf duyarsız). */
export function birimBul(secenekler: readonly BirimSecenegi[], birim: string | null | undefined): BirimSecenegi | null {
  const a = birimAnahtari(birim)
  if (!a) return null
  return secenekler.find(s => birimAnahtari(s.birim) === a) ?? null
}

/** Seçenek listesi: ilk (taban ×1), tanımlı birimler (tekrarsız), listede yoksa satırın şu anki birimi. */
export function birimSecenekleriKur(ilk: BirimSecenegi, tanimli: readonly BirimSecenegi[], korunacak?: BirimSecenegi | null): BirimSecenegi[] {
  const liste: BirimSecenegi[] = [birimDuzelt(ilk)]
  for (const b of tanimli) {
    if (!b.birim.trim()) continue
    if (birimBul(liste, b.birim)) continue
    liste.push(birimDuzelt(b))
  }
  if (korunacak && korunacak.birim.trim() && !birimBul(liste, korunacak.birim)) liste.push(birimDuzelt(korunacak))
  return liste
}

/** Satırın birim seçenekleri: ürün satırında taban + tanımlılar + şu anki; serbest satırda genel liste. */
export function satirBirimSecenekleri(s: EvrakSatiri): BirimSecenegi[] {
  if (!s.urunUid) return GENEL_BIRIMLER.map(b => ({ birim: b, carpan: 1 }))
  const mevcut = { birim: s.birim, carpan: s.carpim }
  if (s.birimSecenekleri && s.birimSecenekleri.length > 0) {
    return birimSecenekleriKur(s.birimSecenekleri[0], s.birimSecenekleri.slice(1), mevcut)
  }
  return birimSecenekleriKur(s.tabanBirim ? { birim: s.tabanBirim, carpan: 1 } : mevcut, [], mevcut)
}

// ── liste iskontosu (G10/G61) ───────────────────────────────────────────────────────────────────

export const LISTE_ISKONTOSU_ETIKETI = 'Liste iskontosu'

export interface ListeIskontoOnerisi {
  oran: string
  listeUid: string
  satirUid: string
}

/** Öneriyi satırın ilk iskontosu yapar ya da günceller/kaldırır; serbest/kaynaklı/öneri kapalı satırda değişmez. */
export function listeOnerisiUygula(s: EvrakSatiri, o: ListeIskontoOnerisi | null, yeniId: () => number): boolean {
  if (!s.urunUid || s.kaynakli || s.listeOnerisiKapali) return false
  const mevcut = s.iskontolar.find(i => i.fiyatListesiUid.length > 0)
  if (!mevcut) {
    if (!o) return false
    s.iskontolar.unshift({
      id: yeniId(), etiket: LISTE_ISKONTOSU_ETIKETI, oranli: true, deger: Para.oku(o.oran),
      fiyatListesiUid: o.listeUid, fiyatListesiSatirUid: o.satirUid,
    })
    return true
  }
  if (!o) {
    s.iskontolar.splice(s.iskontolar.indexOf(mevcut), 1)
    return true
  }
  const oran = Para.oku(o.oran)
  if (mevcut.oranli && mevcut.deger.esit(oran) && mevcut.fiyatListesiUid === o.listeUid && mevcut.fiyatListesiSatirUid === o.satirUid) return false
  mevcut.oranli = true
  mevcut.deger = oran
  mevcut.fiyatListesiUid = o.listeUid
  mevcut.fiyatListesiSatirUid = o.satirUid
  return true
}

/** Kullanıcı liste kaydının oranını/biçimini değiştirdi: elle kayda döner ve satırın önerisi kapanır. */
export function listeIskontosuElleDegisti(s: EvrakSatiri, d: EvrakIskontosu, sira: number): void {
  if (!d.fiyatListesiUid) return
  d.fiyatListesiUid = ''
  d.fiyatListesiSatirUid = ''
  d.etiket = `İsk ${sira + 1}`
  s.listeOnerisiKapali = true
}

// ── alt iskonto (G61 §2–§3) ─────────────────────────────────────────────────────────────────────

export interface EvrakAltIskontosu {
  id: number
  oranli: boolean
  deger: Para
  artirim: boolean
  gerekce: string
}

export const ALT_ISKONTO_KAYNAKLI_ENGELI =
  'Siparişten, irsaliyeden ya da kaynak faturadan gelen satırı olan belgeye alt iskonto eklenmez; iskonto kaynak satırların damgasındadır.'
export const ALT_ISKONTO_SET_ENGELI = 'Set ürünü olan belgeye alt iskonto eklenmez; indirim set fiyatına ya da kampanyaya aittir.'

/** Alt iskontonun eklenemediği belge: kaynaklı ya da set satırı taşır. */
export function altIskontoEngeli(satirlar: readonly EvrakSatiri[]): string | null {
  if (satirlar.some(l => l.kaynakli)) return ALT_ISKONTO_KAYNAKLI_ENGELI
  if (satirlar.some(l => l.setKarti || l.setGrubu.length > 0)) return ALT_ISKONTO_SET_ENGELI
  return null
}

// ── kur yönü (G3) ───────────────────────────────────────────────────────────────────────────────

/** Satış ailesinin kur yönü satıştır; bu formun türleri (satış/POS/iade) satış ailesindedir. */
export const SATIS_YONLU_TURLER: ReadonlySet<number> = new Set([1019, 1020, 1021, 1117, 1044, 1045])

/** Yöne göre evrak kuru: TL ve tanımsız/0 kur 1'dir. */
export function evrakKuruSec(kod: string, kurlar: Readonly<Record<string, { alis: Para; satis: Para }>>, alisYonu: boolean): Para {
  const bir = Para.oku('1')
  if (kod === 'TL' || kod === 'TRY') return bir
  const k = kurlar[kod]
  if (!k) return bir
  const kur = alisYonu ? k.alis : k.satis
  return kur.pozitifMi() ? kur : bir
}

// ── ödeme ───────────────────────────────────────────────────────────────────────────────────────

export const ODEME_TIPI = {
  Nakit: 'Nakit',
  KrediKarti: 'Kredi Kartı',
  Havale: 'Havale / EFT',
  Kapida: 'Kapıda ödeme',
} as const
export type OdemeTipi = (typeof ODEME_TIPI)[keyof typeof ODEME_TIPI]
/** Seçilebilir tipler (kapıda ödeme yalnız okunan belgede görünür). */
export const ODEME_TIPLERI: readonly OdemeTipi[] = [ODEME_TIPI.Nakit, ODEME_TIPI.KrediKarti, ODEME_TIPI.Havale]
export const KAPIDA_YONTEMI = 4

export function odemeYontemi(tip: string): number {
  switch (tip) {
    case ODEME_TIPI.Nakit: return 1
    case ODEME_TIPI.KrediKarti: return 2
    case ODEME_TIPI.Havale: return 3
    case ODEME_TIPI.Kapida: return KAPIDA_YONTEMI
    default: return 0
  }
}

export function odemeTipi(yontem: number): OdemeTipi {
  if (yontem === 2) return ODEME_TIPI.KrediKarti
  if (yontem === 3) return ODEME_TIPI.Havale
  if (yontem === KAPIDA_YONTEMI) return ODEME_TIPI.Kapida
  return ODEME_TIPI.Nakit
}

/** Nakit kasadan, kart ve havale bankadan. */
export function odemeHesapTipi(tip: string): 'kasa' | 'banka' {
  return tip === ODEME_TIPI.Nakit ? 'kasa' : 'banka'
}

export const ODEME_DURUMU = { Acik: 'Açık', Kapali: 'Kapalı' } as const

export interface FaturaOdemesi {
  id: number
  tip: OdemeTipi
  hesapUid: string
  hesap: string
  aciklama: string
  tutar: Para
  doviz: string
  /** Okunan ödemenin kendi kuru ve parası (aynı parada kalırsa aynen geri gider). */
  kur: string | null
  kurParasi: string
  kaynakKimligi: string
  kaynakRevizyonu: bigint | undefined
  kargoCariAdi: string
}

/** Para gösterimi (web `money`): `[−]#.##0,00 ₺`; simgesi bilinmeyen para kendi koduyla. */
export function paraGoster(d: Para, para = 'TL'): string {
  const sembol = para === '' || para === 'TL' || para === 'TRY' ? '₺'
    : para === 'USD' ? '$' : para === 'EUR' ? '€' : para === 'GBP' ? '£' : para === 'CHF' ? '₣' : para
  const m = d.mutlak().yuvarla(2).metin()
  const [tam, kesir = ''] = m.split('.')
  const grup = tam.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${d.negatifMi() && !d.yuvarla(2).sifirMi() ? '−' : ''}${grup},${kesir.padEnd(2, '0')} ${sembol}`
}

/** Kutuya yazılan sayı metni (tr-TR, binliksiz, gereksiz sıfırsız): 588 · 20,8333. */
export function sayiKutuMetni(d: Para): string {
  return d.metin().replace('.', ',')
}
