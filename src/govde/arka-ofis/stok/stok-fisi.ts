// STOK GİRİŞ-ÇIKIŞ FİŞİ — gövde (Hızlı Satış `Uygulama/ArkaOfis/StokFisi.cs` karşılığı). Elle stok
// düzeltmesi: devir girişi, mal kabulü, fire çıkışı. Giriş fişi stoğu artırır, çıkış fişi azaltır. Stok
// defteri, bakiye ve maliyet damgası SUNUCUDA üretilir (G4) — burada yalnız miktar beyan edilir. Mağaza ve
// kullanıcı damgası token'dan gelir (G8/G22); girdi onları taşımaz.
//
// Yalnız giriş/çıkış ucu (1090/1091) konuşulur; iz (lot/parti) seçici, sarf/transfer/üretim fişi yoktur. Stok
// yeri mağazanın kendisi ya da deposudur (G25). Fişte iskonto, vergi ve ödeme yoktur: fiş bir MİKTAR
// hareketidir; fiyat girişte MALİYETtir. Form değişmez nesnedir: her işlem yenisini döner.
import type { MessageInitShape } from '@bufbuild/protobuf'
import { Para } from '@/govde/ortak/para'
import type { StockVoucherInputSchema } from '@/tel/rpc/ticari/v1/stok/ortak_stok_pb'
import { gs1Ayristir, gtinVaryantlari } from '@/govde/ortak/gs1/ayristir'
import { seriDenetle, seriYontemiMi } from './cihaz-seri-no'

export const StokFisTuru = { Giris: 1090, Cikis: 1091 } as const

/** Okutma kutusunun arama alanı (AlanSecimliKutu sırası). */
export const StokFisAramaAlani = { Barkod: 0, UrunKodu: 1, UreticiKodu: 2 } as const
export type StokFisAramaAlani = (typeof StokFisAramaAlani)[keyof typeof StokFisAramaAlani]

/** Fişin ürün kataloğu kalemi (C# `StokFisiUrunu`). */
export interface StokFisiUrunu {
  uid: string
  kod: string
  ad: string
  barkod: string
  ureticiKodu: string
  birim: string
  alisFiyati: Para
  /** İzleme yöntemi (1 seri); bilinmiyorsa null. */
  takipYontemi: number | null
  aktif: boolean
}

export interface StokFisiSatiri {
  /** Formdaki satır kimliği (ızgara seçimi); sunucuya gitmez. */
  anahtar: string
  urunUid: string
  urunKod: string
  urunAd: string
  barkod: string
  birim: string
  miktar: Para
  /** Boş = fiyat yok (maliyet sunucuda). */
  fiyat: Para | null
  satirNotu: string
  takipYontemi: number | null
  seriler: readonly string[]
}

export interface StokFisiFormu {
  /** Düzeltilen fişin uid'i; null = yeni fiş. */
  duzeltilenUid: string | null
  duzeltilenNo: string
  giris: boolean
  /** `YYYY-MM-DD`. */
  tarih: string
  /** "" = mağazanın kendisi. */
  stokYeriUid: string
  not: string
  satirlar: readonly StokFisiSatiri[]
}

/** Sunucudan okunan tam fiş (tel eşleyicisinin görünüm modeli). */
export interface OkunanStokFisi {
  uid: string
  belgeNo: string
  islemTuru: number
  tarih: string
  not: string
  satirlar: ReadonlyArray<{
    urunUid: string
    urunKod: string
    urunAd: string
    stokYeriUid: string
    miktar: Para
    birim: string
    fiyat: Para | null
    satirNotu: string
  }>
}

let sayac = 0
const yeniAnahtar = () => `s${++sayac}`

export function yeniStokFisi(bugun: string): StokFisiFormu {
  return { duzeltilenUid: null, duzeltilenNo: '', giris: true, tarih: bugun, stokYeriUid: '', not: '', satirlar: [] }
}

