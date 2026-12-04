// MÜŞTERİ LİSTESİ VE KARTI — Connect teli (Hızlı Satış `SunucuIslemleri.MusteriSayfasiAsync`, `MusteriGetirAsync`,
// `MusteriKaydetAsync`, `MusteriSilAsync`) ve görünüm modelleri (`MusteriListeSatiri`, `CariDetayBilgisi`; G34).
// Liste sunucuda sayfalanır (100'lük sayfa; belirteç sayfa numarasıdır), arama ve durum süzgeci sunucudadır.
import { rpcIstemci, isRpcBulunamadi } from '@/tel/api/connect'
import { numarali } from '@/tel/api/sayfalama'
import { dovizAdFromKod } from '@/tel/api/doviz'
import { MusteriServisi } from '@/tel/rpc/ticari/v1/cari/musteri_pb'
import { PartnerStatusFilter, type Partner, type PartnerListItem } from '@/tel/rpc/ticari/v1/cari/ortak_cari_pb'
import type { CariOzeti } from '@/tel/api/arka-ofis/ortak-modeller'
import { Para } from '@/govde/ortak/para'
import { defterSayisi } from '@/govde/arka-ofis/hesaplar/hesap-defteri'
import {
  CEP_TEL_NOTU,
  TELEFON_NOTU,
  VERI_RISK_LIMITI,
  VERI_SINIFLANDIRMA,
  demetMetni,
  musteriKartiGirdisi,
  ondalikOku,
  type MusteriKarti,
} from '@/govde/arka-ofis/musteriler/musteri-karti'

export const SAYFA_BOYU = 100

/** Liste satırı (Hızlı Satış `MusteriListeSatiri`). */
export interface MusteriListeSatiri {
  uid: string
  kod: string
  unvan: string
  resmiAd: string
  yetkili: string
  vergiNo: string
  grupAdi: string
  bolge: string
  cepTel: string
  telefon: string
  email: string
  sehir: string
  siniflandirma: string
  riskLimiti: Para | null
  paraKodu: number
  doviz: string
  aktif: boolean
  /** Sunucu bakiyesi; okunamadıysa null (G32). */
  bakiye: Para | null
}

export interface MusteriSayfasi {
  satirlar: MusteriListeSatiri[]
  toplam: number
}

/** Telin isteğe bağlı para metni: boş/yok null, bozuksa null (gösterimde "—"). */
function istegeBagliPara(tel: string | undefined): Para | null {
  if (!tel) return null
  try {
    return Para.oku(tel)
  } catch {
    return null
  }
}

/** Kur kodu → döviz adı (1 ve altı TL). */
export const dovizAdi = (kurKodu: number): string => (kurKodu <= 1 ? 'TL' : dovizAdFromKod(kurKodu))

export function musteriListeSatiri(c: PartnerListItem): MusteriListeSatiri {
  const gsm = c.gsm ?? ''
  const cep = c.phones.find(p => p.note === CEP_TEL_NOTU)?.phone
  const sabit = c.phones.find(p => p.note === TELEFON_NOTU)?.phone
  return {
    uid: c.uid,
    kod: c.code,
    unvan: c.name ?? '',
    resmiAd: c.compName ?? '',
    yetkili: c.authorityName ?? '',
    vergiNo: c.taxNumber ?? '',
    grupAdi: c.groupName ?? '',
    bolge: c.region ?? '',
    cepTel: cep && cep.length > 0 ? cep : gsm,
    telefon: sabit && sabit.length > 0 ? sabit : gsm,
    email: c.email ?? '',
    sehir: c.city ?? '',
    siniflandirma: demetMetni(c.dataJson, VERI_SINIFLANDIRMA),
    riskLimiti: ondalikOku(demetMetni(c.dataJson, VERI_RISK_LIMITI)),
    paraKodu: c.curCode,
    doviz: dovizAdi(c.curCode),
    aktif: c.status,
    bakiye: istegeBagliPara(c.balance),
  }
}

/** Bakiye gösterimi: "1.234,50 TL"; yoksa "—". */
export const bakiyeMetni = (b: Para | null, doviz: string): string => (b ? `${defterSayisi(b, 2)} ${doviz}` : '—')

/** Satırdan hareket/ekstre penceresine geçen cari özeti. */
export function cariOzeti(s: MusteriListeSatiri): CariOzeti {
  return {
    uid: s.uid,
    kod: s.kod,
    ad: s.unvan,
    telefon: s.telefon.length > 0 ? s.telefon : s.cepTel,
    eposta: s.email,
    bakiye: s.bakiye ? defterSayisi(s.bakiye, 2) : '',
    paraKodu: s.paraKodu,
    tedarikci: false,
  }
}

