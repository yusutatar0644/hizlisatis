// ÜRÜN DETAYININ KURALLARI — Hızlı Satış `Uygulama/ArkaOfis/UrunDetay.cs` (`UrunBirimi`,
// `UrunBirimKurallari`, `FiyatKatmani`, `UrunHareketi`). Birim satırının kendi barkodu vardır; aynı
// birimin ikinci barkodu aynı ad ve çarpanla ikinci satırdır. Yardımcı barkod taban birimdedir (×1).
// Saf işlevlerdir (Y3); çarpan ve miktar `Para` taşır (G5).
import { t } from '@/metin'
import { Para } from '@/govde/ortak/para'
import { UrunGirdiHatasi } from './kart'

export interface UrunBirimi {
  uid: string
  birim: string
  carpan: Para
  barkod: string
}

export interface YardimciBarkod {
  uid: string
  barkod: string
}

export interface UrunBirimGrubu {
  birim: string
  carpan: Para
  satirlar: UrunBirimi[]
  barkodSayisi: number
}

export interface BarkodSatiri {
  uid: string
  barkod: string
  /** '' = taban birim (yardımcı barkod). */
  birim: string
  carpim: Para
}

/** Birim satırı isteği (`BirimServisi/Guncelle`; uid '' = yeni satır). */
export interface BirimIstegi {
  productUid: string
  uid: string
  unit: string
  multiply: string
  barcode: string
}

const anahtar = (s: string) => s.trim().toLocaleLowerCase('tr-TR')

/** Birim satırlarını ada göre gruplar (Türkçe harf duyarsız), ilk görülme sırasıyla. */
export function gruplar(birimler: readonly UrunBirimi[]): UrunBirimGrubu[] {
  const sonuc: UrunBirimGrubu[] = []
  const harita = new Map<string, UrunBirimGrubu>()
  for (const b of birimler) {
    const k = anahtar(b.birim)
    if (!k) continue
    const g = harita.get(k)
    if (g) {
      g.satirlar.push(b)
      if (b.barkod) g.barkodSayisi++
    } else {
      const y: UrunBirimGrubu = { birim: b.birim.trim(), carpan: b.carpan, satirlar: [b], barkodSayisi: b.barkod ? 1 : 0 }
      harita.set(k, y)
      sonuc.push(y)
    }
  }
  return sonuc
}

/** Barkodlar sekmesinin satırları: önce yardımcı barkodlar (taban, ×1), sonra birim barkodları. */
export function barkodSatirlari(yardimcilar: readonly YardimciBarkod[], birimler: readonly UrunBirimi[]): BarkodSatiri[] {
  return [
    ...yardimcilar.map(b => ({ uid: b.uid, barkod: b.barkod, birim: '', carpim: Para.sayidan(1) })),
    ...birimler.filter(b => b.barkod.length > 0).map(b => ({ uid: b.uid, barkod: b.barkod, birim: b.birim, carpim: b.carpan })),
  ]
}

/** Firmanın öteki birimleri: taban ve ürünün ek birimleri dışındakiler ("yeni birim" seçenekleri). */
export function digerBirimler(firmaBirimleri: readonly string[], tabanBirim: string, gruplar_: readonly UrunBirimGrubu[]): string[] {
  const dolu = new Set([...gruplar_.map(g => anahtar(g.birim)), anahtar(tabanBirim)])
  const sonuc: string[] = []
  for (const b of firmaBirimleri) {
    const k = anahtar(b)
    if (!k || dolu.has(k)) continue
    dolu.add(k)
    sonuc.push(b)
  }
  return sonuc
}

export function grupBul(gruplar_: readonly UrunBirimGrubu[], birim: string | null): UrunBirimGrubu | null {
  if (birim === null) return null
  return gruplar_.find(g => anahtar(g.birim) === anahtar(birim)) ?? null
}

/** Çarpan metni: virgül ya da nokta ondalık; ikisi birlikteyse nokta binliktir. Okunamazsa null. */
export function carpanCoz(metin: string): Para | null {
  let m = metin.trim().replace(/ /g, '')
  if (m.includes(',') && m.includes('.')) m = m.replace(/\./g, '')
  m = m.replace(',', '.')
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(m)) return null
  return Para.oku(m)
}

/**
 * Yeni ek birim isteği (C# `UrunBirimi.Girdi`): ad boş olamaz, taban birimle ve üründe tanımlı birimle
 * aynı olamaz; çarpan sıfırdan büyük sayıdır.
 */
