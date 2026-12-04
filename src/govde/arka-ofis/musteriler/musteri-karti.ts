// MÜŞTERİ KARTI modeli (Hızlı Satış `MusteriKarti`, `MusteriAdresi`, `MusteriPanelAdresi`) — kartın düzenleme durumu
// ve tel girdisinin TEK kurucusu (Y3). Pencere bu modeli tutar, kaydetmede `musteriKartiGirdisi` çağrılır.
//
// - Güncellemede taban SUNUCUDAKİ karttır (`tabanGirdi`): formun bilmediği alanlar (not listesi, doğum tarihi…)
//   aynen geri gider; ad/telefon/adres listeleri formdan yeniden kurulur.
// - BOŞ KUTU KOLONU TEMİZLER (alan gönderilmez); bağ alanlarında (fiyat listesi, ödeme koşulu, sorumlu personel)
//   null = dokunulmadı (sunucu bağı korur), "" = bağı kaldır.
// - Telefonlar "Telefon" · "Cep Tel" · ekstralar sırasıyla, satır anahtarları nota göre korunur; eski `gsm` temizlenir.
// - Varsayılan fatura/sevk adresi kartın panellerinde düzenlenir; tür başına en çok bir varsayılan yazılır.
// - Etiketler (G65): yalnız dokunulan boyutlar gönderilir; boş değer o boyutu temizler.
import { create } from '@bufbuild/protobuf'
import { CustomerCardInputSchema, type CustomerCardInput } from '@/tel/rpc/ticari/v1/cari/musteri_pb'
import type { Partner, PartnerPhone, PartnerTagRef } from '@/tel/rpc/ticari/v1/cari/ortak_cari_pb'
import { Para } from '@/govde/ortak/para'
import { DuzeltmeHatasi } from '../hareket-duzeltme/girdi-hatasi'

export const FATURA_ADRESI = 0
export const SEVK_ADRESI = 1
export const VARSAYILAN_ULKE = 'Türkiye'
export const TL_KODU = 1
/** Cari sayaç türü (counter_type 1). */
export const CARI_SAYAC_TURU = 1

export const TELEFON_NOTU = 'Telefon'
export const CEP_TEL_NOTU = 'Cep Tel'
export const DIGER_NOTU = 'Diğer'

export const VERI_WEB_ADRESI = 'web_site'
export const VERI_FIYAT_SECENEGI = 'fiyat_secenegi'
export const VERI_SINIFLANDIRMA = 'siniflandirma'
export const VERI_PERSONEL = 'personel'
export const VERI_RISK_LIMITI = 'risk_limiti'
export const VERI_FIRMA_CINSI = 'firma_cinsi'

export const BOLGELER = ['Merkez', 'Marmara', 'Ege', 'İç Anadolu', 'Akdeniz', 'Karadeniz', 'Güneydoğu', 'Doğu Anadolu'] as const
export const GRUPLAR = ['Müşteriler', 'Bayiler', 'Toptancılar', 'Perakendeciler', 'Kurumsal', 'Şubeler'] as const
export const SINIFLANDIRMALAR = ['A Sınıfı', 'B Sınıfı', 'C Sınıfı'] as const
export const SEHIRLER = ['İSTANBUL', 'ANKARA', 'İZMİR', 'BURSA', 'ANTALYA', 'ADANA', 'KONYA', 'GAZİANTEP'] as const
export const ILCELER = ['KADIKÖY', 'FATİH', 'BEŞİKTAŞ', 'ÇANKAYA', 'KONAK', 'NİLÜFER', 'MURATPAŞA', 'SEYHAN'] as const
const ALICI = 'Alıcı'

/** Kartın bir adres satırı; `anahtar` yalnız bu oturumda satırı tanır (yeni satırın `rowKey`'i 0'dır). */
export interface MusteriAdresi {
  anahtar: number
  rowKey: bigint
  tur: number
  varsayilan: boolean
  unvan: string
  baslik: string
  adres: string
  ilce: string
  sehir: string
  ulke: string
  postaKodu: string
  not: string
}

