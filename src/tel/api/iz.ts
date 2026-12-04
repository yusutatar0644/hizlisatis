import { Para } from '@/govde/ortak/para'
import { rpcIstemci } from './connect'
import { LotPartiServisi } from '../rpc/ticari/v1/stok/lot_parti_pb'

/**
 * İz (lot / parti) okuma ve yönetim — Connect teli
 * (ticari.v1.StokServisi/IzListele · IzKarti · IzGecmisi · IzGuncelle).
 *
 * İz, ürünün alt kimliğidir: aynı turda girmiş adetlerin ortak kodu. Seri no
 * BİR adedi işaretler, iz N adedi birden. Lot ve parti aynı iz boyutunu
 * paylaşır; kaydın türü ürünün izleme yönteminden okunur (2 lot · 3 parti).
 * Ekranda ve e-Belgede ikisi ayrı kavramdır: lot girişte kod ister (SKT
 * taşır), partinin künye no'su isteğe bağlıdır (boşsa sunucu PRT-<yıl>-<sıra>
 * üretir). Çıkış sırası sunucudadır (SKT, sonra ilk giren).
 *
 * MİKTARLAR STRING: sunucu numeric::text gönderir, JS'in tek sayı tipi float64
 * olduğu için sayıya çevirmek sessiz kayıp demektir. Gösterim için olduğu gibi
 * kullanılır; toplama gerekiyorsa sunucudan istenir.
 */

/** Ürünün izleme yöntemi (`product.track_method`, düz seçenek — bit alanı değildir). */
export const IZLEME_YONTEMI = {
  normal: 0,
  seri: 1,
  lot: 2,
  parti: 3,
} as const

/** İzleme yöntemi adları — ürün kartı ve satır etiketleri. */
export const IZLEME_YONTEMI_ADLARI: Readonly<Record<number, string>> = {
  [IZLEME_YONTEMI.normal]: 'Normal',
  [IZLEME_YONTEMI.seri]: 'Seri no',
  [IZLEME_YONTEMI.lot]: 'Lot',
  [IZLEME_YONTEMI.parti]: 'Parti',
}

/** İz kaydı (lot ya da parti) taşıyan yöntem mi. */
export function izKayitli(yontem: number | undefined): boolean {
  return yontem === IZLEME_YONTEMI.lot || yontem === IZLEME_YONTEMI.parti
}

/** İz durumu — sunucudaki iz durum sabitiyle birebir. */
export const IZ_DURUM = {
  aktif: 0,
  karantina: 1,
  bloke: 2,
  tukendi: 3,
} as const

export interface IzOzet {
  uid: string
  productUid: string
  productCode: string
  productName: string
  izNo: string
  barcode: string
  /** YYYY-MM-DD, yoksa '' */
  expiryDate: string
  productionDate: string
  /** Tüm stok yerlerinin toplamı — ondalık metin. */
  balance: string
  /** İzin stok değeri: Σ(stok yeri miktarı × o yerin iz ortalaması). */
  deger: Para
  status: number
  statusName: string
  /**
   * SKT'ye kalan gün. YOKLUK ≠ SIFIR: null "SKT yok", 0 "bugün doluyor".
   * Negatif = süresi geçmiş.
   */
  kalanGun: number | null
}

export interface IzStokYeriBakiye {
  stockStoreUid: string
  stockStoreName: string
  quantity: string
  avgCost: Para
}

export interface IzKarti {
  ozet: IzOzet
  note: string
  depolar: IzStokYeriBakiye[]
}

export interface IzGecmisSatiri {
  issueDate: string
  transType: number
  transTypeName: string
  docNum: string
  partnerUid: string
  partnerName: string
  stockStoreUid: string
  /** İşaretli: artı giriş, eksi çıkış. */
  quantity: string
  unitCost: Para
}

function ozetCevir(l: {
  uid: string
  productUid: string
  productCode: string
  productName: string
  trackNo: string
  barcode: string
  expiryDate: string
  productionDate: string
  balance: string
  deger: string
  status: number
  statusName: string
  kalanGun?: number
}): IzOzet {
  return {
    uid: l.uid,
    productUid: l.productUid,
    productCode: l.productCode,
    productName: l.productName,
    izNo: l.trackNo,
    barcode: l.barcode,
    expiryDate: l.expiryDate,
    productionDate: l.productionDate,
    balance: l.balance,
    deger: Para.oku(l.deger),
    status: l.status,
    statusName: l.statusName,
    // proto3 optional: yokluk ?? null ile indirgenir, || 0 ile DEĞİL (G32).
    kalanGun: l.kalanGun ?? null,
  }
}

export async function izListesi(params: {
  productUid?: string
  stockStoreUid?: string
  /** Verilmezse hepsi gelir; 0 (AKTİF) anlamlı bir süzgeçtir. */
  status?: number
  search?: string
  /** SKT'si bu kadar gün içinde dolacaklar — 'SKT yaklaşanlar' raporu. */
  sktGunKala?: number
  sadecePozitif?: boolean
  limit?: number
}): Promise<IzOzet[]> {
  const yanit = await rpcIstemci(LotPartiServisi).listele({
    productUid: params.productUid ?? '',
    stockStoreUid: params.stockStoreUid ?? '',
    status: params.status,
    search: params.search ?? '',
    sktGunKala: params.sktGunKala,
    sadecePozitif: params.sadecePozitif ?? false,
    pageSize: params.limit ?? 200,
  })
  return yanit.lots.map(ozetCevir)
}

