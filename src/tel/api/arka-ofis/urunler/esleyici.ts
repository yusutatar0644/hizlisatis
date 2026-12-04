// ÜRÜNLER tel ↔ görünüm modeli eşleyicileri (G34). Tel tipleri bu dosyanın dışına çıkmaz.
import type { MessageInitShape } from '@bufbuild/protobuf'
import { timestampDate } from '@bufbuild/protobuf/wkt'
import { Para } from '@/govde/ortak/para'
import { VARSAYILAN_BIRIM, type UrunKarti, type UrunKartGirdisi } from '@/govde/arka-ofis/urunler/kart'
import { KART_TIPLERI, SAYFA_BOYU, departmanAdi, dovizAdi, sunucuDurumu, type UrunDurumSuzgeci, type UrunListeSuzgeci } from '@/govde/arka-ofis/urunler/liste'
import { gecerlilikMetni, paraAdi, type FiyatKatmani, type StokHareketi, type UrunBirimi } from '@/govde/arka-ofis/urunler/birim-kurallari'
import type { Product, ProductKind, ProductListItem } from '../../../rpc/ticari/v1/urun/ortak_urun_pb'
import type { CatalogSearchRequestSchema } from '../../../rpc/ticari/v1/urun/katalog_pb'
import type { BarcodePoolFindResponse } from '../../../rpc/ticari/v1/urun/barkod_pb'
import type { UnitListItem } from '../../../rpc/ticari/v1/urun/birim_pb'
import type { PriceResolverLayerListItem } from '../../../rpc/ticari/v1/satispolitikalari/fiyat_cozucu_pb'
import type { StockReportStockLedgerLine } from '../../../rpc/ticari/v1/rapor/stok_raporu_pb'
import type { HavuzSonucu, UrunGenelBilgisi, UrunListeSatiri } from './modeller'

/** Satır çözümünün sözlüğü: kategori tam adları, departman etiketleri, dövizler. */
export interface UrunListesiSozlugu {
  kategoriler: ReadonlyMap<string, string>
  departmanlar: ReadonlyMap<string, string>
  dovizler: ReadonlyArray<{ kurKodu: number; kod: string }>
}

/** Bozuk metin listeyi düşürmesin: okunamayan miktar 0'dır (yalnız gösterim alanları). */
function guvenliPara(v: string | undefined): Para {
  try {
    return Para.oku(v ?? '')
  } catch {
    return Para.SIFIR
  }
}

function damga(ts: Product['createdAt']): string | null {
  return ts ? timestampDate(ts).toISOString() : null
}

export function satirCoz(p: ProductListItem, s: UrunListesiSozlugu): UrunListeSatiri {
  const kategoriUid = p.category?.uid ?? ''
  const dep = p.vatDepartmentUid ?? ''
  return {
    uid: p.uid,
    kartTipi: p.cardType,
    kod: p.code,
    ad: p.name,
    barkod: p.barcode ?? '',
    kategoriUid,
    kategori: (kategoriUid && s.kategoriler.get(kategoriUid)) || p.category?.name || '',
    marka: p.brandName ?? '',
    model: p.modelName ?? '',
    ureticiKodu: p.mfrCode ?? '',
    uretimYeri: p.productionLocation ?? '',
    birim: p.unit || VARSAYILAN_BIRIM,
    kdvDepartmani: dep,
    kdvDepartmanAdi: departmanAdi(dep, s.departmanlar),
    kdvOrani: p.vatRate ?? 0,
    satisFiyati: guvenliPara(p.salePrice),
    alisFiyati: guvenliPara(p.purchasePrice),
    kurKodu: p.curCode,
    doviz: dovizAdi(p.curCode, s.dovizler),
    kdvDahil: p.priceVatIncluded,
    kritikSeviye: guvenliPara(p.minStock),
    aktif: p.status,
    tartili: p.isScale,
    olusturma: damga(p.createdAt),
    duzeltme: damga(p.updatedAt),
    mevcut: null,
  }
}

/** Boş sözlük: sayfa önce bununla çözülür, pencere güncel sözlüğü `sozlukUygula` ile giydirir. */
export const BOS_SOZLUK: UrunListesiSozlugu = { kategoriler: new Map(), departmanlar: new Map(), dovizler: [] }

