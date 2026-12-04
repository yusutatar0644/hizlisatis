// Askı kaydındaki sepetin ortak JSON biçimi (`data.cart`). Biçim mobil
// istemciyle ortaktır: alan adları sabittir, para JSON sayısıdır.
import { Para } from '@/govde/ortak/para'
import { alanMetin, alanSayi, alanSayiYaDaMetin, alanTam, nesneMi } from './json-sayi'
import { etkinKur, paraKoduAdtan } from './kur-tanimi'
import { carpBol, posIndirim } from './modern-pos-hesap'
import { satirBrut, yuvarla } from './sepet-hesap'
import {
  dovizliMuhtelif,
  IndirimKaynak,
  IndirimTip,
  PosIptalTuru,
  satirKur,
  satirListeIskontosu,
  tlMi,
  YUZ,
  type PosIptali,
  type Sepet,
  type SepetPromosyonu,
  type SepetSatiri,
} from './tipler'

/** Sepetin askı JSON değeri; para alanları `Para` kalır (`jsonYaz` sayı yazar). */
export function webSepetDegeri(s: Sepet, askiUid?: string | null): Record<string, unknown> {
  const items = s.satirlar.map((k) => {
    const liste = satirListeIskontosu(k)
    const o: Record<string, unknown> = {
      id: k.kimlik,
      uid: k.urunUid,
      kod: k.urunUid,
      barkod: k.barkod,
      ad: k.ad,
      fiyat: k.fiyat,
      miktar: k.miktar,
      kdvOrani: k.kdvOrani,
      kdvIstisnaKodu: k.kdvIstisnaKodu,
      allocationSequence: k.dagitimSirasi,
      sourceInvoiceLineUid: k.kaynakSatirUid ?? null,
      sourcePartnerUid: k.kaynakCariUid,
      birim: k.birim,
      indirimTip: liste === null ? k.indirimTip : 0,
      indirimDeger: liste === null ? k.indirimDeger : Para.SIFIR,
      indirimKaynak: liste === null && k.indirimKaynak !== IndirimKaynak.FiyatListesi ? k.indirimKaynak : 0,
      seriNolar: [...k.seriNolar],
    }
    if (k.kdvDepartmani !== undefined) o.kdvDepartmani = k.kdvDepartmani.length > 0 ? k.kdvDepartmani : null
    if (k.kampanyaUid) o.kampanyaUid = k.kampanyaUid
    if (k.lotNo) o.lotNo = k.lotNo
    if (k.skt) o.skt = k.skt
    if (k.personelUid) o.personelUid = k.personelUid
    if (k.personelAd) o.personelAd = k.personelAd
    if (k.fiyatKaynagi) o.fiyatKaynagi = k.fiyatKaynagi
    if (dovizliMuhtelif(k) && k.dovizKodu && k.dovizFiyati) {
      const kur = etkinKur(k.kur ?? Para.oku('1'))
      const kod = k.dovizKodu.toUpperCase()
      o.beyanDovizi = kod
      o.beyanParaKodu = k.dovizParaKodu !== undefined && k.dovizParaKodu > 0 ? k.dovizParaKodu : paraKoduAdtan(kod)
      o.beyanFiyati = k.dovizFiyati.metin()
      o.beyanKuru = kur
      o.beyanKuruMetni = kur.metin()
    }
    if (liste) o.listeIskontosu = { oran: liste.oran.metin(), listeUid: liste.listeUid, satirUid: liste.satirUid }
    else if (k.listeIskontosuReddedildi) o.listeIskontosu = null
    return o
  })
  const posIptalleri = s.posIptalleri.map((v) => {
    const o: Record<string, unknown> = { ad: v.ad, tur: v.tur, miktar: v.miktar, tutar: v.tutar, an: v.an }
    if (v.clientUid) o.clientUid = v.clientUid
    return o
  })
  const cart: Record<string, unknown> = {
    id: 1,
    baslik: s.baslik,
    isIade: s.iade,
    items,
    posIptalleri,
    indirimTip: s.indirimTip,
    indirimDeger: s.indirimDeger,
    kuponKod: s.kuponKod,
  }
  if (askiUid) cart.askiUid = askiUid
  if (s.promosyon) cart.promosyon = { uid: s.promosyon.uid, ad: s.promosyon.ad, indirim: s.promosyon.indirim }
  if (s.fiyatListesiUid) {
    cart.fiyatListesiUid = s.fiyatListesiUid
    cart.fiyatListesiAdi = s.fiyatListesiAdi ?? ''
  }
  if (s.fiyatRevizyonu > 0) cart.fiyatRevizyonu = s.fiyatRevizyonu
  if (s.kurImzasi) cart.kurImzasi = s.kurImzasi
  return cart
}

