// Satış ekranının sunucu okumaları (G33, G34): tahsilat hesapları, döviz kurları, barkod ve
// tahsilat formu ayarları, hızlı tuşlar, fiyat listesi seçenekleri, iptal sebepleri ve müşteri
// kodu araması. Bütün çağrılar köprüden ana sürece gider (Y2); yerel kopya yoktur (Y1).
// Ekran tel tipini değil buradaki görünüm modellerini tüketir.
import { barkodAyarlariOku, type BarkodAyarlari } from '@/govde/satis/barkod-cozumleyici'
import { fiyatListesiSecenekleriOku, type FiyatListesiSecenekleri } from '@/govde/satis/fiyat-teklifi'
import { iptalSebebiOku, type IptalSebebi } from '@/govde/satis/iptal-gerekcesi'
import { KurTanimi, PARA_KODU_TL, type DovizOzeti } from '@/govde/satis/kur-tanimi'
import type { HesapOzeti } from '@/govde/satis/odeme'
import { urunOzetiOku } from '@/govde/satis/okutma'
import { satilabilirSeriOku, type SatilabilirSeri } from '@/govde/satis/seri'
import type { GosterimKuru } from '@/govde/satis/para-gosterimi'
import type { MusteriOzeti, UrunOzeti } from '@/govde/satis/tipler'
import { Para } from '@/govde/ortak/para'
import { firmaDemetiOku, magazaDemetiOku } from '@/tel/api/ayar/demet'
import { dovizBirimleriniOku, kurlariOku } from '@/tel/api/ayar/doviz'
import { hizliTusKategorileri, hizliTusPaletleri, hizliTusQk, hizliTusVarsayilanPaletUid, type HizliTusKategorisi, type HizliTusPaleti } from '@/tel/api/ayar/hizli-tus'
import { rpcIstemci } from '@/tel/api/connect'
import { listPersoneller } from '@/tel/api/personel'
import { tumSayfalar } from '@/tel/api/sayfalama'
import { listUrunler, urunFromRpc } from '@/tel/api/urun'
import { PartnerStatusFilter, type PartnerListItem } from '@/tel/rpc/ticari/v1/cari/ortak_cari_pb'
import { MusteriServisi } from '@/tel/rpc/ticari/v1/cari/musteri_pb'
import { BankaServisi } from '@/tel/rpc/ticari/v1/finans/banka_pb'
import { KasaServisi } from '@/tel/rpc/ticari/v1/finans/kasa_pb'
import type { AccountListItem } from '@/tel/rpc/ticari/v1/finans/ortak_finans_pb'
import { FiyatListesiServisi } from '@/tel/rpc/ticari/v1/hizlisatis/fiyat_listesi_pb'
import { HizliTusServisi } from '@/tel/rpc/ticari/v1/hizlisatis/hizli_tus_pb'
import { IptalServisi } from '@/tel/rpc/ticari/v1/hizlisatis/iptal_pb'
import { SeriServisi } from '@/tel/rpc/ticari/v1/stok/seri_pb'
import { tahsilatFormAyariOku, type TahsilatFormAyari } from '../tahsilat/tahsilat-formu'

/** Satış ekranının sorgu anahtarları; invalidation `satisQk.kok`a bağlanır (G33). */
export const satisQk = {
  kok: ['satis'] as const,
  hesaplar: () => [...satisQk.kok, 'hesaplar'] as const,
  kurlar: () => [...satisQk.kok, 'kurlar'] as const,
  ayarlar: () => [...satisQk.kok, 'ayarlar'] as const,
  /** Hızlı tuş ayar ekranının köküne bağlıdır: tuş düzenlenince satış ekranı da tazelenir. */
  hizliTus: () => [...hizliTusQk.kok, 'satis'] as const,
  fiyatListeleri: () => [...satisQk.kok, 'fiyat-listeleri'] as const,
  iptalSebepleri: () => [...satisQk.kok, 'iptal-sebepleri'] as const,
  musteriler: () => [...satisQk.kok, 'musteriler'] as const,
  personeller: () => [...satisQk.kok, 'personeller'] as const,
  urunler: () => [...satisQk.kok, 'urunler'] as const,
}

// ─────────── tahsilat hesapları ───────────

export function hesapOzetiOku(a: Pick<AccountListItem, 'uid' | 'code' | 'name' | 'cardType' | 'status' | 'curCode'>, tip: number): HesapOzeti {
  return { uid: a.uid, kod: a.code, ad: a.name, tip, aktif: a.status, paraKodu: a.curCode > 0 ? a.curCode : PARA_KODU_TL }
}