/**
 * Kategori tam adı, departman etiketi ve döviz adını güncel sözlükle yeniden çözer (görünüm modeli
 * üstünde): kategori/KDV/döviz tanımı değişince liste yeniden okunmadan doğru adı gösterir.
 */
export function sozlukUygula(satirlar: readonly UrunListeSatiri[], s: UrunListesiSozlugu): UrunListeSatiri[] {
  return satirlar.map(r => ({
    ...r,
    kategori: (r.kategoriUid && s.kategoriler.get(r.kategoriUid)) || r.kategori,
    kdvDepartmanAdi: departmanAdi(r.kdvDepartmani, s.departmanlar),
    doviz: dovizAdi(r.kurKodu, s.dovizler),
  }))
}

/** Kart tipi numarası → katalog türü (`ProductKind` = tip + 1). */
export function katalogTuru(tip: number): ProductKind {
  return (tip + 1) as ProductKind
}

/** Sunucu arama isteği (C# `UrunListesi.AramaIstegi`); süzgeçler sunucuda VE ile birleşir. */
export function aramaIstegi(
  arama: string,
  durum: UrunDurumSuzgeci,
  kategoriUid: string,
  pageToken: string,
  s: UrunListeSuzgeci,
): MessageInitShape<typeof CatalogSearchRequestSchema> {
  return {
    query: arama.trim(),
    categoryUid: kategoriUid,
    status: sunucuDurumu(durum),
    // page_token opak belirteçtir: boş = ilk sayfa, sonrakini sunucunun `nextPageToken`'ı verir (sayfalama.ts).
    pageToken,
    pageSize: SAYFA_BOYU,
    code: s.kod.trim(),
    barcode: s.barkod.trim(),
    mfrCode: s.ureticiKodu.trim(),
    name: s.ad.trim(),
    brandName: s.marka.trim(),
    modelName: s.model.trim(),
    productionLocation: s.uretimYeri.trim(),
    vatDepartmentUid: s.kdvDepartmani || undefined,
    priceVatIncluded: s.kdvDahil ?? undefined,
    trackMethod: s.takipTipi ?? undefined,
    kinds: (s.kartTipi === null ? KART_TIPLERI : [s.kartTipi]).map(katalogTuru),
    collectionUids: [...s.koleksiyonUidleri],
  }
}

/**
 * Kartın sunucudaki hâlinden tam girdi (C# `TabanGirdi`): formda olmayan her alan — resim, etiketler,
 * azami stok, koleksiyonlar, SEO, parametreler — güncellemede aynen geri gider.
 */
export function tabanGirdi(p: Product): UrunKartGirdisi {
  return {
    categoryUid: p.category?.uid ?? '',
    parentUid: p.parent?.uid || undefined,
    code: p.code,
    name: p.name,
    subtitle: p.subtitle,
    description: p.description,
    handle: p.handle,
    mainImageUrl: p.mainImageUrl,
    status: p.status,
    sortOrder: p.sortOrder,
    subCode: p.subCode,
    unit: p.unit,
    isScale: p.isScale,
    weight: p.weight,
    trackMethod: p.trackMethod,
    isGoNegative: p.isGoNegative,
    isMadeToOrder: p.isMadeToOrder,
    curCode: p.curCode,
    purchasePrice: p.purchasePrice,
    purchaseFormula: p.purchaseFormula,
    salePrice: p.salePrice,
    saleFormula: p.saleFormula,
    priceVatIncluded: p.priceVatIncluded,
    barcode: p.barcode,
    medical: p.medical,
    mfrCode: p.mfrCode,
    productionLocation: p.productionLocation,
    brandName: p.brandName,
    modelName: p.modelName,
    vatDepartmentUid: p.vatDepartmentUid,
    vatRate: p.vatRate,
    collectionUids: [...p.collectionUids],
    attributesJson: p.attributesJson,
    contentsJson: p.contentsJson,
    groupsJson: p.groupsJson,
    urlsJson: p.urlsJson,
    textsJson: p.textsJson,
    productionLeadDays: p.productionLeadDays,
    priceApprovalRequired: p.priceApprovalRequired,
    metaTitle: p.metaTitle,
    metaDescription: p.metaDescription,
    parametersJson: p.parametersJson,
    warrantyMonths: p.warrantyMonths,
    minStock: p.minStock,
    maxStock: p.maxStock,
    tags: p.tags.map(x => ({ slot: x.slot, valueUid: x.valueUid })),
  }
}