/** Kart panellerinde düzenlenen varsayılan adres. */
export interface MusteriPanelAdresi {
  adres: string
  ilce: string
  sehir: string
  ulke: string
  postaKodu: string
}

export interface MusteriTelefonu {
  rowKey: bigint
  numara: string
  not: string
}

/** Kayıttaki etiket değeri (ad ve kod değerin güncel hâli). */
export interface KartEtiketi {
  slot: number
  degerUid: string
  ad: string
  kod: string
  etkin: boolean
}

/** Okunan etiketler + kullanıcının dokunduğu boyutlar (null = boyut temizlendi). */
export interface KartEtiketleri {
  okunan: readonly KartEtiketi[]
  secilen: Readonly<Record<number, KartEtiketi | null>>
}

export interface MusteriKarti {
  mevcut: Partner | null
  uid: string
  kod: string
  unvan: string
  telefon: string
  cepTelefonu: string
  ekstraTelefonlar: readonly MusteriTelefonu[]
  email: string
  vergiNo: string
  vergiDairesi: string
  not: string
  aktif: boolean
  firmaAdi: string
  yetkiliKisi: string
  eFaturaEtiketi: string
  bolge: string
  grupAdi: string
  araGrupAdi: string
  altGrupAdi: string
  uyariMesaji: string
  dovizKodu: number
  hareketVar: boolean
  /** null = dokunulmadı (sunucu bağı korur); "" = bağı kaldır. */
  fiyatListesiUid: string | null
  sorumluPersonelUid: string | null
  odemeKosuluUid: string | null
  webAdresi: string
  fiyatSecenegi: string
  siniflandirma: string
  ilgiliPersonel: string
  firmaCinsi: string
  /** Değişmez ondalık metin ("1500.5"). */
  riskLimiti: string
  adresler: readonly MusteriAdresi[]
  faturaPaneli: MusteriPanelAdresi
  sevkPaneli: MusteriPanelAdresi
  etiketler: KartEtiketleri
}

let sonAnahtar = 0
/** Yeni adres satırına oturum içi anahtar verir. */
export const adresAnahtari = (): number => ++sonAnahtar

export const bosPanel = (ulke = ''): MusteriPanelAdresi => ({ adres: '', ilce: '', sehir: '', ulke, postaKodu: '' })

export const panelDolu = (p: MusteriPanelAdresi): boolean =>
  p.adres.trim().length > 0 || p.sehir.trim().length > 0 || p.ilce.trim().length > 0 || p.postaKodu.trim().length > 0

export const panelSatirdan = (a: MusteriAdresi): MusteriPanelAdresi => ({
  adres: a.adres,
  ilce: a.ilce,
  sehir: a.sehir,
  ulke: a.ulke.length > 0 ? a.ulke : VARSAYILAN_ULKE,
  postaKodu: a.postaKodu,
})

/** Diğer adresler listesindeki özet: "Ünvan · Başlık · Adres · İlçe · Şehir" (boşlar atlanır). */
export const adresOzeti = (a: MusteriAdresi): string => [a.unvan, a.baslik, a.adres, a.ilce, a.sehir].filter(x => x.length > 0).join(' · ')

/** Yeni adres satırı (Hızlı Satış: sevk adresi, ülke Türkiye, varsayılan değil). */
export const yeniAdres = (): MusteriAdresi => ({
  anahtar: adresAnahtari(),
  rowKey: 0n,
  tur: SEVK_ADRESI,
  varsayilan: false,
  unvan: '',
  baslik: '',
  adres: '',
  ilce: '',
  sehir: '',
  ulke: VARSAYILAN_ULKE,
  postaKodu: '',
  not: '',
})

export const BOS_ETIKETLER: KartEtiketleri = { okunan: [], secilen: {} }