/** Kasa ve banka hesapları (mağazanın gördüğü; sunucu kapsamlar). */
export async function tahsilatHesaplariOku(): Promise<HesapOzeti[]> {
  const [kasalar, bankalar] = await Promise.all([rpcIstemci(KasaServisi).listele({}), rpcIstemci(BankaServisi).listele({})])
  return [...kasalar.accounts.map((a) => hesapOzetiOku(a, 1)), ...bankalar.accounts.map((a) => hesapOzetiOku(a, 2))]
}

// ─────────── döviz ───────────

/** Firmanın Döviz Kurları tanımı ve ekranın döviz hapları. */
export interface SatisKurlari {
  readonly tanim: KurTanimi
  readonly gosterim: readonly GosterimKuru[]
  /** Seçili yabancı dövizler (TL hariç), katalog sırasıyla. */
  readonly kodlar: readonly string[]
}

export const BOS_KURLAR: SatisKurlari = { tanim: KurTanimi.Bos, gosterim: [], kodlar: [] }

/** Birim ve kur kayıtlarından tanım (saf; test edilir). */
export function satisKurlariKur(
  birimler: readonly { kod: number; kodAdi: string; secili: boolean }[],
  kurlar: readonly { kod: number; alis: string; satis: string }[],
): SatisKurlari {
  const ozet: DovizOzeti[] = []
  const gosterim: GosterimKuru[] = []
  const kodlar: string[] = []
  for (const b of birimler) {
    if (b.kod === PARA_KODU_TL) continue
    const k = kurlar.find((x) => x.kod === b.kod)
    if (!b.secili && !k) continue
    ozet.push({ kod: b.kodAdi, kurKodu: b.kod, alis: k?.alis ?? '', satis: k?.satis ?? '', secili: b.secili })
    if (b.secili) kodlar.push(b.kodAdi.toUpperCase())
  }
  const tanim = new KurTanimi(ozet)
  for (const o of ozet) gosterim.push({ kod: o.kod.toUpperCase(), birim: Para.oku('1'), kur: tanim.satisKuru(o.kod) })
  return { tanim, gosterim, kodlar }
}

export async function satisKurlariOku(): Promise<SatisKurlari> {
  const [birimler, kurlar] = await Promise.all([dovizBirimleriniOku(), kurlariOku()])
  return satisKurlariKur(birimler, kurlar)
}

// ─────────── ayar demetleri ───────────

export interface SatisAyarlari {
  readonly barkod: BarkodAyarlari
  readonly tahsilatFormu: TahsilatFormAyari
}

export async function satisAyarlariOku(): Promise<SatisAyarlari> {
  const [firma, magaza] = await Promise.all([firmaDemetiOku(), magazaDemetiOku()])
  return { barkod: barkodAyarlariOku(firma, magaza), tahsilatFormu: tahsilatFormAyariOku(magaza) }
}

// ─────────── hızlı tuşlar ───────────

export interface SatisHizliTusu {
  readonly uid: string
  readonly kategoriUid: string
  readonly ad: string
  readonly detay: string
  readonly yaziRengi: string
  readonly zeminRengi: string
  readonly yaziBoyu: number
  readonly kalin: boolean
  readonly detayRengi: string
  readonly detayBoyu: number
  readonly detayKalin: boolean
  readonly sira: number
  /** Bağlı ürün (sunucunun kasa kanalında çözdüğü fiyatla); silinmişse null. */
  readonly urun: UrunOzeti | null
}

export interface SatisHizliTuslari {
  readonly paletler: readonly HizliTusPaleti[]
  readonly varsayilanPaletUid: string
  readonly kategoriler: readonly HizliTusKategorisi[]
  readonly tuslar: readonly SatisHizliTusu[]
}

