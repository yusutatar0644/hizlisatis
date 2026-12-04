import { tutarYaziyla } from '../../evrak/tasarim'
import { Para } from '../../ortak/para'
import { YENI_SURUM_MESAJI } from '../../ortak/sablon-surumu'
import {
  alan,
  alanBul,
  FIS_HIZALAMALARI,
  FIS_SATIR_TIPLERI,
  fisBantAdi,
  fisBantOku,
  fisBantYaz,
  FisJsonTipHatasi,
  fisSablonHatalari,
  fisSatiri,
  satirCiz,
  sutunBasilabilirMm,
  sutunSayisi,
  type EkAlanlar,
  type FisBant,
  type FisBantTuru,
  type FisCiktisi,
  type FisCiktiSatiri,
  type FisKolon,
  type FisSatir,
  type OdemeDokumuSatiri,
  type VergiKirilimSatiri,
} from './fis-sablon'

/**
 * RULO BELGE — tahsilat/ödeme makbuzu ve evrak (fatura, irsaliye, sipariş,
 * teklif) rulo kâğıda fiş satır modeliyle basılır. Referans çekirdek kurulu
 * kasadadır (hizlisatis Uygulama/Fis/RuloBelge.cs); kurallar ve dört
 * istemcinin ortak örnekleri etiket kılavuzunun "Rulo belge (fiş satır
 * modeli)" bölümündedir (ticaricore/docs/kilavuz/rulo-belge/).
 *
 * Şablon aynı belge türünün `report_template` kaydıdır; düzen:
 *
 *   {"layout_version":4,"sayfaTipi":"rulo58"|"rulo80","header":{satirlar},"content":{satirlar},"footer":{satirlar}}
 *
 * SÜRÜM: 4 yazılır; 3 ve 4 okunur (4: Resim, Karekod ve Ödeme dökümü
 * satırları). 3 düzeni aynı kurallarla okunur, kaydedilince 4 yazılır. 3'ü
 * tanıyan eski istemci 4'ü "daha yeni sürüm" diye salt okunur açar, basmaz.
 *
 * Satır alanları fiş şablonuyla aynıdır (fis-sablon.ts FisSatir); `content`
 * bandı makbuzda her ÖDEME SATIRI, evrakta her KALEM için tekrarlanır — ayrı
 * kaynak alanı yoktur, belge türünden türer.
 *
 * OKUMA SESSİZ VARSAYILANA DÜŞMEZ: bozuk/tanınmayan düzen açık hatayla döner
 * (tasarımcı salt okunur açar, baskı yapılmaz); bilinmeyen ALANLAR korunur ve
 * aynen geri yazılır.
 *
 * Tasarımcının kullandığı yüzey: `ruloBelgeOku` / `ruloBelgeYaz` /
 * `ruloBelgeHatalari` (kayıt), `ruloPalet` / `ruloBilinmeyenler` (değişken
 * paleti ve uyarı), `ruloBelgeCiz` (satırlar) ve cizim/fis.ts `fisRasteri`
 * (önizleme = doğrudan baskı rasteri).
 */

/** Rulo basılabilen belge türü; içerik bandının kaynağını belirler. */
export type RuloBelgeTuru = 'TahsilatMakbuzu' | 'OdemeMakbuzu' | 'Fatura' | 'Irsaliye' | 'Siparis' | 'Teklif'

export const RULO_BELGE_TURLERI: readonly RuloBelgeTuru[] = ['TahsilatMakbuzu', 'OdemeMakbuzu', 'Fatura', 'Irsaliye', 'Siparis', 'Teklif']

/** Rulo düzeninin yazılan `layout_version` değeri (tam sayı; 4: Resim, Karekod, Ödeme dökümü). */
export const RULO_DUZEN_SURUMU = 4

/** Okunan en eski rulo sürümü (3: yeni satır tiplerinden önceki düzen, aynı kurallarla okunur). */
export const RULO_EN_ESKI_SURUM = 3

export type RuloSayfaTipi = 'rulo58' | 'rulo80'
export const RULO_SAYFA_TIPLERI: readonly RuloSayfaTipi[] = ['rulo58', 'rulo80']

/** `sayfaTipi` rulo mu (düzen fiş satır modelidir). Harf duyarlı. */
export function ruloSayfaTipiMi(v: unknown): v is RuloSayfaTipi {
  return v === 'rulo58' || v === 'rulo80'
}

/** Kâğıt genişliği (mm): rulo58 → 58, rulo80 → 80. */
export function ruloKagitMm(sayfaTipi: RuloSayfaTipi): 58 | 80 {
  return sayfaTipi === 'rulo58' ? 58 : 80
}

/** Rulo kâğıdının standart basılabilir genişliği (mm): 58 → 48, 80 → 72. */
export function ruloBasilabilirMm(kagitMm: number): number {
  return kagitMm <= 58 ? 48 : kagitMm <= 80 ? 72 : kagitMm
}

/** İçerik bandı ödeme satırları için mi tekrarlanır (makbuz) — değilse kalemler (evrak). */
export function odemeSatirli(tur: RuloBelgeTuru): boolean {
  return tur === 'TahsilatMakbuzu' || tur === 'OdemeMakbuzu'
}

/** Rulo belge şablonu (report_template.layout). */
export interface RuloBelgeSablonu {
  layout_version: number
  sayfaTipi: RuloSayfaTipi
  header: FisBant
  content: FisBant
  footer: FisBant
  ek?: EkAlanlar
}

/** Şablonun karakter sütunu: 58 mm → 32, 80 mm → 48. */
export function ruloSutun(s: Pick<RuloBelgeSablonu, 'sayfaTipi'>): number {
  return sutunSayisi(ruloKagitMm(s.sayfaTipi))
}

/** Boş rulo şablonu (tasarımcı başlangıcı; `layout_version` 4). */
export function bosRuloSablonu(sayfaTipi: RuloSayfaTipi): RuloBelgeSablonu {
  return { layout_version: RULO_DUZEN_SURUMU, sayfaTipi, header: { satirlar: [] }, content: { satirlar: [] }, footer: { satirlar: [] } }
}

