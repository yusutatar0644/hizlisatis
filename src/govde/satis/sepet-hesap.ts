// Sepet hesabı ve kırılım — Hızlı Satış Programı'nın SepetHesap/Kirilim/
// ListeIskontosuKurali karşılığı. Kırılım her yerde modern hesaptan gelir
// (sunucunun hesap paketiyle aynı sonuç; G5 kasa istisnası, G61 §3).
import { Para } from '@/govde/ortak/para'
import { modernPosHesapla, posBeyaniniCoz, posIndirim } from './modern-pos-hesap'
import { IndirimKaynak, IndirimTip, YUZ, type ListeIskontosu, type Sepet, type SepetSatiri } from './tipler'

/** Tutarı 2 haneye sıfırdan uzağa yuvarlar (eksi sıfır üretmez). */
export function yuvarla(v: Para): Para {
  return v.yuvarla(2)
}

/** Birim fiyat gösterimi: 4 hane. */
export function yuvarla4(v: Para): Para {
  return v.yuvarla(4)
}

export function satirBrut(s: SepetSatiri): Para {
  return s.fiyat.carp(s.miktar)
}

/** Satırın kendi indirimi (yüzde ≤ 100, tutar ≤ brüt üst sınırla — G61 kasa istisnası). */
export function satirIndirim(s: SepetSatiri): Para {
  return posIndirim(yuvarla(satirBrut(s)), s.indirimTip, s.indirimDeger)
}

export function satirTutar(s: SepetSatiri): Para {
  return yuvarla(satirBrut(s)).cikar(satirIndirim(s))
}

export function araToplam(c: Pick<Sepet, 'satirlar'>): Para {
  return Para.topla(c.satirlar.map(satirTutar))
}

/** Fiş (başlık) indirimi; ara toplamı aşamaz. */
export function fisIndirim(c: Pick<Sepet, 'satirlar' | 'indirimTip' | 'indirimDeger'>): Para {
  return posIndirim(araToplam(c), c.indirimTip, c.indirimDeger)
}

export function toplam(c: Pick<Sepet, 'satirlar' | 'indirimTip' | 'indirimDeger'>): Para {
  return araToplam(c).cikar(fisIndirim(c))
}

export function brutToplam(c: Pick<Sepet, 'satirlar'>): Para {
  return Para.topla(c.satirlar.map((s) => yuvarla(satirBrut(s))))
}

export function toplamIndirim(c: Pick<Sepet, 'satirlar' | 'indirimTip' | 'indirimDeger'>): Para {
  return brutToplam(c).cikar(toplam(c))
}

export function adetSayisi(c: Pick<Sepet, 'satirlar'>): Para {
  return Para.topla(c.satirlar.map((s) => s.miktar))
}

/**
 * Fiyat çözücünün kapsamı dışındaki satır: ürünsüz (muhtelif) ya da kaynak
 * belgeye bağlı (iade) satır. Bu satırların fiyatı yeniden çözülmez (G16).
 */
export function kapsamDisi(s: SepetSatiri): boolean {
  return s.urunUid.length === 0 || !!s.kaynakSatirUid
}

/**
 * Eklenen satırın birleşeceği satırın sırası; yoksa -1. Aynı fiyat, aynı lot,
 * iki tarafta da seri yok, elle indirimli değil, aynı kaynak satır; ürünlüyse
 * aynı ürün; ürünsüzse aynı ad, aynı döviz beyanı ve (vergiDenetle) aynı KDV,
 * departman ve birim.
 */
export function birlestirmeIndeksi(satirlar: readonly SepetSatiri[], eklenen: SepetSatiri, vergiDenetle = true): number {
  const lot = eklenen.lotNo ?? ''
  const kaynak = eklenen.kaynakSatirUid ?? ''
  for (let i = 0; i < satirlar.length; i++) {
    const s = satirlar[i]
    if (!s.fiyat.esit(eklenen.fiyat)) continue
    if ((s.lotNo ?? '') !== lot) continue
    if (s.seriNolar.length > 0 || eklenen.seriNolar.length > 0) continue
    if (s.indirimTip !== IndirimTip.Yok && s.indirimKaynak === IndirimKaynak.Manuel) continue
    if ((s.kaynakSatirUid ?? '') !== kaynak) continue
    if (eklenen.urunUid.length > 0) {
      if (s.urunUid === eklenen.urunUid) return i
      continue
    }
    if (s.urunUid.length !== 0 || s.ad !== eklenen.ad) continue
    if ((s.dovizKodu ?? '').toUpperCase() !== (eklenen.dovizKodu ?? '').toUpperCase()) continue
    if (!ayniPara(s.dovizFiyati, eklenen.dovizFiyati)) continue
    if (vergiDenetle && (s.kdvOrani !== eklenen.kdvOrani || s.kdvDepartmani !== eklenen.kdvDepartmani || s.birim !== eklenen.birim)) continue
    return i
  }
  return -1
}

function ayniPara(a: Para | undefined, b: Para | undefined): boolean {
  if (a === undefined || b === undefined) return a === b
  return a.esit(b)
}

