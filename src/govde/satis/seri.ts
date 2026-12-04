// Seri takipli satış kuralları: seri satırı 1 adettir, sepette aynı seri iki
// kez olmaz, satış seri numarası eksik satırla kaydedilmez. Satılabilir seri
// listesi sunucudadır (`stok.SeriServisi/SatilabilirListele`).
import type { MessageInitShape } from '@bufbuild/protobuf'
import { Para } from '@/govde/ortak/para'
import { gs1Ayristir } from '@/govde/ortak/gs1/ayristir'
import type { SerialListItem, SerialSellableListItem, SerialSellableListRequestSchema } from '@/tel/rpc/ticari/v1/stok/seri_pb'
import type { SepetSatiri } from './tipler'

/** Ürünün izleme yöntemi: 0 normal, 1 seri, 2 lot, 3 parti (birlikte bulunmaz). */
export const IzlemeYontemi = { Normal: 0, Seri: 1, Lot: 2, Parti: 3 } as const

export function seriYontemiMi(yontem: number | null | undefined): boolean {
  return yontem === IzlemeYontemi.Seri
}

export function izliYontemMi(yontem: number | null | undefined): boolean {
  return yontem === IzlemeYontemi.Lot || yontem === IzlemeYontemi.Parti
}

const trSayi = (m: Para, hane: number): string =>
  m.sayi().toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: hane, useGrouping: false })

/** Seri listesi miktara uyuyor mu; uymuyorsa nedeni. */
export function seriDenetle(seriler: readonly string[], miktar: Para): string | null {
  if (!miktar.pozitifMi() || !miktar.yuvarla(0).esit(miktar)) return `Seri takipli ürün tam adetle satılır (miktar ${trSayi(miktar, 3)}).`
  if (seriler.some((s) => s.trim().length === 0)) return 'Boş seri numarası olamaz.'
  if (new Set(seriler).size !== seriler.length) return 'Aynı seri numarası iki kez girilmiş.'
  const adet = miktar.sayi()
  if (seriler.length !== adet) return `${adet} adet için ${adet} seri numarası gerekir; ${seriler.length} girildi.`
  return null
}

/** Seri numarası eksik ya da miktarla uyuşmayan seri takipli satırlar. */
export function seriEksikleri(satirlar: readonly SepetSatiri[], yontem?: (s: SepetSatiri) => number | undefined): SepetSatiri[] {
  return satirlar.filter(
    (s) => s.urunUid.length > 0 && seriYontemiMi(s.takipYontemi ?? yontem?.(s)) && seriDenetle(s.seriNolar, s.miktar) !== null,
  )
}

/** Virgül, noktalı virgül, boşluk ya da satır sonuyla ayrılmış seri listesi; GS1 okutmasının (21) serisi alınır. */
export function serileriAyristir(metin: string | null | undefined): string[] {
  return (metin ?? '')
    .split(/[,; \t\n\r]+/)
    .filter((p) => p.length > 0)
    .map((p) => gs1Ayristir(p)?.seri || p)
}

function adListesi(satirlar: readonly SepetSatiri[]): string {
  const adlar = satirlar.slice(0, 3).map((s) => s.ad).join(', ')
  const devam = satirlar.length > 3 ? ` ve ${satirlar.length - 3} ürün daha` : ''
  return adlar + devam
}

/** Satış seri eksik satırla kaydedilmez: kasiyere gösterilen engel metni. */
export function seriEngelMesaji(satirlar: readonly SepetSatiri[]): string {
  return `Seri takipli üründe seri numarası zorunludur: ${adListesi(satirlar)}. Her birim için seri numarasını girin.`
}

export const SERI_SATIR_MIKTARI = Para.oku('1')
export const SERI_MIKTAR_KAPALI = 'Seri takipli satır her zaman 1 adettir; miktarı değiştirilemez. Başka bir cihaz için ürünü yeniden okutun.'
export const SERI_TEKRAR_KAPALI = 'Seri takipli üründe F4 (son ürünü tekrarla) kullanılmaz; her cihazın serisini okutun ya da listeden seçin.'
export const SERI_CARPIM_KAPALI = 'Seri takipli üründe çarpım kullanılmaz; her seri ayrı satır ve 1 adettir.'