/** `YYYY-MM-DD…` → `YYYY-MM-DD`; geçersizse null. */
export function tarihOku(ham: string | null | undefined): string | null {
  const t = (ham ?? '').trim().slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return null
  const [y, a, g] = t.split('-').map(Number)
  const d = new Date(Date.UTC(y, a - 1, g))
  return d.getUTCFullYear() === y && d.getUTCMonth() === a - 1 && d.getUTCDate() === g ? t : null
}

/** Okunan fişten düzeltme formu: ürün kimliği, barkod ve izleme yöntemi katalogdan gelir. */
export function stokFisiDuzelt(tam: OkunanStokFisi, katalog: readonly StokFisiUrunu[], bugun: string): StokFisiFormu {
  return {
    duzeltilenUid: tam.uid,
    duzeltilenNo: tam.belgeNo,
    giris: tam.islemTuru === StokFisTuru.Giris,
    tarih: tarihOku(tam.tarih) ?? bugun,
    not: tam.not,
    stokYeriUid: tam.satirlar.length > 0 ? tam.satirlar[0].stokYeriUid : '',
    satirlar: tam.satirlar.map(l => {
      const u = katalog.find(x => x.uid === l.urunUid)
      return {
        anahtar: yeniAnahtar(),
        urunUid: u?.uid ?? '',
        urunKod: l.urunKod,
        urunAd: l.urunAd,
        barkod: u?.barkod ?? '',
        birim: l.birim,
        miktar: l.miktar,
        fiyat: l.fiyat && !l.fiyat.sifirMi() ? l.fiyat : null,
        satirNotu: l.satirNotu,
        takipYontemi: u?.takipYontemi ?? null,
        seriler: [],
      }
    }),
  }
}

/** Ürünü ekler; aynı ürün varsa miktarı artar. Sıfır/eksi miktar 1 sayılır. */
export function urunEkle(f: StokFisiFormu, u: StokFisiUrunu, miktar: Para = Para.oku('1')): { form: StokFisiFormu; satir: StokFisiSatiri } {
  const m = miktar.pozitifMi() ? miktar : Para.oku('1')
  const mevcut = f.satirlar.find(s => s.urunUid === u.uid)
  if (mevcut) {
    const satir = { ...mevcut, miktar: mevcut.miktar.topla(m) }
    return { form: { ...f, satirlar: f.satirlar.map(s => (s === mevcut ? satir : s)) }, satir }
  }
  const satir: StokFisiSatiri = {
    anahtar: yeniAnahtar(),
    urunUid: u.uid,
    urunKod: u.kod,
    urunAd: u.ad,
    barkod: u.barkod,
    birim: u.birim,
    miktar: m,
    fiyat: u.alisFiyati.sifirMi() ? null : u.alisFiyati,
    satirNotu: '',
    takipYontemi: u.takipYontemi,
    seriler: [],
  }
  return { form: { ...f, satirlar: [...f.satirlar, satir] }, satir }
}

export function satirDegistir(f: StokFisiFormu, anahtar: string, degisim: Partial<Pick<StokFisiSatiri, 'miktar' | 'fiyat' | 'satirNotu' | 'seriler'>>): StokFisiFormu {
  return { ...f, satirlar: f.satirlar.map(s => (s.anahtar === anahtar ? { ...s, ...degisim } : s)) }
}

export function satirKaldir(f: StokFisiFormu, anahtar: string): StokFisiFormu {
  return { ...f, satirlar: f.satirlar.filter(s => s.anahtar !== anahtar) }
}

/** Katalogda seçili alanda büyük/küçük harf duyarsız (tr) tam eşleşen ilk ürün. */
export function urunBul(katalog: readonly StokFisiUrunu[], alan: StokFisAramaAlani, metin: string | null | undefined): StokFisiUrunu | null {
  const q = (metin ?? '').trim().toLocaleUpperCase('tr-TR')
  if (q.length === 0) return null
  const deger = (u: StokFisiUrunu) => (alan === StokFisAramaAlani.UrunKodu ? u.kod : alan === StokFisAramaAlani.UreticiKodu ? u.ureticiKodu : u.barkod)
  return katalog.find(u => deger(u).toLocaleUpperCase('tr-TR') === q) ?? null
}