/** Şablon kaydedilemez ya da basılamaz: doğrulama hataları (kullanıcıya gösterilir). */
export class RuloBelgeHatasi extends Error {
  readonly hatalar: readonly string[]
  constructor(hatalar: readonly string[]) {
    super(hatalar.join('\n'))
    this.name = 'RuloBelgeHatasi'
    this.hatalar = hatalar
  }
}

/** Daha yeni programın düzeni: salt okunur açılır, basılmaz (koruyucu kuralın mesajı). */
export const RULO_YENI_SURUM_MESAJI = YENI_SURUM_MESAJI

/** Rulo düzeni okuma sonucu: şablon ya da hata. `yeniSurum`: daha yeni programın düzeni. */
export interface RuloBelgeOkuma {
  sablon: RuloBelgeSablonu | null
  hatalar: string[]
  yeniSurum: boolean
}

/** Şablon tanındı ve geçerli: basılabilir, düzenlenebilir. */
export function ruloOkumaGecerli(o: RuloBelgeOkuma): o is RuloBelgeOkuma & { sablon: RuloBelgeSablonu } {
  return o.sablon !== null && o.hatalar.length === 0
}

const hata = (mesaj: string): RuloBelgeOkuma => ({ sablon: null, hatalar: [mesaj], yeniSurum: false })

/** JSON'daki üst düzey `layout_version` belirtecinin ham yazımı (3.0 ile 3'ü ayırmak için). */
function surumHamYazimi(ham: string): string | null {
  const m = /"layout_version"\s*:\s*(-?[0-9][0-9.eE+-]*)/.exec(ham)
  return m ? m[1] : null
}

/**
 * Sıralama alanları (tip, hizalama) METİN olmalı ve tanınmalı (harf duyarsız):
 * sayı kabul edilmez; burada açık hata verilir (kasa SiralamaHatalari).
 */
function siralamaHatalari(o: Record<string, unknown>): string[] {
  const hatalar: string[] = []
  const tanimli = (v: unknown, liste: readonly string[]) => typeof v === 'string' && liste.some((x) => x.toLowerCase() === v.toLowerCase())
  const bantlar: [string, FisBantTuru][] = [['header', 'ust'], ['content', 'kalemler'], ['footer', 'alt']]
  for (const [anahtar, tur] of bantlar) {
    const bant = alan(o, anahtar)
    const satirlar = alan(bant, 'satirlar')
    if (!bant || typeof bant !== 'object' || Array.isArray(bant) || !Array.isArray(satirlar)) continue
    satirlar.forEach((satir, i) => {
      if (!satir || typeof satir !== 'object' || Array.isArray(satir)) return
      const yer = `${fisBantAdi(tur)} ${i + 1}. satır`
      const tip = alanBul(satir, 'tip')
      if (tip && tip.deger !== null && !tanimli(tip.deger, FIS_SATIR_TIPLERI)) hatalar.push(`${yer}: satır tipi tanınmıyor: ${JSON.stringify(tip.deger)}.`)
      const h = alanBul(satir, 'hizalama')
      if (h && h.deger !== null && !tanimli(h.deger, FIS_HIZALAMALARI)) hatalar.push(`${yer}: hizalama tanınmıyor: ${JSON.stringify(h.deger)}.`)
      const kolonlar = alan(satir, 'kolonlar')
      if (Array.isArray(kolonlar)) {
        kolonlar.forEach((kolon, k) => {
          const kh = alanBul(kolon, 'hizalama')
          if (kh && kh.deger !== null && !tanimli(kh.deger, FIS_HIZALAMALARI)) hatalar.push(`${yer}: ${k + 1}. kolonun hizalaması tanınmıyor: ${JSON.stringify(kh.deger)}.`)
        })
      }
    })
  }
  return hatalar
}

/**
 * Düzeni okur (kasa RuloBelgeJson.Oku). Sessiz varsayılan yoktur: tanınmayan
 * ya da bozuk düzen hatayla döner — `layout_version` eksik/tam sayı değil/3'ten
 * küçük (4'ten büyükse `yeniSurum`), `sayfaTipi` rulo58/rulo80 değil (harf
 * duyarlı), `tip`/`hizalama` metin değil ya da tanınmıyor, alan tipi yanlış
 * ya da doğrulama hatası. Hata konumla bildirilir ("Alt bilgi 3. satır: …").
 */