export interface SatilabilirSeri {
  readonly seriNo: string
  readonly urunUid: string
  readonly urunKodu: string
  readonly urunAdi: string
}

export function satilabilirSeriOku(s: SerialSellableListItem): SatilabilirSeri {
  return { seriNo: s.serialNo.trim(), urunUid: s.productUid, urunKodu: s.productCode, urunAdi: s.productName }
}

export function seriSatiriMi(s: SepetSatiri, yontem?: (s: SepetSatiri) => number | undefined): boolean {
  return s.seriNolar.length > 0 || seriYontemiMi(s.takipYontemi ?? yontem?.(s))
}

/** Seri satırının miktarı değiştirilemez (0 silmedir, aynı miktar değişiklik değildir). */
export function seriMiktarKilitli(s: SepetSatiri, yeniMiktar: Para): boolean {
  return yeniMiktar.pozitifMi() && !yeniMiktar.esit(s.miktar) && seriSatiriMi(s)
}

export function sepettekiSeriler(satirlar: readonly SepetSatiri[]): Set<string> {
  return new Set(satirlar.flatMap((s) => s.seriNolar).map((n) => n.trim()).filter((n) => n.length > 0))
}

/** Satılabilir listeden sepettekiler ve tekrarlar düşülür. */
export function sepettekileriDus(liste: readonly SatilabilirSeri[], satirlar: readonly SepetSatiri[]): SatilabilirSeri[] {
  const sepette = sepettekiSeriler(satirlar)
  const gorulen = new Set<string>()
  return liste.filter((s) => {
    if (s.seriNo.length === 0 || sepette.has(s.seriNo) || gorulen.has(s.seriNo)) return false
    gorulen.add(s.seriNo)
    return true
  })
}

/** Seçilen serileri sepete eklenecek ve sepette zaten olan diye ayırır. */
export function serileriAyir(seriler: readonly string[], satirlar: readonly SepetSatiri[]): { eklenecek: string[]; sepette: string[] } {
  const sepette = sepettekiSeriler(satirlar)
  const eklenecek: string[] = []
  const zatenVar: string[] = []
  for (const ham of seriler) {
    const seri = (ham ?? '').trim()
    if (seri.length === 0) continue
    if (sepette.has(seri)) {
      if (!zatenVar.includes(seri)) zatenVar.push(seri)
      continue
    }
    if (!eklenecek.includes(seri)) eklenecek.push(seri)
  }
  return { eklenecek, sepette: zatenVar }
}

/** Seri listesinde tr-TR büyük/küçük harf duyarsız arama (seri, ürün kodu, ürün adı). */
export function seriAra(liste: readonly SatilabilirSeri[], metin: string | null | undefined): SatilabilirSeri[] {
  const q = (metin ?? '').trim().toLocaleLowerCase('tr-TR')
  if (q.length === 0) return [...liste]
  const icerir = (s: string) => s.toLocaleLowerCase('tr-TR').includes(q)
  return liste.filter((s) => icerir(s.seriNo) || icerir(s.urunKodu) || icerir(s.urunAdi))
}

/** Okutulan metin (GS1 ise (21) serisi). */
export function okutulanSeri(okutulan: string | null | undefined): string {
  const metin = (okutulan ?? '').trim()
  if (metin.length === 0) return ''
  return gs1Ayristir(metin)?.seri?.trim() || metin
}

export function tamEslesenSeri(liste: readonly SatilabilirSeri[], okutulan: string | null | undefined): SatilabilirSeri | null {
  const seri = okutulanSeri(okutulan)
  return seri.length === 0 ? null : (liste.find((s) => s.seriNo === seri) ?? null)
}

export function seriUrunIstegi(urunUid: string): MessageInitShape<typeof SerialSellableListRequestSchema> {
  return { productUid: urunUid ?? '' }
}

export function seriNoIstegi(seriNo: string): MessageInitShape<typeof SerialSellableListRequestSchema> {
  return { serialNo: (seriNo ?? '').trim() }
}

export function seriEksikSatirMesaji(satirlar: readonly SepetSatiri[]): string {
  return `Seri takipli satırda seri numarası yok: ${adListesi(satirlar)}. Satırı silip ürünü yeniden okutun; her cihaz seriyle ayrı satır olur.`
}

