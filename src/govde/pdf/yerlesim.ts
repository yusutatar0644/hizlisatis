import { EVRAK_SAYFALARI, type EvrakElemani, type EvrakTasarim, type KolonTanimi } from '@/govde/evrak/tasarim'

/**
 * EVRAK YERLEŞİMİ — tasarım + veri → sayfalar ve öğe kutuları (bütün ölçüler mm).
 * Saf fonksiyondur; HTML önizleme (lib/evrak/render `evrakSayfalariHtml`) ve
 * vektörel PDF (lib/pdf/cizici) aynı yerleşimi kullanır.
 *
 * Sayfalama kuralı: ilk sayfa belge başlığıyla başlar; kalem tablosu sayfa
 * doldukça bölünür ve kolon başlıkları her sayfada yinelenir; toplamlar +
 * dipnot son sayfanın kuyruğuna (sığmazsa yeni sayfaya) yazılır, dipnot o
 * sayfanın en altına oturur. "Sayfa X / Y" alanı sayfa başına değişir.
 * Masaüstü Ticari'nin karşılığı `Cikti/Evrak/EvrakYerlesimi.cs`'tir; ikisi
 * masaüstünün altın dosyasıyla (Tests/Altin/evrak-yerlesim.json) ve
 * `ornekler/evrak-oge-kutulari.json` ile karşılaştırılır.
 */

/** Yerleşimin okuduğu tasarım alanları (evrak ve varsayılan ekstre tasarımı). */
export type YerlesimTasarimi = Pick<
  EvrakTasarim,
  'sayfaTipi' | 'kenarUstMm' | 'kenarAltMm' | 'kenarSolMm' | 'kenarSagMm' | 'bantlar' | 'tablo'
>

/** Yerleşimin verisi: alan değerleri ve kalem satırları önceden biçimlenmiş metinlerdir. */
export interface YerlesimVerisi {
  alanlar: Record<string, string>
  kalemler: Record<string, string>[]
}

export interface SayfaPlani {
  kalemBaslangic: number
  kalemAdet: number
  baslikVar: boolean
  /** Toplamlar + dipnot bu sayfada. */
  kuyrukVar: boolean
}

/** mm kutusu (sol üst köşe + ölçü). */
export interface Kutu {
  x: number
  y: number
  w: number
  h: number
}

/** İçerik alanının yüksekliği (kenarlar düşülmüş). */
export function icerikYuksekligi(t: YerlesimTasarimi): number {
  return EVRAK_SAYFALARI[t.sayfaTipi].h - t.kenarUstMm - t.kenarAltMm
}

/** İçerik alanının genişliği (kenarlar düşülmüş). */
export function icerikGenisligiMm(t: YerlesimTasarimi): number {
  return EVRAK_SAYFALARI[t.sayfaTipi].w - t.kenarSolMm - t.kenarSagMm
}

/** Kalemleri sayfalara dağıtır — tüm yükseklikler mm cinsinden bilinir. */
export function sayfalamaPlani(t: YerlesimTasarimi, kalemSayisi: number): SayfaPlani[] {
  const icH = icerikYuksekligi(t)
  const kuyrukYuk = t.bantlar.toplam.yukMm + t.bantlar.dipnot.yukMm
  const ilkKullanilabilir = icH - t.bantlar.baslik.yukMm - t.tablo.baslikYukMm
  const digerKullanilabilir = icH - t.tablo.baslikYukMm
  const satirYuk = Math.max(1, t.tablo.satirYukMm)

  const planlar: SayfaPlani[] = []
  let kalan = kalemSayisi
  let baslangic = 0
  let ilk = true
  while (true) {
    const kullanilabilir = ilk ? ilkKullanilabilir : digerKullanilabilir
    const sigan = Math.max(0, Math.floor(kullanilabilir / satirYuk))
    const buSayfa = Math.min(kalan, sigan)
    const kalanSonrasi = kalan - buSayfa
    // Kuyruk bu sayfaya sığar mı? (kalemler bu sayfada bitiyor ve kalan alan yetiyorsa)
    const kullanilan = buSayfa * satirYuk
    const kuyrukSigar = kalanSonrasi === 0 && kullanilabilir - kullanilan >= kuyrukYuk
    planlar.push({ kalemBaslangic: baslangic, kalemAdet: buSayfa, baslikVar: ilk, kuyrukVar: kuyrukSigar })
    baslangic += buSayfa
    kalan = kalanSonrasi
    ilk = false
    if (kalan === 0) {
      if (!kuyrukSigar) planlar.push({ kalemBaslangic: baslangic, kalemAdet: 0, baslikVar: false, kuyrukVar: true })
      break
    }
    if (planlar.length > kalemSayisi + 2) break // sonsuz döngü sigortası
  }
  return planlar
}

