import { paraCoz } from '@/govde/ortak/sayi'
import { Para } from '@/govde/ortak/para'
import { adresInputListesi, type AdresSatiri } from './adres'
import { isRpcBulunamadi, rpcIstemci } from './connect'
import { bankaHesaplariMapla, kepAdresiMapla, type CariBankaHesabi } from './cari-banka'
import { tumSayfalar } from './sayfalama'
import {
  type Partner,
  type PartnerAddress,
} from '../rpc/ticari/v1/cari/ortak_cari_pb'
import { MusteriServisi } from '../rpc/ticari/v1/cari/musteri_pb'

/**
 * Müşteri kartı istemcisi — ticari.v1.cari.MusteriServisi (partner tablosu,
 * card_type=1). Kart tipi TELDE TAŞINMAZ: servisin kendisi söyler ve sunucu
 * dosya sabitinden damgalar (anayasa G43). `code` boş bırakılabilir — sunucu
 * müşteri sayacından atar; ZORUNLU olan ünvandır.
 *
 * Kart formu, Avalonia Shared.UI/Dialogs/MusteriKartiDialog referansının birebir karşılığıdır
 * (Tedarikçi kartıyla aynı zengin düzen). Form-dışı alanlar (web_site, firma_cinsi, fiyat_secenegi,
 * personel, siniflandirma, risk_limiti) kartın data JSON'unda, telefonlar phones[] içinde saklanır.
 */
export interface MusteriRow {
  /** Kart UID'si — tahsilat/ödeme ve ekstre gibi cari bağı isteyen işlemler de bunu kullanır. */
  uid: string
  kod: string
  unvan: string
  /** Resmi (ticari) ünvan — kartta "Firma Adı". */
  resmiAd: string
  vergiNo: string
  yetkili: string
  telefon: string
  /** Cep telefonu — phones[] içinde "Cep Tel" notlu kayıt, yoksa gsm. */
  cepTel: string
  email: string
  bolge: string
  grupAdi: string
  sehir: string
  /** Kart data JSON'undan gelen serbest alanlar. */
  siniflandirma: string
  riskLimiti: Para
  /** Cari para birimi (TL/USD/EUR). */
  doviz: string
  durumu: boolean
  bakiye?: Para
}

export interface EkstraTelefon {
  phone: string
  note: string
}

export interface MusteriKayit {
  // Temel kart bilgileri
  kod: string
  unvan: string
  firmaAdi: string
  yetkili: string
  eFaturaEtiketi: string
  durumu: boolean
  // İletişim & telefonlar
  telefon: string
  cepTel: string
  ekstraTelefonlar: EkstraTelefon[]
  // Bölge & grup
  bolge: string
  grupAdi: string
  araGrup: string
  altGrup: string
  /** Carinin istisnai fiyat listesinin UID'si ('' = yok). */
  fiyatListesiUid: string
  /** Carinin varsayılan ödeme koşulunun UID'si ('' = yok; sistem varsayılanı kullanılır). */
  odemeKosuluUid: string
  /** Portföy/pazarlama yöneticisi (personel kartı UID'si; '' = yok) — belge açılırken satışçı önerilir. */
  portfoyYoneticisiUid: string
  /** Kartın bilinen sürümü — güncellemede gönderilir; eski sürüm reddedilir. */
  revizyon?: bigint
  /** Kartın not satırları — liste güncellemede tam değiştirildiği için aynen geri gönderilir. */
  notlar?: { uid: string; title: string | null; note: string | null }[]
  // Firma detayları & finans
  firmaCinsi: string
  email: string
  fiyatSecenegi: string
  webSite: string
  personel: string
  siniflandirma: string
  vergiDairesi: string
  vergiNo: string
  // Adres
  ulke: string
  postaKodu: string
  sehir: string
  ilce: string
  adres: string
  // Sevk adresi
  sevkUlke: string
  sevkPostaKodu: string
  sevkSehir: string
  sevkIlce: string
  sevkAdres: string
  // Risk, limit & açıklama
  doviz: string
  riskLimiti: string
  aciklama: string
  uyariMesaji: string
  /** Cari defterde hareket görmüş — döviz birimi değiştirilemez (sunucu da zorlar). */
  hareketVar?: boolean
  /** Ham adres satırları (adres planı) — paneller varsayılanları düzenler, ek adresler korunur. */
  adresler?: AdresSatiri[]
}