const durumSuzgeci = (durum: number): PartnerStatusFilter =>
  durum === 1 ? PartnerStatusFilter.ACTIVE : durum === 2 ? PartnerStatusFilter.INACTIVE : PartnerStatusFilter.UNSPECIFIED

/** Bir liste sayfası; süzgeç daralıp sayfa boşaldıysa çağıran başa döner. */
export async function musteriSayfasi(arama: string, durum: number, sayfa: number): Promise<MusteriSayfasi> {
  const istek = { pageSize: SAYFA_BOYU, query: arama.trim(), status: durumSuzgeci(durum) }
  // page_token opak belirteçtir; sayfa numarası sunucunun nextPageToken zincirinden çözülür (sayfalama.ts).
  const y = await numarali(
    `musteri-liste|${JSON.stringify(istek)}`,
    sayfa,
    (pageToken) => rpcIstemci(MusteriServisi).listele({ ...istek, pageToken }),
    (r) => r.nextPageToken,
  )
  const satirlar = y.partners.map(musteriListeSatiri)
  return { satirlar, toplam: Math.max(Number(y.totalCount), satirlar.length) }
}

// ── Detay bilgisi ────────────────────────────────────────────────────

/** Detay panelinin "Genel Bilgiler"i (Hızlı Satış `CariDetayBilgisi`). */
export interface CariDetayBilgisi {
  kod: string
  unvan: string
  firmaAdi: string
  yetkili: string
  vergiNo: string
  vergiDairesi: string
  telefon: string
  cepTel: string
  email: string
  grup: string
  bolge: string
  sehir: string
  adres: string
  aktif: boolean
  bakiye: Para | null
  doviz: string
}

export function cariDetayBilgisi(m: Partner): CariDetayBilgisi {
  const sabit = m.phones.find(p => p.note === TELEFON_NOTU)?.phone
  return {
    kod: m.code,
    unvan: m.name ?? '',
    firmaAdi: m.compName ?? '',
    yetkili: m.authorityName ?? '',
    vergiNo: m.taxNumber ?? '',
    vergiDairesi: m.taxOffice ?? '',
    telefon: sabit && sabit.length > 0 ? sabit : (m.gsm ?? ''),
    cepTel: m.phones.find(p => p.note === CEP_TEL_NOTU)?.phone ?? '',
    email: m.email ?? '',
    grup: m.groupName ?? '',
    bolge: m.region ?? '',
    sehir: m.city ?? '',
    adres: m.address ?? '',
    aktif: m.status,
    bakiye: istegeBagliPara(m.balance),
    doviz: dovizAdi(m.curCode),
  }
}

/** Liste satırından ilk detay (tam kart gelene dek). */
export function detayBilgisiSatirdan(s: MusteriListeSatiri): CariDetayBilgisi {
  return {
    kod: s.kod,
    unvan: s.unvan,
    firmaAdi: s.resmiAd,
    yetkili: s.yetkili,
    vergiNo: s.vergiNo,
    vergiDairesi: '',
    telefon: s.telefon,
    cepTel: s.cepTel,
    email: s.email,
    grup: s.grupAdi,
    bolge: s.bolge,
    sehir: s.sehir,
    adres: '',
    aktif: s.aktif,
    bakiye: s.bakiye,
    doviz: s.doviz,
  }
}

// ── Kart ─────────────────────────────────────────────────────────────

/** Tam kart; bulunamazsa null. */
export async function musteriGetir(uid: string): Promise<Partner | null> {
  try {
    return (await rpcIstemci(MusteriServisi).getir({ uid })).partner ?? null
  } catch (e) {
    if (isRpcBulunamadi(e)) return null
    throw e
  }
}

/** Kartı yazar (uid boşsa yeni); sunucunun kaydettiği kartı döner. */
export async function musteriKaydet(k: MusteriKarti): Promise<Partner | null> {
  const input = musteriKartiGirdisi(k)
  const s = rpcIstemci(MusteriServisi)
  const y = k.uid.length === 0 ? await s.olustur({ input }) : await s.guncelle({ uid: k.uid, input, revision: k.mevcut?.revision ?? 0n })
  return y.partner ?? null
}

/** Kartı siler — silme revizyon ister; sunucudaki güncel kart okunur. Hareketi olan cari sunucuda reddedilir. */
export async function musteriSil(uid: string): Promise<void> {
  const s = rpcIstemci(MusteriServisi)
  const revision = (await s.getir({ uid })).partner?.revision ?? 0n
  await s.sil({ uid, revision })
}