export function ruloBelgeOku(ham: string | null | undefined): RuloBelgeOkuma {
  if (!ham || !ham.trim()) return hata('Rulo düzeni boş.')
  let kok: unknown
  try {
    kok = JSON.parse(ham)
  } catch {
    return hata('Rulo düzeni okunamadı: JSON bozuk.')
  }
  if (!kok || typeof kok !== 'object' || Array.isArray(kok)) return hata('Rulo düzeni bir JSON nesnesi olmalı.')
  const o = kok as Record<string, unknown>

  const surum = o.layout_version
  if (typeof surum !== 'number') return hata(`Rulo düzeninde layout_version ${RULO_EN_ESKI_SURUM} ya da ${RULO_DUZEN_SURUMU} (tam sayı) olmalı.`)
  const yazim = surumHamYazimi(ham)
  if (!Number.isInteger(surum) || surum < -2147483648 || surum > 2147483647 || (yazim !== null && !/^-?\d+$/.test(yazim))) {
    return hata('Rulo düzeninde layout_version tam sayı olmalı.')
  }
  if (surum > RULO_DUZEN_SURUMU) return { sablon: null, hatalar: [RULO_YENI_SURUM_MESAJI], yeniSurum: true }
  if (surum < RULO_EN_ESKI_SURUM) return hata(`Rulo düzeninde layout_version ${RULO_EN_ESKI_SURUM} ya da ${RULO_DUZEN_SURUMU} olmalı (${surum} geldi).`)

  const sayfa = o.sayfaTipi
  if (!ruloSayfaTipiMi(sayfa)) {
    const goster = sayfa === undefined ? 'yok' : `'${typeof sayfa === 'string' ? sayfa : JSON.stringify(sayfa)}'`
    return hata(`Sayfa tipi tanınmıyor: ${goster} (rulo58 ya da rulo80 olmalı).`)
  }

  const sirala = siralamaHatalari(o)
  if (sirala.length > 0) return { sablon: null, hatalar: sirala, yeniSurum: false }

  let s: RuloBelgeSablonu
  try {
    s = {
      layout_version: RULO_DUZEN_SURUMU,
      sayfaTipi: sayfa,
      header: fisBantOku(alanBul(o, 'header')?.deger, `$.${alanBul(o, 'header')?.anahtar ?? 'header'}`),
      content: fisBantOku(alanBul(o, 'content')?.deger, `$.${alanBul(o, 'content')?.anahtar ?? 'content'}`),
      footer: fisBantOku(alanBul(o, 'footer')?.deger, `$.${alanBul(o, 'footer')?.anahtar ?? 'footer'}`),
    }
  } catch (e) {
    if (e instanceof FisJsonTipHatasi) return hata(`Rulo düzeni okunamadı: alan tipi hatalı (${e.yol}).`)
    throw e
  }
  const ek: EkAlanlar = {}
  let ekVar = false
  for (const k of Object.keys(o)) {
    if (k === 'layout_version' || k === 'sayfaTipi' || ['header', 'content', 'footer'].includes(k.toLowerCase())) continue
    ek[k] = o[k]
    ekVar = true
  }
  if (ekVar) s.ek = ek
  const hatalar = ruloBelgeHatalari(s)
  return hatalar.length === 0 ? { sablon: s, hatalar: [], yeniSurum: false } : { sablon: null, hatalar, yeniSurum: false }
}

/** Şablonun doğrulama hataları (kayıt ve baskı öncesi; tasarımcı da gösterir). */
export function ruloBelgeHatalari(s: RuloBelgeSablonu): string[] {
  if (!ruloSayfaTipiMi(s.sayfaTipi)) return [`Sayfa tipi tanınmıyor: '${String(s.sayfaTipi)}' (rulo58 ya da rulo80 olmalı).`]
  return fisSablonHatalari(s.header, s.content, s.footer, ruloSutun(s), true)
}

/** Düzeni yazar (`layout_version: 4` ilk alan; 3 okunmuş düzen de 4 yazılır). Geçersiz şablon RuloBelgeHatasi. */
export function ruloBelgeYaz(s: RuloBelgeSablonu): string {
  const hatalar = ruloBelgeHatalari(s)
  if (hatalar.length > 0) throw new RuloBelgeHatasi(hatalar)
  return JSON.stringify({
    layout_version: RULO_DUZEN_SURUMU,
    sayfaTipi: s.sayfaTipi,
    header: fisBantYaz(s.header),
    content: fisBantYaz(s.content),
    footer: fisBantYaz(s.footer),
    ...s.ek,
  })
}

/* ---------- Belge verisi (kasa RuloBelgeVerisi) ---------- */

/** Firma/mağaza künyesi ([MAGAZA_*], [VERGI_NO], [VERGI_DAIRESI]). */
export interface RuloMagaza {
  ad: string
  vergiNo: string
  vergiDairesi: string
  telefon: string
  gsm: string
  email: string
  adres: string
  ilIlce: string
}

/** Belgenin başlık değerleri (sunucu metni; para TR yazımı "1.234,56" — istemci hesaplamaz, G5). */
export interface RuloBelgeBasligi {
  belgeAdi: string
  belgeNo: string
  /** gg.aa.yyyy */
  tarih: string
  /** SS:dd */
  saat: string
  vade: string
  belgeNotu: string
  duzenleyen: string
  /** Belgenin para birimi ("TL", "USD"…); TL/TRY/boş yazıyla tutarı Türk lirası okur. */
  paraBirimi: string
  araToplam: string
  iskontoToplam: string
  /** İskonto sonrası KDV hariç toplam (sunucu: tax_exc_amount). */
  netToplam: string
  kdvToplam: string
  toplam: string
  /** Ödeme tipi etiketi ("Nakit", "Açık Hesap", "Karma"…; sunucunun kodundan). */
  odemeTipi: string
  /** Belgenin satışçısı (sunucunun satışçı damgası adı). */
  satisci: string
  /** Satır miktarlarının toplamı (sunucu; "3,75"). */
  toplamMiktar: string
  /** Faturanın gömülü ödemelerinden sonra kalan, carinin döviz adıyla ("400,00 TL"; sıfırsa boş). */
  kalanTutar: string
  /** Belgenin etkin paylaşım bağlantısı (karekod içeriği); yoksa boş. */
  paylasimBaglantisi: string
}

/**
 * Carinin hesap durumu (sunucu; carinin dövizinde): bakiye metinleri
 * "1.234,56 (B)" / "1.234,56 (A)" / "0,00"; izin yoksa ya da cari bakiye
 * gelmediyse hepsi boş.
 */
export interface RuloHesapDurumu {
  /** Bakiyelerin para birimi adı ("TL", "USD"); cari bakiye yoksa boş. */
  paraBirimi: string
  oncekiBakiye: string
  belgeEtkisi: string
  belgeSonrasiBakiye: string
  cariBakiye: string
}

export interface RuloBelgeCarisi {
  unvan: string
  kod: string
  vkn: string
  vergiDairesi: string
  adres: string
  tel: string
  eposta: string
}

/** Makbuzun ödeme satırı (içerik bandı makbuzda bunlar için tekrarlanır). */
export interface RuloOdemeSatiri {
  odemeTuru: string
  aciklama: string
  vade: string
  tutar: string
  doviz: string
}

/** Evrakın kalemi (içerik bandı fatura/irsaliye/sipariş/teklifte bunlar için tekrarlanır). */
export interface RuloKalem {
  urunKodu: string
  urunAdi: string
  barkod: string
  adet: string
  birim: string
  birimFiyat: string
  satirIskonto: string
  /** "%20" biçiminde. */
  kdvOrani: string
  kdvTutari: string
  satirToplam: string
}

