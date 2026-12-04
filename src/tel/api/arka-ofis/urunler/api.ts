// ÜRÜNLER erişim katmanı — Hızlı Satış `SunucuIslemleri` ürün uçları (web `lib/api/urun*.ts`). Pencereler
// yalnız görünüm modelini tüketir (G34); girdiyi gövde kurar (Y3). Her çağrı `rpcIstemci` üzerindendir.
import { rpcIstemci, isRpcBulunamadi } from '../../connect'
import { UrunServisi } from '../../../rpc/ticari/v1/urun/urun_pb'
import { KatalogServisi } from '../../../rpc/ticari/v1/urun/katalog_pb'
import { BarkodServisi } from '../../../rpc/ticari/v1/urun/barkod_pb'
import { BirimServisi } from '../../../rpc/ticari/v1/urun/birim_pb'
import { StokServisi } from '../../../rpc/ticari/v1/stok/stok_pb'
import { StokRaporuServisi } from '../../../rpc/ticari/v1/rapor/stok_raporu_pb'
import { FiyatCozucuServisi } from '../../../rpc/ticari/v1/satispolitikalari/fiyat_cozucu_pb'
import { SerbestListeServisi, FreeListKey } from '../../../rpc/ticari/v1/tanim/serbest_liste_pb'
import { KoleksiyonServisi } from '../../../rpc/ticari/v1/satiskanallari/koleksiyon_pb'
import { SayacServisi } from '../../../rpc/ticari/v1/tanim/sayac_pb'
import { t } from '@/metin'
import { numarali } from '../../sayfalama'
import { firmaDemetiGuncelle, firmaDemetiOku } from '../../ayar/demet'
import { demetAc } from '@/govde/ayar/demet'
import { Para } from '@/govde/ortak/para'
import { alanListesi, stokIsle, type TanimAnahtari, type UrunDurumSuzgeci, type UrunListeSuzgeci } from '@/govde/arka-ofis/urunler/liste'
import { URUN_SAYAC_TURU, urunKartGirdisi, type UrunKarti } from '@/govde/arka-ofis/urunler/kart'
import { formVarsayilaniOku, formVarsayilaniYaz, type UrunFormVarsayilani } from '@/govde/arka-ofis/urunler/form-varsayilani'
import type { BirimIstegi, FiyatKatmani, StokHareketi, UrunBirimi, YardimciBarkod } from '@/govde/arka-ofis/urunler/birim-kurallari'
import { BOS_SOZLUK, aramaIstegi, birimCoz, fiyatKatmaniCoz, genelCoz, havuzCoz, kartCoz, satirCoz, stokHareketiCoz, tabanGirdi } from './esleyici'
import type { HavuzSonucu, KoleksiyonOzeti, SayacSecenegi, UrunGenelBilgisi, UrunSayfasi } from './modeller'

const STOK_SAYFASI = 500

// ── Liste ───────────────────────────────────────────────────────────────

export interface UrunAramaParametresi {
  arama: string
  durum: UrunDurumSuzgeci
  kategoriUid: string
  sayfa: number
  suzgec: UrunListeSuzgeci
}

/**
 * Bir sayfa ürün + sayfanın stok toplamları (C# `UrunListesi.Yukle`). Stok okunamazsa satırlar 0 gösterir;
 * liste bu yüzden düşmez. Kategori/departman/döviz adları pencerede `sozlukUygula` ile giydirilir.
 */
export async function urunAra(p: UrunAramaParametresi): Promise<UrunSayfasi> {
  // Süzgeç + sayfa boyu belirteç zincirinin anahtarıdır; ilk sayfanın isteği anahtarı üretir.
  const anahtar = `urun-ara|${JSON.stringify(aramaIstegi(p.arama, p.durum, p.kategoriUid, '', p.suzgec))}`
  const y = await numarali(
    anahtar,
    p.sayfa,
    (pageToken) => rpcIstemci(KatalogServisi).ara(aramaIstegi(p.arama, p.durum, p.kategoriUid, pageToken, p.suzgec)),
    (r) => r.nextPageToken,
  )
  const satirlar = y.items.map(x => satirCoz(x, BOS_SOZLUK))
  let toplamlar = new Map<string, Para>()
  try {
    toplamlar = await stokToplamlari(satirlar.map(s => s.uid))
  } catch {
    // C#: stok okunamazsa mevcut 0 görünür.
  }
  return { satirlar: stokIsle(satirlar, toplamlar), toplam: Number(y.totalCount) }
}