export const BOS_MUSTERI: MusteriKayit = {
  kod: '',
  unvan: '',
  firmaAdi: '',
  yetkili: '',
  eFaturaEtiketi: '',
  durumu: true,
  telefon: '',
  cepTel: '',
  ekstraTelefonlar: [],
  bolge: 'Merkez',
  grupAdi: 'Müşteriler',
  araGrup: '',
  altGrup: '',
  fiyatListesiUid: '',
  odemeKosuluUid: '',
  portfoyYoneticisiUid: '',
  firmaCinsi: 'Alıcı',
  email: '',
  fiyatSecenegi: 'Perakende Fiyatı',
  webSite: '',
  personel: '',
  siniflandirma: 'A Sınıfı',
  vergiDairesi: '',
  vergiNo: '',
  ulke: 'Türkiye',
  postaKodu: '',
  sehir: '',
  ilce: '',
  adres: '',
  sevkUlke: 'Türkiye',
  sevkPostaKodu: '',
  sevkSehir: '',
  sevkIlce: '',
  sevkAdres: '',
  doviz: 'TL',
  riskLimiti: '0,00',
  aciklama: '',
  uyariMesaji: '',
}

/** Detay sayfası için düz görünüm alanları (tam karttan süzülür). */
export interface MusteriDetay {
  code: string
  name: string
  compName: string
  authorityName: string
  taxNumber: string
  taxOffice: string
  gsm: string
  email: string
  region: string
  groupName: string
  city: string
  /** İlçe (fatura adresi). */
  district: string
  address: string
  status: boolean
  /** Cari bakiye (defterden) — sayfa başlığında döviz birimiyle gösterilir. */
  balance: Para
  kepAdresi: string | null
  bankaHesaplari: CariBankaHesabi[]
  doviz: string
}

import { dovizAdFromKod as dovizAd, dovizKodFromAd as dovizKod } from './doviz'
import { satirAnahtariOku, satirAnahtariYaz } from './satir-anahtari'

/** Kart data JSON'u (form-dışı alanlar) — bozuksa boş nesne. */
function metaOf(data: string | null): Record<string, string> {
  if (!data) return {}
  try {
    return JSON.parse(data) as Record<string, string>
  } catch {
    return {}
  }
}

/**
 * Liste satırının TEL katmanı şekli: GraphQL teli (data, id: number) ve Connect
 * teli (dataJson, id: bigint) AYNI görünüm modeline (MusteriRow) akar —
 * API yüzey anayasası md. 6: görünüm modeli korunur, tel değişir.
 */
export type CariListeSatiri = {
  uid: string
  code: string
  name?: string | null
  compName?: string | null
  taxNumber?: string | null
  authorityName?: string | null
  gsm?: string | null
  email?: string | null
  region?: string | null
  groupName?: string | null
  city?: string | null
  curCode: number
  status: boolean
  balance: string
  data?: string | null
  dataJson?: string
  phones: { phone: string; note?: string | null }[]
}

/**
 * PartnerListItem → grid satırı. Beş kart ailesi TEK grid mesajını paylaşır
 * (API yüzey anayasası: bir görünüm, bir mesaj), bu yüzden eşleyici de tektir
 * ve tip-üstü `cariAra` bunu yeniden kullanır (bkz. api/cari.ts).
 */
export function cariListeSatiri(c: CariListeSatiri): MusteriRow {
  const meta = metaOf(c.dataJson ?? c.data ?? null)
  const cep = c.phones.find((p) => p.note === 'Cep Tel')?.phone
  const sabit = c.phones.find((p) => p.note === 'Telefon')?.phone
  return {
    uid: c.uid,
    kod: c.code,
    unvan: c.name ?? '',
    resmiAd: c.compName ?? '',
    vergiNo: c.taxNumber ?? '',
    yetkili: c.authorityName ?? '',
    telefon: sabit || (c.gsm ?? ''),
    cepTel: cep || (c.gsm ?? ''),
    email: c.email ?? '',
    bolge: c.region ?? '',
    grupAdi: c.groupName ?? '',
    sehir: c.city ?? '',
    siniflandirma: meta.siniflandirma ?? '',
    riskLimiti: paraCoz(meta.risk_limiti),
    doviz: dovizAd(c.curCode),
    durumu: c.status,
    bakiye: Para.oku(c.balance),
  }
}

