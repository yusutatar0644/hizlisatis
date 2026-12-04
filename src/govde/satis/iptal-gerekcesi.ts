// Sepet satırı silme/azaltma izi: gerekçe çözümü ve `hizlisatis.IptalServisi/
// SatirOlustur` girdisi. İz anında sunucuya yazılır; yazılamazsa satır
// değişmez (Y1). Aynı olay anahtarı (clientUid) sunucuda tek iz bırakır.
import type { MessageInitShape } from '@bufbuild/protobuf'
import { timestampFromDate } from '@bufbuild/protobuf/wkt'
import { Para } from '@/govde/ortak/para'
import { gerekceGerekli, KULLANICI_YETKISI, yetkili, type YetkiBaglami, type YetkiKullanicisi } from '@/govde/yetki/yetki'
import type {
  PosLineVoidInputSchema,
  PosVoidLineCreateRequestSchema,
  PosVoidLineCreateResponse,
  PosVoidReasonListItem,
} from '@/tel/rpc/ticari/v1/hizlisatis/iptal_pb'
import { yuvarla } from './sepet-hesap'
import { PosIptalTuru, type SepetSatiri } from './tipler'

export interface IptalSebebi {
  readonly kod: string
  readonly etiket: string
  readonly notZorunlu: boolean
}

export function iptalSebebiOku(r: Pick<PosVoidReasonListItem, 'code' | 'label' | 'noteRequired'>): IptalSebebi {
  return { kod: r.code, etiket: r.label, notZorunlu: r.noteRequired }
}

export interface IptalGerekcesi {
  readonly sebepKodu: string
  readonly not: string
}

export const GEREKCE_YOK: IptalGerekcesi = { sebepKodu: '', not: '' }

/** Gerekçenin okunur metni: not, yoksa sebebin etiketi, yoksa kodu. */
export function gerekceMetni(g: IptalGerekcesi, sebepler: readonly IptalSebebi[]): string {
  if (g.not.length > 0) return g.not
  return sebepler.find((s) => s.kod === g.sebepKodu)?.etiket ?? g.sebepKodu
}

export const SEBEP_DIGER = 'other'
export const SEBEP_YANLIS_OKUTMA = 'wrongScan'
/** Eklendikten bu kadar sonra silinen satır "hızlı" sayılır (yanlış okutma ön seçimi). */
export const HIZLI_ESIK_MS = 10_000

export function hizliMi(eklenmeAni: Date | null | undefined, simdi: Date): boolean {
  if (!eklenmeAni) return false
  const fark = simdi.getTime() - eklenmeAni.getTime()
  return fark >= 0 && fark <= HIZLI_ESIK_MS
}

export function onSecim(sebepler: readonly IptalSebebi[], hizli: boolean): string | null {
  return hizli && sebepler.some((s) => s.kod === SEBEP_YANLIS_OKUTMA) ? SEBEP_YANLIS_OKUTMA : null
}

/** 8–14 haneli salt rakam: barkod okuyucunun gerekçe kutusuna yazdığı metin. */
export function barkodaBenziyor(metin: string): boolean {
  return metin.length >= 8 && metin.length <= 14 && /^[0-9]+$/.test(metin)
}

export type GerekceSonucu = { readonly gerekce: IptalGerekcesi; readonly hata: null } | { readonly gerekce: null; readonly hata: string }

const trBuyuk = (s: string): string => s.toLocaleUpperCase('tr-TR')

/**
 * Gerekçe kutusunun sonucu. Seçili sebep varsa not yalnız zorunluysa istenir;
 * yazılan metin bir etiketle (tr-TR büyük/küçük duyarsız) aynıysa o sebep
 * seçilmiş sayılır; barkod gibi metin sebep sayılmaz; diğer metin "Diğer"dir.
 */
export function gerekceCoz(
  seciliKod: string | null | undefined,
  not: string | null | undefined,
  sebepler: readonly IptalSebebi[],
  sebepZorunlu: boolean,
  notZorunlu: boolean,
): GerekceSonucu {
  const metin = (not ?? '').trim()
  if (seciliKod) {
    const sebep = sebepler.find((s) => s.kod === seciliKod)
    const notIster = notZorunlu || (sebep ? sebep.notZorunlu : seciliKod === SEBEP_DIGER)
    if (notIster && metin.length === 0) return { gerekce: null, hata: 'Bu sebep için açıklama yazın.' }
    return { gerekce: { sebepKodu: seciliKod, not: metin }, hata: null }
  }
  if (metin.length > 0) {
    const eslesen = sebepler.find((s) => trBuyuk(s.etiket) === trBuyuk(metin))
    if (eslesen && !eslesen.notZorunlu && !notZorunlu) return { gerekce: { sebepKodu: eslesen.kod, not: '' }, hata: null }
    if (barkodaBenziyor(metin)) return { gerekce: null, hata: 'Bu bir barkoda benziyor — sebep seçin ya da yazın.' }
    return { gerekce: { sebepKodu: SEBEP_DIGER, not: metin }, hata: null }
  }
  if (sebepZorunlu || notZorunlu) return { gerekce: null, hata: sebepZorunlu ? 'Silme gerekçesi seçin ya da yazın.' : 'Gerekçe yazın.' }
  return { gerekce: GEREKCE_YOK, hata: null }
}

/** Gerekçe penceresinin verisi. */
export interface IptalGerekceIstegi {
  readonly aciklama: string
  readonly sebepler: readonly IptalSebebi[]
  readonly sebepZorunlu: boolean
  readonly hizli: boolean
  readonly onSecim: string | null
}