/**
 * RULO BELGE VERİSİ — taşıyıcıdan bağımsız belge modeli. Değerler sunucudan
 * gelen veridir ve basılacak METİNDİR; çekirdek hesap yapmaz. Head'in
 * uyarlayıcısı (lib/evrak/rulo.ts) kendi tel tipinden bunu kurar. Ortak
 * örneklerin `veri` nesnesi bu modelin JSON'udur.
 */
export interface RuloBelgeVerisi {
  tur: RuloBelgeTuru
  magaza: RuloMagaza
  belge: RuloBelgeBasligi
  cari: RuloBelgeCarisi
  odemeSatirlari: RuloOdemeSatiri[]
  kalemler: RuloKalem[]
  vergiKirilimi: VergiKirilimSatiri[]
  /** Carinin hesap durumu (sunucunun baskı bilgisi). */
  hesap: RuloHesapDurumu
  /** Ödeme dökümü (faturada gömülü ödemeler, makbuzda ödeme satırları; sunucunun baskı bilgisi). */
  odemeDokumu: OdemeDokumuSatiri[]
}

const MAGAZA_ALANLARI = ['ad', 'vergiNo', 'vergiDairesi', 'telefon', 'gsm', 'email', 'adres', 'ilIlce'] as const
const BASLIK_ALANLARI = [
  'belgeAdi',
  'belgeNo',
  'tarih',
  'saat',
  'vade',
  'belgeNotu',
  'duzenleyen',
  'paraBirimi',
  'araToplam',
  'iskontoToplam',
  'netToplam',
  'kdvToplam',
  'toplam',
  'odemeTipi',
  'satisci',
  'toplamMiktar',
  'kalanTutar',
  'paylasimBaglantisi',
] as const
const HESAP_ALANLARI = ['paraBirimi', 'oncekiBakiye', 'belgeEtkisi', 'belgeSonrasiBakiye', 'cariBakiye'] as const
const ODEME_DOKUMU_ALANLARI = ['ad', 'tutar', 'doviz'] as const
const CARI_ALANLARI = ['unvan', 'kod', 'vkn', 'vergiDairesi', 'adres', 'tel', 'eposta'] as const
const ODEME_ALANLARI = ['odemeTuru', 'aciklama', 'vade', 'tutar', 'doviz'] as const
const KALEM_ALANLARI = ['urunKodu', 'urunAdi', 'barkod', 'adet', 'birim', 'birimFiyat', 'satirIskonto', 'kdvOrani', 'kdvTutari', 'satirToplam'] as const
const VERGI_ALANLARI = ['ad', 'oran', 'tutar'] as const

function metinNesnesi<K extends string>(o: unknown, alanlar: readonly K[]): Record<K, string> {
  const r = {} as Record<K, string>
  for (const a of alanlar) {
    const v = alan(o, a)
    r[a] = typeof v === 'string' ? v : ''
  }
  return r
}

/** Boş belge verisi (eksik alanlar boş metin). */
export function bosRuloVerisi(tur: RuloBelgeTuru = 'TahsilatMakbuzu'): RuloBelgeVerisi {
  return ruloVerisiOku({ tur })
}

/** Belge verisini JSON nesnesinden kurar (ortak örnekler; harf duyarsız alanlar, eksikler boş). */
export function ruloVerisiOku(o: unknown): RuloBelgeVerisi {
  const tur = alan(o, 'tur')
  const liste = (ad: string) => {
    const v = alan(o, ad)
    return Array.isArray(v) ? v : []
  }
  return {
    tur: (typeof tur === 'string' && RULO_BELGE_TURLERI.find((t) => t.toLowerCase() === tur.toLowerCase())) || 'TahsilatMakbuzu',
    magaza: metinNesnesi(alan(o, 'magaza'), MAGAZA_ALANLARI),
    belge: metinNesnesi(alan(o, 'belge'), BASLIK_ALANLARI),
    cari: metinNesnesi(alan(o, 'cari'), CARI_ALANLARI),
    odemeSatirlari: liste('odemeSatirlari').map((x) => metinNesnesi(x, ODEME_ALANLARI)),
    kalemler: liste('kalemler').map((x) => metinNesnesi(x, KALEM_ALANLARI)),
    vergiKirilimi: liste('vergiKirilimi').map((x) => metinNesnesi(x, VERGI_ALANLARI)),
    hesap: metinNesnesi(alan(o, 'hesap'), HESAP_ALANLARI),
    odemeDokumu: liste('odemeDokumu').map((x) => metinNesnesi(x, ODEME_DOKUMU_ALANLARI)),
  }
}

const TR_TUTAR = /^-?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/

/**
 * TOPLAM_YAZIYLA — A4 evraktaki `genelToplamYaziyla` ile aynı metin
 * ("BinİkiYüzOtuzDört TL ElliAltı Kr"). Kaynak basılan [TOPLAM] metnidir
 * (TR yazımı "1.234,56"; kuruşa yarımda sıfırdan uzağa). Para birimi TL
 * değilse (TL/TRY/boş dışı) "<TOPLAM> <PARA_BIRIMI>"; toplam boşsa ya da
 * okunamıyorsa boş.
 */
export function toplamYaziyla(toplam: string | null | undefined, paraBirimi: string | null | undefined): string {
  const t = (toplam ?? '').trim()
  if (t.length === 0) return ''
  const pb = (paraBirimi ?? '').trim()
  if (pb.length > 0 && pb.toUpperCase() !== 'TL' && pb.toUpperCase() !== 'TRY') return `${t} ${pb}`
  if (!TR_TUTAR.test(t)) return ''
  return tutarYaziyla(Para.oku(t.replace(/\./g, '').replace(',', '.')))
}

