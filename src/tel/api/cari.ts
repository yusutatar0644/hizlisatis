import { rpcIstemci } from './connect'
import { tumSayfalar } from './sayfalama'
import { cariListeSatiri, type MusteriRow } from './musteri'
import { CariServisi } from '../rpc/ticari/v1/cari/cari_pb'
import { PartnerKind } from '../rpc/ticari/v1/cari/ortak_cari_pb'
import { FIRMA_MODULU, firmaModuluAcik } from '@/govde/yetki/firma-modulu'

/**
 * TİP-ÜSTÜ CARİ OKUMA.
 *
 * Belge yüzeyleri (satış/alış faturası, sipariş, irsaliye, teklif, POS, mobil
 * satış, tahsilat/ödeme, dekont, virman, çek-senet, ekstre) cariyi KART TİPİNE
 * GÖRE KISITLAMAZ: beş aileyi birden listelerler. Gerekçe pratiktir —
 * tedarikçiye satış, personele mal satışı, bayiden iade alımı hepsi gerçek
 * işlemlerdir; muhasebe zaten doğru hesap kökünü kart tipinden seçer
 * (tedarikçi 320, personel 335, müşteri/bayi/pazaryeri 120).
 *
 * Tip, seçicide KOLAYLIKTIR (sekme/süzgeç), kural değil.
 */

/** Beş kart ailesi — belge seçicilerinin varsayılan kümesi. */
export const TUM_KART_TIPLERI: PartnerKind[] = [
  PartnerKind.CUSTOMER,
  PartnerKind.SUPPLIER,
  PartnerKind.STAFF,
  PartnerKind.DEALER,
  PartnerKind.MARKETPLACE,
]

/**
 * Belge seçicisinin aileleri — kapalı firma modülünün ailesi seçicide görünmez
 * (G69): Bayilik kapalıyken bayi, Pazaryeri kapalıyken pazaryeri kartı.
 * Kapalı modülde o ailenin kartı zaten yoktur (verisi olan modül kapanmaz);
 * süzgeç seçiciyi Ticari'nin menüsüyle aynı tutar.
 */
export function belgeKartTipleri(firmaModulleri: readonly string[]): PartnerKind[] {
  return TUM_KART_TIPLERI.filter(
    (k) =>
      (k !== PartnerKind.DEALER || firmaModuluAcik(firmaModulleri, FIRMA_MODULU.Bayi)) &&
      (k !== PartnerKind.MARKETPLACE || firmaModuluAcik(firmaModulleri, FIRMA_MODULU.Pazaryeri)),
  )
}

/**
 * Cari listesi — istenen kart ailelerinden. Beş aile TEK grid mesajını
 * paylaştığı için satır şekli müşteri listesiyle aynıdır.
 *
 * Sunucu `kinds` doluysa `kind`'ı yok sayar ve birleşimi ada göre sıralar;
 * boş bırakılırsa beş aile birden okunur.
 */
export async function cariAra(kinds: PartnerKind[] = TUM_KART_TIPLERI): Promise<MusteriRow[]> {
  // Belirteç döngüsü: tek çağrı sunucunun 1000/sayfa kelepçesine takılıyordu
  // (30 bin müşterili tenant'ta POS çevrimdışı önbelleği 1000 müşteriyle
  // doluyordu). Sunucu `kinds` birleşimini ada göre sıralı verir; sıralama
  // yine de istemcide korunur.
  const hepsi = await tumSayfalar(async (belirtec, n) => {
    const yanit = await rpcIstemci(CariServisi).listele({ kinds, pageToken: belirtec, pageSize: n })
    return { satirlar: yanit.partners.map(cariListeSatiri), sonrakiBelirtec: yanit.nextPageToken }
  })
  return hepsi.sort((a, b) => a.unvan.localeCompare(b.unvan, 'tr') || a.uid.localeCompare(b.uid))
}

/** Belge çıktısının cari künyesi (makbuz/evrak başlığı). */
export interface CariKunyesi {
  unvan: string
  kod: string
  vkn: string
  vergiDairesi: string
  adres: string
  tel: string
  eposta: string
}

/**
 * Cari künyesi UID'den: belge (ör. tahsilat) cari UID'si ve unvan taşır; tam
 * kart okunur. Bulunamazsa null (çıktı yalnız unvanla basılır).
 */
export async function cariKunyesiGetir(partnerUid: string, unvan: string): Promise<CariKunyesi | null> {
  if (!partnerUid) return null
  const p = (await rpcIstemci(CariServisi).getir({ uid: partnerUid, kinds: TUM_KART_TIPLERI })).partner
  if (!p) return null
  const tel = p.phones.find((x) => x.note === 'Telefon')?.phone || p.phones.find((x) => x.note === 'Cep Tel')?.phone || p.gsm || ''
  return {
    unvan: p.compName || p.name || unvan,
    kod: p.code ?? '',
    vkn: p.taxNumber ?? '',
    vergiDairesi: p.taxOffice ?? '',
    adres: [p.address, p.district, p.city].filter(Boolean).join(' '),
    tel,
    eposta: p.email ?? '',
  }
}