/** Yeni kart: varsayılan bölge/grup/sınıf, ülke Türkiye, TL, risk 0. */
export function yeniMusteriKarti(): MusteriKarti {
  return {
    mevcut: null,
    uid: '',
    kod: '',
    unvan: '',
    telefon: '',
    cepTelefonu: '',
    ekstraTelefonlar: [],
    email: '',
    vergiNo: '',
    vergiDairesi: '',
    not: '',
    aktif: true,
    firmaAdi: '',
    yetkiliKisi: '',
    eFaturaEtiketi: '',
    bolge: BOLGELER[0],
    grupAdi: GRUPLAR[0],
    araGrupAdi: '',
    altGrupAdi: '',
    uyariMesaji: '',
    dovizKodu: TL_KODU,
    hareketVar: false,
    fiyatListesiUid: null,
    sorumluPersonelUid: null,
    odemeKosuluUid: null,
    webAdresi: '',
    fiyatSecenegi: '',
    siniflandirma: SINIFLANDIRMALAR[0],
    ilgiliPersonel: '',
    firmaCinsi: ALICI,
    riskLimiti: '0',
    adresler: [],
    faturaPaneli: bosPanel(VARSAYILAN_ULKE),
    sevkPaneli: bosPanel(VARSAYILAN_ULKE),
    etiketler: BOS_ETIKETLER,
  }
}

// ── data jsonb demeti ────────────────────────────────────────────────

/** Ham `data` JSON'unu düz nesneye çevirir; bozuk ya da nesne olmayan JSON boş demettir. */
export function veriDemeti(ham: string | null | undefined): Record<string, unknown> {
  if (!ham || ham.trim().length === 0) return {}
  try {
    const v: unknown = JSON.parse(ham)
    return v !== null && typeof v === 'object' && !Array.isArray(v) ? { ...(v as Record<string, unknown>) } : {}
  } catch {
    return {}
  }
}

/** Demetteki değerin metni (sayı/bool JSON metni; null ya da yok boş). */
export function demetMetni(ham: string | null | undefined, anahtar: string): string {
  const v = veriDemeti(ham)[anahtar]
  if (v === null || v === undefined) return ''
  return typeof v === 'string' ? v : JSON.stringify(v)
}

const ONDALIK = /^[+-]?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$|^[+-]?\.\d+$/

/** Değişmez kültürde ondalık metin; çözülemezse null (Hızlı Satış `CariHesapGorunumu.Ondalik`). */
export function ondalikOku(metin: string | null | undefined): Para | null {
  const m = (metin ?? '').trim()
  if (!ONDALIK.test(m)) return null
  return Para.oku(m.replace(/,/g, '').replace(/^\+/, '').replace(/^(-?)\./, '$10.'))
}

/** Risk limitinin yazılacak metni: değişmez ondalık, gereksiz sıfırsız; geçersiz "0". */
export const riskMetni = (metin: string | null | undefined): string => ondalikOku(metin)?.metin() ?? '0'

// ── Telefonlar ───────────────────────────────────────────────────────

const notluTelefon = (liste: readonly PartnerPhone[], not: string) => liste.find(t => t.note === not)

/** Listede gösterilen telefon: "Telefon" satırı, yoksa "Cep Tel", yoksa eski gsm. */
export function telefonuOku(telefonlar: readonly PartnerPhone[], gsm: string | undefined): string {
  return notluTelefon(telefonlar, TELEFON_NOTU)?.phone ?? notluTelefon(telefonlar, CEP_TEL_NOTU)?.phone ?? gsm ?? ''
}

// ── Sunucu kartından model ──────────────────────────────────────────

const etiketRefi = (r: PartnerTagRef): KartEtiketi => ({ slot: r.slot, degerUid: r.valueUid, ad: r.name, kod: r.code, etkin: r.isActive })