/** Üst/alt bandın (ve içerik bandının ortak) değişkenleri. Anahtarlar BÜYÜK harf. */
export function belgeDegerleri(v: RuloBelgeVerisi): Record<string, string> {
  const b = v.belge
  const c = v.cari
  const m = v.magaza
  const h = v.hesap
  const kalemSayisi = odemeSatirli(v.tur) ? v.odemeSatirlari.length : v.kalemler.length
  return {
    BELGE_ADI: b.belgeAdi,
    BELGE_NO: b.belgeNo,
    TARIH: b.tarih,
    SAAT: b.saat,
    VADE: b.vade,
    BELGE_NOTU: b.belgeNotu,
    DUZENLEYEN: b.duzenleyen,
    PARA_BIRIMI: b.paraBirimi,
    ARA_TOPLAM: b.araToplam,
    ISKONTO_TOPLAM: b.iskontoToplam,
    NET_TOPLAM: b.netToplam,
    KDV_TOPLAM: b.kdvToplam,
    TOPLAM: b.toplam,
    TOPLAM_YAZIYLA: toplamYaziyla(b.toplam, b.paraBirimi),
    ODEME_TIPI: b.odemeTipi,
    SATISCI: b.satisci,
    KALEM_SAYISI: String(kalemSayisi),
    TOPLAM_MIKTAR: b.toplamMiktar,
    KALAN_TUTAR: b.kalanTutar,
    PAYLASIM_BAGLANTISI: b.paylasimBaglantisi,
    CARI_PARA_BIRIMI: h.paraBirimi,
    ONCEKI_BAKIYE: h.oncekiBakiye,
    BELGE_ETKISI: h.belgeEtkisi,
    BELGE_SONRASI_BAKIYE: h.belgeSonrasiBakiye,
    CARI_BAKIYE: h.cariBakiye,
    MAGAZA_ADI: m.ad,
    VERGI_NO: m.vergiNo,
    VERGI_DAIRESI: m.vergiDairesi,
    MAGAZA_TELEFON: m.telefon,
    MAGAZA_GSM: m.gsm,
    MAGAZA_EMAIL: m.email,
    MAGAZA_ADRES: m.adres,
    MAGAZA_IL_ILCE: m.ilIlce,
    CARI_UNVAN: c.unvan,
    CARI_KODU: c.kod,
    CARI_VKN: c.vkn,
    CARI_VERGI_DAIRESI: c.vergiDairesi,
    CARI_ADRES: c.adres,
    CARI_TEL: c.tel,
    CARI_EPOSTA: c.eposta,
  }
}

/** İçerik bandının satır değişkenleri (belge türüne göre ödeme satırı ya da kalem); SATIR_NO 1'den. */
export function satirDegerleri(v: RuloBelgeVerisi): Record<string, string>[] {
  if (odemeSatirli(v.tur)) {
    return v.odemeSatirlari.map((o, i) => ({
      SATIR_NO: String(i + 1),
      ODEME_TURU: o.odemeTuru,
      ACIKLAMA: o.aciklama,
      SATIR_VADE: o.vade,
      TUTAR: o.tutar,
      DOVIZ: o.doviz,
    }))
  }
  return v.kalemler.map((k, i) => ({
    SATIR_NO: String(i + 1),
    URUN_KODU: k.urunKodu,
    URUN_ADI: k.urunAdi,
    BARKOD: k.barkod,
    ADET: k.adet,
    BIRIM: k.birim,
    BIRIM_FIYAT: k.birimFiyat,
    SATIR_ISKONTO: k.satirIskonto,
    KDV_ORANI: k.kdvOrani,
    KDV_TUTARI: k.kdvTutari,
    SATIR_TOPLAM: k.satirToplam,
  }))
}

/**
 * Rulo belgenin çizicisi: şablon + veri → fiş satırları (satış fişiyle aynı
 * satır kuralları; kasa RuloBelgeCizici). Geçersiz şablonda RuloBelgeHatasi
 * (baskı yapılmaz). Çıktı `ruloBelge: true` taşır: basılırken azami uzunluk
 * sınırı uygulanır (cizim/fis.ts `ruloBelgeEngeli`).
 */
export function ruloBelgeCiz(sablon: RuloBelgeSablonu, veri: RuloBelgeVerisi): FisCiktisi {
  const hatalar = ruloBelgeHatalari(sablon)
  if (hatalar.length > 0) throw new RuloBelgeHatasi(hatalar)
  const sutun = ruloSutun(sablon)
  const belge = belgeDegerleri(veri)
  const vergi = veri.vergiKirilimi
  const odeme = veri.odemeDokumu
  const cikti: FisCiktiSatiri[] = []
  for (const s of sablon.header.satirlar) cikti.push(...satirCiz(s, belge, sutun, vergi, odeme))
  for (const satir of satirDegerleri(veri)) {
    const birlesik = { ...belge, ...satir } // satır değerleri öncelikli
    for (const s of sablon.content.satirlar) cikti.push(...satirCiz(s, birlesik, sutun, null))
  }
  for (const s of sablon.footer.satirlar) cikti.push(...satirCiz(s, belge, sutun, vergi, odeme))
  return { kagitMm: ruloKagitMm(sablon.sayfaTipi), sutun, ruloBelge: true, satirlar: cikti }
}

/* ---------- Değişken paleti (kasa FisYerTutuculari rulo bölümü) ---------- */

export interface RuloYerTutucusu {
  /** Köşeli parantezsiz belirteç ("BELGE_NO"). */
  belirtec: string
  ad: string
}

const Y = (belirtec: string, ad: string): RuloYerTutucusu => ({ belirtec, ad })

/** Firma künyesi — satış fişindeki mağaza alanlarıyla aynı belirteçler. */
export const RULO_FIRMA_ALANLARI: readonly RuloYerTutucusu[] = [
  Y('MAGAZA_ADI', 'Mağaza adı'),
  Y('VERGI_NO', 'Vergi no'),
  Y('VERGI_DAIRESI', 'Vergi dairesi'),
  Y('MAGAZA_TELEFON', 'Telefon'),
  Y('MAGAZA_GSM', 'GSM'),
  Y('MAGAZA_EMAIL', 'E-posta'),
  Y('MAGAZA_ADRES', 'Adres'),
  Y('MAGAZA_IL_ILCE', 'İl / İlçe'),
]

