// ÜRÜNLER LİSTESİNİN KURALLARI — Hızlı Satış `Uygulama/ArkaOfis/UrunListesi.cs` karşılığı. Liste sunucuda
// aranır ve sayfalanır (`urun.KatalogServisi.Ara`, 100'lük sayfa); HizliPOS yalnız çevrimiçi çalışır (Y1),
// yerel süzme yoktur. Saf işlevlerdir (Y3); para ve miktar `Para` taşır (G5).
import { t } from '@/metin'
import { Para } from '@/govde/ortak/para'
import { FIRMA_MODULU, type FirmaModuluKodu } from '@/govde/yetki/firma-modulu'

/** Web ile aynı sayfa boyu. */
export const SAYFA_BOYU = 100

/**
 * Listelenen kart tipleri — ürün, varyant, set, siparişe üretim. Varyant atası listelenmez; satılan
 * varyant listelenir ama burada düzeltilmez ve silinmez (`duzenlenir`).
 */
export const KART_TIPLERI: readonly number[] = [0, 4, 5, 6]

/** Varyant çocuğu (kart tipi 4). */
export const VARYANT = 4

/** Kart HizliPOS'ta açılıp düzeltilebilir ve silinebilir mi — varyant hayır. */
export function duzenlenir(kartTipi: number): boolean {
  return kartTipi !== VARYANT
}

/** Ürün kartı alan listelerinin anahtarları (`tanim.SerbestListeServisi`, FreeListKey). */
export const TANIM_ANAHTARI = { marka: 5, model: 6, uretimYeri: 7 } as const
export type TanimAnahtari = (typeof TANIM_ANAHTARI)[keyof typeof TANIM_ANAHTARI]

/** Durum hapının sırası: Tümü · Aktif · Pasif. */
export type UrunDurumSuzgeci = 0 | 1 | 2

/** Süzgecin sunucudaki durum kodu: `Ara` ucunda 0 tarihsel olarak "yalnız aktif"tir; "hepsi" 3'tür. */
export function sunucuDurumu(s: UrunDurumSuzgeci): number {
  return s === 1 ? 1 : s === 2 ? 2 : 3
}

/** Filtre panelinin alan süzgeçleri; boş metin ve null "süzme yok"tur. */
export interface UrunListeSuzgeci {
  kod: string
  barkod: string
  ureticiKodu: string
  ad: string
  kdvDepartmani: string
  kdvDahil: boolean | null
  takipTipi: number | null
  kartTipi: number | null
  marka: string
  model: string
  uretimYeri: string
  koleksiyonUidleri: readonly string[]
}

export const BOS_SUZGEC: UrunListeSuzgeci = {
  kod: '',
  barkod: '',
  ureticiKodu: '',
  ad: '',
  kdvDepartmani: '',
  kdvDahil: null,
  takipTipi: null,
  kartTipi: null,
  marka: '',
  model: '',
  uretimYeri: '',
  koleksiyonUidleri: [],
}

/** Dolu süzgeç sayısı — Filtre düğmesinin rozeti. */
export function doluSayisi(s: UrunListeSuzgeci): number {
  const metinler = [s.kod, s.barkod, s.ureticiKodu, s.ad, s.marka, s.model, s.uretimYeri].filter(m => m.trim().length > 0).length
  return (
    metinler +
    (s.kdvDepartmani.length > 0 ? 1 : 0) +
    (s.kdvDahil === null ? 0 : 1) +
    (s.takipTipi === null ? 0 : 1) +
    (s.kartTipi === null ? 0 : 1) +
    (s.koleksiyonUidleri.length > 0 ? 1 : 0)
  )
}

/** Kart tipi numarası → ekran adı (web `kartTipiAdi`). */
export function kartTipiAdi(tip: number): string {
  switch (tip) {
    case 0:
      return t('Satis.Sutun.Urun')
    case 1:
      // EKSİK-METİN: UrunListe.KartTipi.Hizmet ("Hizmet")
      return t('Satis.Sutun.Urun')
    case 2:
      return t('Rapor.Masraf')
    case 3:
      // EKSİK-METİN: UrunListe.KartTipi.Varyantli ("Varyantlı")
      return t('Rapor.Varyant')
    case 4:
      return t('Rapor.Varyant')
    case 5:
      // EKSİK-METİN: UrunListe.KartTipi.Set ("Set")
      return t('Satis.Sutun.Urun')
    case 6:
      // EKSİK-METİN: UrunListe.KartTipi.SipariseUretim ("Siparişe Üretim")
      return t('Satis.Sutun.Urun')
    default:
      return String(tip)
  }
}

