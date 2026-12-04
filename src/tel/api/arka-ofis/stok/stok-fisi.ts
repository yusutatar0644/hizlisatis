// STOK GİRİŞ-ÇIKIŞ FİŞİ UÇLARI — Connect teli ve görünüm modeli eşleyicileri (Hızlı Satış
// `SunucuIslemleri.StokFisi.cs` karşılığı; web `src/lib/api/stok-fis.ts`). Yalnız `stok.GirisFisiServisi` ve
// `stok.CikisFisiServisi` konuşulur. Damgalar (mağaza, kullanıcı) token'dan gelir (G8); stok defteri ve maliyet
// damgası sunucunundur (G4). Yön bilinmeyen okuma/yazmada önce giriş servisi denenir, NotFound ise çıkış servisi
// (uid küresel tekildir).
import { Para } from '@/govde/ortak/para'
import type { OkunanStokFisi, StokFisiGirdisi, StokFisiUrunu, StokYeri } from '@/govde/arka-ofis/stok/stok-fisi'
import { isRpcBulunamadi, rpcIstemci } from '@/tel/api/connect'
import { GirisFisiServisi } from '@/tel/rpc/ticari/v1/stok/giris_fisi_pb'
import { CikisFisiServisi } from '@/tel/rpc/ticari/v1/stok/cikis_fisi_pb'
import type { StockVoucher, StockVoucherListItem } from '@/tel/rpc/ticari/v1/stok/ortak_stok_pb'
import { UrunServisi } from '@/tel/rpc/ticari/v1/urun/urun_pb'
import { KatalogServisi } from '@/tel/rpc/ticari/v1/urun/katalog_pb'
import type { Product, ProductListItem } from '@/tel/rpc/ticari/v1/urun/ortak_urun_pb'
import { MagazaServisi } from '@/tel/rpc/ticari/v1/yonetim/magaza_pb'
import type { StoreListItem } from '@/tel/rpc/ticari/v1/yonetim/magaza_pb'

/** Sorgu anahtarları (G33): kök `ao-stok`. */
export const qk = {
  kok: ['ao-stok'] as const,
  liste: (baslangic: string | null, bitis: string | null) => [...qk.kok, 'liste', baslangic ?? '', bitis ?? ''] as const,
  /** Formun stok yerleri ve ürün kataloğu. */
  katalog: () => [...qk.kok, 'katalog'] as const,
  /** Düzeltilen fişin tamamı. */
  form: (uid: string) => [...qk.kok, 'form', uid] as const,
}

/** Fiş listesi satırı (görünüm modeli). */
export interface StokFisiListeSatiri {
  uid: string
  belgeNo: string
  islemTuru: number
  turAdi: string
  /** `YYYY-MM-DD`. */
  tarih: string
  not: string
  satirSayisi: number
  toplamMiktar: Para
}

function listeSatiri(f: StockVoucherListItem): StokFisiListeSatiri {
  return {
    uid: f.uid,
    belgeNo: f.docNum,
    islemTuru: f.transType,
    turAdi: f.transTypeName,
    tarih: f.issueDate.slice(0, 10),
    not: f.docNote,
    satirSayisi: f.lineCount,
    toplamMiktar: Para.oku(f.totalQuantity),
  }
}

/** Giriş ve çıkış fişleri birlikte, en yeniden eskiye (iki servisin sonuçları birleştirilir). */
export async function stokFisleriListele(baslangic: string | null, bitis: string | null, limit = 200): Promise<StokFisiListeSatiri[]> {
  const istek = { pageSize: limit, fromDate: baslangic ?? '', toDate: bitis ?? '' }
  const [giris, cikis] = await Promise.all([rpcIstemci(GirisFisiServisi).listele(istek), rpcIstemci(CikisFisiServisi).listele(istek)])
  return [...giris.vouchers, ...cikis.vouchers]
    .sort((a, b) => (a.issueDate < b.issueDate ? 1 : a.issueDate > b.issueDate ? -1 : a.docNum < b.docNum ? 1 : a.docNum > b.docNum ? -1 : 0))
    .slice(0, limit)
    .map(listeSatiri)
}

async function yonlu<T>(giris: boolean | null, cagri: (giris: boolean) => Promise<T>): Promise<T> {
  if (giris !== null) return cagri(giris)
  try {
    return await cagri(true)
  } catch (e) {
    if (isRpcBulunamadi(e)) return cagri(false)
    throw e
  }
}

export function okunanFis(f: StockVoucher): OkunanStokFisi {
  return {
    uid: f.uid,
    belgeNo: f.docNum,
    islemTuru: f.transType,
    tarih: f.issueDate,
    not: f.docNote,
    satirlar: f.lines.map(l => ({
      urunUid: l.productUid,
      urunKod: l.productCode,
      urunAd: l.productName,
      stokYeriUid: l.stockStoreUid,
      miktar: Para.oku(l.quantity),
      birim: l.unit,
      fiyat: l.price ? Para.oku(l.price) : null,
      satirNotu: l.lineNote,
    })),
  }
}

