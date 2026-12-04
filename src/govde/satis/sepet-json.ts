// Açık sepet kurtarma kaydı: sepetin JSON görüntüsü. Para metin olarak
// yazılır; bozuk kayıt okunmaz (null). Kayıt kullanıcı başınadır ve kabuk
// köprüsünün yerel deposunda sekme anahtarıyla tutulur (Y4).
import { Para } from '@/govde/ortak/para'
import {
  IndirimKaynak,
  IndirimTip,
  OdemeYontemi,
  PosIptalTuru,
  type FisAlicisi,
  type KayitSonucu,
  type OdemeSatiri,
  type PosIptali,
  type SatisSecenekleri,
  type Sepet,
  type SepetPromosyonu,
  type SepetSatiri,
  type TahsilatDamgasi,
} from './tipler'

export function sepetJsonYaz(s: Sepet): string {
  return JSON.stringify(s)
}

class Bozuk extends Error {}

type Nesne = Record<string, unknown>

const nesne = (v: unknown): Nesne => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Bozuk()
  return v as Nesne
}
const dizi = (v: unknown): unknown[] => {
  if (v === undefined || v === null) return []
  if (!Array.isArray(v)) throw new Bozuk()
  return v
}
const metin = (v: unknown, varsayilan = ''): string => {
  if (v === undefined || v === null) return varsayilan
  if (typeof v !== 'string') throw new Bozuk()
  return v
}
const secMetin = (v: unknown): string | undefined => (v === undefined || v === null ? undefined : metin(v))
const sayi = (v: unknown, varsayilan = 0): number => {
  if (v === undefined || v === null) return varsayilan
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Bozuk()
  return v
}
const secSayi = (v: unknown): number | undefined => (v === undefined || v === null ? undefined : sayi(v))
const mantik = (v: unknown): boolean => {
  if (v === undefined || v === null) return false
  if (typeof v !== 'boolean') throw new Bozuk()
  return v
}
const para = (v: unknown): Para => {
  if (v === undefined || v === null) return Para.SIFIR
  if (typeof v === 'number') return Para.sayidan(v)
  try {
    return Para.oku(metin(v))
  } catch {
    throw new Bozuk()
  }
}
const secPara = (v: unknown): Para | undefined => (v === undefined || v === null ? undefined : para(v))
function deger<T>(v: unknown, kume: Readonly<Record<string, T>>, varsayilan: T): T {
  if (v === undefined || v === null) return varsayilan
  if (!Object.values(kume).includes(v as T)) throw new Bozuk()
  return v as T
}

function satirOku(v: unknown): SepetSatiri {
  const o = nesne(v)
  return {
    kimlik: metin(o.kimlik) || crypto.randomUUID().replaceAll('-', ''),
    dagitimSirasi: sayi(o.dagitimSirasi),
    urunUid: metin(o.urunUid),
    kod: metin(o.kod),
    barkod: metin(o.barkod),
    ad: metin(o.ad),
    fiyat: para(o.fiyat),
    miktar: para(o.miktar),
    kdvOrani: sayi(o.kdvOrani),
    kdvIstisnaKodu: metin(o.kdvIstisnaKodu),
    kdvDepartmani: secMetin(o.kdvDepartmani),
    birim: metin(o.birim, 'Adet'),
    indirimTip: deger(o.indirimTip, IndirimTip, IndirimTip.Yok),
    indirimDeger: para(o.indirimDeger),
    indirimKaynak: deger(o.indirimKaynak, IndirimKaynak, IndirimKaynak.Manuel),
    kampanyaUid: secMetin(o.kampanyaUid),
    lotNo: secMetin(o.lotNo),
    skt: secMetin(o.skt),
    seriNolar: dizi(o.seriNolar).map((x) => metin(x)),
    takipYontemi: secSayi(o.takipYontemi),
    personelUid: secMetin(o.personelUid),
    personelAd: secMetin(o.personelAd),
    kaynakSatirUid: secMetin(o.kaynakSatirUid),
    kaynakCariUid: metin(o.kaynakCariUid),
    fiyatKaynagi: secMetin(o.fiyatKaynagi),
    listeIskontoListeUid: secMetin(o.listeIskontoListeUid),
    listeIskontoSatirUid: secMetin(o.listeIskontoSatirUid),
    listeIskontosuReddedildi: mantik(o.listeIskontosuReddedildi),
    dovizKodu: secMetin(o.dovizKodu),
    dovizParaKodu: secSayi(o.dovizParaKodu),
    dovizFiyati: secPara(o.dovizFiyati),
    kur: secPara(o.kur),
  }
}