/**
 * Cariler listesi — Connect teli (ticari.v1.CariServisi/Listele,
 * PartnerListItem görünüm mesajı). ÜÇ head de bu fonksiyonu kullanır
 * (anayasa: iç kanonik API; RN'de unary — simülatörde doğrulandı 2026-08-11).
 */
export async function listMusteriler(): Promise<MusteriRow[]> {
  // TÜM kayıtlar sunucunun sonraki-sayfa belirteciyle toplanır.
  return tumSayfalar(async (belirtec, n) => {
    const yanit = await rpcIstemci(MusteriServisi).listele({ pageToken: belirtec, pageSize: n })
    return { satirlar: yanit.partners.map(cariListeSatiri), sonrakiBelirtec: yanit.nextPageToken }
  })
}

/** Tam kart — Connect teli (CariServisi.Getir). Bulunamayan kayıt null döner. */
async function fetchFull(uid: string): Promise<Partner | null> {
  try {
    const yanit = await rpcIstemci(MusteriServisi).getir({ uid })
    return yanit.partner ?? null
  } catch (e) {
    if (isRpcBulunamadi(e)) return null
    throw e
  }
}

/** Proto adres satırı → panel AdresSatiri (eksik alanlar null). */
function adresSatiri(a: PartnerAddress): AdresSatiri {
  return {
    uid: satirAnahtariOku(a.rowKey),
    addressType: a.addressType,
    isDefault: a.isDefault,
    name: a.name ?? null,
    title: a.title ?? null,
    address: a.address ?? null,
    district: a.district ?? null,
    city: a.city ?? null,
    country: a.country ?? null,
    postalCode: a.postalCode ?? null,
    note: a.note ?? null,
  }
}

export async function getMusteri(uid: string): Promise<MusteriKayit> {
  return kayitToForm(await fetchFull(uid))
}

/**
 * Tam kart → form şekli. Müşteri ve BAYİ aynı formu paylaşır (alan kümeleri
 * bugün birebir aynı); ayrım DTO/servis/proto düzeyindedir, form düzeyinde
 * değil. Bu yüzden eşleyici burada ortaktır — bkz. api/bayi-cari.ts.
 */
export function kayitToForm(m: Partner | null): MusteriKayit {
  if (!m) return { ...BOS_MUSTERI }

  const meta = metaOf(m.dataJson)

  // phones → sabit / cep / ekstra
  let telefon = ''
  let cepTel = ''
  const ekstra: EkstraTelefon[] = []
  for (const p of m.phones) {
    if (p.note === 'Cep Tel') cepTel = p.phone
    else if (p.note === 'Telefon') telefon = p.phone
    else ekstra.push({ phone: p.phone, note: p.note ?? '' })
  }

  return {
    kod: m.code,
    unvan: m.name ?? '',
    firmaAdi: m.compName ?? '',
    yetkili: m.authorityName ?? '',
    eFaturaEtiketi: m.eInvoiceAlias ?? '',
    durumu: m.status,
    telefon,
    cepTel,
    ekstraTelefonlar: ekstra,
    bolge: m.region || 'Merkez',
    grupAdi: m.groupName || 'Müşteriler',
    araGrup: m.mediumGroupName ?? '',
    altGrup: m.subGroupName ?? '',
    fiyatListesiUid: m.priceListUid,
    odemeKosuluUid: m.paymentTermUid,
    portfoyYoneticisiUid: m.responsiblePersonnelUid,
    revizyon: m.revision,
    notlar: m.notes.map((n) => ({ uid: satirAnahtariOku(n.rowKey), title: n.title ?? null, note: n.note ?? null })),
    firmaCinsi: meta.firma_cinsi || 'Alıcı',
    email: m.email ?? '',
    fiyatSecenegi: meta.fiyat_secenegi || 'Perakende Fiyatı',
    webSite: meta.web_site || '',
    personel: meta.personel || '',
    siniflandirma: meta.siniflandirma || 'A Sınıfı',
    vergiDairesi: m.taxOffice ?? '',
    vergiNo: m.taxNumber ?? '',
    ulke: m.country || 'Türkiye',
    postaKodu: m.postalCode ?? '',
    sehir: m.city ?? '',
    ilce: m.district ?? '',
    adres: m.address ?? '',
    sevkUlke: m.despatchCountry || 'Türkiye',
    sevkPostaKodu: m.despatchPostalCode ?? '',
    sevkSehir: m.despatchCity ?? '',
    sevkIlce: m.despatchDistrict ?? '',
    sevkAdres: m.despatchAddress ?? '',
    doviz: dovizAd(m.curCode),
    riskLimiti: meta.risk_limiti || '0,00',
    aciklama: m.note ?? '',
    uyariMesaji: m.warningMessage ?? '',
    hareketVar: m.hasMovements,
    adresler: m.addresses.map(adresSatiri),
  }
}

