// Satış gövdesinin varsayılan sunucu kapıları: gövde portları (kayıt, askı,
// iptal izi, ürün, fiyat, kampanya, istisna kataloğu, Fiş Bul) tel
// istemcisiyle bağlanır. Bütün çağrılar köprüden ana sürece gider (Y2);
// çevrimdışı kopya yoktur (Y1).
import { isRpcBulunamadi, rpcIstemci } from '@/tel/api/connect'
import { urunBarkodlaBul, urunFromRpc } from '@/tel/api/urun'
import type { Invoice, InvoiceCalculation, InvoiceInput, InvoiceListItem } from '@/tel/rpc/ticari/v1/evrak/ortak_fatura_pb'
import { FaturaServisi } from '@/tel/rpc/ticari/v1/evrak/fatura_pb'
import { IadeFaturasiServisi } from '@/tel/rpc/ticari/v1/hizlisatis/iade_faturasi_pb'
import { IptalServisi } from '@/tel/rpc/ticari/v1/hizlisatis/iptal_pb'
import { SatisFaturasiServisi } from '@/tel/rpc/ticari/v1/hizlisatis/satis_faturasi_pb'
import type { PriceResolverBasketPromotionResolveResponse } from '@/tel/rpc/ticari/v1/satispolitikalari/fiyat_cozucu_pb'
import { FiyatCozucuServisi } from '@/tel/rpc/ticari/v1/satispolitikalari/fiyat_cozucu_pb'
import { KdvIstisnaKoduServisi } from '@/tel/rpc/ticari/v1/tanim/kdv_istisna_kodu_pb'
import { SayacServisi } from '@/tel/rpc/ticari/v1/tanim/sayac_pb'
import type { DraftListItem } from '@/tel/rpc/ticari/v1/taslak/taslak_pb'
import { TaslakServisi } from '@/tel/rpc/ticari/v1/taslak/taslak_pb'
import { KatalogServisi } from '@/tel/rpc/ticari/v1/urun/katalog_pb'
import { Para } from '@/govde/ortak/para'
import { ASKI_SAYAC_TURU, type AskiSunucusu } from './aski'
import type { IptalIzYazici } from './iptal-gerekcesi'
import { kdvIstisnalariOku, type KdvIstisnaSecenegi } from './kdv-istisna'
import { urunOzetiOku, type UrunSorgulari } from './okutma'
import { IADE_TURU, SATIS_TURU } from './satis-faturasi'
import type { SatisKayitSunucusu } from './satis-tamamlayici'
import type { KampanyaIstegi } from './sepet-kampanyasi'
import type { FiyatSorgusu } from './sepet-fiyatlama'
import type { KayitSonucu } from './tipler'

function kayitSonucu(f: InvoiceListItem | undefined): KayitSonucu {
  if (!f) throw new Error('Sunucu kayıt yanıtında belge döndürmedi.')
  return { uid: f.uid, belgeNo: f.docNum }
}

/** POS satış (1021) ve iade (1117) faturası: `hizlisatis` alanının tür servisleri (G59/1). */
export function satisKayitSunucusu(): SatisKayitSunucusu {
  return {
    async dogrula(tur: number, fatura: InvoiceInput): Promise<void> {
      if (tur === IADE_TURU) await rpcIstemci(IadeFaturasiServisi).dogrula({ invoice: fatura })
      else if (tur === SATIS_TURU) await rpcIstemci(SatisFaturasiServisi).dogrula({ invoice: fatura })
      else throw new RangeError(`Desteklenmeyen satış türü: ${tur}`)
    },
    async olustur(tur: number, fatura: InvoiceInput): Promise<KayitSonucu> {
      if (tur === IADE_TURU) return kayitSonucu((await rpcIstemci(IadeFaturasiServisi).olustur({ invoice: fatura })).invoice)
      if (tur === SATIS_TURU) return kayitSonucu((await rpcIstemci(SatisFaturasiServisi).olustur({ invoice: fatura })).invoice)
      throw new RangeError(`Desteklenmeyen satış türü: ${tur}`)
    },
    async askiSil(uid: string, satisBelgeUid: string): Promise<void> {
      await rpcIstemci(TaslakServisi).sil({ uid, convertedDocUid: satisBelgeUid })
    },
  }
}