function iptalOku(v: unknown): PosIptali {
  const o = nesne(v)
  return {
    ad: metin(o.ad),
    tur: deger(o.tur, PosIptalTuru, PosIptalTuru.Silindi),
    miktar: para(o.miktar),
    tutar: para(o.tutar),
    an: metin(o.an),
    clientUid: metin(o.clientUid),
  }
}

function odemeOku(v: unknown): OdemeSatiri {
  const o = nesne(v)
  return {
    yontem: deger(o.yontem, OdemeYontemi, OdemeYontemi.Nakit),
    tutar: para(o.tutar),
    hesapUid: metin(o.hesapUid),
    aciklama: metin(o.aciklama),
    dovizKodu: sayi(o.dovizKodu, 1),
    dovizTutari: para(o.dovizTutari),
    kur: o.kur === undefined || o.kur === null ? Para.oku('1') : para(o.kur),
  }
}

function aliciOku(v: unknown): FisAlicisi | undefined {
  if (v === undefined || v === null) return undefined
  const o = nesne(v)
  return {
    ad: metin(o.ad),
    unvan: metin(o.unvan),
    vergiNo: metin(o.vergiNo),
    vergiDairesi: metin(o.vergiDairesi),
    telefon: metin(o.telefon),
    eposta: metin(o.eposta),
    adres: metin(o.adres),
  }
}

function seceneklerOku(v: unknown): SatisSecenekleri {
  const o = nesne(v)
  return {
    musteriUid: metin(o.musteriUid),
    iade: mantik(o.iade),
    musteriAd: metin(o.musteriAd),
    posOturumUid: metin(o.posOturumUid),
    kesimAni: metin(o.kesimAni),
    kanalUid: metin(o.kanalUid),
    alici: aliciOku(o.alici),
    aciklama: metin(o.aciklama),
    personelUid: secMetin(o.personelUid),
  }
}

function kayitOku(v: unknown): KayitSonucu | undefined {
  if (v === undefined || v === null) return undefined
  const o = nesne(v)
  return { uid: metin(o.uid), belgeNo: metin(o.belgeNo) }
}

function tahsilatOku(v: unknown): TahsilatDamgasi | undefined {
  if (v === undefined || v === null) return undefined
  const o = nesne(v)
  return {
    anahtar: metin(o.anahtar),
    odemeler: dizi(o.odemeler).map(odemeOku),
    secenekler: seceneklerOku(o.secenekler ?? {}),
    fatura: kayitOku(o.fatura),
  }
}

function promosyonOku(v: unknown): SepetPromosyonu | undefined {
  if (v === undefined || v === null) return undefined
  const o = nesne(v)
  return { uid: metin(o.uid), ad: metin(o.ad), indirim: para(o.indirim) }
}

/** Kurtarma kaydını okur; boş ya da bozuksa null. */
export function sepetJsonOku(ham: string | null | undefined): Sepet | null {
  if (!ham?.trim()) return null
  try {
    const o = nesne(JSON.parse(ham))
    return {
      satirlar: dizi(o.satirlar).map(satirOku),
      indirimTip: deger(o.indirimTip, IndirimTip, IndirimTip.Yok),
      indirimDeger: para(o.indirimDeger),
      iade: mantik(o.iade),
      baslik: metin(o.baslik, 'Sepet'),
      posIptalleri: dizi(o.posIptalleri).map(iptalOku),
      askiUid: secMetin(o.askiUid),
      kuponKod: metin(o.kuponKod),
      promosyon: promosyonOku(o.promosyon),
      fiyatListesiUid: secMetin(o.fiyatListesiUid),
      fiyatListesiAdi: secMetin(o.fiyatListesiAdi),
      fiyatRevizyonu: sayi(o.fiyatRevizyonu),
      tahsilatAnahtari: secMetin(o.tahsilatAnahtari),
      tahsilat: tahsilatOku(o.tahsilat),
      kurImzasi: secMetin(o.kurImzasi),
    }
  } catch (e) {
    if (e instanceof Bozuk || e instanceof SyntaxError) return null
    throw e
  }
}

