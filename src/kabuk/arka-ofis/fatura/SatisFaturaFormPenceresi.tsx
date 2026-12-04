// SATIŞ FATURASI FORMU (Hızlı Satış `SatisFaturaFormDialog.Kur`) — Müşteriler → Fatura ▾ (yeni, cariyle) ve
// ekstre düzeltmesi (kayıtlı fatura). Düzen ve davranış ortak `BelgeFormu`'ndadır; hesap sunucudadır (G2/G7).
// Düzeltmede izin ve paket yeteneği varsa e-Belge gönderimi buradan açılır (G67).
import { BelgeFormu } from './BelgeFormu'

/** Açılış: yeni (cariyle) ya da düzeltme (fatura uid'iyle). `tur` işlem türüdür (1019 / 1020…). */
export type SatisFaturaAcilisi = { kip: 'yeni'; tur: number; cariUid: string } | { kip: 'duzeltme'; tur: number; faturaUid: string }

export interface SatisFaturaFormSonucu {
  kaydedildi: boolean
  belgeNo: string | null
  uid: string | null
}

export interface SatisFaturaFormOzellikleri {
  acilis: SatisFaturaAcilisi
  kapat: (sonuc: SatisFaturaFormSonucu) => void
}

export default function SatisFaturaFormPenceresi({ acilis, kapat }: SatisFaturaFormOzellikleri) {
  return (
    <BelgeFormu
      varyant="satis"
      acilis={
        acilis.kip === 'yeni'
          ? { kip: 'yeni', tur: acilis.tur, cariUid: acilis.cariUid }
          : { kip: 'duzeltme', tur: acilis.tur, belgeUid: acilis.faturaUid }
      }
      kapat={s => kapat({ kaydedildi: s.kaydedildi, belgeNo: s.belgeNo, uid: s.uid })}
    />
  )
}