const indirimTipi = (n: number): IndirimTip => ((Object.values(IndirimTip) as number[]).includes(n) ? (n as IndirimTip) : IndirimTip.Yok)
const indirimKaynagi = (n: number): IndirimKaynak => ((Object.values(IndirimKaynak) as number[]).includes(n) ? (n as IndirimKaynak) : IndirimKaynak.Manuel)

/**
 * Satırın liste iskontosu. Kayıttaki "fiyat listesi" kaynağı güvenilmez
 * (elle beyandır); öneri `listeIskontosu` nesnesinden yeniden kurulur.
 * Geçersiz öneri reddedilmiş sayılır; elle indirimle birlikteyse ikisi tek
 * tutar indirimine çevrilir.
 */
function listeIskontosunuOku(i: Record<string, unknown>, s0: SepetSatiri): SepetSatiri {
  let s = s0.indirimKaynak === IndirimKaynak.FiyatListesi ? { ...s0, indirimKaynak: IndirimKaynak.Manuel } : s0
  if (!('listeIskontosu' in i)) return s
  const l = i.listeIskontosu
  if (!nesneMi(l)) return { ...s, listeIskontosuReddedildi: true }
  const uid = alanMetin(l, 'listeUid') ?? ''
  const oran = alanSayiYaDaMetin(l, 'oran')
  if (!oran.pozitifMi() || oran.buyukEsit(YUZ) || s.urunUid.length === 0) return { ...s, listeIskontosuReddedildi: true }
  const elle = s.indirimTip !== IndirimTip.Yok && s.indirimKaynak === IndirimKaynak.Manuel
  if (!elle) {
    const temiz: SepetSatiri = { ...s, kampanyaUid: undefined, indirimTip: IndirimTip.Yuzde, indirimDeger: oran }
    return uid.length === 0
      ? { ...temiz, indirimKaynak: IndirimKaynak.Manuel, listeIskontosuReddedildi: true }
      : { ...temiz, indirimKaynak: IndirimKaynak.FiyatListesi, listeIskontoListeUid: uid, listeIskontoSatirUid: alanMetin(l, 'satirUid') ?? '' }
  }
  const brut = yuvarla(satirBrut(s))
  const liste = carpBol(brut, oran, YUZ)
  const toplam = liste.topla(posIndirim(brut.cikar(liste), s.indirimTip, s.indirimDeger))
  s = { ...s, indirimTip: IndirimTip.Tutar, indirimDeger: toplam.enKucuk(brut), listeIskontosuReddedildi: true }
  return s
}

const pozitifVeya = (p: Para): Para | undefined => (p.pozitifMi() ? p : undefined)