/** Sunucunun tam kartından düzenleme modeli. */
export function musteriKartiCoz(p: Partner): MusteriKarti {
  const adresler: MusteriAdresi[] = p.addresses.map(a => ({
    anahtar: adresAnahtari(),
    rowKey: a.rowKey,
    tur: a.addressType,
    varsayilan: a.isDefault,
    unvan: a.name ?? '',
    baslik: a.title ?? '',
    adres: a.address ?? '',
    ilce: a.district ?? '',
    sehir: a.city ?? '',
    ulke: a.country ?? '',
    postaKodu: a.postalCode ?? '',
    not: a.note ?? '',
  }))
  const panel = (tur: number, adres = '', ilce = '', sehir = '', ulke = '', posta = ''): MusteriPanelAdresi => {
    const v = adresler.find(a => a.tur === tur && a.varsayilan)
    return v ? panelSatirdan(v) : { adres, ilce, sehir, ulke: ulke.length > 0 ? ulke : VARSAYILAN_ULKE, postaKodu: posta }
  }
  const ya = (deger: string | undefined, onDeger: string) => (deger && deger.length > 0 ? deger : onDeger)
  const veri = p.dataJson
  const okunan = p.tags.map(etiketRefi).filter(e => e.degerUid.length > 0)
  return {
    mevcut: p,
    uid: p.uid,
    kod: p.code,
    unvan: p.name ?? '',
    // Kartta sabit telefon yalnız "Telefon" satırıdır (cep ayrı kutuda); satır yoksa eski gsm görünür.
    telefon: notluTelefon(p.phones, TELEFON_NOTU)?.phone ?? p.gsm ?? '',
    cepTelefonu: notluTelefon(p.phones, CEP_TEL_NOTU)?.phone ?? '',
    ekstraTelefonlar: p.phones
      .filter(t => t.note !== TELEFON_NOTU && t.note !== CEP_TEL_NOTU)
      .map(t => ({ rowKey: t.rowKey, numara: t.phone, not: t.note ?? '' })),
    email: p.email ?? '',
    vergiNo: p.taxNumber ?? '',
    vergiDairesi: p.taxOffice ?? '',
    not: p.note ?? '',
    aktif: p.status,
    firmaAdi: p.compName ?? '',
    yetkiliKisi: p.authorityName ?? '',
    eFaturaEtiketi: p.eInvoiceAlias ?? '',
    bolge: ya(p.region, BOLGELER[0]),
    grupAdi: ya(p.groupName, GRUPLAR[0]),
    araGrupAdi: p.mediumGroupName ?? '',
    altGrupAdi: p.subGroupName ?? '',
    uyariMesaji: p.warningMessage ?? '',
    dovizKodu: p.curCode,
    hareketVar: p.hasMovements,
    fiyatListesiUid: p.priceListUid.length > 0 ? p.priceListUid : null,
    sorumluPersonelUid: p.responsiblePersonnelUid.length > 0 ? p.responsiblePersonnelUid : null,
    odemeKosuluUid: p.paymentTermUid.length > 0 ? p.paymentTermUid : null,
    webAdresi: demetMetni(veri, VERI_WEB_ADRESI),
    fiyatSecenegi: demetMetni(veri, VERI_FIYAT_SECENEGI),
    siniflandirma: ya(demetMetni(veri, VERI_SINIFLANDIRMA), SINIFLANDIRMALAR[0]),
    ilgiliPersonel: demetMetni(veri, VERI_PERSONEL),
    firmaCinsi: ya(demetMetni(veri, VERI_FIRMA_CINSI), ALICI),
    riskLimiti: riskMetni(demetMetni(veri, VERI_RISK_LIMITI)),
    adresler,
    faturaPaneli: panel(FATURA_ADRESI, p.address, p.district, p.city, p.country, p.postalCode),
    sevkPaneli: panel(SEVK_ADRESI, p.despatchAddress, p.despatchDistrict, p.despatchCity, p.despatchCountry, p.despatchPostalCode),
    etiketler: { okunan, secilen: {} },
  }
}

// ── Etiketler ────────────────────────────────────────────────────────

