// POS EVRAKI DÜZELTME FORMU (Hızlı Satış `PosEvrakFormDialog.Kur`) — satış faturası formunun kopyası, YALNIZ
// düzeltme kipinde: POS Satış/İade Faturası (1021/1117), POS makbuzları (1044/1045) ve aktarımın carisiz kapalı
// satış faturası. Form içinde cari seçimi yoktur; carisiz belge carisiz kalır ve açık bakiye bırakamaz (G19).
// Kayıt açılış revizyonuyla gider; Z'si alınmış vardiyadaki ya da dönemi kilitli belgeyi sunucu reddeder.
// Düzen ve davranış ortak `BelgeFormu`'ndadır; tür kayıtlı belgeden okunur.
import { BelgeFormu } from './BelgeFormu'

export interface PosEvrakFormOzellikleri {
  /** Düzeltilecek POS evrakının (fatura) uid'i. */
  uid: string
  kapat: (kaydedildi: boolean) => void
}

/** Açılış türü yer tutucudur (1021): gerçek tür belge okununca modele yazılır; makbuz okuma yolu belgeden seçilir. */
const VARSAYILAN_TUR = 1021

export default function PosEvrakFormPenceresi({ uid, kapat }: PosEvrakFormOzellikleri) {
  return <BelgeFormu varyant="pos" acilis={{ kip: 'duzeltme', tur: VARSAYILAN_TUR, belgeUid: uid }} kapat={s => kapat(s.kaydedildi)} />
}