/**
 * Bir sayfanın bant yerleşimi: bantların ve tablo satırlarının üst kenarı
 * (İÇERİK ALANININ sol üstünden mm; yoksa null). Masaüstü `EvrakSayfasi`.
 */
export interface EvrakSayfasi {
  no: number
  toplam: number
  plan: SayfaPlani
  baslikY: number | null
  tabloBaslikY: number | null
  satirlar: { kalem: number; y: number }[]
  toplamY: number | null
  dipnotY: number | null
  /** "Sayfa X / Y" alanının bu sayfadaki değeri. */
  sayfaMetni: string
}

/** Sayfaların bant yerleşimi (masaüstü `EvrakYerlesimi.Sayfalar`). */
export function evrakSayfalari(t: YerlesimTasarimi, kalemSayisi: number): EvrakSayfasi[] {
  const planlar = sayfalamaPlani(t, kalemSayisi)
  return planlar.map((plan, n) => {
    let y = 0
    let baslikY: number | null = null
    let tabloBaslikY: number | null = null
    let toplamY: number | null = null
    let dipnotY: number | null = null
    const satirlar: { kalem: number; y: number }[] = []
    if (plan.baslikVar) {
      baslikY = y
      y += t.bantlar.baslik.yukMm
    }
    if (plan.kalemAdet > 0 || kalemSayisi === 0) {
      tabloBaslikY = y
      y += t.tablo.baslikYukMm
      for (let i = 0; i < plan.kalemAdet; i++) {
        satirlar.push({ kalem: plan.kalemBaslangic + i, y })
        y += t.tablo.satirYukMm
      }
    }
    if (plan.kuyrukVar) {
      toplamY = y
      // Dipnot her zaman sayfanın en altına oturur.
      dipnotY = icerikYuksekligi(t) - t.bantlar.dipnot.yukMm
    }
    return {
      no: n + 1,
      toplam: planlar.length,
      plan,
      baslikY,
      tabloBaslikY,
      satirlar,
      toplamY,
      dipnotY,
      sayfaMetni: `Sayfa ${n + 1} / ${planlar.length}`,
    }
  })
}

/**
 * Öğenin basılacak metni: alan = ön ek + değer + son ek, metin = kendisi.
 * Değeri, ön eki ve son eki boş alan HİÇ ÇİZİLMEZ (null).
 */
export function ogeMetni(el: EvrakElemani, alanlar: Record<string, string>): string | null {
  if (el.tur === 'alan') {
    const ham = alanlar[el.alan] ?? ''
    if (ham === '' && el.onEk === '' && el.sonEk === '') return null
    return el.onEk + ham + el.sonEk
  }
  if (el.tur === 'metin') return el.metin
  return null
}

/** Kolonların sol kenarları (mm): her hücre önceki genişliklerin toplamındadır. */
export function kolonKonumlari(t: YerlesimTasarimi): { kolon: KolonTanimi; x: number }[] {
  let x = 0
  return t.tablo.kolonlar.map((kolon) => {
    const k = { kolon, x }
    x += kolon.genislikMm
    return k
  })
}

/** Kolon genişliklerinin toplamı (tablonun genişliği). */
export function kolonToplami(t: YerlesimTasarimi): number {
  return t.tablo.kolonlar.reduce((s, k) => s + k.genislikMm, 0)
}

/** Tablo başlığının üst/alt kenar kalınlığı (mm) — kutunun DIŞINDA (content-box). */
export const TABLO_BASLIK_KENARI_MM = 0.3

/** Kalem satırının alt ayraç kalınlığı (mm). */
export const SATIR_AYRACI_MM = 0.2

/** Sayfadaki çizim öğesi; kutular SAYFANIN sol üstünden mm. */
export type SayfaOgesi =
  | { tur: 'eleman'; eleman: EvrakElemani; kutu: Kutu }
  | { tur: 'tabloBaslik'; kutu: Kutu }
  | { tur: 'kalemSatiri'; kalem: Record<string, string>; kutu: Kutu }

export interface YerlesikSayfa {
  no: number
  toplam: number
  /** Sayfanın alan değerleri ("sayfa" alanı dahil). */
  alanlar: Record<string, string>
  ogeler: SayfaOgesi[]
}

export interface EvrakYerlesimi {
  sayfaW: number
  sayfaH: number
  sayfalar: YerlesikSayfa[]
}