/** Boyutun şimdiki değeri (dokunulduysa seçilen, değilse okunan). */
export function etiketDegeri(e: KartEtiketleri, slot: number): KartEtiketi | null {
  if (slot in e.secilen) return e.secilen[slot] ?? null
  return e.okunan.find(x => x.slot === slot) ?? null
}

/** Boyuta değer seçer (null/boş = temizle); boyut dokunulmuş sayılır. */
export function etiketSec(e: KartEtiketleri, slot: number, deger: KartEtiketi | null): KartEtiketleri {
  const d = deger && deger.degerUid.length > 0 ? { ...deger, slot } : null
  return { okunan: e.okunan, secilen: { ...e.secilen, [slot]: d } }
}

/** Gönderilecek etiketler: yalnız dokunulan boyutlar, slot sırasıyla. */
export function etiketGirdileri(e: KartEtiketleri): Array<{ slot: number; valueUid: string }> {
  return Object.keys(e.secilen)
    .map(Number)
    .sort((a, b) => a - b)
    .map(slot => ({ slot, valueUid: e.secilen[slot]?.degerUid ?? '' }))
}

/** Değerin ekran metni: "Ad (Kod)", pasifse " — pasif" ekiyle. */
export const etiketMetni = (e: Pick<KartEtiketi, 'ad' | 'kod' | 'etkin'>): string => (e.kod.length > 0 ? `${e.ad} (${e.kod})` : e.ad) + (e.etkin ? '' : ' — pasif')

/** Etiket boyutu (formun bir alanı). */
export interface EtiketBoyutu {
  uid: string
  slot: number
  ad: string
  etkin: boolean
  uygulananTurler: readonly string[]
  zorunluTurler: readonly string[]
}

/** Cari kayıt türü (G65 `appliesTo`). */
export const CARI_KAYIT_TURU = 'partner'

/** Ekranda görünen boyut adı (boş ad "Etiket N"). */
export const boyutAdi = (b: EtiketBoyutu): string => (b.ad.trim().length > 0 ? b.ad.trim() : `Etiket ${b.slot}`)

/** Cari formunun göstereceği boyutlar: etkin, cariye açık, slot sırasıyla. */
export const kartBoyutlari = (boyutlar: readonly EtiketBoyutu[]): EtiketBoyutu[] =>
  boyutlar.filter(b => b.etkin && b.uygulananTurler.includes(CARI_KAYIT_TURU)).sort((a, b) => a.slot - b.slot)

export const boyutZorunlu = (b: EtiketBoyutu): boolean => b.etkin && b.uygulananTurler.includes(CARI_KAYIT_TURU) && b.zorunluTurler.includes(CARI_KAYIT_TURU)

// ── Adresler ─────────────────────────────────────────────────────────

/**
 * Panel adreslerini listeye işler: türün varsayılan satırı panelden güncellenir; satır yoksa ve panel doluysa
 * eklenir; panel boşaldıysa ve satırda ünvan/başlık/not yoksa satır düşer.
 */
export function adresListesi(adresler: readonly MusteriAdresi[], fatura: MusteriPanelAdresi, sevk: MusteriPanelAdresi): MusteriAdresi[] {
  const liste = [...adresler]
  const yaz = (tur: number, p: MusteriPanelAdresi) => {
    let i = liste.findIndex(a => a.tur === tur && a.varsayilan)
    if (i < 0) {
      if (!panelDolu(p)) return
      liste.push({ ...yeniAdres(), tur, varsayilan: true, ulke: '' })
      i = liste.length - 1
    }
    const s = liste[i]
    if (!panelDolu(p) && s.unvan.length === 0 && s.baslik.length === 0 && s.not.length === 0) {
      liste.splice(i, 1)
      return
    }
    liste[i] = { ...s, adres: p.adres.trim(), ilce: p.ilce.trim(), sehir: p.sehir.trim(), ulke: p.ulke.trim(), postaKodu: p.postaKodu.trim() }
  }
  yaz(FATURA_ADRESI, fatura)
  yaz(SEVK_ADRESI, sevk)
  return liste
}