/** Ürünlerin bütün stok yerlerindeki toplam mevcudu (sayfalı okur). */
export async function stokToplamlari(uidler: readonly string[]): Promise<Map<string, Para>> {
  const sonuc = new Map<string, Para>()
  if (uidler.length === 0) return sonuc
  let token = ''
  do {
    const y = await rpcIstemci(StokServisi).listele({ productUids: [...uidler], pageSize: STOK_SAYFASI, pageToken: token })
    for (const b of y.balances) {
      let m: Para
      try {
        m = Para.oku(b.quantity)
      } catch {
        continue
      }
      sonuc.set(b.productUid, (sonuc.get(b.productUid) ?? Para.SIFIR).topla(m))
    }
    token = y.nextPageToken
  } while (token)
  return sonuc
}

/** Tek ürünün toplam mevcudu (kartın "Mevcut" bilgisi). */
export async function stokBakiyesi(uid: string): Promise<Para> {
  return (await stokToplamlari([uid])).get(uid) ?? Para.SIFIR
}

export async function urunSil(uid: string): Promise<void> {
  await rpcIstemci(UrunServisi).sil({ uid })
}

// ── Kart ────────────────────────────────────────────────────────────────

/** Düzenlenecek kart; ürün yoksa null. */
export async function urunGetir(uid: string, fiyatYazilir: boolean): Promise<UrunKarti | null> {
  try {
    const y = await rpcIstemci(UrunServisi).getir({ uid })
    return y.product ? kartCoz(y.product, fiyatYazilir) : null
  } catch (e) {
    if (isRpcBulunamadi(e)) return null
    throw e
  }
}

/** Detayın Genel/Fiyatlar sekmesinin kart bilgisi; ürün yoksa null. */
export async function urunGenel(uid: string): Promise<UrunGenelBilgisi | null> {
  try {
    const y = await rpcIstemci(UrunServisi).getir({ uid })
    return y.product ? genelCoz(y.product) : null
  } catch (e) {
    if (isRpcBulunamadi(e)) return null
    throw e
  }
}

/**
 * Kartı kaydeder; kaydedilen ürünün uid'ini döner. Güncelleme TAM ÜZERİNE YAZMADIR: ürün kayıt anında
 * taze okunur, formda olmayan her alan oradan taşınır (fiyat kapısı kapalıysa fiyat ve formül de).
 */
export async function urunKaydet(kart: UrunKarti): Promise<{ uid: string; ad: string }> {
  const s = rpcIstemci(UrunServisi)
  if (!kart.uid) {
    const y = await s.olustur({ input: urunKartGirdisi(kart, null) })
    if (!y.product) throw new Error(t('Urunler.Bulunamadi'))
    return { uid: y.product.uid, ad: y.product.name }
  }
  const mevcut = (await s.getir({ uid: kart.uid })).product
  if (!mevcut) throw new Error(t('Urunler.Bulunamadi'))
  const y = await s.guncelle({ uid: kart.uid, input: urunKartGirdisi(kart, tabanGirdi(mevcut)) })
  if (!y.product) throw new Error(t('Urunler.Bulunamadi'))
  return { uid: y.product.uid, ad: y.product.name }
}

/** Sunucunun ürettiği barkod (tartılı ürüne terazi barkodu). */
export async function barkodUret(tartili: boolean): Promise<string> {
  return (await rpcIstemci(BarkodServisi).uret({ scale: tartili })).barcode
}

/** Barkod havuzu (yeni kartta barkod Enter'ı). */
export async function havuzSorgula(barkod: string): Promise<HavuzSonucu> {
  return havuzCoz(await rpcIstemci(BarkodServisi).havuzdanBul({ barcode: barkod.trim() }))
}

/** Barkodun bağlı olduğu ürün; yoksa null. */
export async function barkodlaBul(barkod: string): Promise<{ uid: string; ad: string } | null> {
  try {
    const y = await rpcIstemci(KatalogServisi).barkodlaBul({ barcode: barkod.trim() })
    return y.matched && y.product ? { uid: y.product.uid, ad: y.product.name } : null
  } catch (e) {
    if (isRpcBulunamadi(e)) return null
    throw e
  }
}

/** Ürün kodu sayaçları (önek kutusu): yalnız etkin ürün sayaçları. */
export async function sayaclar(): Promise<SayacSecenegi[]> {
  const y = await rpcIstemci(SayacServisi).listele({})
  return y.counters.filter(c => c.counterType === URUN_SAYAC_TURU && c.active).map(c => ({ uid: c.uid, onek: c.prefix ?? '' }))
}

