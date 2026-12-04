import { paraCoz } from '@/govde/ortak/sayi'
import { Para } from '@/govde/ortak/para'
import { adresInputListesi, type AdresSatiri } from './adres'
import { isRpcBulunamadi, rpcIstemci } from './connect'
import { bankaHesaplariMapla, kepAdresiMapla, type CariBankaHesabi } from './cari-banka'
import { tumSayfalar } from './sayfalama'
import {
  type Partner,
  type PartnerAddress,
  type PartnerListItem,
} from '../rpc/ticari/v1/cari/ortak_cari_pb'
import { PersonelServisi } from '../rpc/ticari/v1/cari/personel_pb'
import { satirAnahtariOku, satirAnahtariYaz } from './satir-anahtari'

/**
 * Personel kartı istemcisi — ticari.v1.cari.PersonelServisi (partner
 * tablosu, card_type=3). Backend kart tipini kendi belirler; `code` zorunludur.
 *
 * Kart formu Müşteri/Tedarikçi ile aynı zengin düzendedir (partner klonu) + istihdam alanları
 * (departman, giriş/çıkış tarihi, doğum günü, ödeme günü, satış elemanı). Liste satırı
 * personel-özel etiketlidir (Adı Soyadı / TC No). Form-dışı alanlar kartın data JSON'unda,
 * telefonlar phones[] içinde saklanır.
 */

/** Liste satırı — personel-özel etiketli. */
export interface PersonelRow {
  uid: string
  kod: string
  adSoyad: string
  tcNo: string
  telefon: string
  email: string
  durumu: boolean
}

export interface EkstraTelefon {
  phone: string
  note: string
}

/** Kart formu — Müşteri/Tedarikçi ile aynı zengin alan kümesi + istihdam alanları. */
export interface PersonelKayit {
  /** Kartın bilinen sürümü — güncellemede gönderilir; eski sürüm reddedilir. */
  revizyon?: bigint
  /** Kartın not satırları — liste güncellemede tam değiştirildiği için aynen geri gönderilir. */
  notlar?: { uid: string; title: string | null; note: string | null }[]
  kod: string
  unvan: string
  firmaAdi: string
  yetkili: string
  eFaturaEtiketi: string
  durumu: boolean
  telefon: string
  cepTel: string
  ekstraTelefonlar: EkstraTelefon[]
  bolge: string
  grupAdi: string
  araGrup: string
  altGrup: string
  firmaCinsi: string
  email: string
  fiyatSecenegi: string
  webSite: string
  personel: string
  siniflandirma: string
  vergiDairesi: string
  vergiNo: string
  ulke: string
  postaKodu: string
  sehir: string
  ilce: string
  adres: string
  sevkUlke: string
  sevkPostaKodu: string
  sevkSehir: string
  sevkIlce: string
  sevkAdres: string
  doviz: string
  riskLimiti: string
  aciklama: string
  uyariMesaji: string
  // Personel istihdam alanları
  departman: string
  girisTarihi: string // 'yyyy-MM-dd'
  cikisTarihi: string // 'yyyy-MM-dd'
  dogumGunu: string // 'yyyy-MM-dd'
  odemeGunu: string // ayın günü '1'-'31'
  satisElemani: boolean
  /** Ham adres satırları (adres planı). */
  adresler?: AdresSatiri[]
}

export const BOS_PERSONEL: PersonelKayit = {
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
  grupAdi: 'Personel',
  araGrup: '',
  altGrup: '',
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
  departman: '',
  girisTarihi: '',
  cikisTarihi: '',
  dogumGunu: '',
  odemeGunu: '',
  satisElemani: false,
}

/** Detay sayfası için düz görünüm alanları. */
export interface PersonelDetay {
  code: string
  name: string
  taxNumber: string
  gsm: string
  email: string
  groupName: string
  region: string
  city: string
  /** İlçe (adres). */
  district: string
  address: string
  department: string
  status: boolean
  /** Cari bakiye (defterden) — sayfa başlığında döviz birimiyle gösterilir. */
  balance: Para
  kepAdresi: string | null
  bankaHesaplari: CariBankaHesabi[]
  doviz: string
}

const dovizAd = (c: number) => (c === 2 ? 'USD' : c === 3 ? 'EUR' : 'TL')
const dovizKod = (d: string) => (d === 'USD' ? 2 : d === 'EUR' ? 3 : 1)

/** Kart data JSON'u (form-dışı alanlar) — bozuksa boş nesne. */
function metaOf(data: string | null): Record<string, string> {
  if (!data) return {}
  try {
    return JSON.parse(data) as Record<string, string>
  } catch {
    return {}
  }
}

function telefonOf(phones: { phone: string; note?: string | null }[], gsm: string | null): string {
  const cep = phones.find((p) => p.note === 'Cep Tel')?.phone
  const sabit = phones.find((p) => p.note === 'Telefon')?.phone
  return cep || sabit || gsm || ''
}

