// CİHAZ SERİ NO — seri giriş listesi ve okutma anı durum denetimi (Hızlı Satış `Uygulama/Satis/SeriKurali`,
// `SeriGirisListesi` ve `SeriDurumDenetimi` karşılığı). Saf kurallardır; sorgu tel katmanındadır.
//
// Liste: kutuda Enter ekler; GS1 karekodun (21) alanı seri sayılır; çok satır yapıştırılabilir; aynı seri iki
// kez eklenmez; adet miktara eşit olmadan onaylanmaz. Durum denetimi YALNIZ uyarıdır: karar sunucunun kayıt
// bekçisindedir (seri-lot servis standardı).
import { Para } from '@/govde/ortak/para'
import { gs1Ayristir } from '@/govde/ortak/gs1/ayristir'

/** Ürünün izleme yöntemi: 1 seri (lot 2, parti 3 bu fişte girilmez). */
export const SERI_YONTEMI = 1

export function seriYontemiMi(yontem: number | null | undefined): boolean {
  return yontem === SERI_YONTEMI
}

const trSayi = (m: Para, hane: number): string =>
  m.sayi().toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: hane, useGrouping: false })

/** Seri listesi miktara uyuyor mu; uymuyorsa nedeni (C# `SeriKurali.Denetle`). */
export function seriDenetle(seriler: readonly string[], miktar: Para): string | null {
  if (!miktar.pozitifMi() || !miktar.yuvarla(0).esit(miktar)) return `Seri takipli ürün tam adetle satılır (miktar ${trSayi(miktar, 3)}).`
  if (seriler.some(s => s.trim().length === 0)) return 'Boş seri numarası olamaz.'
  if (new Set(seriler).size !== seriler.length) return 'Aynı seri numarası iki kez girilmiş.'
  const adet = miktar.sayi()
  if (seriler.length !== adet) return `${adet} adet için ${adet} seri numarası gerekir; ${seriler.length} girildi.`
  return null
}

/** Virgül, noktalı virgül, boşluk ya da satır sonuyla ayrılmış seri listesi; GS1 okutmasının (21) serisi alınır. */
export function serileriAyristir(metin: string | null | undefined): string[] {
  return (metin ?? '')
    .split(/[,; \t\n\r]+/)
    .filter(p => p.length > 0)
    .map(p => gs1Ayristir(p)?.seri || p)
}

/** Listenin anlık hâli (değişmez; her ekleme/silme yenisini döner). */
export interface SeriListesi {
  hedefAdet: Para
  seriler: readonly string[]
}

export function seriListesi(hedefAdet: Para, mevcut: readonly string[] = []): SeriListesi {
  return seriEkle({ hedefAdet, seriler: [] }, mevcut.join('\n')).liste
}

/** Metni (okutma/yapıştırma) ayrıştırıp ekler; listede olan seri mükerrer sayılır. */
export function seriEkle(l: SeriListesi, metin: string | null | undefined): { liste: SeriListesi; eklenen: string[]; mukerrer: string[] } {
  const seriler = [...l.seriler]
  const eklenen: string[] = []
  const mukerrer: string[] = []
  for (const ham of serileriAyristir(metin)) {
    const seri = ham.trim()
    if (seri.length === 0) continue
    if (seriler.includes(seri)) {
      if (!mukerrer.includes(seri)) mukerrer.push(seri)
      continue
    }
    seriler.push(seri)
    eklenen.push(seri)
  }
  return { liste: { hedefAdet: l.hedefAdet, seriler }, eklenen, mukerrer }
}

export function seriSil(l: SeriListesi, seri: string): SeriListesi {
  return { hedefAdet: l.hedefAdet, seriler: l.seriler.filter(s => s !== seri) }
}

/** "2 / 3" — girilen / hedef. */
export function seriSayaci(l: SeriListesi): string {
  return `${l.seriler.length} / ${trSayi(l.hedefAdet, 3)}`
}

export function seriAdetTamam(l: SeriListesi): boolean {
  return Para.sayidan(l.seriler.length).esit(l.hedefAdet)
}

export function seriListesiHatasi(l: SeriListesi): string | null {
  return seriDenetle(l.seriler, l.hedefAdet)
}

