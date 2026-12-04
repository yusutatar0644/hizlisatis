import { Para } from '@/govde/ortak/para'
import { IndirimTip } from './tipler'

/**
 * MODERN POS HESABI — kasa istisnası (G5): TL, KDV dahil yerel hesap.
 * Beyanları değiştirmez. Ek vergi, tevkifat ve kaynak bölme ayrı
 * sözleşmelerdir; bu tip bunları temsil etmez.
 *
 * Kaynak Hızlı Satış Programı'nın `Uygulama/Satis/ModernPosHesabi.cs`'idir
 * (adım adım aynı). Sunucunun hesap çekirdeğiyle ortak örnek kümesinde
 * (test/altin/modern-pos-hesap.json) doğrulanır. Bütün aritmetik `Para` ve
 * kesin rasyonel (bigint) üzerindedir; `number` yalnız oran/miktar taşır.
 */

export interface ModernSatirGirdisi {
  /** KDV dahil birim fiyat. */
  fiyat: Para
  miktar: Para
  /** KDV oranı (0–99 tam sayı, G60). */
  kdvOrani: number
  indirimTip: IndirimTip
  /** Yüzde için oran, Tutar için para. */
  indirimDeger: Para
  /** Satır kimliği — artık dağıtımında eşitlik bozucu. */
  kimlik: string
  /** Artık dağıtım sırası (1'den); 0/yok = satır sırası. */
  dagitimSirasi?: number
}

export interface ModernSepetGirdisi {
  satirlar: ModernSatirGirdisi[]
  indirimTip: IndirimTip
  indirimDeger: Para
}

export interface ModernSatir {
  brutDahil: Para
  brutMatrah: Para
  fisPayi: Para
  /** KDV hariç iskonto (satır + fiş payı). */
  iskonto: Para
  matrah: Para
  kdv: Para
  dahil: Para
}

export interface ModernSonuc {
  satirlar: ModernSatir[]
  brutMatrah: Para
  iskonto: Para
  matrah: Para
  kdv: Para
  dahil: Para
}

const YUZ = Para.oku('100')
const BIR = Para.oku('1')

/** Para → kesir (pay, payda = 10^us). */
function kesir(p: Para): [bigint, bigint] {
  const o = p.ondalik()
  return [o.m, 10n ** BigInt(o.us)]
}

const mutlakB = (x: bigint): bigint => (x < 0n ? -x : x)
const isaretB = (x: bigint): bigint => (x > 0n ? 1n : x < 0n ? -1n : 0n)

/** `a × b ÷ c`, `hane` haneye; varsayılan yarımda sıfırdan uzağa, `yukari` ile tavana. */
export function carpBol(a: Para, b: Para, c: Para, hane = 2, yukari = false): Para {
  const [an, ad] = kesir(a)
  const [bn, bd] = kesir(b)
  const [cn, cd] = kesir(c)
  if (cn <= 0n) throw new Error('Bölme paydası pozitif olmalı.')
  if (hane < 0 || hane > 8) throw new Error('Hane 0–8 arasında olmalı.')
  const olcek = 10n ** BigInt(hane)
  const num = an * bn * cd * olcek
  const den = ad * bd * cn
  let q = num / den
  const kalan = num % den
  if (yukari ? kalan > 0n : mutlakB(kalan) * 2n >= den) q += isaretB(num)
  return Para.oku(bigintMetni(q, hane))
}

function bigintMetni(q: bigint, hane: number): string {
  const eksi = q < 0n
  const s = mutlakB(q).toString().padStart(hane + 1, '0')
  const metin = hane === 0 ? s : `${s.slice(0, s.length - hane)}.${s.slice(s.length - hane)}`
  return (eksi ? '-' : '') + metin
}

/** Para küçük birimine (2 hane) yuvarlanmış mı. */
function kurusMu(p: Para): boolean {
  return p.yuvarla(2).esit(p)
}