/**
 * Barkod alanında sunucuda aranacak adaylar (C# `SayimOkutma.BarkodAdaylari`): GS1 karekodda GTIN ve baştaki
 * sıfırları atılmış hâlleri, düz barkodda yalnız kendisi.
 */
export function barkodAdaylari(ham: string | null | undefined): string[] {
  const q = (ham ?? '').trim()
  if (q.length === 0) return []
  const gtin = gs1Ayristir(q)?.gtin
  return gtin ? gtinVaryantlari(gtin) : [q]
}

/**
 * Ürün Ara penceresinin süzgeci: kelimeler ayrı ayrı aranır; her kelime kod, ad, barkod ya da üretici kodundan
 * birinde (tr büyük harf) geçmelidir. Boş metin kataloğun başını döner.
 */
export function urunAra(katalog: readonly StokFisiUrunu[], metin: string | null | undefined, enCok = 200): StokFisiUrunu[] {
  const kelimeler = (metin ?? '').trim().toLocaleUpperCase('tr-TR').split(/\s+/).filter(k => k.length > 0)
  const uyan =
    kelimeler.length === 0
      ? katalog
      : katalog.filter(u => {
          const alanlar = [u.kod, u.ad, u.barkod, u.ureticiKodu].map(d => d.toLocaleUpperCase('tr-TR'))
          return kelimeler.every(k => alanlar.some(d => d.includes(k)))
        })
  return uyan.slice(0, enCok)
}

/**
 * Izgaraya yazılan sayı (C# `Ondalik`): boş metin `bosOlur`sa null, değilse ret; okunamayan ya da eksi
 * değer ret (undefined) — sıfıra düşmez.
 */
export function hucreSayisi(metin: string, bosOlur: boolean, hane: number): Para | null | undefined {
  const ham = metin.trim()
  if (ham.length === 0) return bosOlur ? null : undefined
  let normal = ham.replace(/\s/g, '')
  // "1.234,56" → "1234.56"; yalnız virgül varsa ondalık ayırıcıdır; yalnız nokta varsa olduğu gibi.
  if (normal.includes(',')) normal = normal.replace(/\./g, '').replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(normal)) return undefined
  try {
    return Para.oku(normal).yuvarla(hane)
  } catch {
    return undefined
  }
}

/** Satır tutarı: fiyat × miktar, kuruşa oturmuş; fiyatsız satır 0. */
export function satirTutari(s: StokFisiSatiri): Para {
  return s.fiyat ? s.fiyat.carp(s.miktar).yuvarla(2) : Para.SIFIR
}

export function toplamMiktar(f: StokFisiFormu): Para {
  return Para.topla(f.satirlar.map(s => s.miktar))
}

export function genelToplam(f: StokFisiFormu): Para {
  return Para.topla(f.satirlar.map(satirTutari))
}

/** Seri takipli satırın sayacı: "girilen / miktar"; değilse boş. */
export function seriSayaciMetni(s: StokFisiSatiri): string {
  if (!seriYontemiMi(s.takipYontemi)) return ''
  const m = s.miktar.sayi().toLocaleString('tr-TR', { maximumFractionDigits: 3, useGrouping: false })
  return `${s.seriler.length} / ${m}`
}

/** Seri takipli ve serisi miktara uymayan satır mı. */
export function seriEksikMi(s: StokFisiSatiri): boolean {
  return seriYontemiMi(s.takipYontemi) && seriDenetle(s.seriler, s.miktar) !== null
}

export function serisizSatirlar(f: StokFisiFormu): StokFisiSatiri[] {
  return f.satirlar.filter(seriEksikMi)
}