/** Kart tipi süzgecinin seçenekleri: kapalı firma modülünün türü yoktur (G69). */
export function kartTipiSecenekleri(modulAcik: (kod: FirmaModuluKodu) => boolean): number[] {
  return KART_TIPLERI.filter(tip =>
    tip === 4 ? modulAcik(FIRMA_MODULU.Varyant) : tip === 5 ? modulAcik(FIRMA_MODULU.Set) : tip === 6 ? modulAcik(FIRMA_MODULU.Uretim) : true,
  )
}

/** İzleme yöntemleri, ürün kartının sırası ve adlarıyla (0 normal, 1 seri, 2 lot, 3 parti). */
export function takipTipleri(): Array<{ kod: number; ad: string }> {
  return [
    { kod: 0, ad: t('WebIzgara.Normal') },
    // EKSİK-METİN: IzlemeYontemi.Seri ("Seri No'lu")
    { kod: 1, ad: t('SeriSec.Sutun.Seri') },
    // EKSİK-METİN: IzlemeYontemi.Lot ("Lot Takipli")
    { kod: 2, ad: t('Satir.Lot', '').trim() },
    // EKSİK-METİN: IzlemeYontemi.Parti ("Parti")
    { kod: 3, ad: t('EBelge.Param.PartiLot') },
  ]
}

/** Kur kodu → döviz kodu; 0/1 TL'dir, tanınmayan kod numarasıyla yazılır. */
export function dovizAdi(kurKodu: number, dovizler: ReadonlyArray<{ kurKodu: number; kod: string }>): string {
  if (kurKodu <= 1) return 'TL'
  const kod = dovizler.find(d => d.kurKodu === kurKodu)?.kod ?? ''
  return kod.length > 0 ? kod : String(kurKodu)
}

/** Departman adı: departmansız kart ayrı yazılır; tanınmayan uid "#uid". */
export function departmanAdi(uid: string, etiketler: ReadonlyMap<string, string>): string {
  // EKSİK-METİN: UrunListe.Departmansiz ("Departmansız")
  if (!uid) return t('ManuelUrun.DepartmanYok')
  return etiketler.get(uid) ?? `#${uid}`
}

/** Kritik miktar: eşik tanımlı ve mevcut eşiğin altındaysa eksik miktar, değilse null. */
export function kritikMiktar(kritikSeviye: Para, mevcut: Para | null): Para | null {
  const m = mevcut ?? Para.SIFIR
  return kritikSeviye.pozitifMi() && m.kucuk(kritikSeviye) ? kritikSeviye.cikar(m) : null
}

/** Stok toplamlarını satırlara işler — bakiyesi olmayan ürün 0'dır (sunucu sıfır bakiyeyi dönmez). */
export function stokIsle<T extends { uid: string; mevcut: Para | null }>(satirlar: readonly T[], toplamlar: ReadonlyMap<string, Para>): T[] {
  return satirlar.map(r => ({ ...r, mevcut: toplamlar.get(r.uid) ?? Para.SIFIR }))
}

/** Koleksiyon seçiminin kutudaki metni: "Tümü", tek ad ya da "N koleksiyon". */
export function koleksiyonMetni(koleksiyonlar: ReadonlyArray<{ uid: string; ad: string }>, secili: ReadonlySet<string>): string {
  const s = koleksiyonlar.filter(k => secili.has(k.uid))
  if (s.length === 0) return t('UrunListe.Tumu')
  if (s.length === 1) return s[0]!.ad
  return t('UrunListe.Filtre.KoleksiyonSayili', s.length)
}

/** Türkçe katlamalı, büyük/küçük harf ayrımsız eşitlik. */
export function trEsit(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase('tr-TR') === b.trim().toLocaleLowerCase('tr-TR')
}

/** Alan listesinin normalleştirilmesi: boş/yinelenen atılır, Türkçe sıralanır. */
export function alanListesi(degerler: readonly string[]): string[] {
  const gorulen = new Set<string>()
  const sonuc: string[] = []
  for (const d of degerler) {
    const v = d.trim()
    const k = v.toLocaleLowerCase('tr-TR')
    if (v.length === 0 || gorulen.has(k)) continue
    gorulen.add(k)
    sonuc.push(v)
  }
  return sonuc.sort((a, b) => a.localeCompare(b, 'tr-TR', { sensitivity: 'base' }))
}