export async function kodUret(sayacUid: string): Promise<string> {
  return (await rpcIstemci(SayacServisi).uret({ uid: sayacUid, counterType: URUN_SAYAC_TURU })).value
}

// ── Serbest listeler ve koleksiyonlar ───────────────────────────────────

/** Marka/Model/Üretim yeri listesi: boşsuz, harf duyarsız tekil, Türkçe sıralı. */
export async function tanimListesi(anahtar: TanimAnahtari): Promise<string[]> {
  const y = await rpcIstemci(SerbestListeServisi).listele({ key: anahtar as FreeListKey })
  return alanListesi(y.items.map(x => x.value))
}

/** Ekler ve güncel listeyi döner. */
export async function tanimEkle(anahtar: TanimAnahtari, deger: string): Promise<string[]> {
  await rpcIstemci(SerbestListeServisi).olustur({ key: anahtar as FreeListKey, value: deger.trim() })
  return tanimListesi(anahtar)
}

/** Siler ve güncel listeyi döner. */
export async function tanimSil(anahtar: TanimAnahtari, deger: string): Promise<string[]> {
  await rpcIstemci(SerbestListeServisi).sil({ key: anahtar as FreeListKey, value: deger })
  return tanimListesi(anahtar)
}

/** Firmanın ürün birimleri (serbest liste PRODUCT_UNIT). */
export async function firmaBirimleri(): Promise<string[]> {
  const y = await rpcIstemci(SerbestListeServisi).listele({ key: FreeListKey.PRODUCT_UNIT })
  return alanListesi(y.items.map(x => x.value))
}

export async function koleksiyonlar(): Promise<KoleksiyonOzeti[]> {
  const y = await rpcIstemci(KoleksiyonServisi).listele({})
  return [...y.collections].sort((a, b) => a.sortOrder - b.sortOrder).map(c => ({ uid: c.uid, ad: c.name, aktif: c.status }))
}

// ── Detay ───────────────────────────────────────────────────────────────

export async function fiyatKatmanlari(uid: string): Promise<FiyatKatmani[]> {
  return (await rpcIstemci(FiyatCozucuServisi).katmanListele({ productUid: uid })).rows.map(fiyatKatmaniCoz)
}

export async function birimler(uid: string): Promise<UrunBirimi[]> {
  return (await rpcIstemci(BirimServisi).listele({ productUid: uid })).items.map(birimCoz)
}

/** Birim satırını açar ya da günceller (uid '' = yeni). */
export async function birimGuncelle(istek: BirimIstegi): Promise<void> {
  await rpcIstemci(BirimServisi).guncelle(istek)
}

export async function birimSil(uid: string): Promise<void> {
  await rpcIstemci(BirimServisi).sil({ uid })
}

export async function yardimciBarkodlar(uid: string): Promise<YardimciBarkod[]> {
  return (await rpcIstemci(BarkodServisi).listele({ productUid: uid })).items.map(b => ({ uid: b.uid, barkod: b.barcode }))
}

export async function yardimciBarkodEkle(urunUid: string, barkod: string): Promise<void> {
  await rpcIstemci(BarkodServisi).olustur({ productUid: urunUid, barcode: barkod.trim() })
}

export async function yardimciBarkodSil(uid: string): Promise<void> {
  await rpcIstemci(BarkodServisi).sil({ uid })
}

/** Ürünün stok defteri (en yeni önce; bütün stok yerleri). Tarihler `YYYY-MM-DD`. */
export async function stokDefteri(uid: string, baslangic: string, bitis: string): Promise<StokHareketi[]> {
  const y = await rpcIstemci(StokRaporuServisi).stokDefteri({ productUid: uid, stockStoreUid: '', fromDate: baslangic, toDate: bitis, pageSize: 1000, pageToken: '' })
  return y.lines.map(stokHareketiCoz)
}

// ── Form ayarları (firma demeti) ────────────────────────────────────────

export async function formVarsayilaniGetir(): Promise<UrunFormVarsayilani> {
  return formVarsayilaniOku(demetAc(await firmaDemetiOku()))
}

/** Demet taze okunur, yalnız `urunFormVarsayilan` değişir, okunan görüntü beklenen değer olarak gider (Y4). */
export async function formVarsayilaniKaydet(v: UrunFormVarsayilani): Promise<void> {
  await firmaDemetiGuncelle(kok => formVarsayilaniYaz(kok, v))
}
