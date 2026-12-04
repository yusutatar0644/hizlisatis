// FİYAT LİSTESİ erişim katmanı (Hızlı Satış `SunucuIslemleri.FiyatListesi.cs`; web
// `lib/api/fiyat-listesi.ts`, `odeme-kosulu.ts`, `is.ts`) — satispolitikalari.FiyatListesiServisi
// ve ListeFiyatiServisi, listenin ödeme koşulu şeridi (OdemeKosuluServisi) ve toplu uygulamanın iş
// kuyruğu (sistem.IsServisi, B14).
//
// Fiyatı SUNUCU çözer (G2/G10): efektif fiyat, KDV görünümü, formül önizlemesi ve toplu örnekleri
// buradan yalnız taşınır. Her fiyat yazımı sunucuda denetim izine düşer (G52).
import { rpcIstemci } from '../../connect'
import {
  FiyatListesiServisi,
  type PriceList,
  type PriceListListItem,
} from '../../../rpc/ticari/v1/satispolitikalari/fiyat_listesi_pb'
import {
  ListeFiyatiServisi,
  type PriceListLineBulkUpdateResponse,
  type PriceListLineListItem,
  type PriceListLineTierListItem,
} from '../../../rpc/ticari/v1/satispolitikalari/liste_fiyati_pb'
import {
  OdemeKosuluServisi,
  type PaymentTermPriceList,
  type PaymentTermPriceListListItem,
} from '../../../rpc/ticari/v1/satispolitikalari/odeme_kosulu_pb'
import { IsServisi } from '../../../rpc/ticari/v1/sistem/is_pb'
import { Para } from '@/govde/ortak/para'
import type { FiyatListesiGirdisi, FiyatListesiTanimi } from '@/govde/arka-ofis/fiyat-listeleri/fiyat-listesi'
import type { FiyatKademesi, FiyatSatiri, FiyatSatirIstegi, FormulOnizlemesi } from '@/govde/arka-ofis/fiyat-listeleri/fiyat-satiri'
import {
  IS_BITTI,
  type FiyatTopluIstegi,
  type FiyatTopluSonucu,
  type IsDurumu,
  type ListeOdemeKosulu,
} from '@/govde/arka-ofis/fiyat-listeleri/toplu-islem'

/** G33: fiyat listesi sorgu anahtarları tek kökten; yazım sonrası köke invalidate edilir. */
export const qk = {
  kok: ['ao-fiyat-listeleri'] as const,
  listeler: () => [...qk.kok, 'listeler'] as const,
  satirlar: (listeUid: string) => [...qk.kok, 'satirlar', listeUid] as const,
  kademeler: (listeUid: string, urunUid: string) => [...qk.kok, 'kademeler', listeUid, urunUid] as const,
  odemeKosullari: (listeUid: string) => [...qk.kok, 'odeme-kosullari', listeUid] as const,
}

/** Boş para metni yokluktur (G32); bozuk metin hatadır (Para.oku). */
const istegeBagli = (t: string | undefined): Para | null => (t ? Para.oku(t) : null)
const oran = (t: string | undefined): string | null => (t && t.length > 0 ? t : null)

// ── Liste tanımları ──

export function fiyatListesiCoz(l: PriceList | PriceListListItem): FiyatListesiTanimi {
  return {
    uid: l.uid,
    ad: l.name,
    aciklama: l.description,
    durum: l.status,
    baslangic: l.startDate,
    bitis: l.endDate,
    fiyatSayisi: l.priceCount,
    varsayilanFormul: l.defaultFormula,
    hizliSatistaGoster: l.showInQuickSale,
    hizliSatisSirasi: l.quickSaleSortOrder,
    listeIskontosu: oran(l.defaultDiscountPercent),
    magazaUid: l.storeUid,
    magazaAdi: l.storeName,
  }
}

export async function fiyatListeleri(): Promise<FiyatListesiTanimi[]> {
  return (await rpcIstemci(FiyatListesiServisi).listele({})).priceLists.map(fiyatListesiCoz)
}