/** Detay sayfasının "Genel Bilgiler" paneli için düz görünüm. */
/**
 * Tam kart → detay başlığı şekli (MusteriDetay). Aileler arasında ortaktır:
 * bayi detayı da aynı eşleyiciyi kullanır — ayrım hangi servisin okuduğudur (G43).
 */
export function detayMapla(m: Partner): MusteriDetay {
  // Liste ile aynı telefon: mobil formu telefonu "Cep Tel" notuyla yazar;
  // yalnız "Telefon" notunu okumak kayıtlı numarayı detayda boş gösteriyordu.
  const cep = m.phones.find((p) => p.note === 'Cep Tel')?.phone
  const sabit = m.phones.find((p) => p.note === 'Telefon')?.phone
  return {
    code: m.code,
    name: m.name ?? '',
    compName: m.compName ?? '',
    authorityName: m.authorityName ?? '',
    taxNumber: m.taxNumber ?? '',
    taxOffice: m.taxOffice ?? '',
    gsm: cep || sabit || (m.gsm ?? ''),
    email: m.email ?? '',
    region: m.region ?? '',
    groupName: m.groupName ?? '',
    city: m.city ?? '',
    district: m.district ?? '',
    address: m.address ?? '',
    status: m.status,
    balance: Para.oku(m.balance),
    kepAdresi: kepAdresiMapla(m),
    bankaHesaplari: bankaHesaplariMapla(m),
    doviz: dovizAd(m.curCode),
  }
}

export async function getMusteriDetay(uid: string): Promise<MusteriDetay | null> {
  const m = await fetchFull(uid)
  return m ? detayMapla(m) : null
}

/**
 * MusteriKayit → PartnerInput (Connect teli).
 *
 * BAĞ ALANLARI — `yeniKayit` bunun için var: bağ alanlarında **alan yoksa mevcut
 * korunur, boş metin bağı kaldırır, dolu değer bağlar**. Yeni kayıtta
 * korunacak bir bağ olmadığından "yok" seçimi alanı hiç göndermemektir;
 * GÜNCELLEMEDE ise "yok" boş metinle AÇIKÇA temizlenmek zorundadır.
 */
/**
 * Form → yazma girdisi. Alan adları beş kart ailesinin girdi mesajlarında
 * ORTAKTIR (çekirdek blok aynı numaralarla tanımlıdır), bu yüzden müşteri ve
 * bayi aynı eşleyiciyi kullanır.
 */