/** Sunucunun kartı → açılan kart (C# `UrunKarti.Coz`). */
export function kartCoz(p: Product, fiyatYazilir: boolean): UrunKarti {
  const kritik = guvenliPara(p.minStock)
  return {
    uid: p.uid,
    fiyatYazilir,
    alisFormulu: p.purchaseFormula ?? '',
    satisFormulu: p.saleFormula ?? '',
    kayitliEksiStok: p.isGoNegative !== 0,
    form: {
      kod: p.code,
      ad: p.name,
      barkod: p.barcode ?? '',
      kategoriUid: p.category?.uid ?? '',
      kdvDepartmani: p.vatDepartmentUid ?? '',
      kdvOrani: p.vatRate ?? 20,
      birim: p.unit || VARSAYILAN_BIRIM,
      alis: guvenliPara(p.purchasePrice).metin(),
      satis: guvenliPara(p.salePrice).metin(),
      fiyatKdvDahil: p.priceVatIncluded,
      tartili: p.isScale,
      eksiStokMuaf: p.isGoNegative !== 0,
      aktif: p.status,
      marka: p.brandName ?? '',
      model: p.modelName ?? '',
      ureticiKodu: p.mfrCode ?? '',
      uretimYeri: p.productionLocation ?? '',
      aciklama: p.description ?? '',
      kritikSeviye: kritik.pozitifMi() ? kritik.metin() : null,
      dovizKodu: p.curCode,
    },
  }
}

/** Detayın Genel ve Fiyatlar sekmesinin kart bilgisi. */
export function genelCoz(p: Product): UrunGenelBilgisi {
  return {
    uid: p.uid,
    kod: p.code,
    ad: p.name,
    barkod: p.barcode ?? '',
    birim: p.unit ?? '',
    marka: p.brandName ?? '',
    model: p.modelName ?? '',
    ureticiKodu: p.mfrCode ?? '',
    uretimYeri: p.productionLocation ?? '',
    kdvOrani: p.vatRate ?? 0,
    kdvDahil: p.priceVatIncluded,
    kurKodu: p.curCode,
    tartili: p.isScale,
    aktif: p.status,
    aciklama: p.description ?? '',
    satisFiyati: guvenliPara(p.salePrice),
    alisFiyati: guvenliPara(p.purchasePrice),
    satisFormulu: p.saleFormula ?? '',
    alisFormulu: p.purchaseFormula ?? '',
  }
}

export function havuzCoz(h: BarcodePoolFindResponse): HavuzSonucu {
  return {
    bulundu: h.found,
    sorgulanamadi: !h.found && h.sourceError.length > 0,
    urunAdi: h.productName.trim(),
    marka: h.brand.trim(),
    birim: h.unit.trim(),
    kdvOrani: h.found && Number.isFinite(h.vatRate) ? h.vatRate : null,
  }
}

export function birimCoz(u: UnitListItem): UrunBirimi {
  return { uid: u.uid, birim: u.unit, carpan: guvenliPara(u.multiply), barkod: u.barcode }
}

export function fiyatKatmaniCoz(r: PriceResolverLayerListItem): FiyatKatmani {
  const min = guvenliPara(r.minQuantity)
  const alis = guvenliPara(r.purchasePrice)
  return {
    kapsam: r.scopeName,
    liste: r.listName,
    minMiktar: min.pozitifMi() ? min : null,
    alis: alis.sifirMi() ? null : alis,
    satis: guvenliPara(r.salePrice),
    para: paraAdi(r.curCode),
    formul: r.formula,
    gecerlilik: gecerlilikMetni(r.validFromDate, r.validToDate),
  }
}

export function stokHareketiCoz(l: StockReportStockLedgerLine): StokHareketi {
  return {
    uid: l.uid,
    tarih: l.issueDate,
    belgeNo: l.docNum,
    tur: l.transTypeName,
    cari: l.partnerName,
    stokYeri: l.stockStoreName,
    miktar: guvenliPara(l.quantity),
    fiyat: guvenliPara(l.price),
  }
}