export async function satisHizliTuslariOku(): Promise<SatisHizliTuslari> {
  const [paletler, varsayilanPaletUid, kategoriler, y] = await Promise.all([
    hizliTusPaletleri(),
    hizliTusVarsayilanPaletUid(),
    hizliTusKategorileri(),
    rpcIstemci(HizliTusServisi).listele({}),
  ])
  const tuslar: SatisHizliTusu[] = []
  for (const oge of y.keys) {
    const t = oge.key
    if (!t) continue
    tuslar.push({
      uid: t.uid,
      kategoriUid: t.categoryUid,
      ad: t.productName,
      detay: t.detailText,
      yaziRengi: t.textColor,
      zeminRengi: t.bgColor,
      yaziBoyu: t.fontSize,
      kalin: t.isBold,
      detayRengi: t.detailColor,
      detayBoyu: t.detailSize,
      detayKalin: t.detailBold,
      sira: t.sortOrder,
      urun: t.product ? urunOzetiOku(urunFromRpc(t.product)) : null,
    })
  }
  tuslar.sort((a, b) => a.sira - b.sira)
  return { paletler, varsayilanPaletUid, kategoriler, tuslar }
}

// ─────────── fiyat listesi, iptal ───────────

export async function fiyatListesiSecenekleriniOku(): Promise<FiyatListesiSecenekleri> {
  return fiyatListesiSecenekleriOku(await rpcIstemci(FiyatListesiServisi).secenekListele({}))
}

export async function iptalSebepleriniOku(): Promise<IptalSebebi[]> {
  return (await rpcIstemci(IptalServisi).sebepListele({})).reasons.map(iptalSebebiOku)
}

// ─────────── müşteri ───────────

export function musteriOzetiOku(p: Pick<PartnerListItem, 'uid' | 'code' | 'name' | 'compName' | 'gsm' | 'email' | 'balance'>): MusteriOzeti {
  return { uid: p.uid, kod: p.code, ad: p.compName || p.name || p.code, telefon: p.gsm ?? '', eposta: p.email ?? '', bakiye: p.balance || '0' }
}

/** Müşteri kodu (ekspres müşteri barkodu): tam kod eşleşmesi; yoksa null. */
export async function musteriKodlaBul(kod: string): Promise<MusteriOzeti | null> {
  const y = await rpcIstemci(MusteriServisi).listele({ query: kod, pageSize: 50, status: PartnerStatusFilter.ACTIVE })
  const p = y.partners.find((x) => x.code.toLocaleUpperCase('tr-TR') === kod.trim().toLocaleUpperCase('tr-TR'))
  return p ? musteriOzetiOku(p) : null
}

/** Carili tahsilatta müşterinin güncel bakiyesi; okunamazsa null. */
export async function musteriBakiyesi(m: MusteriOzeti): Promise<string | null> {
  const y = await rpcIstemci(MusteriServisi).listele({ query: m.kod, pageSize: 50 })
  return y.partners.find((x) => x.uid === m.uid)?.balance ?? null
}

/** Müşteri seçiminin listesi: aktif müşteri kartlarının tamamı (sayfa sayfa toplanır). */
export async function musteriSecimiOku(): Promise<MusteriOzeti[]> {
  return tumSayfalar(async (belirtec, n) => {
    const y = await rpcIstemci(MusteriServisi).listele({ pageToken: belirtec, pageSize: n, status: PartnerStatusFilter.ACTIVE })
    return { satirlar: y.partners.map(musteriOzetiOku), sonrakiBelirtec: y.nextPageToken }
  })
}

// ─────────── personel ───────────

export interface SatisPersoneli {
  readonly uid: string
  readonly kod: string
  readonly ad: string
}

/** Satır ve fiş personeli seçiminin listesi (aktif personel kartları). */
export async function personelleriOku(): Promise<SatisPersoneli[]> {
  return (await listPersoneller()).filter((p) => p.durumu).map((p) => ({ uid: p.uid, kod: p.kod, ad: p.adSoyad || p.kod }))
}

// ─────────── ürün arama, seri ───────────

const VARYANT_ATASI = 3

/** Ürün Ara / Fiyat Gör listesi: mağazanın POS kanalı fiyatıyla satılabilir kartlar (varyant atası inmez). */
export async function urunAramaListesiOku(): Promise<UrunOzeti[]> {
  return (await listUrunler()).filter((u) => u.cardType !== VARYANT_ATASI && u.status).map(urunOzetiOku)
}

/** Satılabilir seriler (`stok.SeriServisi/SatilabilirListele`): ürünün ya da tam seri numarasının. */
export async function satilabilirSerileriOku(suzgec: { urunUid?: string; seriNo?: string }): Promise<SatilabilirSeri[]> {
  const y = await rpcIstemci(SeriServisi).satilabilirListele({ productUid: suzgec.urunUid ?? '', serialNo: suzgec.seriNo ?? '' })
  return y.items.map(satilabilirSeriOku)
}