// ─────────── Kurtarma deposu ───────────

/** Kabuk köprüsünün yerel deposu (`window.hizlipos.depo`). */
export interface KurtarmaDeposu {
  sepetYaz(sekme: string, govde: string | null): Promise<void> | void
  sepetler(): Promise<readonly { sekme: string; govde: string }[]> | readonly { sekme: string; govde: string }[]
}

const onek = (firmaUid: string, kullanici: string): string => `${firmaUid}|${kullanici}|`

/** Sekme anahtarı: firma, kullanıcı ve sıra. Başka kullanıcının kaydı bu ekrana gelmez. */
export function kurtarmaAnahtari(firmaUid: string, kullanici: string, sira: number): string {
  return `${onek(firmaUid, kullanici)}${sira}`
}

async function kullaniciKayitlari(depo: KurtarmaDeposu, firmaUid: string, kullanici: string): Promise<{ sira: number; sekme: string; govde: string }[]> {
  const o = onek(firmaUid, kullanici)
  return (await depo.sepetler())
    .filter((k) => k.sekme.startsWith(o) && /^\d+$/.test(k.sekme.substring(o.length)))
    .map((k) => ({ ...k, sira: Number(k.sekme.substring(o.length)) }))
    .sort((a, b) => a.sira - b.sira)
}

/**
 * Dolu sepetleri yazar; kullanıcının fazla kalan eski kayıtlarını siler.
 * Boş sepet yazılmaz: satış tamamlanınca kayıt kendiliğinden düşer.
 */
export async function acikSepetleriYaz(depo: KurtarmaDeposu, firmaUid: string, kullanici: string, sepetler: readonly Sepet[]): Promise<void> {
  if (!kullanici) return
  const dolu = sepetler.filter((s) => s.satirlar.length > 0)
  const eski = await kullaniciKayitlari(depo, firmaUid, kullanici)
  for (let i = 0; i < dolu.length; i++) await depo.sepetYaz(kurtarmaAnahtari(firmaUid, kullanici, i), sepetJsonYaz(dolu[i]))
  for (const k of eski) if (k.sira >= dolu.length) await depo.sepetYaz(k.sekme, null)
}

/** Kullanıcının kurtarılabilir sepetleri (bozuk ve boş kayıt atlanır). */
export async function acikSepetleriOku(depo: KurtarmaDeposu, firmaUid: string, kullanici: string): Promise<Sepet[]> {
  if (!kullanici) return []
  return (await kullaniciKayitlari(depo, firmaUid, kullanici))
    .map((k) => sepetJsonOku(k.govde))
    .filter((s): s is Sepet => s !== null && s.satirlar.length > 0)
}

export async function acikSepetleriSil(depo: KurtarmaDeposu, firmaUid: string, kullanici: string): Promise<void> {
  for (const k of await kullaniciKayitlari(depo, firmaUid, kullanici)) await depo.sepetYaz(k.sekme, null)
}

/**
 * Kurtarma sorusu: tahsilatı başlamış ya da faturası kaydedilmiş sepet varsa
 * soru sorulmaz, küme yüklenir (olgu kullanıcı vazgeçti diye silinmez).
 */
export function kurtarmaKarari(sepetler: readonly Sepet[]): { readonly sormadanYukle: boolean; readonly sepetSayisi: number; readonly satirSayisi: number } {
  return {
    sormadanYukle: sepetler.some((s) => s.tahsilat !== undefined),
    sepetSayisi: sepetler.length,
    satirSayisi: sepetler.reduce((t, s) => t + s.satirlar.length, 0),
  }
}