/** Seri giriş penceresinin listesi: hedef adet kadar seri, mükerrer eklenmez. */
export class SeriGirisListesi {
  private readonly liste: string[] = []

  readonly hedefAdet: Para

  constructor(hedefAdet: Para, mevcut?: readonly string[]) {
    this.hedefAdet = hedefAdet
    if (mevcut) this.parcalariEkle(mevcut)
  }

  get seriler(): readonly string[] {
    return this.liste
  }

  get sayac(): string {
    return `${this.liste.length} / ${trSayi(this.hedefAdet, 3)}`
  }

  get adetTamam(): boolean {
    return Para.sayidan(this.liste.length).esit(this.hedefAdet)
  }

  get hata(): string | null {
    return seriDenetle(this.liste, this.hedefAdet)
  }

  ekle(metin: string | null | undefined): { eklenen: string[]; mukerrer: string[] } {
    return this.parcalariEkle(serileriAyristir(metin))
  }

  private parcalariEkle(parcalar: readonly string[]): { eklenen: string[]; mukerrer: string[] } {
    const eklenen: string[] = []
    const mukerrer: string[] = []
    for (const ham of parcalar) {
      const seri = (ham ?? '').trim()
      if (seri.length === 0) continue
      if (this.liste.includes(seri)) {
        if (!mukerrer.includes(seri)) mukerrer.push(seri)
        continue
      }
      this.liste.push(seri)
      eklenen.push(seri)
    }
    return { eklenen, mukerrer }
  }

  sil(seri: string): boolean {
    const i = this.liste.indexOf(seri)
    if (i < 0) return false
    this.liste.splice(i, 1)
    return true
  }

  static mukerrerMesaji(mukerrer: readonly string[]): string {
    return mukerrer.length === 1 ? `${mukerrer[0]} listede zaten var.` : `${mukerrer.length} seri listede zaten var: ${mukerrer.slice(0, 3).join(', ')}`
  }
}

/** Satılacak serinin durumu: stokta değilse ya da başka stok yerindeyse uyarı. */
export const SeriDurumUyarisi = { Yok: 'yok', StoktaDegil: 'stoktaDegil', BaskaStokYerinde: 'baskaStokYerinde' } as const
export type SeriDurumUyarisi = (typeof SeriDurumUyarisi)[keyof typeof SeriDurumUyarisi]

const SERI_STOKTA = 1
/** Seri durum sorgusunun yetki kodu. */
export const SERI_SORGU_YETKISI = 'stock.read'

export function seriKaydiEslesen(kayitlar: readonly SerialListItem[], seri: string): SerialListItem | null {
  const aranan = (seri ?? '').trim()
  return kayitlar.find((k) => k.serialNo.trim() === aranan) ?? null
}

/** Satış (çıkış) için seri değerlendirmesi: stokta olmalı ve mağazanın stok yerinde olmalı. */
export function satisSeriDegerlendir(kayit: SerialListItem | null, magazaUid: string): SeriDurumUyarisi {
  if (kayit === null || kayit.status !== SERI_STOKTA) return SeriDurumUyarisi.StoktaDegil
  return magazaUid && kayit.stockStoreUid.length > 0 && kayit.stockStoreUid !== magazaUid ? SeriDurumUyarisi.BaskaStokYerinde : SeriDurumUyarisi.Yok
}

export function satisSeriUyariMetni(u: SeriDurumUyarisi, seri: string, kayit: SerialListItem | null): string {
  switch (u) {
    case SeriDurumUyarisi.StoktaDegil:
      return kayit === null ? `${seri} kayıtlı değil; çıkış için stokta olmalı.` : `${seri} stokta değil (${seriDurumAdi(kayit)}).`
    case SeriDurumUyarisi.BaskaStokYerinde:
      return `${seri} başka stok yerinde (${kayit?.stockStoreName ?? ''}).`
    default:
      return ''
  }
}

function seriDurumAdi(k: SerialListItem): string {
  switch (k.status) {
    case 2:
      return 'satıldı'
    case 8:
      return 'çıktı'
    case 5:
      return 'hurdaya ayrıldı'
    case 7:
      return 'kayıp sayıldı'
    default:
      return k.statusName.length > 0 ? k.statusName.toLocaleLowerCase('tr-TR') : 'stok dışı'
  }
}