function satirOku(i: Record<string, unknown>): SepetSatiri {
  const dep = i.kdvDepartmani
  const beyanDovizi = alanMetin(i, 'beyanDovizi')
  const kurMetni = alanSayiYaDaMetin(i, 'beyanKuruMetni')
  const paraKodu = alanTam(i, 'beyanParaKodu')
  return listeIskontosunuOku(
    i,
    satirKur({
      dagitimSirasi: alanTam(i, 'allocationSequence'),
      kaynakSatirUid: alanMetin(i, 'sourceInvoiceLineUid') ?? undefined,
      kaynakCariUid: alanMetin(i, 'sourcePartnerUid') ?? '',
      kimlik: alanMetin(i, 'id') || crypto.randomUUID().replaceAll('-', ''),
      urunUid: alanMetin(i, 'uid') || alanMetin(i, 'kod') || '',
      barkod: alanMetin(i, 'barkod') ?? '',
      ad: alanMetin(i, 'ad') ?? '',
      fiyat: alanSayi(i, 'fiyat'),
      miktar: alanSayi(i, 'miktar'),
      kdvOrani: alanTam(i, 'kdvOrani'),
      kdvIstisnaKodu: alanMetin(i, 'kdvIstisnaKodu') ?? '',
      kdvDepartmani: !('kdvDepartmani' in i) ? undefined : typeof dep === 'string' && dep.length > 0 ? dep : '',
      birim: alanMetin(i, 'birim') || 'Adet',
      indirimTip: indirimTipi(alanTam(i, 'indirimTip')),
      indirimDeger: alanSayi(i, 'indirimDeger'),
      indirimKaynak: indirimKaynagi(alanTam(i, 'indirimKaynak')),
      kampanyaUid: alanMetin(i, 'kampanyaUid') ?? undefined,
      lotNo: alanMetin(i, 'lotNo') ?? undefined,
      skt: alanMetin(i, 'skt') ?? undefined,
      personelUid: alanMetin(i, 'personelUid') ?? undefined,
      personelAd: alanMetin(i, 'personelAd') ?? undefined,
      fiyatKaynagi: alanMetin(i, 'fiyatKaynagi') ?? undefined,
      dovizKodu: beyanDovizi && !tlMi(beyanDovizi) ? beyanDovizi.toUpperCase() : undefined,
      dovizParaKodu: paraKodu > 0 ? paraKodu : undefined,
      dovizFiyati: pozitifVeya(alanSayiYaDaMetin(i, 'beyanFiyati')),
      kur: pozitifVeya(kurMetni.pozitifMi() ? kurMetni : alanSayi(i, 'beyanKuru')),
      seriNolar: Array.isArray(i.seriNolar) ? i.seriNolar.filter((x): x is string => typeof x === 'string') : [],
    }),
  )
}

const EN_ESKI_AN = '0001-01-01T00:00:00.000Z'

function iptalOku(v: Record<string, unknown>): PosIptali {
  const an = alanMetin(v, 'an')
  return {
    ad: alanMetin(v, 'ad') ?? '',
    tur: alanMetin(v, 'tur') === 'silindi' ? PosIptalTuru.Silindi : PosIptalTuru.Azaltildi,
    miktar: alanSayi(v, 'miktar'),
    tutar: alanSayi(v, 'tutar'),
    an: an && !Number.isNaN(new Date(an).getTime()) ? an : EN_ESKI_AN,
    clientUid: alanMetin(v, 'clientUid') ?? '',
  }
}

/** Askı JSON'undaki sepet (`jsonOku` çıktısı); nesne değilse null. */
export function webSepetOku(cart: unknown): Sepet | null {
  if (!nesneMi(cart)) return null
  const satirlar = Array.isArray(cart.items) ? cart.items.filter(nesneMi).map(satirOku) : []
  const posIptalleri = Array.isArray(cart.posIptalleri) ? cart.posIptalleri.filter(nesneMi).map(iptalOku) : []
  let promosyon: SepetPromosyonu | undefined
  const pr = cart.promosyon
  if (nesneMi(pr)) {
    const puid = alanMetin(pr, 'uid')
    if (puid) promosyon = { uid: puid, ad: alanMetin(pr, 'ad') ?? '', indirim: alanSayi(pr, 'indirim') }
  }
  return {
    satirlar,
    baslik: alanMetin(cart, 'baslik') ?? 'Sepet',
    iade: cart.isIade === true,
    posIptalleri,
    indirimTip: indirimTipi(alanTam(cart, 'indirimTip')),
    indirimDeger: alanSayi(cart, 'indirimDeger'),
    kuponKod: alanMetin(cart, 'kuponKod') ?? '',
    promosyon,
    fiyatListesiUid: alanMetin(cart, 'fiyatListesiUid') || undefined,
    fiyatListesiAdi: alanMetin(cart, 'fiyatListesiAdi') ?? undefined,
    fiyatRevizyonu: alanTam(cart, 'fiyatRevizyonu'),
    kurImzasi: alanMetin(cart, 'kurImzasi') || undefined,
  }
}