/** Belge alanları (para sunucu metni, TR yazımı; yazıyla tutar [TOPLAM]'dan). */
export const RULO_BELGE_ALANLARI: readonly RuloYerTutucusu[] = [
  Y('BELGE_ADI', 'Belge adı'),
  Y('BELGE_NO', 'Belge no'),
  Y('TARIH', 'Tarih'),
  Y('SAAT', 'Saat'),
  Y('VADE', 'Vade'),
  Y('BELGE_NOTU', 'Belge notu'),
  Y('DUZENLEYEN', 'Düzenleyen'),
  Y('PARA_BIRIMI', 'Para birimi'),
  Y('ARA_TOPLAM', 'Ara toplam'),
  Y('ISKONTO_TOPLAM', 'İskonto toplamı'),
  Y('NET_TOPLAM', 'Net toplam (iskonto sonrası)'),
  Y('KDV_TOPLAM', 'KDV toplamı'),
  Y('TOPLAM', 'Genel toplam'),
  Y('TOPLAM_YAZIYLA', 'Genel toplam (yazıyla)'),
  Y('ODEME_TIPI', 'Ödeme tipi'),
  Y('SATISCI', 'Satışçı'),
  Y('KALEM_SAYISI', 'Kalem sayısı'),
  Y('TOPLAM_MIKTAR', 'Toplam miktar'),
  Y('KALAN_TUTAR', 'Kalan'),
  Y('PAYLASIM_BAGLANTISI', 'Paylaşım bağlantısı'),
]

/** Carinin hesap durumu (sunucu; carinin dövizinde, "(B)" borç / "(A)" alacak). */
export const RULO_HESAP_ALANLARI: readonly RuloYerTutucusu[] = [
  Y('ONCEKI_BAKIYE', 'Önceki bakiye'),
  Y('BELGE_ETKISI', 'Bu belge'),
  Y('BELGE_SONRASI_BAKIYE', 'Belge sonrası bakiye'),
  Y('CARI_BAKIYE', 'Güncel cari bakiye'),
  Y('CARI_PARA_BIRIMI', 'Cari para birimi'),
]

export const RULO_CARI_ALANLARI: readonly RuloYerTutucusu[] = [
  Y('CARI_UNVAN', 'Cari unvanı'),
  Y('CARI_KODU', 'Cari kodu'),
  Y('CARI_VKN', 'VKN / TCKN'),
  Y('CARI_VERGI_DAIRESI', 'Cari vergi dairesi'),
  Y('CARI_ADRES', 'Cari adresi'),
  Y('CARI_TEL', 'Cari telefonu'),
  Y('CARI_EPOSTA', 'Cari e-postası'),
]

/** Makbuzun içerik bandı: her ödeme satırı. */
export const RULO_MAKBUZ_SATIRI_ALANLARI: readonly RuloYerTutucusu[] = [
  Y('SATIR_NO', 'Sıra'),
  Y('ODEME_TURU', 'Ödeme türü'),
  Y('ACIKLAMA', 'Açıklama'),
  Y('SATIR_VADE', 'Satır vadesi'),
  Y('TUTAR', 'Tutar'),
  Y('DOVIZ', 'Döviz'),
]

/** Evrakın içerik bandı: her kalem. */
export const RULO_EVRAK_KALEMI_ALANLARI: readonly RuloYerTutucusu[] = [
  Y('SATIR_NO', 'Sıra'),
  Y('URUN_KODU', 'Ürün kodu'),
  Y('URUN_ADI', 'Ürün adı'),
  Y('BARKOD', 'Barkod'),
  Y('ADET', 'Adet'),
  Y('BIRIM', 'Birim'),
  Y('BIRIM_FIYAT', 'Birim fiyat'),
  Y('SATIR_ISKONTO', 'Satır iskontosu'),
  Y('KDV_ORANI', 'KDV oranı'),
  Y('KDV_TUTARI', 'KDV tutarı'),
  Y('SATIR_TOPLAM', 'Satır toplamı'),
]

/** Rulo belge paleti: içerik bandında satır (türe göre) + belge; ötekilerde belge, cari, hesap durumu ve firma alanları. */
export function ruloPalet(icerikBandi: boolean, tur: RuloBelgeTuru): RuloYerTutucusu[] {
  const belge = [...RULO_BELGE_ALANLARI, ...RULO_CARI_ALANLARI, ...RULO_HESAP_ALANLARI, ...RULO_FIRMA_ALANLARI]
  if (!icerikBandi) return belge
  return [...(odemeSatirli(tur) ? RULO_MAKBUZ_SATIRI_ALANLARI : RULO_EVRAK_KALEMI_ALANLARI), ...belge]
}

/**
 * Şablonda o bant için tanınmayan belirteçler (tasarımcı uyarısı; baskıda
 * olduğu gibi basılırlar). Sonuç "Bant n. satır: [BELIRTEC]" biçiminde.
 */
export function ruloBilinmeyenler(sablon: RuloBelgeSablonu, tur: RuloBelgeTuru): string[] {
  const sonuc: string[] = []
  const bantlar: [FisBant, FisBantTuru][] = [[sablon.header, 'ust'], [sablon.content, 'kalemler'], [sablon.footer, 'alt']]
  for (const [bant, bt] of bantlar) {
    const bilinen = new Set(ruloPalet(bt === 'kalemler', tur).map((p) => p.belirtec.toUpperCase()))
    bant.satirlar.forEach((s, i) => {
      const metin = [s.sol, s.sag, ...(s.kolonlar ?? []).map((k) => k?.metin ?? '')].join(' ')
      for (const m of metin.matchAll(/\[([A-Za-z0-9_]+)\]/g)) {
        if (!bilinen.has(m[1].toUpperCase())) sonuc.push(`${fisBantAdi(bt)} ${i + 1}. satır: ${m[0]}`)
      }
    })
  }
  return sonuc
}

/* ---------- Tasarımcı başlangıcı (kasa RuloVarsayilan) ---------- */