/** İndirim tutarı; beyan bakiye, oran ya da küçük birim sınırını aşarsa hata. */
export function indirim(bakiye: Para, tip: IndirimTip, deger: Para): Para {
  if (deger.negatifMi()) throw new Error('İndirim negatif olamaz.')
  switch (tip) {
    case IndirimTip.Yok:
      return Para.SIFIR
    case IndirimTip.Bedava:
      return bakiye
    case IndirimTip.Yuzde:
      if (deger.kucukEsit(YUZ)) return carpBol(bakiye, deger, YUZ)
      break
    case IndirimTip.Tutar:
      if (deger.kucukEsit(bakiye) && kurusMu(deger)) return deger
      break
  }
  throw new Error('İndirim beyanı bakiye, oran veya para küçük birimi sınırını aşıyor.')
}

/** G61 kasa üst sınır istisnası: beyan üst sınıra çekilir; negatif değer saklanmaz. */
export function posIndirim(bakiye: Para, tip: IndirimTip, deger: Para): Para {
  const sinirli = tip === IndirimTip.Yuzde ? deger.enKucuk(YUZ) : tip === IndirimTip.Tutar ? deger.enKucuk(bakiye) : deger
  return indirim(bakiye, tip, sinirli)
}

/** Beyanları üst sınırlarına çeker (yüzde ≤ 100, tutar ≤ bakiye). */
export function posBeyaniniCoz(s: ModernSepetGirdisi): ModernSepetGirdisi {
  const satirlar = s.satirlar.map((l) => {
    const brut = carpBol(l.fiyat, l.miktar, BIR)
    const deger = l.indirimTip === IndirimTip.Yuzde ? l.indirimDeger.enKucuk(YUZ) : l.indirimTip === IndirimTip.Tutar ? l.indirimDeger.enKucuk(brut) : l.indirimDeger
    return { ...l, indirimDeger: deger }
  })
  const ara = Para.topla(
    satirlar.map((l) => {
      const brut = carpBol(l.fiyat, l.miktar, BIR)
      return brut.cikar(indirim(brut, l.indirimTip, l.indirimDeger))
    }),
  )
  const deger = s.indirimTip === IndirimTip.Yuzde ? s.indirimDeger.enKucuk(YUZ) : s.indirimTip === IndirimTip.Tutar ? s.indirimDeger.enKucuk(ara) : s.indirimDeger
  return { ...s, satirlar, indirimDeger: deger }
}

/**
 * KDV dahil tutarın matrahı: en yakın matrah, ardından en küçük KDV farkı,
 * ardından küçük matrah seçilir. Bölme ve uzaklık karşılaştırması kesin rasyoneldir.
 */
export function dahilMatrah(brut: Para, oran: number): Para {
  if (oran === 0) return brut
  const oranP = Para.sayidan(oran)
  const [bn, bd] = kesir(brut)
  const [on, od] = kesir(oranP)
  const num = bn * 10000n * od
  const den = bd * (100n * od + on)
  const taban = num / den
  const tavan = taban + (num % den === 0n ? 0n : 1n)
  const genislik = BigInt(Math.ceil(3 + oran / 100))
  const KURUS = Para.oku('0.01')
  let enIyi: Para | null = null
  let uzaklik = 0n
  let fark = Para.SIFIR
  const bas = taban - genislik > 0n ? taban - genislik : 0n
  for (let c = bas; c <= tavan + genislik; c++) {
    const matrah = Para.oku(bigintMetni(c, 2))
    const kdv = brut.cikar(matrah)
    if (kdv.negatifMi()) continue
    const adayFark = kdv.cikar(carpBol(matrah, oranP, YUZ)).mutlak()
    if (adayFark.buyuk(KURUS)) continue
    const adayUzaklik = mutlakB(c * den - num)
    if (enIyi === null || adayUzaklik < uzaklik || (adayUzaklik === uzaklik && adayFark.kucuk(fark))) {
      enIyi = matrah
      uzaklik = adayUzaklik
      fark = adayFark
    }
  }
  if (enIyi === null) throw new Error('KDV dahil tutar para küçük biriminde çözülemiyor.')
  return enIyi
}

const GUID = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i