/** Kayıt engeli: seri eksiği ya da ürün kartı çözülmemiş satır. */
export function stokFisiKayitHatasi(f: StokFisiFormu): string | null {
  const serisiz = serisizSatirlar(f)
  if (serisiz.length > 0) return `Seri takipli üründe seri numarası zorunludur: ${serisiz[0].urunAd} — her birim için seri numarasını girin.`
  const kimliksiz = f.satirlar.filter(s => s.urunUid.length === 0)
  return kimliksiz.length === 0 ? null : `${kimliksiz.length} satırın ürün kartı çözülemedi (${kimliksiz[0].urunAd}) — satırı silip yeniden okutun.`
}

export type StokFisiGirdisi = MessageInitShape<typeof StockVoucherInputSchema>

/** Tel girdisi (`StockVoucherInput`). */
export function stokFisiGirdisi(f: StokFisiFormu): StokFisiGirdisi {
  return {
    issueDate: f.tarih,
    stockStoreUid: f.stokYeriUid,
    docNote: f.not.trim(),
    lines: f.satirlar.map(s => ({
      productUid: s.urunUid,
      quantity: s.miktar.metin(),
      price: s.fiyat ? s.fiyat.metin() : '',
      lineNote: s.satirNotu.trim(),
      serialNos: [...s.seriler],
    })),
  }
}

// ── Stok yeri ─────────────────────────────────────────────────────────

/** Stok yeri: mağazanın kendisi ya da deposu (C# `StokYeri`). */
export interface StokYeri {
  uid: string
  ad: string
  magazaUid: string
  magazaAdi: string
}

export const stokYeriKendisiMi = (y: StokYeri) => y.uid === y.magazaUid

/** Seçicide görünen ad: depo ise "Mağaza · Depo". */
export function stokYeriEtiketi(y: StokYeri): string {
  return y.magazaUid !== y.uid && y.magazaAdi.length > 0 ? `${y.magazaAdi} · ${y.ad}` : y.ad
}

/** Kullanıcının mağazasının stok yerleri; her mağaza kendi kendisiyle başlar, ardından depoları. */
export function stokYerleriSirala(yerler: readonly StokYeri[], magazaUid: string): StokYeri[] {
  const suzulen = yerler.filter(y => !magazaUid || y.magazaUid === magazaUid)
  const sira = [...new Set(suzulen.map(y => y.magazaUid))]
  return suzulen
    .map((y, i) => ({ y, i }))
    .sort((a, b) => sira.indexOf(a.y.magazaUid) - sira.indexOf(b.y.magazaUid) || (stokYeriKendisiMi(a.y) ? 0 : 1) - (stokYeriKendisiMi(b.y) ? 0 : 1) || a.i - b.i)
    .map(x => x.y)
}

/**
 * Seçici seçenekleri ve formun stok yeri. Liste mağazanın kendisini taşımıyorsa "" = "Mağazanın kendisi"
 * seçeneği başa konur (sunucu boşu mağazanın kendisine yazar); taşıyorsa yeni fiş onunla açılır. Düzeltilen
 * fişin deposu listede yoksa uid'iyle eklenir (seçici boş kalmaz).
 */
export function stokYeriSecenekleri(yerler: readonly StokYeri[], stokYeriUid: string, kendisiMetni: string): { secenekler: Array<{ uid: string; etiket: string }>; stokYeriUid: string } {
  const secenekler = yerler.map(y => ({ uid: y.uid, etiket: stokYeriEtiketi(y) }))
  const kendisi = yerler.find(stokYeriKendisiMi)
  let secili = stokYeriUid
  if (!kendisi) secenekler.unshift({ uid: '', etiket: kendisiMetni })
  else if (secili.length === 0) secili = kendisi.uid
  if (secili.length > 0 && !secenekler.some(s => s.uid === secili)) secenekler.push({ uid: secili, etiket: secili })
  return { secenekler, stokYeriUid: secili }
}