/** Logo yuvasının ve yeni Resim satırının kutusu (mm). */
export const RULO_LOGO_GENISLIK_MM = 40
export const RULO_LOGO_YUKSEKLIK_MM = 20

/** Varsayılan karekod kenarı (mm, sessiz bölge dahil). */
export const RULO_KAREKOD_MM = 30

/** Alt bilginin yazılım adı satırı. */
export const RULO_ALT_BILGI = 'HizliPOS ile hazırlanmıştır'

const M = (sol: string, sag = '', hizalama: FisSatir['hizalama'] = 'Sol', kalin = false, buyuk = false, gizle = false): FisSatir => ({
  ...fisSatiri(sol, sag, hizalama, kalin, buyuk),
  ...(gizle ? { bosIseGizle: true } : {}),
})
const C = (metin: string, genislik: number, hizalama: FisKolon['hizalama'] = 'Sol'): FisKolon => ({ metin, genislik, hizalama })
const K = (gizle: boolean, ...ks: FisKolon[]): FisSatir => ({ ...fisSatiri('', '', 'Sol', false, false, 'Kolonlar'), kolonlar: ks, ...(gizle ? { bosIseGizle: true } : {}) })
const KK = (...ks: FisKolon[]): FisSatir => ({ ...fisSatiri('', '', 'Sol', true, false, 'Kolonlar'), kolonlar: ks })
const A = () => fisSatiri('', '', 'Sol', false, false, 'Ayrac')
const B = () => fisSatiri('', '', 'Sol', false, false, 'Bosluk')

/** Yeni Resim satırı: logo yuvası (resim boş, basılmaz), ortalı, varsayılan kutu (basılabilir genişliği aşmaz). */
export function yeniRuloResimSatiri(sutun: number): FisSatir {
  return { ...fisSatiri('', '', 'Orta', false, false, 'Resim'), resim: '', genislikMm: Math.min(RULO_LOGO_GENISLIK_MM, sutunBasilabilirMm(sutun)), yukseklikMm: RULO_LOGO_YUKSEKLIK_MM }
}

/** Yeni Karekod satırı: içerik paylaşım bağlantısı, ortalı, varsayılan kenar. */
export function yeniRuloKarekodSatiri(): FisSatir {
  return { ...fisSatiri('[PAYLASIM_BAGLANTISI]', '', 'Orta', false, false, 'Karekod'), boyutMm: RULO_KAREKOD_MM }
}

function kunye(): FisSatir[] {
  return [
    { ...fisSatiri('', '', 'Orta', false, false, 'Resim'), resim: '', genislikMm: RULO_LOGO_GENISLIK_MM, yukseklikMm: RULO_LOGO_YUKSEKLIK_MM },
    M('[MAGAZA_ADI]', '', 'Orta', true, true),
    M('[MAGAZA_ADRES] [MAGAZA_IL_ILCE]', '', 'Orta', false, false, true),
    M('Tel: [MAGAZA_TELEFON] | VN: [VERGI_NO]', '', 'Orta', false, false, true),
    M('V.D.: [VERGI_DAIRESI]', '', 'Orta', false, false, true),
    A(),
  ]
}

function belgeBilgisi(tur: RuloBelgeTuru): FisSatir[] {
  const l = [M('[BELGE_ADI]', '', 'Orta', true, true), M('Belge No: [BELGE_NO]'), M('Tarih: [TARIH] [SAAT]'), M('Tipi: [ODEME_TIPI]', '', 'Sol', false, false, true)]
  if (tur !== 'Irsaliye' && !odemeSatirli(tur)) l.push(M('Vade: [VADE]', '', 'Sol', false, false, true))
  return l
}

function musteri(): FisSatir[] {
  const g = (sol: string) => M(sol, '', 'Sol', false, false, true)
  return [
    M('-- MÜŞTERİ BİLGİLERİ --', '', 'Orta'),
    M('Adı: [CARI_UNVAN]'),
    g('VKN/TCKN: [CARI_VKN]'),
    g('V.D.: [CARI_VERGI_DAIRESI]'),
    g('Adres: [CARI_ADRES]'),
    g('Tel: [CARI_TEL]'),
    g('Satıcı: [SATISCI]'),
    A(),
  ]
}

// Evrak tablosu — 80 mm (48): Sr 3 · Ürün Adı 15 · boşluk 1 · BR 6 · MİK 5 · Fiyat 9 · Tutar 9 (ad kayar).
// 58 mm (32): Sr 3 · Ürün Adı 29; altında miktar × fiyat (18) ve tutar (11). İrsaliye fiyat taşımaz:
// Sr · Ürün Adı · BR · MİK (80: 3·32·1·6·6, 58: 3·16·1·6·6).
function tabloBasligi(tur: RuloBelgeTuru, sutun: number): FisSatir[] {
  if (tur === 'Irsaliye') {
    return sutun >= 48
      ? [KK(C('Sr', 3), C('Ürün Adı', 32), C('', 1), C('BR', 6), C('MİK', 6, 'Sag')), A()]
      : [KK(C('Sr', 3), C('Ürün Adı', 16), C('', 1), C('BR', 6), C('MİK', 6, 'Sag')), A()]
  }
  return sutun >= 48
    ? [KK(C('Sr', 3), C('Ürün Adı', 15), C('', 1), C('BR', 6), C('MİK', 5, 'Sag'), C('Fiyat', 9, 'Sag'), C('Tutar', 9, 'Sag')), A()]
    : [KK(C('Sr', 3), C('Ürün Adı', 29)), KK(C('', 3), C('Miktar x Fiyat', 18), C('Tutar', 11, 'Sag')), A()]
}