export function birimIstegi(urunUid: string, birim: string, carpan: string, barkod: string, tabanBirim = '', mevcutBirimler: readonly string[] = []): BirimIstegi {
  const ad = birim.trim()
  // EKSİK-METİN: UrunBirimi.AdBos ("Birim adı boş olamaz.")
  if (!ad) throw new UrunGirdiHatasi(t('UrunDetayPaneli.BirimAdi'))
  // EKSİK-METİN: UrunBirimi.TabanlaAyni ("Ek birim taban birimle ({0}) aynı olamaz.")
  if (tabanBirim.trim() && anahtar(ad) === anahtar(tabanBirim)) throw new UrunGirdiHatasi(t('UrunDetayPaneli.TabanSecenegi', tabanBirim.trim()))
  // EKSİK-METİN: UrunBirimi.Tanimli ("\"{0}\" birimi bu üründe zaten tanımlı.")
  if (mevcutBirimler.some(m => anahtar(m) === anahtar(ad))) throw new UrunGirdiHatasi(`${t('UrunDetayPaneli.BirimAdi')}: ${ad}`)
  const c = carpanCoz(carpan)
  if (c === null || !c.pozitifMi()) {
    const bos = carpan.trim().length === 0
    throw new UrunGirdiHatasi(
      bos
        ? // EKSİK-METİN: UrunBirimi.CarpanGirin ("{0} için çarpan girin (1 {0} kaç {1}?).")
          t('UrunDetayPaneli.CarpimIpucuYeni', ad, tabanBirim.trim() || t('UrunDetay.Carpan'))
        : // EKSİK-METİN: UrunBirimi.CarpanGecersiz ("Çarpan sıfırdan büyük bir sayı olmalı: '{0}'.")
          t('EBelge.SayiGecersiz', t('UrunDetay.Carpan')),
    )
  }
  return { productUid: urunUid, uid: '', unit: ad, multiply: c.metin(), barcode: barkod.trim() }
}

/**
 * Barkod ekleme isteği: taban birimde (null) yardımcı barkod ucuna gider (null döner); ürünün birim
 * grubunda boş barkodlu satır doldurulur ya da aynı ad/çarpanla yeni satır açılır; başka birimde ek
 * birim barkoduyla birlikte açılır.
 */
export function barkodIstegi(urunUid: string, barkod: string, birim: string | null, gruplar_: readonly UrunBirimGrubu[], yeniCarpan: string, tabanBirim: string): BirimIstegi | null {
  // EKSİK-METİN: UrunBirimi.BarkodBos ("Barkod boş olamaz.")
  if (!barkod.trim()) throw new UrunGirdiHatasi(t('Urun.Barkod'))
  if (birim === null) return null
  const g = grupBul(gruplar_, birim)
  if (g) {
    const bos = g.satirlar.find(s => s.barkod.length === 0)
    return { productUid: urunUid, uid: bos?.uid ?? '', unit: g.birim, multiply: g.carpan.metin(), barcode: barkod.trim() }
  }
  return birimIstegi(urunUid, birim, yeniCarpan, barkod, tabanBirim)
}

/**
 * Barkod silme: birimin TEK satırıysa barkodu boşaltılır (birim kartta kalır — istek döner); yardımcı
 * barkod ya da birimin öteki satırlarından biriyse satır silinir (null).
 */
export function barkodSilIstegi(urunUid: string, satir: BarkodSatiri, gruplar_: readonly UrunBirimGrubu[]): BirimIstegi | null {
  if (!satir.birim) return null
  const g = gruplar_.find(x => x.satirlar.some(s => s.uid === satir.uid))
  return g && g.satirlar.length === 1 ? { productUid: urunUid, uid: satir.uid, unit: g.birim, multiply: g.carpan.metin(), barcode: '' } : null
}

/** "0,###" biçimi (tr-TR). */
export function miktarMetni(p: Para, hane = 3): string {
  return p.yuvarla(hane).sayi().toLocaleString('tr-TR', { maximumFractionDigits: hane })
}

/** "×12" */
export function carpimMetni(c: Para): string {
  return '×' + miktarMetni(c)
}

// ── Fiyat katmanı ───────────────────────────────────────────────────────

export interface FiyatKatmani {
  kapsam: string
  liste: string
  minMiktar: Para | null
  alis: Para | null
  satis: Para
  para: string
  formul: string
  gecerlilik: string
}

/** Kur kodu → para adı (0/1 TL, 2 USD, 3 EUR; ötekisi numara). */
export function paraAdi(kod: number): string {
  return kod === 0 || kod === 1 ? 'TL' : kod === 2 ? 'USD' : kod === 3 ? 'EUR' : String(kod)
}

/** Geçerlilik metni: "başlangıç → bitiş", eksik uç "…"; ikisi de boşsa ''. */
export function gecerlilikMetni(baslangic: string, bitis: string): string {
  if (!baslangic && !bitis) return ''
  return `${baslangic || '…'} → ${bitis || '…'}`
}

// ── Stok hareketi ───────────────────────────────────────────────────────

export interface StokHareketi {
  uid: string
  tarih: string
  belgeNo: string
  tur: string
  cari: string
  stokYeri: string
  miktar: Para
  fiyat: Para
}

export interface UrunHareketi {
  satir: StokHareketi
  giris: Para | null
  cikis: Para | null
  bakiye: Para
}

/**
 * Bakiyeyi ESKİDEN YENİYE yürütür (sunucu en yeniyi önce verir) ve satırları eskiden yeniye döndürür:
 * bakiye o yönde birikir, satır sırası onu izler (web ile aynı).
 */
export function hareketYuru(enYeniOnce: readonly StokHareketi[]): UrunHareketi[] {
  const sonuc: UrunHareketi[] = []
  let bakiye = Para.SIFIR
  for (let i = enYeniOnce.length - 1; i >= 0; i--) {
    const s = enYeniOnce[i]!
    bakiye = bakiye.topla(s.miktar)
    sonuc.push({ satir: s, giris: s.miktar.pozitifMi() ? s.miktar : null, cikis: s.miktar.negatifMi() ? s.miktar.eksi() : null, bakiye })
  }
  return sonuc
}