/** Askı: `taslak.TaslakServisi` (satış ve iade taslakları), sayaç türü 21, iade hesabı. */
export function askiSunucusu(): AskiSunucusu {
  const taslak = () => rpcIstemci(TaslakServisi)
  return {
    async taslakListele(durum: string): Promise<readonly DraftListItem[]> {
      return (await taslak().listele({ transTypes: [SATIS_TURU, IADE_TURU], status: durum })).drafts
    },
    async taslakGetir(uid: string): Promise<DraftListItem | null> {
      try {
        return (await taslak().getir({ uid })).draft?.header ?? null
      } catch (e) {
        if (isRpcBulunamadi(e)) return null
        throw e
      }
    },
    async taslakOlustur(girdi): Promise<DraftListItem | null> {
      return (await taslak().olustur({ input: girdi })).draft?.header ?? null
    },
    async taslakGuncelle(uid, revizyon, girdi): Promise<DraftListItem | null> {
      return (await taslak().guncelle({ uid, revision: revizyon, input: girdi })).draft?.header ?? null
    },
    async taslakSil(uid: string, satisBelgeUid: string): Promise<void> {
      await taslak().sil({ uid, convertedDocUid: satisBelgeUid })
    },
    async sayacUret(): Promise<string> {
      return (await rpcIstemci(SayacServisi).uret({ counterType: ASKI_SAYAC_TURU })).value
    },
    async iadeHesapla(fatura: InvoiceInput): Promise<InvoiceCalculation> {
      const c = (await rpcIstemci(IadeFaturasiServisi).hesapla({ invoice: fatura })).calculation
      if (!c) throw new Error('Sunucu iade hesabını döndürmedi.')
      return c
    },
  }
}

/** Satır silme/azaltma izi: `hizlisatis.IptalServisi/SatirOlustur`. */
export const iptalIzYazici: IptalIzYazici = (istek) => rpcIstemci(IptalServisi).satirOlustur(istek)

/** Ürün sorguları: barkod (ana, birim, yardımcı) ve stok kodu. Bulunamazsa null. */
export function urunSorgulari(): UrunSorgulari {
  return {
    async barkodla(barkod: string) {
      const b = await urunBarkodlaBul(barkod)
      if (b === null) return null
      const c = Para.oku(b.carpan)
      return { urun: urunOzetiOku(b.urun), carpan: c.pozitifMi() ? c : Para.oku('1') }
    },
    async kodla(kod: string) {
      try {
        const p = (await rpcIstemci(KatalogServisi).kodlaBul({ code: kod })).product
        return p ? urunOzetiOku(urunFromRpc(p)) : null
      } catch (e) {
        if (isRpcBulunamadi(e)) return null
        throw e
      }
    },
  }
}

/** Sepet fiyat çözücüsü (G2, G10). */
export const fiyatSorgusu: FiyatSorgusu = (istek) => rpcIstemci(FiyatCozucuServisi).posSepetiCoz(istek)

/** Sepet kampanyası çözücüsü (G17). */
export function kampanyaCoz(istek: KampanyaIstegi): Promise<PriceResolverBasketPromotionResolveResponse> {
  return rpcIstemci(FiyatCozucuServisi).sepetPromosyonuCoz(istek)
}

/** KDV istisna kataloğu: yeni belgede kullanılabilen kodlar. */
export async function kdvIstisnaKatalogu(): Promise<readonly KdvIstisnaSecenegi[]> {
  return kdvIstisnalariOku(await rpcIstemci(KdvIstisnaKoduServisi).listele({}))
}

/** Fiş Bul: belge numarasıyla fatura ya da aynı numaralı adaylar; bulunamazsa ikisi de boş. */
export async function faturaBelgeNoIleBul(no: string): Promise<{ fatura: Invoice | null; adaylar: readonly InvoiceListItem[] }> {
  try {
    const y = await rpcIstemci(FaturaServisi).belgeNoIleBul({ docNum: no })
    return { fatura: y.invoice ?? null, adaylar: y.candidates }
  } catch (e) {
    if (isRpcBulunamadi(e)) return { fatura: null, adaylar: [] }
    throw e
  }
}

/** Fiş Bul adayının faturası; bulunamazsa null. */
export async function faturaGetir(uid: string): Promise<Invoice | null> {
  try {
    return (await rpcIstemci(FaturaServisi).getir({ uid })).invoice ?? null
  } catch (e) {
    if (isRpcBulunamadi(e)) return null
    throw e
  }
}