/**
 * Tasarım + veri → sayfalar ve öğe kutuları (sayfa mm). Çizim sırası öğe
 * sırasıdır: başlık bandı, tablo başlığı, kalem satırları, toplamlar, dipnot.
 * Tablo başlığı kutusu kenarlar dahildir (yük + 2 × 0,3 mm).
 */
export function evrakYerlesimi(t: YerlesimTasarimi, veri: YerlesimVerisi): EvrakYerlesimi {
  const sayfa = EVRAK_SAYFALARI[t.sayfaTipi]
  const tabloW = kolonToplami(t)
  const sol = t.kenarSolMm
  const ust = t.kenarUstMm
  const bant = (elemanlar: EvrakElemani[], y: number): SayfaOgesi[] =>
    elemanlar.map((eleman) => ({ tur: 'eleman', eleman, kutu: { x: sol + eleman.x, y: ust + y + eleman.y, w: eleman.w, h: eleman.h } }))

  const sayfalar = evrakSayfalari(t, veri.kalemler.length).map((s): YerlesikSayfa => {
    const ogeler: SayfaOgesi[] = []
    if (s.baslikY != null) ogeler.push(...bant(t.bantlar.baslik.elemanlar, s.baslikY))
    if (s.tabloBaslikY != null) {
      ogeler.push({
        tur: 'tabloBaslik',
        kutu: { x: sol, y: ust + s.tabloBaslikY, w: tabloW, h: t.tablo.baslikYukMm + 2 * TABLO_BASLIK_KENARI_MM },
      })
    }
    for (const r of s.satirlar) {
      ogeler.push({ tur: 'kalemSatiri', kalem: veri.kalemler[r.kalem], kutu: { x: sol, y: ust + r.y, w: tabloW, h: t.tablo.satirYukMm } })
    }
    if (s.toplamY != null) ogeler.push(...bant(t.bantlar.toplam.elemanlar, s.toplamY))
    if (s.dipnotY != null) ogeler.push(...bant(t.bantlar.dipnot.elemanlar, s.dipnotY))
    return { no: s.no, toplam: s.toplam, alanlar: { ...veri.alanlar, sayfa: s.sayfaMetni }, ogeler }
  })
  return { sayfaW: sayfa.w, sayfaH: sayfa.h, sayfalar }
}

/**
 * Metni kutu genişliğine sarar (masaüstü `EtiketCizici.Sar`): boşluktan
 * bölünür; kutudan uzun tek sözcük kendi satırında taşar (CSS normal sarma).
 * Satır sonu yeni paragraftır; boş paragraf boş satırdır.
 */
export function metniSar(metin: string, olc: (s: string) => number, genislik: number): string[] {
  const sonuc: string[] = []
  for (const paragraf of metin.replace(/\r/g, '').split('\n')) {
    const sozcukler = paragraf.split(' ').filter((s) => s !== '')
    if (sozcukler.length === 0) {
      sonuc.push('')
      continue
    }
    let satir = sozcukler[0]
    for (let i = 1; i < sozcukler.length; i++) {
      const aday = satir + ' ' + sozcukler[i]
      if (olc(aday) <= genislik + 0.01) satir = aday
      else {
        sonuc.push(satir)
        satir = sozcukler[i]
      }
    }
    sonuc.push(satir)
  }
  return sonuc
}

/** Yazı tipinin dikey ölçüsü (em oranı). */
export interface DikeyOlcu {
  yukselen: number
  alcalan: number
}

/**
 * Satırların taban çizgileri (mm), CSS yarım aralık modeliyle: her satır kutusu
 * `satirH` yüksekliğinde, taban (satırH − yazı yüksekliği)/2 + yükselen'de.
 * Üst kenarı `alt`'ı geçen satır yazılmaz (masaüstü `SatirlariYaz`).
 */
export function satirTabanlari(adet: number, boyMm: number, olcu: DikeyOlcu, ust: number, satirH: number, alt: number): number[] {
  const yukselen = olcu.yukselen * boyMm
  const icerik = (olcu.yukselen + olcu.alcalan) * boyMm
  const ilk = ust + (satirH - icerik) / 2 + yukselen
  const out: number[] = []
  for (let i = 0; i < adet; i++) {
    const y = ilk + i * satirH
    if (y - yukselen > alt) break
    out.push(y)
  }
  return out
}

/** Hizaya göre satırın sol kenarı. */
export function hizaliX(hiza: 'sol' | 'orta' | 'sag', sol: number, genislik: number, metinGenisligi: number): number {
  if (hiza === 'orta') return sol + (genislik - metinGenisligi) / 2
  if (hiza === 'sag') return sol + genislik - metinGenisligi
  return sol
}