/** Uid boşsa yeni liste açılır, doluysa o liste güncellenir (tam üzerine yazma). */
export async function fiyatListesiKaydet(uid: string, girdi: FiyatListesiGirdisi): Promise<FiyatListesiTanimi> {
  const s = rpcIstemci(FiyatListesiServisi)
  const y = uid ? await s.guncelle({ uid, input: girdi }) : await s.olustur({ input: girdi })
  if (!y.priceList) throw new Error(uid ? 'Fiyat listesi güncellenemedi.' : 'Fiyat listesi oluşturulamadı.')
  return fiyatListesiCoz(y.priceList)
}

/** İçinde ürün fiyatı olan liste sunucuda reddedilir; Türkçe neden yükselir. */
export async function fiyatListesiSil(uid: string): Promise<void> {
  await rpcIstemci(FiyatListesiServisi).sil({ uid })
}

// ── Çalışma sayfası ──

export function fiyatSatiriCoz(r: PriceListLineListItem): FiyatSatiri {
  return {
    urunUid: r.productUid,
    kod: r.code,
    ad: r.name,
    kartFiyati: istegeBagli(r.basePrice),
    kartAlisi: istegeBagli(r.basePurchasePrice),
    satirVar: r.hasRow,
    satirUid: r.rowUid,
    fiyatTuru: r.priceOpt,
    sabitFiyat: istegeBagli(r.salePrice),
    formul: r.formula,
    karsilastirmaFiyati: istegeBagli(r.compareAtPrice),
    efektifFiyat: istegeBagli(r.effectivePrice),
    efektifKatman: r.effectiveLayer,
    kademeSayisi: r.tierCount,
    kdvOrani: r.vatRate,
    kdvDahil: r.vatIncluded,
    fiyatKdvDahil: istegeBagli(r.priceVatInc),
    fiyatKdvHaric: istegeBagli(r.priceVatExc),
    formulHatasi: r.formulaError,
    iskontoOrani: oran(r.discountPercent),
  }
}

/** Listeye göre TÜM ürünlerin fiyat durumu (Miras / Tanımsız / Formül / Özel). */
export async function fiyatSatirlari(listeUid: string): Promise<FiyatSatiri[]> {
  return (await rpcIstemci(ListeFiyatiServisi).listele({ listUid: listeUid })).lines.map(fiyatSatiriCoz)
}

export function fiyatKademesiCoz(k: PriceListLineTierListItem): FiyatKademesi {
  return {
    satirUid: k.rowUid,
    minMiktar: k.minQuantity,
    sabitFiyat: istegeBagli(k.salePrice),
    formul: k.saleFormula,
    baslangic: k.validFromDate,
    bitis: k.validToDate,
    karsilastirmaFiyati: istegeBagli(k.compareAtPrice),
    iskontoOrani: oran(k.discountPercent),
  }
}

/** Ürünün listedeki bütün satırları — ana satır dahil. */
export async function fiyatKademeleri(listeUid: string, urunUid: string): Promise<FiyatKademesi[]> {
  return (await rpcIstemci(ListeFiyatiServisi).kademeListele({ listUid: listeUid, productUid: urunUid })).tiers.map(fiyatKademesiCoz)
}

/** Sabit ya da ifadeli satır yazar; ifade sunucuda çözülür, çözülemeyen reddedilir (G16). */
export async function fiyatSatirKaydet(istek: FiyatSatirIstegi): Promise<void> {
  await rpcIstemci(ListeFiyatiServisi).guncelle(istek)
}

/** satirUid boşsa ANA satır silinir, doluysa o kademe/tarihli satır. */
export async function fiyatSatirSil(listeUid: string, urunUid: string, satirUid = ''): Promise<void> {
  await rpcIstemci(ListeFiyatiServisi).sil({ listUid: listeUid, productUid: urunUid, rowUid: satirUid })
}