/**
 * Liste iskontosu kuralı (G10): öneri liste kaynaklı yüzde kayıt olarak yazılır.
 * Kapsam dışı ya da reddedilmiş satır, elle indirimli satır değişmez; liste
 * kaynaklı satırda öneri kalkarsa kayıt da kalkar.
 */
export function listeIskontosuUygula(s: SepetSatiri, oneri: ListeIskontosu | null): SepetSatiri {
  if (kapsamDisi(s) || s.listeIskontosuReddedildi) return s
  if (s.indirimKaynak === IndirimKaynak.FiyatListesi) {
    return oneri === null
      ? {
          ...s,
          indirimTip: IndirimTip.Yok,
          indirimDeger: Para.SIFIR,
          indirimKaynak: IndirimKaynak.Manuel,
          listeIskontoListeUid: undefined,
          listeIskontoSatirUid: undefined,
        }
      : { ...s, indirimTip: IndirimTip.Yuzde, indirimDeger: oneri.oran, listeIskontoListeUid: oneri.listeUid, listeIskontoSatirUid: oneri.satirUid }
  }
  if (oneri === null) return s
  if (s.indirimTip !== IndirimTip.Yok && s.indirimKaynak === IndirimKaynak.Manuel) return s
  return {
    ...s,
    indirimTip: IndirimTip.Yuzde,
    indirimDeger: oneri.oran,
    indirimKaynak: IndirimKaynak.FiyatListesi,
    kampanyaUid: undefined,
    listeIskontoListeUid: oneri.listeUid,
    listeIskontoSatirUid: oneri.satirUid,
  }
}

/** Sıradaki dağıtım sırası (en büyük + 1). */
export function sonrakiSira(satirlar: readonly SepetSatiri[]): number {
  return satirlar.reduce((m, s) => Math.max(m, s.dagitimSirasi), 0) + 1
}

/** Sırası 0 olan satırlara sıradan numara verir; negatif sıra hatadır. */
/** Telde `allocation_sequence` int32'dir. */
const INT32_UST = 2147483647

export function siralariTamamla(satirlar: readonly SepetSatiri[]): SepetSatiri[] {
  if (satirlar.some((s) => s.dagitimSirasi < 0)) throw new Error('Dağıtım sırası negatif olamaz.')
  let son = satirlar.reduce((m, s) => Math.max(m, s.dagitimSirasi), 0)
  const sonraki = (): number => {
    if (son >= INT32_UST) throw new RangeError('Dağıtım sırası taştı.')
    return ++son
  }
  return satirlar.map((s) => (s.dagitimSirasi > 0 ? s : { ...s, dagitimSirasi: sonraki() }))
}

export interface SatirKirilim {
  readonly satir: SepetSatiri
  /** KDV dahil brüt. */
  readonly brut: Para
  /** Satır + fiş payı indirimi (KDV dahil). */
  readonly indirim: Para
  /** KDV hariç iskonto. */
  readonly iskontoHaric: Para
  readonly matrah: Para
  readonly kdv: Para
  readonly kdvDahil: Para
  readonly netBirimFiyat: Para
}

export interface FisKirilim {
  readonly satirlar: readonly SatirKirilim[]
  readonly brutMatrah: Para
  readonly brutToplam: Para
  readonly toplamIndirim: Para
  readonly iskontoHaric: Para
  readonly toplamMatrah: Para
  readonly toplamKdv: Para
  readonly toplamKdvDahil: Para
}

/** Fişin kırılımı: satır ve fiş toplamı, KDV kırılımı, fiş indiriminin satırlara dağıtımı. */
export function kirilimCoz(c: Pick<Sepet, 'satirlar' | 'indirimTip' | 'indirimDeger'>): FisKirilim {
  const hesap = modernPosHesapla(posBeyaniniCoz({ satirlar: [...c.satirlar], indirimTip: c.indirimTip, indirimDeger: c.indirimDeger }))
  const satirlar = hesap.satirlar.map((r, i): SatirKirilim => {
    const s = c.satirlar[i]
    return {
      satir: s,
      brut: r.brutDahil,
      indirim: r.brutDahil.cikar(r.dahil),
      iskontoHaric: r.iskonto,
      matrah: r.matrah,
      kdv: r.kdv,
      kdvDahil: r.dahil,
      netBirimFiyat: s.fiyat.carpBolYuvarla(YUZ, YUZ.topla(Para.sayidan(s.kdvOrani)), 4),
    }
  })
  return {
    satirlar,
    brutMatrah: hesap.brutMatrah,
    brutToplam: Para.topla(hesap.satirlar.map((r) => r.brutDahil)),
    toplamIndirim: Para.topla(hesap.satirlar.map((r) => r.brutDahil.cikar(r.dahil))),
    iskontoHaric: hesap.iskonto,
    toplamMatrah: hesap.matrah,
    toplamKdv: hesap.kdv,
    toplamKdvDahil: hesap.dahil,
  }
}

/** KDV dahil fiyattan KDV hariç tutar (`brüt ÷ (1 + oran/100)`), 2 hane. */
export function kdvHaric(brut: Para, oran: number): Para {
  return brut.carpBolYuvarla(YUZ, YUZ.topla(Para.sayidan(oran)), 2)
}
