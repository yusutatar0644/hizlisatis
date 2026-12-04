// Okutulan barkodun ürüne çözümü. Ürün her okutmada sunucudan çözülür; aynı
// barkod oturumda ikinci kez sorulmaz (Y1). Birim barkodu (koli) taban
// miktarı çarpar. Ağ hatası "bulunamadı" sayılmaz; satış durur.
import { Para } from '@/govde/ortak/para'
import type { UrunItem } from '@/tel/api/urun'
import { aramaAdaylari, type BarkodSonucu } from './barkod-cozumleyici'
import { IzlemeYontemi, seriYontemiMi } from './seri'
import { listeIskontosuOku, type UrunOzeti } from './tipler'

/** Tel ürün kaydının kasa özeti. Kasa fiyatı yalnız sunucunun çözdüğü `pos_price`'tır. */
export function urunOzetiOku(p: UrunItem): UrunOzeti {
  const oneri = p.posListeIskontosu
  return {
    uid: p.uid,
    kod: p.code,
    ad: p.name,
    barkod: p.barkod,
    posFiyat: p.posFiyat ? p.posFiyat.metin() : '',
    kdvOrani: p.vatRate,
    kdvDepartmanUid: p.vatDepartmentUid,
    birim: p.unit || 'Adet',
    tartili: p.isScale,
    listeIskontosu: oneri ? listeIskontosuOku(true, oneri.oran, oneri.listeUid, oneri.satirUid) : null,
    takipYontemi: p.trackMethod,
  }
}

export interface BarkodlaBulunan {
  readonly urun: UrunOzeti
  /** Taban birime çarpan; ana ve yardımcı barkodda 1. */
  readonly carpan: Para
}

/** Sunucu ürün sorguları (`urun.KatalogServisi/BarkodlaBul` ve kodla arama). Bulunamazsa null. */
export interface UrunSorgulari {
  barkodla(barkod: string): Promise<BarkodlaBulunan | null>
  kodla(kod: string): Promise<UrunOzeti | null>
}

/** Oturumda bulunan barkodlar; oturum değişince yenisi kurulur. */
export class OturumUrunOnbellegi {
  private readonly barkodlar = new Map<string, BarkodlaBulunan>()

  bul(barkod: string): BarkodlaBulunan | null {
    return this.barkodlar.get(barkod) ?? null
  }

  yaz(barkod: string, b: BarkodlaBulunan): void {
    this.barkodlar.set(barkod, b)
  }

  temizle(): void {
    this.barkodlar.clear()
  }
}

/** Sepete eklenecek okutma. Seri takipli üründe karekodun (21) serisi tek satır olur. */
export interface OkutulanUrun {
  readonly tur: 'urun'
  readonly urun: UrunOzeti
  readonly miktar: Para
  /** Yalnız lot takipli üründe; ötekilerde null. */
  readonly lot: string | null
  readonly skt: string | null
  /** Seri takipli üründe karekodun serisi; yoksa null (seri seçimine gidilir). */
  readonly seri: string | null
}

export type OkutmaSonucu =
  | OkutulanUrun
  /** Ürün bulunamadı; `seriDenenebilir` ise okutulan değer tam seri no olarak aranabilir. */
  | { readonly tur: 'bulunamadi'; readonly arama: string; readonly seriDenenebilir: boolean }
  | { readonly tur: 'hata'; readonly hata: unknown }

export function okutulanUrun(urun: UrunOzeti, b: BarkodSonucu, miktar: Para): OkutulanUrun {
  const lotlu = urun.takipYontemi === IzlemeYontemi.Lot
  const seri = seriYontemiMi(urun.takipYontemi) && b.gs1?.seri ? b.gs1.seri : null
  return { tur: 'urun', urun, miktar, lot: lotlu ? (b.gs1?.lot ?? null) : null, skt: lotlu ? (b.gs1?.skt ?? null) : null, seri }
}

/**
 * Normal, çarpım, tartı ve ürün kodu sonuçlarını ürüne çözer. Kodla çağrıda
 * yalnız ürün kodu aranır; barkod bulunamazsa `kodArama` açıkken ürün koduna
 * bakılır. Karekod ürünü bulunmadıysa seri aranmaz.
 */
export async function okutulanUrunuCoz(
  b: BarkodSonucu,
  sorgular: UrunSorgulari,
  onbellek: OturumUrunOnbellegi,
  kodArama: boolean,
): Promise<OkutmaSonucu> {
  try {
    if (b.kodIle) {
      const u = await sorgular.kodla(b.arama)
      return u ? okutulanUrun(u, b, b.miktar) : { tur: 'bulunamadi', arama: b.arama, seriDenenebilir: false }
    }
    for (const aday of aramaAdaylari(b)) {
      const bulunan = onbellek.bul(aday) ?? (await sorgular.barkodla(aday))
      if (!bulunan) continue
      onbellek.yaz(aday, bulunan)
      return okutulanUrun(bulunan.urun, b, b.miktar.carp(bulunan.carpan))
    }
    if (kodArama && b.gs1 === null) {
      const u = await sorgular.kodla(b.arama)
      if (u) return okutulanUrun(u, b, b.miktar)
    }
    return { tur: 'bulunamadi', arama: b.arama, seriDenenebilir: b.gs1 === null }
  } catch (hata) {
    return { tur: 'hata', hata }
  }
}