/** Seçilen satırı türünün varsayılanı yapar; o türün paneli satırdan dolar. */
export function varsayilanYap(k: MusteriKarti, anahtar: number): MusteriKarti {
  const secilen = k.adresler.find(a => a.anahtar === anahtar)
  if (!secilen) return k
  const adresler = k.adresler.map(a => (a.tur === secilen.tur ? { ...a, varsayilan: a.anahtar === anahtar } : a))
  const panel = { ...panelSatirdan(secilen), ulke: secilen.ulke }
  return secilen.tur === FATURA_ADRESI ? { ...k, adresler, faturaPaneli: panel } : { ...k, adresler, sevkPaneli: panel }
}

// ── Tel girdisi ──────────────────────────────────────────────────────

/** Sunucudaki kartın aynen geri yazılan tabanı. */
export function tabanGirdi(p: Partner): CustomerCardInput {
  return create(CustomerCardInputSchema, {
    code: p.code,
    name: p.name ?? '',
    curCode: p.curCode,
    status: p.status,
    data: p.dataJson,
    classify: p.classify,
    birthDate: p.birthDate,
    gender: p.gender,
    paymentDay: p.paymentDay,
    doNotSendSms: p.doNotSendSms,
    kvkkAccepted: p.kvkkAccepted,
    // Bağlar: alan hiç yazılmazsa sunucu mevcut bağı korur; dolu bağ aynen geri yazılır.
    priceListUid: p.priceListUid.length > 0 ? p.priceListUid : undefined,
    paymentTermUid: p.paymentTermUid.length > 0 ? p.paymentTermUid : undefined,
    responsiblePersonnelUid: p.responsiblePersonnelUid.length > 0 ? p.responsiblePersonnelUid : undefined,
    compName: p.compName,
    taxNumber: p.taxNumber,
    taxOffice: p.taxOffice,
    eInvoiceAlias: p.eInvoiceAlias,
    email: p.email,
    gsm: p.gsm,
    note: p.note,
    description: p.description,
    parentUid: p.parentUid,
    authorityName: p.authorityName,
    gsmNote: p.gsmNote,
    region: p.region,
    groupName: p.groupName,
    mediumGroupName: p.mediumGroupName,
    subGroupName: p.subGroupName,
    warningMessage: p.warningMessage,
    phones: p.phones.map(t => ({ rowKey: t.rowKey, phone: t.phone, note: t.note })),
    notes: p.notes.map(n => ({ rowKey: n.rowKey, title: n.title, note: n.note })),
    addresses: p.addresses.map(a => ({
      rowKey: a.rowKey,
      addressType: a.addressType,
      isDefault: a.isDefault,
      name: a.name,
      title: a.title,
      address: a.address,
      district: a.district,
      city: a.city,
      country: a.country,
      postalCode: a.postalCode,
      note: a.note,
    })),
  })
}

/** Dolu metin kırpılmış hâliyle, boş metin "alan yok" (kolonu temizler). */
const doluYaz = (deger: string): string | undefined => (deger.trim().length > 0 ? deger.trim() : undefined)

/** Demeti mevcut kartın `data`'sının üzerine yazar. */
function veriYaz(k: MusteriKarti): string {
  const kok = veriDemeti(k.mevcut?.dataJson)
  kok[VERI_WEB_ADRESI] = k.webAdresi.trim()
  kok[VERI_FIRMA_CINSI] = k.firmaCinsi
  kok[VERI_PERSONEL] = k.ilgiliPersonel
  kok[VERI_SINIFLANDIRMA] = k.siniflandirma
  kok[VERI_RISK_LIMITI] = riskMetni(k.riskLimiti)
  if (k.fiyatSecenegi.trim().length > 0) kok[VERI_FIYAT_SECENEGI] = k.fiyatSecenegi.trim()
  return JSON.stringify(kok)
}