function kalem(tur: RuloBelgeTuru, sutun: number): FisSatir[] {
  if (tur === 'Irsaliye') {
    return sutun >= 48
      ? [K(false, C('[SATIR_NO]', 3), C('[URUN_ADI]', 32), C('', 1), C('[BIRIM]', 6), C('[ADET]', 6, 'Sag'))]
      : [K(false, C('[SATIR_NO]', 3), C('[URUN_ADI]', 16), C('', 1), C('[BIRIM]', 6), C('[ADET]', 6, 'Sag'))]
  }
  const l =
    sutun >= 48
      ? [K(false, C('[SATIR_NO]', 3), C('[URUN_ADI]', 15), C('', 1), C('[BIRIM]', 6), C('[ADET]', 5, 'Sag'), C('[BIRIM_FIYAT]', 9, 'Sag'), C('[SATIR_TOPLAM]', 9, 'Sag'))]
      : [K(false, C('[SATIR_NO]', 3), C('[URUN_ADI]', 29)), K(false, C('', 3), C('[ADET] [BIRIM] x [BIRIM_FIYAT]', 18), C('[SATIR_TOPLAM]', 11, 'Sag'))]
  l.push(M('   İskonto', '-[SATIR_ISKONTO]', 'Sol', false, false, true))
  return l
}

function makbuzBasligi(sutun: number): FisSatir[] {
  return [KK(C('Sr', 3), C('Ödeme', sutun - 3 - 14), C('Tutar', 14, 'Sag')), A()]
}

function makbuzSatiri(sutun: number): FisSatir[] {
  return [
    K(false, C('[SATIR_NO]', 3), C('[ODEME_TURU]', sutun - 3 - 14), C('[TUTAR] [DOVIZ]', 14, 'Sag')),
    K(true, C('', 3), C('[ACIKLAMA]', sutun - 3)),
    K(true, C('', 3), C('Vade: [SATIR_VADE]', sutun - 3)),
  ]
}

function alt(tur: RuloBelgeTuru, sutun: number): FisSatir[] {
  const makbuz = odemeSatirli(tur)
  const g = (sol: string, sag: string, kalin = false) => M(sol, sag, 'Sol', kalin, false, true)
  const l: FisSatir[] = [A()]
  if (makbuz) l.push(M('Kalem Sayısı', '[KALEM_SAYISI]'))
  else {
    l.push(M('Kalem / Miktar', '[KALEM_SAYISI] / [TOPLAM_MIKTAR]'))
    if (tur !== 'Irsaliye') {
      l.push(M('Ara Toplam', '[ARA_TOPLAM]'), g('İskonto Toplamı', '-[ISKONTO_TOPLAM]'), g('Net Toplam', '[NET_TOPLAM]'), M('KDV Toplamı', '[KDV_TOPLAM]'))
      l.push(fisSatiri('', '', 'Sol', false, false, 'VergiKirilimi'))
    }
  }
  if (tur !== 'Irsaliye') {
    l.push(M('='.repeat(sutun)))
    l.push(M(tur === 'TahsilatMakbuzu' ? 'TAHSİL EDİLEN' : tur === 'OdemeMakbuzu' ? 'ÖDENEN' : 'GENEL TOPLAM', '', 'Orta', true))
    l.push(M('[TOPLAM] [PARA_BIRIMI]', '', 'Orta', true, true))
    l.push(M('Yalnız: [TOPLAM_YAZIYLA]', '', 'Sol', false, false, true))
  }
  if (tur === 'Fatura') l.push(B(), fisSatiri('', '', 'Sol', false, false, 'OdemeDokumu'), g('Kalan', '[KALAN_TUTAR]', true))
  l.push(M('-- HESAP DURUMU ([CARI_PARA_BIRIMI]) --', '', 'Orta', false, false, true))
  if (makbuz || tur === 'Fatura') l.push(g('Önceki Bakiye', '[ONCEKI_BAKIYE]'), g('Bu Belge', '[BELGE_ETKISI]'), g('GÜNCEL BAKİYE', '[BELGE_SONRASI_BAKIYE]', true))
  else l.push(g('Cari Bakiye', '[CARI_BAKIYE]', true))
  l.push(A(), yeniRuloKarekodSatiri(), M('Not: [BELGE_NOTU]', '', 'Sol', false, false, true), M('Düzenleyen: [DUZENLEYEN]', '', 'Sol', false, false, true))
  if (makbuz || tur === 'Irsaliye') {
    const yarim = Math.floor(sutun / 2)
    l.push(B(), K(false, C('Teslim Eden', yarim, 'Orta'), C('Teslim Alan', sutun - yarim, 'Orta')), B(), B())
  }
  if (tur === 'Fatura') l.push(M('Bu çıktı bilgi amaçlıdır; resmî e-Belge yerine geçmez.', '', 'Orta'))
  l.push(M(RULO_ALT_BILGI, '', 'Orta'), B())
  return l
}

/**
 * Türün ve kâğıdın varsayılan rulo şablonu (kasa RuloVarsayilan.Uret; etiket
 * kılavuzu "Varsayılan rulo şablonları"): logo yuvası, firma künyesi, belge
 * bilgisi, müşteri bilgileri, tablo, toplamlar ve vergi kırılımı, genel toplam,
 * faturada ödeme dökümü ve kalan, hesap durumu, karekod (paylaşım bağlantısı),
 * not/düzenleyen, makbuz ve irsaliyede imza alanı, alt bilgi. Değeri boş
 * olabilen her satır `bosIseGizle` taşır. Her zaman geçerlidir.
 */
export function varsayilanRuloSablonu(tur: RuloBelgeTuru, sayfaTipi: RuloSayfaTipi): RuloBelgeSablonu {
  const sayfa: RuloSayfaTipi = sayfaTipi === 'rulo58' ? 'rulo58' : 'rulo80'
  const sutun = sutunSayisi(ruloKagitMm(sayfa))
  const makbuz = odemeSatirli(tur)
  return {
    layout_version: RULO_DUZEN_SURUMU,
    sayfaTipi: sayfa,
    header: { satirlar: [...kunye(), ...belgeBilgisi(tur), ...musteri(), ...(makbuz ? makbuzBasligi(sutun) : tabloBasligi(tur, sutun))] },
    content: { satirlar: makbuz ? makbuzSatiri(sutun) : kalem(tur, sutun) },
    footer: { satirlar: alt(tur, sutun) },
  }
}