export function iptalGerekceIstegi(aciklama: string, sebepler: readonly IptalSebebi[], sebepZorunlu: boolean, hizli: boolean): IptalGerekceIstegi {
  return { aciklama, sebepler, sebepZorunlu, hizli, onSecim: onSecim(sebepler, hizli) }
}

/** Satır silme kapısı: yetki ve gerekçe zorunluluğu. */
export function satirSilmeAcik(kullanici: YetkiKullanicisi | null | undefined, baglam?: YetkiBaglami | null): boolean {
  return yetkili(kullanici, KULLANICI_YETKISI.PosSatirSil, baglam)
}

export function satirSilmeGerekceZorunlu(kullanici: YetkiKullanicisi | null | undefined): boolean {
  return gerekceGerekli(kullanici, KULLANICI_YETKISI.PosSatirSil)
}

/** Satır açıklaması: "Ad × 1,5". */
export function kalemAciklamasi(ad: string, miktar: Para): string {
  return `${ad} × ${miktar.sayi().toLocaleString('tr-TR', { maximumFractionDigits: 3 })}`
}

/** İzlenen satırın alanları (sepet kalemi ya da kurtarma satırı). */
export type IzlenenSatir = Pick<SepetSatiri, 'urunUid' | 'ad' | 'fiyat' | 'miktar'>

export interface PosIptalGirdisi {
  readonly clientUid: string
  readonly urunUid: string
  readonly urunAd: string
  readonly tur: PosIptalTuru
  readonly miktar: Para
  readonly tutar: Para
  readonly sebepKodu: string
  readonly sebepNotu: string
  readonly an: Date
}

const anahtar = (): string => crypto.randomUUID()

export function silmeGirdisi(s: IzlenenSatir, g: IptalGerekcesi, an: Date): PosIptalGirdisi {
  return {
    clientUid: anahtar(),
    urunUid: s.urunUid,
    urunAd: s.ad,
    tur: PosIptalTuru.Silindi,
    miktar: s.miktar,
    tutar: yuvarla(s.fiyat.carp(s.miktar)),
    sebepKodu: g.sebepKodu,
    sebepNotu: g.not,
    an,
  }
}

/** Azaltma izi; yeni miktar 0 ya da altıysa silme izidir. */
export function azaltmaGirdisi(s: IzlenenSatir, yeniMiktar: Para, g: IptalGerekcesi, an: Date): PosIptalGirdisi {
  if (!yeniMiktar.pozitifMi()) return silmeGirdisi(s, g, an)
  if (yeniMiktar.buyukEsit(s.miktar)) throw new RangeError('Azaltma izi yalnız miktar düşerken yazılır.')
  const fark = s.miktar.cikar(yeniMiktar)
  return {
    clientUid: anahtar(),
    urunUid: s.urunUid,
    urunAd: s.ad,
    tur: PosIptalTuru.Azaltildi,
    miktar: fark,
    tutar: yuvarla(s.fiyat.carp(fark)),
    sebepKodu: g.sebepKodu,
    sebepNotu: g.not,
    an,
  }
}

export function iptalTelGirdisi(g: PosIptalGirdisi): MessageInitShape<typeof PosLineVoidInputSchema> {
  return {
    clientUid: g.clientUid,
    productUid: g.urunUid,
    productName: g.urunAd,
    kind: g.tur === PosIptalTuru.Silindi ? 'removed' : 'reduced',
    quantity: g.miktar.metin(),
    amount: yuvarla(g.tutar).metin(),
    reasonCode: g.sebepKodu,
    reasonNote: g.sebepNotu,
    occurredAt: timestampFromDate(g.an),
  }
}

export function iptalIstegi(girdiler: readonly PosIptalGirdisi[]): MessageInitShape<typeof PosVoidLineCreateRequestSchema> {
  return { items: girdiler.map(iptalTelGirdisi) }
}

export interface PosIptalSonucu {
  readonly sonuclar: readonly { readonly clientUid: string; readonly uid: string; readonly yinelenen: boolean }[]
  /** Eşik aşıldı; yöneticiye bildirim kuyruklandı. */
  readonly bildirildi: boolean
}

export function posIptalSonucuOku(y: Pick<PosVoidLineCreateResponse, 'results' | 'notified'>): PosIptalSonucu {
  return { sonuclar: y.results.map((r) => ({ clientUid: r.clientUid, uid: r.uid, yinelenen: r.duplicate })), bildirildi: y.notified }
}

/** `IptalServisi/SatirOlustur` çağrısı. */
export type IptalIzYazici = (istek: MessageInitShape<typeof PosVoidLineCreateRequestSchema>) => Promise<PosVoidLineCreateResponse>

export type IzYazimSonucu = { readonly tamam: true; readonly sonuc: PosIptalSonucu } | { readonly tamam: false; readonly hata: unknown }

/**
 * İzi sunucuya yazar. Başarısızsa (ağ dahil) çağıran satıra dokunmaz (Y1).
 * Sunucunun yanıtında olmayan anahtar da başarısızlıktır.
 */
export async function iptalIziniYaz(yazici: IptalIzYazici, girdiler: readonly PosIptalGirdisi[]): Promise<IzYazimSonucu> {
  if (girdiler.length === 0) return { tamam: true, sonuc: { sonuclar: [], bildirildi: false } }
  try {
    const sonuc = posIptalSonucuOku(await yazici(iptalIstegi(girdiler)))
    const yazilan = new Set(sonuc.sonuclar.map((s) => s.clientUid))
    const eksik = girdiler.filter((g) => !yazilan.has(g.clientUid))
    if (eksik.length > 0) return { tamam: false, hata: new Error('Sunucu iptal izini doğrulamadı.') }
    return { tamam: true, sonuc }
  } catch (hata) {
    return { tamam: false, hata }
  }
}
