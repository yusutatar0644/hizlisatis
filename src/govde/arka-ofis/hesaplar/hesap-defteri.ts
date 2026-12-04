// KASA / BANKA DEFTERİ VE LİSTE KURALLARI — gövde (Hızlı Satış `CariHesapGorunumu`, `EkstreSatiri.SilmeTuru`,
// `DefterToplami` ve `HesaplarDialog.Goster` karşılığı). Defter toplamı satırlardan YENİDEN KURULMAZ (G41) ve
// farklı dövizler toplanmaz (G27); her para kendi satırıdır.
import type { Para } from '@/govde/ortak/para'
import { paraMetni } from '@/govde/ortak/bicim'
import type { EkstreSatiri } from '@/tel/api/arka-ofis/ortak-modeller'
import { TransTypeCatalog, type TransType } from '@/govde/ortak/evrak-turu-sabitleri'

export const DEVIR_ACIKLAMASI = 'Devir'

/** Ekstre satırının belgesi hangi uçtan silinir; null = ekstreden silinmez. */
export type HareketSilmeTuru = 'odeme' | 'dekont' | 'fatura' | 'irsaliye' | 'siparis' | 'teklif'

const ODEME_TURLERI = new Set([1047, 1048, 1049, 1050, 1051, 1052, 1053, 1054, 1055, 1056, 1057, 2001, 2002])
const DEKONT_TURLERI = new Set([1060, 1061, 1062, 1063, 1064, 1122])
const FATURA_TURLERI = new Set([1017, 1018, 1019, 1020, 1021, 1026, 1027, 1028, 1029, 1030, 1031, 1032, 1033, 1034, 1035, 1040, 1041, 1042, 1043, 1044, 1045, 1046, 1117, 1118, 1119, 1120, 1121])
const IRSALIYE_TURLERI = new Set([1011, 1012, 1013, 1016])
const SIPARIS_TURLERI = new Set([1001, 1002, 1003, 1004])
const TEKLIF_TURLERI = new Set([1106, 1107])

export function hareketSilmeTuru(tur: number, transUid: string): HareketSilmeTuru | null {
  if (transUid.length === 0) return null
  if (ODEME_TURLERI.has(tur)) return 'odeme'
  if (DEKONT_TURLERI.has(tur)) return 'dekont'
  if (FATURA_TURLERI.has(tur)) return 'fatura'
  if (IRSALIYE_TURLERI.has(tur)) return 'irsaliye'
  if (SIPARIS_TURLERI.has(tur)) return 'siparis'
  if (TEKLIF_TURLERI.has(tur)) return 'teklif'
  return null
}

/** Devir bilgi satırı: belgesi yoktur, açılmaz/silinmez. */
export function devirMi(s: EkstreSatiri): boolean {
  return s.tur === 0 && s.transUid.length === 0 && s.aciklama === DEVIR_ACIKLAMASI
}

/** Satırın çöp kutusu çizilir mi: belgeli, ekstreden silinebilir ailede; devirde yok. */
export function silinebilir(s: EkstreSatiri): boolean {
  return !devirMi(s) && s.transUid.length > 0 && hareketSilmeTuru(s.tur, s.transUid) !== null
}

/** Defterin dönem toplamı (sunucunun para başına toplamı). */
export interface DefterToplami {
  paraKodu: number
  dovizKodu: string
  kucukBirim: number
  devir: Para
  borc: Para
  alacak: Para
  kapanis: Para
}

export interface HesapDefteri {
  satirlar: EkstreSatiri[]
  toplamlar: DefterToplami[]
}

/** Dönemin kendi hareket sayısı — devir bilgi satırı sayılmaz. */
export function hareketSayisi(d: HesapDefteri): number {
  return d.satirlar.filter(s => !devirMi(s)).length
}

/** Tutar, paranın küçük birim hassasiyetiyle: "1.234,56". */
export function defterSayisi(tutar: Para, kucukBirim: number): string {
  const hane = Math.min(8, Math.max(0, kucukBirim))
  return paraMetni(tutar.yuvarla(hane), hane)
}

/** Defter hücresi: "1.234,56 TRY"; `sifirBos` ise sıfır boş yazılır (giriş/çıkış). */
export function defterTutari(tutar: Para, kucukBirim: number, dovizKodu: string, sifirBos = false): string {
  if (sifirBos && tutar.sifirMi()) return ''
  return defterSayisi(tutar, kucukBirim) + (dovizKodu.length > 0 ? ' ' + dovizKodu : '')
}

/** "Devir 1.000,00 · Kapanış 1.250,00 TRY" — `devirMetni`/`kapanisMetni` çağıranın metin anahtarlarıdır. */
export function defterToplamOzeti(t: DefterToplami, devirMetni: string, kapanisMetni: string): string {
  return `${devirMetni} ${defterSayisi(t.devir, t.kucukBirim)} · ${kapanisMetni} ${defterSayisi(t.kapanis, t.kucukBirim)} ${t.dovizKodu}`
}

// ── Liste süzgeci ─────────────────────────────────────────────────────

export type AramaAlani = 'tumu' | 'kod' | 'ad' | 'grup' | 'iban'

/** Süzülen satırın gereken alanları. */
export interface SuzulenHesap {
  kod: string
  ad: string
  grup: string
  iban: string
  aktif: boolean
}

/**
 * Aramayı uygular: seçili alanda (ya da hepsinde) içerir, Türkçe küçük harfle. Durum 0 Tümü · 1 Aktif · 2 Pasif.
 * IBAN "tüm alanlar"da yalnız bankada aranır.
 */
export function hesaplariSuz<T extends SuzulenHesap>(liste: readonly T[], arama: string, alan: AramaAlani, durum: number, banka: boolean): T[] {
  const q = arama.trim().toLocaleLowerCase('tr-TR')
  const uyar = (d: string) => d.toLocaleLowerCase('tr-TR').includes(q)
  return liste
    .filter(h => (durum === 1 ? h.aktif : durum === 2 ? !h.aktif : true))
    .filter(h => {
      if (q.length === 0) return true
      switch (alan) {
        case 'kod':
          return uyar(h.kod)
        case 'ad':
          return uyar(h.ad)
        case 'grup':
          return uyar(h.grup)
        case 'iban':
          return uyar(h.iban)
      }
      return uyar(h.kod) || uyar(h.ad) || uyar(h.grup) || (banka && uyar(h.iban))
    })
}

/** Hareketin işlem türü adı (C# `IslemTuruAdlari.Ad`): katalogda yoksa tür kodu; devir satırında boş. */
export function islemTuruAdi(tur: number): string {
  if (tur <= 0) return ''
  return TransTypeCatalog.getByIdSafe(tur as TransType)?.transTypeName ?? String(tur)
}