export function kartGirdisi(k: MusteriKayit, yeniKayit = false) {
  const phones: { phone: string; note: string }[] = []
  if (k.telefon.trim()) phones.push({ phone: k.telefon.trim(), note: 'Telefon' })
  if (k.cepTel.trim()) phones.push({ phone: k.cepTel.trim(), note: 'Cep Tel' })
  for (const e of k.ekstraTelefonlar) {
    if (e.phone.trim()) phones.push({ phone: e.phone.trim(), note: e.note.trim() || 'Diğer' })
  }

  const data = JSON.stringify({
    web_site: k.webSite.trim(),
    firma_cinsi: k.firmaCinsi,
    fiyat_secenegi: k.fiyatSecenegi,
    personel: k.personel,
    siniflandirma: k.siniflandirma,
    risk_limiti: paraCoz(k.riskLimiti).metin(),
  })

  return {
    // Boş kod SUNUCUYA bırakılır: sayaçtan atanır (anayasa G43).
    // Eskiden istemci zaman damgalı bir kod uydururdu ve sayaç hiç işlemezdi.
    code: k.kod.trim(),
    name: k.unvan.trim(),
    compName: k.firmaAdi.trim(),
    authorityName: k.yetkili.trim(),
    eInvoiceAlias: k.eFaturaEtiketi.trim(),
    taxOffice: k.vergiDairesi.trim(),
    taxNumber: k.vergiNo.trim(),
    region: k.bolge.trim(),
    groupName: k.grupAdi.trim(),
    mediumGroupName: k.araGrup.trim(),
    subGroupName: k.altGrup.trim(),
    email: k.email.trim(),
    addresses: adresInputListesi(k.adresler, {
      adres: k.adres, ilce: k.ilce, sehir: k.sehir, ulke: k.ulke, postaKodu: k.postaKodu,
    }, {
      adres: k.sevkAdres, ilce: k.sevkIlce, sehir: k.sevkSehir, ulke: k.sevkUlke, postaKodu: k.sevkPostaKodu,
    }),
    note: k.aciklama.trim(),
    warningMessage: k.uyariMesaji.trim(),
    status: k.durumu,
    curCode: dovizKod(k.doviz),
    priceListUid: bagUid(k.fiyatListesiUid, yeniKayit),
    paymentTermUid: bagUid(k.odemeKosuluUid, yeniKayit),
    responsiblePersonnelUid: bagUid(k.portfoyYoneticisiUid, yeniKayit),
    data,
    phones,
    notes: (k.notlar ?? []).map((n) => ({ rowKey: satirAnahtariYaz(n.uid), title: n.title ?? undefined, note: n.note ?? undefined })),
  }
}

/** Bağ alanı: dolu = bağla · boş + yeni kayıt = alanı gönderme · boş + güncelleme = temizle (''). */
export function bagUid(uid: string, yeniKayit: boolean): string | undefined {
  if (uid) return uid
  return yeniKayit ? undefined : ''
}

export async function createMusteri(
  k: MusteriKayit,
): Promise<{ success: boolean; message?: string }> {
  try {
    await rpcIstemci(MusteriServisi).olustur({
      input: kartGirdisi(k, true),
    })
    return { success: true }
  } catch (e) {
    return { success: false, message: e instanceof Error ? e.message : String(e) }
  }
}

export async function updateMusteri(
  uid: string,
  k: MusteriKayit,
): Promise<{ success: boolean; message?: string }> {
  try {
    await rpcIstemci(MusteriServisi).guncelle({
      uid,
      input: kartGirdisi(k),
      revision: k.revizyon ?? 0n,
    })
    return { success: true }
  } catch (e) {
    return { success: false, message: e instanceof Error ? e.message : String(e) }
  }
}

/** Silme için kartın güncel sürümünü okur. */
async function guncelRevizyon(uid: string): Promise<bigint> {
  return (await fetchFull(uid))?.revision ?? 0n
}

export async function deleteMusteri(uid: string): Promise<boolean> {
  try {
    await rpcIstemci(MusteriServisi).sil({ uid, revision: await guncelRevizyon(uid) })
    return true
  } catch {
    return false
  }
}

/**
 * deleteMusteri'nin NEDENLİ kardeşi: başarıda null, hatada sunucunun mesajı.
 * Silme bekçisi hangi kayıtların engellediğini SAYARAK reddeder — boolean o
 * mesajı yutuyordu, kullanıcı yalnız "silinemedi" görüyordu.
 */
export async function deleteMusteriNedenli(uid: string): Promise<string | null> {
  try {
    await rpcIstemci(MusteriServisi).sil({ uid, revision: await guncelRevizyon(uid) })
    return null
  } catch (e) {
    return e instanceof Error ? e.message : 'silme başarısız'
  }
}