function telefonlar(k: MusteriKarti): CustomerCardInput['phones'] {
  const eski = k.mevcut?.phones ?? []
  const kimlik = (not: string) => notluTelefon(eski, not)?.rowKey ?? 0n
  const cikti: Array<{ rowKey: bigint; phone: string; note?: string }> = []
  const sabit = k.telefon.trim()
  if (sabit.length > 0) cikti.push({ rowKey: kimlik(TELEFON_NOTU), phone: sabit, note: TELEFON_NOTU })
  const cep = k.cepTelefonu.trim()
  if (cep.length > 0) cikti.push({ rowKey: kimlik(CEP_TEL_NOTU), phone: cep, note: CEP_TEL_NOTU })
  for (const e of k.ekstraTelefonlar) {
    const numara = e.numara.trim()
    if (numara.length === 0) continue
    const not = e.not.trim()
    cikti.push({ rowKey: e.rowKey, phone: numara, note: not.length > 0 ? not : DIGER_NOTU })
  }
  return create(CustomerCardInputSchema, { phones: cikti }).phones
}

function adresGirdileri(adresler: readonly MusteriAdresi[]): CustomerCardInput['addresses'] {
  const gorulen = new Set<number>()
  const y = (d: string) => doluYaz(d)
  const satirlar = adresler.map(a => {
    const varsayilan = a.varsayilan && !gorulen.has(a.tur)
    if (varsayilan) gorulen.add(a.tur)
    return {
      rowKey: a.rowKey,
      addressType: a.tur,
      isDefault: varsayilan,
      name: y(a.unvan),
      title: y(a.baslik),
      address: y(a.adres),
      district: y(a.ilce),
      city: y(a.sehir),
      country: y(a.ulke),
      postalCode: y(a.postaKodu),
      note: y(a.not),
    }
  })
  return create(CustomerCardInputSchema, { addresses: satirlar }).addresses
}

/** Kaydetmenin tel girdisi; ünvan boşsa `DogrulamaHatasi`. */
export function musteriKartiGirdisi(k: MusteriKarti): CustomerCardInput {
  if (k.unvan.trim().length === 0) throw new DuzeltmeHatasi('Ünvan boş olamaz.')
  const g = k.mevcut ? tabanGirdi(k.mevcut) : create(CustomerCardInputSchema, {})
  g.code = k.kod.trim()
  g.name = k.unvan.trim()
  g.curCode = k.dovizKodu
  if (k.fiyatListesiUid !== null) g.priceListUid = k.fiyatListesiUid
  if (k.sorumluPersonelUid !== null) g.responsiblePersonnelUid = k.sorumluPersonelUid
  if (k.odemeKosuluUid !== null) g.paymentTermUid = k.odemeKosuluUid
  g.status = k.aktif
  g.phones = telefonlar(k)
  g.gsm = undefined
  g.email = doluYaz(k.email)
  g.taxNumber = doluYaz(k.vergiNo)
  g.taxOffice = doluYaz(k.vergiDairesi)
  g.note = doluYaz(k.not)
  g.compName = doluYaz(k.firmaAdi)
  g.authorityName = doluYaz(k.yetkiliKisi)
  g.eInvoiceAlias = doluYaz(k.eFaturaEtiketi)
  g.region = doluYaz(k.bolge)
  g.groupName = doluYaz(k.grupAdi)
  g.mediumGroupName = doluYaz(k.araGrupAdi)
  g.subGroupName = doluYaz(k.altGrupAdi)
  g.warningMessage = doluYaz(k.uyariMesaji)
  g.data = veriYaz(k)
  g.addresses = adresGirdileri(adresListesi(k.adresler, k.faturaPaneli, k.sevkPaneli))
  g.tags = create(CustomerCardInputSchema, { tags: etiketGirdileri(k.etiketler) }).tags
  return g
}
