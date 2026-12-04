// MÜŞTERİ KARTININ SEÇENEK LİSTELERİ — Connect teli (Hızlı Satış `MusteriKartiDialog.SecenekleriYukleAsync`,
// `SayaclariYukleAsync`, `KodUretAsync`). Hepsi sunucudan okunur (Y1); okunamazsa kart yine kaydedilir.
import { rpcIstemci } from '@/tel/api/connect'
import { FiyatListesiServisi } from '@/tel/rpc/ticari/v1/satispolitikalari/fiyat_listesi_pb'
import { OdemeKosuluServisi } from '@/tel/rpc/ticari/v1/satispolitikalari/odeme_kosulu_pb'
import { PersonelServisi } from '@/tel/rpc/ticari/v1/cari/personel_pb'
import { PartnerStatusFilter } from '@/tel/rpc/ticari/v1/cari/ortak_cari_pb'
import { DovizBirimiServisi } from '@/tel/rpc/ticari/v1/tanim/doviz_birimi_pb'
import { BelgeEtiketiServisi } from '@/tel/rpc/ticari/v1/tanim/belge_etiketi_pb'
import { EtiketDegeriServisi } from '@/tel/rpc/ticari/v1/tanim/etiket_degeri_pb'
import { SayacServisi } from '@/tel/rpc/ticari/v1/tanim/sayac_pb'
import { CARI_SAYAC_TURU, type EtiketBoyutu, type KartEtiketi } from '@/govde/arka-ofis/musteriler/musteri-karti'

/** Bağ seçeneği (fiyat listesi, ödeme koşulu, personel). */
export interface BagSecenegi {
  uid: string
  ad: string
  aktif: boolean
}

export interface DovizSecenegi {
  kod: number
  ad: string
  secili: boolean
}

export interface SayacSecenegi {
  uid: string
  /** Önek; öneksiz sayaçta boş. */
  onek: string
}

/** Etiket değeri (boyut listesinden; cariye özel değerde carinin değerleri). */
export interface EtiketDegeriSecenegi extends KartEtiketi {
  cariUid: string
}

export async function fiyatListeleri(): Promise<BagSecenegi[]> {
  const y = await rpcIstemci(FiyatListesiServisi).listele({})
  return y.priceLists.map(p => ({ uid: p.uid, ad: p.name, aktif: p.status }))
}

export async function odemeKosullari(): Promise<BagSecenegi[]> {
  const y = await rpcIstemci(OdemeKosuluServisi).listele({})
  return y.terms.map(p => ({ uid: p.uid, ad: p.name, aktif: p.status }))
}

/** Aktif personel kartları. */
export async function personeller(): Promise<BagSecenegi[]> {
  const y = await rpcIstemci(PersonelServisi).listele({ pageSize: 1000, status: PartnerStatusFilter.ACTIVE })
  return y.partners.map(p => ({ uid: p.uid, ad: (p.name ?? '').length > 0 ? (p.name ?? '') : p.code, aktif: p.status }))
}

export async function dovizBirimleri(): Promise<DovizSecenegi[]> {
  const y = await rpcIstemci(DovizBirimiServisi).listele({})
  return y.currencies.map(c => ({ kod: c.curCode, ad: c.code, secili: c.isSelected }))
}

export async function etiketBoyutlari(): Promise<EtiketBoyutu[]> {
  const y = await rpcIstemci(BelgeEtiketiServisi).listele({})
  return y.dimensions.map(d => ({ uid: d.uid, slot: d.slot, ad: d.name, etkin: d.isActive, uygulananTurler: d.appliesTo, zorunluTurler: d.requiredFor }))
}

/** Boyutun etkin değerleri; cariye özel değerler carinin uid'iyle istenir. Sayfalar sonuna dek okunur. */
export async function etiketDegerleri(boyut: Pick<EtiketBoyutu, 'uid' | 'slot'>, cariUid: string): Promise<EtiketDegeriSecenegi[]> {
  const s = rpcIstemci(EtiketDegeriServisi)
  const hepsi: EtiketDegeriSecenegi[] = []
  let pageToken = ''
  for (;;) {
    const y = await s.listele({ dimensionUid: boyut.uid, partnerUid: cariUid, pageToken })
    for (const v of y.values) hepsi.push({ slot: boyut.slot, degerUid: v.uid, ad: v.name, kod: v.code, etkin: v.isActive, cariUid: v.partnerUid })
    if (!y.nextPageToken) return hepsi
    pageToken = y.nextPageToken
  }
}

/** Etkin cari sayaçları (kod öneki seçimi). */
export async function cariSayaclari(): Promise<SayacSecenegi[]> {
  const y = await rpcIstemci(SayacServisi).listele({})
  return y.counters.filter(c => c.counterType === CARI_SAYAC_TURU && c.active).map(c => ({ uid: c.uid, onek: c.prefix ?? '' }))
}

/** Sıradaki cari kodunu atomik üretir; `sayacUid` boşsa türle tüketilir. */
export async function cariKoduUret(sayacUid: string): Promise<string> {
  return (await rpcIstemci(SayacServisi).uret({ uid: sayacUid, counterType: CARI_SAYAC_TURU })).value
}