/** Personel listesi — Connect teli (ticari.v1.CariServisi/Listele, kind=PERSONNEL). */
const personelSatiri = (c: PartnerListItem): PersonelRow => ({
    uid: c.uid,
    kod: c.code,
    adSoyad: c.name ?? '',
    tcNo: c.taxNumber ?? '',
    telefon: telefonOf(c.phones, c.gsm ?? null),
    email: c.email ?? '',
    durumu: c.status,
  })

export async function listPersoneller(): Promise<PersonelRow[]> {
  // 1000 kayıt tavanı: sunucu sayfa kelepçesi — tüm sayfalar toplanır.
  const partners = await tumSayfalar(async (belirtec, n) => {
    const yanit = await rpcIstemci(PersonelServisi).listele({ pageToken: belirtec, pageSize: n })
    return { satirlar: yanit.partners, sonrakiBelirtec: yanit.nextPageToken }
  })
  return partners.map(personelSatiri)
}

/** Tam kart — Connect teli (CariServisi.Getir, kind=PERSONNEL). Bulunamayan null. */
async function fetchFull(uid: string): Promise<Partner | null> {
  try {
    const yanit = await rpcIstemci(PersonelServisi).getir({ uid })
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

export async function getPersonel(uid: string): Promise<PersonelKayit> {
  const m = await fetchFull(uid)
  if (!m) return { ...BOS_PERSONEL }

  const meta = metaOf(m.dataJson)

  let telefon = ''
  let cepTel = ''
  const ekstra: EkstraTelefon[] = []
  for (const p of m.phones) {
    if (p.note === 'Cep Tel') cepTel = p.phone
    else if (p.note === 'Telefon') telefon = p.phone
    else ekstra.push({ phone: p.phone, note: p.note ?? '' })
  }

  return {
    revizyon: m.revision,
    notlar: m.notes.map((n) => ({ uid: satirAnahtariOku(n.rowKey), title: n.title ?? null, note: n.note ?? null })),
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
    grupAdi: m.groupName || 'Personel',
    araGrup: m.mediumGroupName ?? '',
    altGrup: m.subGroupName ?? '',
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
    departman: m.department ?? '',
    girisTarihi: m.hireDate,
    cikisTarihi: m.leaveDate,
    dogumGunu: m.birthDate,
    odemeGunu: m.paymentDay ? String(m.paymentDay) : '',
    satisElemani: m.isSalesperson,
    adresler: m.addresses.map(adresSatiri),
  }
}

/** Detay sayfasının "Genel Bilgiler" paneli için düz görünüm. */
export async function getPersonelDetay(uid: string): Promise<PersonelDetay | null> {
  const m = await fetchFull(uid)
  if (!m) return null
  return {
    code: m.code,
    name: m.name ?? '',
    taxNumber: m.taxNumber ?? '',
    gsm: telefonOf(m.phones, m.gsm ?? null),
    email: m.email ?? '',
    groupName: m.groupName ?? '',
    region: m.region ?? '',
    city: m.city ?? '',
    district: m.district ?? '',
    address: m.address ?? '',
    department: m.department ?? '',
    status: m.status,
    balance: Para.oku(m.balance),
    kepAdresi: kepAdresiMapla(m),
    bankaHesaplari: bankaHesaplariMapla(m),
    doviz: dovizAd(m.curCode),
  }
}

/** PersonelKayit → PartnerInput (Connect teli). */
function toInput(k: PersonelKayit) {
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
    department: k.departman.trim(),
    hireDate: k.girisTarihi,
    leaveDate: k.cikisTarihi,
    birthDate: k.dogumGunu,
    paymentDay: Number(k.odemeGunu) || 0,
    isSalesperson: k.satisElemani,
    data,
    phones,
    notes: (k.notlar ?? []).map((n) => ({ rowKey: satirAnahtariYaz(n.uid), title: n.title ?? undefined, note: n.note ?? undefined })),
  }
}

export async function createPersonel(
  k: PersonelKayit,
): Promise<{ success: boolean; message?: string }> {
  try {
    await rpcIstemci(PersonelServisi).olustur({
      input: toInput(k),
    })
    return { success: true }
  } catch (e) {
    return { success: false, message: e instanceof Error ? e.message : String(e) }
  }
}

export async function updatePersonel(
  uid: string,
  k: PersonelKayit,
): Promise<{ success: boolean; message?: string }> {
  try {
    await rpcIstemci(PersonelServisi).guncelle({
      uid,
      input: toInput(k),
      revision: k.revizyon ?? 0n,
    })
    return { success: true }
  } catch (e) {
    return { success: false, message: e instanceof Error ? e.message : String(e) }
  }
}

export async function deletePersonel(uid: string): Promise<boolean> {
  try {
    await rpcIstemci(PersonelServisi).sil({ uid, revision: (await fetchFull(uid))?.revision ?? 0n })
    return true
  } catch {
    return false
  }
}