/** İfade önizlemesi — sunucunun formül motorundan (G2). */
export async function fiyatFormulOnizle(urunUid: string, ifade: string): Promise<FormulOnizlemesi> {
  const y = await rpcIstemci(ListeFiyatiServisi).formulOnizle({ productUid: urunUid, formula: ifade })
  return { sonuc: istegeBagli(y.salePrice), taban: istegeBagli(y.basePrice), hata: y.error }
}

export function topluSonucCoz(y: PriceListLineBulkUpdateResponse): FiyatTopluSonucu {
  return {
    etkilenen: y.affected,
    atlanan: y.skipped,
    onizleme: y.preview,
    ornekler: y.samples.map((o) => ({
      urunUid: o.productUid,
      kod: o.code,
      ad: o.name,
      eskiFiyat: istegeBagli(o.oldPrice),
      yeniFiyat: istegeBagli(o.newPrice),
      eskiIskonto: oran(o.oldDiscountPercent),
      yeniIskonto: oran(o.newDiscountPercent),
    })),
  }
}

/** Toplu işlemin ÖNİZLEMESİ — hiçbir şey yazılmaz, etkilenenler sayılır ve örneklenir. */
export async function fiyatTopluOnizle(istek: FiyatTopluIstegi): Promise<FiyatTopluSonucu> {
  return topluSonucCoz(await rpcIstemci(ListeFiyatiServisi).topluGuncelle({ ...istek, preview: true }))
}

/** Toplu UYGULAMA iş kuyruğuna yazılır (B14); dönen iş kimliği `isBekle` ile izlenir. */
export async function fiyatTopluKuyrukla(istek: FiyatTopluIstegi): Promise<string> {
  return (await rpcIstemci(ListeFiyatiServisi).topluGuncelleBaslat(istek)).jobUid
}

// ── İş kuyruğu ──

export async function isDurumu(isUid: string): Promise<IsDurumu> {
  const j = (await rpcIstemci(IsServisi).getir({ uid: isUid })).job
  return { durum: j ? Number(j.status) : 0, sonucJson: j?.resultJson ?? '', hata: j?.error ?? '' }
}

/**
 * İş bitene dek sorar ve NİHAİ durumu döner — başarısız iş de fırlatmadan döner. Zaman aşımında
 * hata yükselir; iş sunucuda sürer.
 */
export async function isBekle(isUid: string, aralikMs = 1500, zamanAsimiMs = 10 * 60_000): Promise<IsDurumu> {
  const sinir = Date.now() + zamanAsimiMs
  for (;;) {
    const d = await isDurumu(isUid)
    if (d.durum >= IS_BITTI) return d
    if (Date.now() > sinir) throw new Error('İş beklenenden uzun sürüyor — arka planda çalışmaya devam ediyor.')
    await new Promise((r) => setTimeout(r, aralikMs))
  }
}

// ── Listenin ödeme koşulu şeridi ──

export function odemeKosuluCoz(k: PaymentTermPriceList | PaymentTermPriceListListItem): ListeOdemeKosulu {
  return {
    kosulUid: k.paymentTermUid,
    kod: k.code,
    ad: k.name,
    vadeGun: k.dueDays,
    sira: k.sortOrder,
    varsayilan: k.isDefault,
    formul: k.formula,
    ornek: k.sample,
  }
}

/** TÜM aktif koşullar; bu listede formülü olmayan formül '' ile gelir. */
export async function listeOdemeKosullari(listeUid: string): Promise<ListeOdemeKosulu[]> {
  return (await rpcIstemci(OdemeKosuluServisi).fiyatListesiListele({ listUid: listeUid })).terms.map(odemeKosuluCoz)
}

/** Formül '' ise koşulun bu listedeki satırı silinir; dolu formül sunucuda sözdizimi denetiminden geçer. */
export async function listeOdemeKosuluKaydet(listeUid: string, kosulUid: string, formul: string): Promise<ListeOdemeKosulu> {
  const y = await rpcIstemci(OdemeKosuluServisi).fiyatListesiGuncelle({ listUid: listeUid, paymentTermUid: kosulUid, formula: formul })
  if (!y.term) throw new Error('Liste koşulu kaydedilemedi.')
  return odemeKosuluCoz(y.term)
}
