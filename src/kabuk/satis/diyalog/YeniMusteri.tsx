// MÜŞTERİ SEÇ'TEN YENİ MÜŞTERİ — Hızlı Satış'ta kasanın müşteri kartı penceresini (Müşteriler ile
// aynı form, aynı kayıt yolu) açıp kaydedilen kartı seçim listesinin satırına çevirir (YeniMusteri.Ekleyici).
// Müşteri kartı penceresi bu klasörün dışındadır (Müşteriler ekranı); o pencere kendini buraya
// kaydeder, Müşteri Seç yalnız `yeniMusteriEkleyici()` ile açıcıyı sorar. Açıcı kayıtlı değilse
// Müşteri Ekle düğmesi çizilmez. Kart sunucuya yazılır; yetkisiz kullanıcıyı sunucu reddeder (G29).
import type { MusteriOzeti } from '@/govde/satis'

/** Yeni müşteri kartını açar; kaydedilen müşteriyi, vazgeçilirse null verir. */
export type MusteriEkleyici = () => Promise<MusteriOzeti | null>

/** Kaydedilen kartın seçim satırına yetecek alanları. */
export interface YeniMusteriKarti {
  uid: string
  kod: string
  ad: string
  telefon: string
  eposta: string
}

let kayitli: MusteriEkleyici | null = null

/** Müşteri kartı penceresinin açıcısını kaydeder; null kaydı kaldırır. */
export function yeniMusteriEkleyiciKaydet(ekleyici: MusteriEkleyici | null): void {
  kayitli = ekleyici
}

/** Kayıtlı açıcı; yoksa null (Müşteri Seç'te düğme görünmez). */
export function yeniMusteriEkleyici(): MusteriEkleyici | null {
  return kayitli
}

/** Kaydedilen kart → seçim satırı; yeni kartın bakiyesi sıfırdır. */
export function musteriOzetiKur(kart: YeniMusteriKarti): MusteriOzeti {
  return { uid: kart.uid, kod: kart.kod, ad: kart.ad, telefon: kart.telefon, eposta: kart.eposta, bakiye: '0' }
}