/** Tam fiş; bulunamazsa null. */
export async function stokFisiGetir(uid: string, giris: boolean | null = null): Promise<OkunanStokFisi | null> {
  try {
    const f = await yonlu(giris, async g => (g ? (await rpcIstemci(GirisFisiServisi).getir({ uid })).voucher : (await rpcIstemci(CikisFisiServisi).getir({ uid })).voucher))
    return f ? okunanFis(f) : null
  } catch (e) {
    if (isRpcBulunamadi(e)) return null
    throw e
  }
}

/** Sunucunun kestiği/güncellediği fiş: belge no ve uyarılar. */
export interface StokFisiSonucu {
  belgeNo: string
  uyarilar: string[]
}

function sonuc(f: StockVoucher | undefined): StokFisiSonucu {
  if (!f) throw new Error('Fiş kaydedilemedi.')
  return { belgeNo: f.docNum, uyarilar: [...f.warnings] }
}

export async function stokFisiOlustur(giris: boolean, girdi: StokFisiGirdisi): Promise<StokFisiSonucu> {
  return sonuc(giris ? (await rpcIstemci(GirisFisiServisi).olustur({ input: girdi })).voucher : (await rpcIstemci(CikisFisiServisi).olustur({ input: girdi })).voucher)
}

export async function stokFisiGuncelle(uid: string, girdi: StokFisiGirdisi, giris: boolean | null = null): Promise<StokFisiSonucu> {
  return sonuc(
    await yonlu(giris, async g =>
      g ? (await rpcIstemci(GirisFisiServisi).guncelle({ uid, input: girdi })).voucher : (await rpcIstemci(CikisFisiServisi).guncelle({ uid, input: girdi })).voucher,
    ),
  )
}

export async function stokFisiSil(uid: string, giris: boolean | null = null): Promise<void> {
  await yonlu(giris, async g => {
    if (g) await rpcIstemci(GirisFisiServisi).sil({ uid })
    else await rpcIstemci(CikisFisiServisi).sil({ uid })
  })
}

// ── Katalog ve stok yerleri ───────────────────────────────────────────

function urunCoz(p: Product | ProductListItem): StokFisiUrunu {
  return {
    uid: p.uid,
    kod: p.code,
    ad: p.name,
    barkod: p.barcode ?? '',
    ureticiKodu: p.mfrCode ?? '',
    birim: p.unit ?? '',
    alisFiyati: Para.oku(p.purchaseCost),
    takipYontemi: p.trackMethod,
    aktif: p.status,
  }
}

/** Fişin ürün kataloğu: bütün aktif ürünler (1000'lik sayfalarla). */
export async function stokFisiUrunleri(): Promise<StokFisiUrunu[]> {
  const hepsi: StokFisiUrunu[] = []
  let pageToken = ''
  for (;;) {
    const y = await rpcIstemci(UrunServisi).listele({ pageSize: 1000, status: 1, pageToken })
    hepsi.push(...y.items.filter(p => p.status).map(urunCoz))
    if (!y.nextPageToken) break
    pageToken = y.nextPageToken
  }
  return hepsi
}

/** Sunucunun BarkodlaBul ucu (ana, birim ve yardımcı barkod; varyant çocuğu). Bulunamazsa null. */
export async function urunBarkodlaBul(barkod: string): Promise<{ urun: StokFisiUrunu; carpan: Para } | null> {
  try {
    const y = await rpcIstemci(KatalogServisi).barkodlaBul({ barcode: barkod })
    if (!y.product) return null
    let carpan = Para.oku('1')
    try {
      const c = Para.oku(y.multiply)
      if (c.pozitifMi()) carpan = c
    } catch {
      // Bozuk çarpan 1 sayılır.
    }
    return { urun: urunCoz(y.product), carpan }
  } catch (e) {
    if (isRpcBulunamadi(e)) return null
    throw e
  }
}

function stokYeriCoz(s: StoreListItem): StokYeri {
  const ad = s.storeName || s.storeCode || s.uid
  return s.parentUid.length > 0 ? { uid: s.uid, ad, magazaUid: s.parentUid, magazaAdi: s.parentName } : { uid: s.uid, ad, magazaUid: s.uid, magazaAdi: ad }
}

/** Bütün stok yerleri (mağazalar ve depoları, sunucu sırasıyla). */
export async function stokYerleri(): Promise<StokYeri[]> {
  const y = await rpcIstemci(MagazaServisi).listele({})
  return y.stores.map(stokYeriCoz)
}

export { seriKaydiBul } from '@/tel/api/seri-kayit'