export async function izKarti(uid: string): Promise<IzKarti | null> {
  const yanit = await rpcIstemci(LotPartiServisi).getir({ uid })
  if (!yanit.lot?.ozet) return null
  return {
    ozet: ozetCevir(yanit.lot.ozet),
    note: yanit.lot.note,
    depolar: yanit.lot.depolar.map((d) => ({
      stockStoreUid: d.stockStoreUid,
      stockStoreName: d.stockStoreName,
      quantity: d.quantity,
      avgCost: Para.oku(d.avgCost),
    })),
  }
}

/** İzin giriş/çıkış hareketleri — geri çağırmada 'bu iz kime gitti'. */
export async function izGecmisi(uid: string, limit = 200): Promise<IzGecmisSatiri[]> {
  const yanit = await rpcIstemci(LotPartiServisi).gecmisGetir({ uid, pageSize: limit })
  return yanit.lines.map((l) => ({
    issueDate: l.issueDate,
    transType: l.transType,
    transTypeName: l.transTypeName,
    docNum: l.docNum,
    partnerUid: l.partnerUid,
    partnerName: l.partnerName,
    stockStoreUid: l.stockStoreUid,
    quantity: l.quantity,
    unitCost: Para.oku(l.unitCost),
  }))
}

/**
 * İz kartını günceller. YÖNETİCİ yetkisi ister.
 *
 * Alan verilmezse dokunulmaz, boş string verilirse temizlenir — bu ayrım
 * tarih alanlarında şarttır. İz no ve ürün DEĞİŞTİRİLEMEZ.
 */
export async function izGuncelle(
  uid: string,
  alanlar: {
    expiryDate?: string
    productionDate?: string
    barcode?: string
    note?: string
    status?: number
  },
): Promise<void> {
  await rpcIstemci(LotPartiServisi).guncelle({ uid, ...alanlar })
}

/** Belge satırının tek ize düşen payı — yazma yönü. */
export interface IzTahsis {
  /** '' = yeni iz (girişte kod/künye no ile açılır). */
  izUid: string
  /** Lotta kod; partide künye no ('' = sunucu üretir). */
  izNo: string
  /** Taban birimde, işaretsiz — ondalık metin. */
  quantity: string
  expiryDate?: string
  productionDate?: string
  barcode?: string
}

/** Belge girdisine gidecek proto şekli (TrackAllocInput). */
export function izTahsisToVars(t: IzTahsis) {
  return {
    trackUid: t.izUid,
    trackNo: t.izNo,
    quantity: t.quantity,
    expiryDate: t.expiryDate ?? '',
    productionDate: t.productionDate ?? '',
    barcode: t.barcode ?? '',
  }
}

// --- Sipariş iz taahhüdü -----------------------------------------------------

/** Sipariş satırının sorunlu iz taahhüdü. */
export interface IzTaahhutUyarisi {
  orderLineUid: string
  productUid: string
  productName: string
  izUid: string
  izNo: string
  miktar: string
  sebep: string
  /**
   * true ise satır BU İZDEN sevk edilemez (bloke/karantina/SKT geçmiş);
   * false ise yalnız bakiye yetmiyor, kısmi sevk mümkün olabilir.
   */
  kritik: boolean
}

/**
 * Siparişin sorunlu iz taahhütlerini getirir.
 *
 * Sunucuda TÜREYEN veridir — saklanmaz, her çağrıda iz kartının o anki
 * hâlinden hesaplanır. Yani sipariş açıldığında yeniden sorulmalıdır.
 */
export async function izTaahhutUyarilari(orderingUid: string): Promise<IzTaahhutUyarisi[]> {
  const yanit = await rpcIstemci(LotPartiServisi).taahhutUyarisiListele({ orderingUid })
  return yanit.warnings.map((w) => ({
    orderLineUid: w.orderLineUid,
    productUid: w.productUid,
    productName: w.productName,
    izUid: w.trackUid,
    izNo: w.trackNo,
    miktar: w.miktar,
    sebep: w.sebep,
    kritik: w.kritik,
  }))
}

/**
 * Sipariş satırının iz taahhüdünü çıkış sırasıyla yeniden kurar. YÖNETİCİ
 * yetkisi ister ve siparişin TÜM rezervasyonunu yeniden kurar.
 */
export async function izYenidenTahsis(
  orderLineUid: string,
): Promise<{ izUid: string; izNo: string; quantity: string }[]> {
  const yanit = await rpcIstemci(LotPartiServisi).taahhutYenile({ orderLineUid })
  return yanit.allocations.map((a) => ({
    izUid: a.trackUid,
    izNo: a.trackNo,
    quantity: a.quantity,
  }))
}