/** Eşitlikte kimlik sırası: GUID küçük harfli kanonik biçimiyle, diğerleri olduğu gibi (sıralı karşılaştırma). */
function kimlikAnahtari(k: string): string {
  const t = k.trim().replace(/^\{(.*)\}$/, '$1')
  if (!GUID.test(t)) return k
  const h = t.replace(/-/g, '').toLowerCase()
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** Fiş indirimini bakiyelere oranlar; artık büyük bakiyeden başlayarak kapasiteyle yazılır. */
function dagit(tutar: Para, agirlik: Para[], satirlar: ModernSatirGirdisi[]): Para[] {
  const pay = agirlik.map(() => Para.SIFIR)
  if (tutar.sifirMi()) return pay
  const toplam = Para.topla(agirlik)
  if (!toplam.pozitifMi()) throw new Error('Pozitif indirim için pozitif bakiye gerekli.')
  for (let i = 0; i < pay.length; i++) pay[i] = agirlik[i].enKucuk(carpBol(agirlik[i], tutar, toplam))
  let artik = tutar.cikar(Para.topla(pay))
  const sira = (i: number) => {
    const d = satirlar[i].dagitimSirasi ?? 0
    return d > 0 ? d : i + 1
  }
  const sirali = agirlik
    .map((_, i) => i)
    .filter((i) => agirlik[i].pozitifMi())
    .sort((a, b) => {
      const k = agirlik[b].karsilastir(agirlik[a])
      if (k !== 0) return k
      if (sira(a) !== sira(b)) return sira(a) - sira(b)
      const ka = kimlikAnahtari(satirlar[a].kimlik)
      const kb = kimlikAnahtari(satirlar[b].kimlik)
      return ka < kb ? -1 : ka > kb ? 1 : 0
    })
  for (const i of sirali) {
    if (artik.sifirMi()) break
    const duzeltme = artik.pozitifMi() ? artik.enKucuk(agirlik[i].cikar(pay[i])) : artik.eksi().enKucuk(pay[i]).eksi()
    pay[i] = pay[i].topla(duzeltme)
    artik = artik.cikar(duzeltme)
  }
  if (!artik.sifirMi() || !Para.topla(pay).esit(tutar)) throw new Error('İndirim bütçesi dağıtılamadı.')
  return pay
}

export function modernPosHesapla(sepet: ModernSepetGirdisi): ModernSonuc {
  const n = sepet.satirlar.length
  const brut: Para[] = []
  const bakiye: Para[] = []
  const basMatrah: Para[] = []
  for (let i = 0; i < n; i++) {
    const s = sepet.satirlar[i]
    if (!s.miktar.pozitifMi() || s.fiyat.negatifMi() || s.kdvOrani < 0 || (s.dagitimSirasi ?? 0) < 0) {
      throw new Error('Miktar pozitif; fiyat ve KDV oranı negatif olmayan değerler olmalı.')
    }
    brut.push(carpBol(s.fiyat, s.miktar, BIR))
    basMatrah.push(dahilMatrah(brut[i], s.kdvOrani))
    bakiye.push(brut[i].cikar(indirim(brut[i], s.indirimTip, s.indirimDeger)))
    // Her ara bakiye de çözülür; sonraki fiş indirimi geçersiz aşamayı gizleyemez.
    if (dahilMatrah(bakiye[i], s.kdvOrani).buyuk(basMatrah[i])) throw new Error('İskontonun hariç karşılığı yön değiştirdi.')
  }
  const fis = indirim(Para.topla(bakiye), sepet.indirimTip, sepet.indirimDeger)
  const paylar = dagit(fis, bakiye, sepet.satirlar)
  const satirlar: ModernSatir[] = []
  for (let i = 0; i < n; i++) {
    const oran = sepet.satirlar[i].kdvOrani
    const dahil = bakiye[i].cikar(paylar[i])
    const matrah = dahilMatrah(dahil, oran)
    if (matrah.buyuk(dahilMatrah(bakiye[i], oran))) throw new Error('Fiş indiriminin hariç karşılığı yön değiştirdi.')
    satirlar.push({
      brutDahil: brut[i],
      brutMatrah: basMatrah[i],
      fisPayi: paylar[i],
      iskonto: basMatrah[i].cikar(matrah),
      matrah,
      kdv: dahil.cikar(matrah),
      dahil,
    })
  }
  const topla = (f: (s: ModernSatir) => Para) => Para.topla(satirlar.map(f))
  return {
    satirlar,
    brutMatrah: topla((s) => s.brutMatrah),
    iskonto: topla((s) => s.iskonto),
    matrah: topla((s) => s.matrah),
    kdv: topla((s) => s.kdv),
    dahil: topla((s) => s.dahil),
  }
}
