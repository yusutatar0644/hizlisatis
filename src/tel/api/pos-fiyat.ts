/**
 * POS FİYAT LİSTESİ SEÇİMİ — tel katmanı (karar kasada-fiyat-listesi-secimi K4).
 *
 * İki uç vardır ve ikisi de SATIŞ YOLUNDADIR (G33 istisnası, P5): sepete giren
 * fiyatın kendisi buradan gelir, sorgu önbelleğine konmaz.
 *
 *   - `hizlisatis.FiyatListesiServisi.SecenekListele`: panelin butonları (en çok beş,
 *     sıralı) + oturumun liste seçme yetkisi. Standart listede YOKTUR — ayrı
 *     sabit kiptir.
 *   - `satispolitikalari.FiyatCozucuServisi.PosSepetiCoz`: sepeti TEK tutarlı görüntüde fiyatlar.
 *     BÜTÜN-YA-HİÇ: `uygulanabilir=false` ise hiçbir satır uygulanmaz.
 *
 * İstemci fiyat HESAPLAMAZ (G2): dönen KDV dahil TL fiyat olduğu gibi sepete
 * yazılır. Para telde string gelir (G5), POS çekirdeği sayı taşıdığı için
 * `Para.oku(...).sayi()` ile TAŞIYICIYA indirgenir — hesap değil taşımadır.
 */
import { Para } from '@/govde/ortak/para'
import { rpcIstemci } from './connect'
import { FiyatCozucuServisi } from '../rpc/ticari/v1/satispolitikalari/fiyat_cozucu_pb'
import { FiyatListesiServisi } from '../rpc/ticari/v1/hizlisatis/fiyat_listesi_pb'
import { timestampDate } from '@bufbuild/protobuf/wkt'
import { listeIskontosuOku, type ListeIskontosuOnerisi } from './fiyat-coz'

export interface FiyatListesiSecenegi {
  uid: string
  ad: string
  sira: number
  /** "YYYY-AA-GG"; '' = süresiz. */
  bitis: string
}

export interface FiyatListesiSecenekleri {
  secenekler: FiyatListesiSecenegi[]
  /** Oturumun `pos.price_list.select` yetkisi; false = panel yalnız Standart'ı gösterir. */
  secebilir: boolean
}

export async function fiyatListesiSecenekleriGetir(): Promise<FiyatListesiSecenekleri> {
  const y = await rpcIstemci(FiyatListesiServisi).secenekListele({})
  return {
    secenekler: y.options
      .map((o) => ({ uid: o.uid, ad: o.name, sira: o.sortOrder, bitis: o.endsDate }))
      .sort((a, b) => a.sira - b.sira),
    secebilir: y.canSelect,
  }
}

/** Teklifin tek satırı — anahtar sepet satırının kimliğidir. */
export interface FiyatTeklifSatiri {
  anahtar: string
  urunUid: string
  /** KDV DAHİL TL birim kasa fiyatı; null = sunucu değer vermedi. */
  fiyat: number | null
  /** 'liste' · 'temel' · 'yok' */
  kaynak: string
  /** Satırın KDV oranı (sunucunun çözdüğü kartın oranı); kartı elde olmayan satır bununla açılır. */
  kdvOrani: number
  /** '' = uygulanabilir; PRICE_UNRESOLVED · FORMULA_ERROR · ZERO_PRICE */
  neden: string
  mesaj: string
  /** Fiyatı veren listenin satır iskonto önerisi (fiyata dahil DEĞİL); null/yok = öneri yok. */
  listeIskontosu?: ListeIskontosuOnerisi | null
}

/** Sunucunun sepet fiyat teklifi (görünüm modeli). */
export interface FiyatTeklifi {
  sepetAnahtari: string
  revizyon: number
  /** '' = Standart. */
  listeUid: string
  listeAdi: string
  hesapAni: string
  uygulanabilir: boolean
  /** '' · LIST_NOT_FOUND · LIST_INACTIVE · LIST_OUT_OF_PERIOD · LIST_NOT_OFFERED · LINE_ERRORS */
  neden: string
  mesaj: string
  satirlar: FiyatTeklifSatiri[]
  listedenSayisi: number
  temeldenSayisi: number
}

export interface FiyatTeklifIstegi {
  sepetAnahtari: string
  revizyon: number
  /** '' = Standart. */
  listeUid: string
  /** '' = müşterisiz. */
  cariUid: string
  satirlar: { anahtar: string; urunUid: string; miktar: string }[]
}

function fiyatOku(s: string): number | null {
  if (!s || s.trim() === '') return null
  return Para.oku(s).sayi()
}

export async function posSepetiFiyatla(istek: FiyatTeklifIstegi): Promise<FiyatTeklifi> {
  const y = await rpcIstemci(FiyatCozucuServisi).posSepetiCoz({
    basketKey: istek.sepetAnahtari,
    revision: BigInt(istek.revizyon),
    priceListUid: istek.listeUid,
    partnerUid: istek.cariUid,
    lines: istek.satirlar.map((s) => ({
      key: s.anahtar,
      productUid: s.urunUid,
      quantity: s.miktar,
    })),
  })
  return {
    sepetAnahtari: y.basketKey,
    revizyon: Number(y.revision),
    listeUid: y.priceListUid,
    listeAdi: y.priceListName,
    hesapAni: y.computedAt ? timestampDate(y.computedAt).toISOString() : '',
    uygulanabilir: y.applicable,
    neden: y.reason,
    mesaj: y.message,
    satirlar: y.lines.map((l) => ({
      anahtar: l.key,
      urunUid: l.productUid,
      fiyat: fiyatOku(l.price),
      kaynak: l.source,
      kdvOrani: Number(l.vatRate) || 0,
      neden: l.reason,
      mesaj: l.message,
      listeIskontosu: l.reason ? null : listeIskontosuOku(l),
    })),
    listedenSayisi: y.fromListCount,
    temeldenSayisi: y.fromBaseCount,
  }
}