export function mukerrerMesaji(mukerrer: readonly string[]): string {
  return mukerrer.length === 1 ? `${mukerrer[0]} listede zaten var.` : `${mukerrer.length} seri listede zaten var: ${mukerrer.slice(0, 3).join(', ')}`
}

// ── Okutma anı durum denetimi ─────────────────────────────────────────

/** Sunucunun seri durum kataloğundan kullanılanlar. */
const STOKTA = 1
const SATILDI = 2
const HURDA = 5
const KAYIP = 7
const CIKTI = 8

/** Durum sorgusunun izni (`stok.SeriServisi/Listele`). */
export const SERI_SORGU_YETKISI = 'stock.read'

export type SeriDurumUyarisi = 'yok' | 'zatenStokta' | 'yenidenAlisOnayi' | 'stoktaDegil' | 'baskaStokYerinde'

/** Değerlendirilen seri kaydı (tel `SeriKaydiDurumu` ile yapısal uyumlu). */
export interface SeriKaydi {
  seriNo: string
  durum: number
  durumAdi: string
  stokYeriUid: string | null
  stokYeriAdi: string
}

/**
 * Fiş yönüne göre uyarı (C# `SeriDurumDenetimi.Degerlendir`). `stokYeriUid` boşsa mağazanın kendisi
 * (`magazaUid`) hedeftir.
 */
export function seriDurumDegerlendir(giris: boolean, kayit: SeriKaydi | null, stokYeriUid: string, magazaUid: string): SeriDurumUyarisi {
  if (giris) {
    if (!kayit) return 'yok'
    if (kayit.durum === STOKTA) return 'zatenStokta'
    return kayit.durum === SATILDI || kayit.durum === CIKTI || kayit.durum === HURDA || kayit.durum === KAYIP ? 'yenidenAlisOnayi' : 'yok'
  }
  if (!kayit || kayit.durum !== STOKTA) return 'stoktaDegil'
  const hedef = stokYeriUid || magazaUid
  return hedef && kayit.stokYeriUid && kayit.stokYeriUid !== hedef ? 'baskaStokYerinde' : 'yok'
}

function durumAdi(k: SeriKaydi | null): string {
  if (!k) return ''
  switch (k.durum) {
    case SATILDI:
      return 'satıldı'
    case CIKTI:
      return 'çıktı'
    case HURDA:
      return 'hurdaya ayrıldı'
    case KAYIP:
      return 'kayıp sayıldı'
  }
  return k.durumAdi.length > 0 ? k.durumAdi.toLocaleLowerCase('tr-TR') : 'stok dışı'
}

/** Uyarının kullanıcı metni (C# `SeriDurumDenetimi.Metin`). */
export function seriDurumMetni(u: SeriDurumUyarisi, seri: string, kayit: SeriKaydi | null): string {
  switch (u) {
    case 'zatenStokta':
      return `${seri} zaten stokta.`
    case 'yenidenAlisOnayi':
      return `${seri} daha önce ${durumAdi(kayit)}. Yeniden alış mı?`
    case 'stoktaDegil':
      return kayit ? `${seri} stokta değil (${durumAdi(kayit)}).` : `${seri} kayıtlı değil; çıkış için stokta olmalı.`
    case 'baskaStokYerinde':
      return `${seri} başka stok yerinde (${kayit?.stokYeriAdi ?? ''}).`
  }
  return ''
}

/**
 * Okutma anı durum sorgusu (C# `StokFisiFormDialog.SeriDurumSorgusu`): `stock.read` izni yoksa ya da satırın ürün
 * kimliği çözülmemişse null — sorgu yapılmaz, karar sunucunun kayıt bekçisindedir. `bul` seri kaydını okur.
 */
export function seriDurumSorgusu(
  bul: (urunUid: string, seri: string) => Promise<SeriKaydi | null>,
  izinVar: boolean,
  urunUid: string,
  giris: boolean,
  stokYeriUid: string,
  magazaUid: string,
): ((seri: string) => Promise<{ uyari: SeriDurumUyarisi; metin: string }>) | null {
  if (!izinVar || urunUid.length === 0) return null
  return async seri => {
    const kayit = await bul(urunUid, seri)
    const uyari = seriDurumDegerlendir(giris, kayit, stokYeriUid, magazaUid)
    return { uyari, metin: seriDurumMetni(uyari, seri, kayit) }
  }
}
