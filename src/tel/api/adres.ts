/**
 * Cari adres köprüsü — adres planı (2026-08-09).
 *
 * Kartta adres kolonu YOKTUR: tek gerçek partner_address'tir (addressType
 * 0=fatura 1=sevk, tip başına tek varsayılan). Kart formlarındaki mevcut
 * "Adres Bilgileri" ve "Sevk Adresi" panelleri VARSAYILAN satırların
 * editörüdür: yükleme türev başlık alanlarından (varsayılan satırla birebir),
 * kayıt bu köprüyle addresses[] listesine yazılır — varsayılan olmayan ek
 * adresler (aktarımdan gelenler dahil) korunur, sunucu upsert'i listede
 * olmayan satırı sildiği için liste daima TAM gönderilir.
 */
import { satirAnahtariYaz } from './satir-anahtari'

export interface AdresSatiri {
  /** Satırın kart içi anahtarı (telde `row_key`) metin olarak; '' = yeni satır. */
  uid: string
  addressType: number // 0=fatura 1=sevk
  isDefault: boolean
  name: string | null // sevk ünvanı
  title: string | null
  address: string | null
  district: string | null
  city: string | null
  country: string | null
  postalCode: string | null
  note: string | null
}

export interface PanelAdres {
  adres: string
  ilce: string
  sehir: string
  ulke: string
  postaKodu: string
}

/**
 * Panel değerlerini varsayılan satırlara işleyip TAM adres listesini üretir.
 * Panel boşaltılmışsa ve satırın başka içeriği yoksa satır düşer (silinir);
 * ülke tek başına doluluk sayılmaz (formlar 'Türkiye' önyüklüyor).
 *
 * Dönen liste doğrudan `PartnerInput.addresses` tel şeklidir — `rowKey` bigint'tir
 * (proto int64): 0 yeni satır, >0 mevcut satır.
 */
export function adresInputListesi(
  mevcut: AdresSatiri[] | undefined,
  ana: PanelAdres,
  sevk: PanelAdres,
) {
  const list = (mevcut ?? []).map((a) => ({
    rowKey: satirAnahtariYaz(a.uid),
    addressType: a.addressType,
    isDefault: a.isDefault,
    name: a.name ?? '',
    title: a.title ?? '',
    address: a.address ?? '',
    district: a.district ?? '',
    city: a.city ?? '',
    country: a.country ?? '',
    postalCode: a.postalCode ?? '',
    note: a.note ?? '',
  }))

  const yaz = (tip: number, p: PanelAdres) => {
    const dolu = !!(p.adres.trim() || p.sehir.trim() || p.ilce.trim() || p.postaKodu.trim())
    let satir = list.find((a) => a.addressType === tip && a.isDefault)
    if (!satir) {
      if (!dolu) return
      satir = {
        rowKey: 0n, addressType: tip, isDefault: true, name: '', title: '',
        address: '', district: '', city: '', country: '', postalCode: '', note: '',
      }
      list.push(satir)
    }
    if (!dolu && !satir.name && !satir.title && !satir.note) {
      list.splice(list.indexOf(satir), 1)
      return
    }
    satir.address = p.adres.trim()
    satir.district = p.ilce.trim()
    satir.city = p.sehir.trim()
    satir.country = p.ulke.trim()
    satir.postalCode = p.postaKodu.trim()
  }
  yaz(0, ana)
  yaz(1, sevk)
  return list
}
