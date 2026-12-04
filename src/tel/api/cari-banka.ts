// Cari KEP adresi ve banka hesapları — salt okuma görünüm modeli (G34).
//
// Üç aile (müşteri · tedarikçi · personel) aynı Partner mesajını okur; eşleme
// tek yerdedir. Kart bilgisi mobilde yoktur. Yazma yolu bu alanları
// göndermez: Core gönderilmeyen alanı korur.

import { type Partner, type PartnerBankAccount } from '../rpc/ticari/v1/cari/ortak_cari_pb'
import { dovizAdFromKod } from './doviz'
import { satirAnahtariOku } from './satir-anahtari'

export interface CariBankaHesabi {
  uid: string
  /** Sunucudan geldiği gibi (boşluksuz). */
  iban: string
  banka: string | null
  hesapSahibi: string
  paraBirimi: string
  swift: string | null
  aciklama: string | null
  varsayilan: boolean
  /** IBAN yakın zamanda eklendi/değişti: ödemeden önce doğrulanmalı. */
  yeniDegisti: boolean
}

function hesapMapla(h: PartnerBankAccount): CariBankaHesabi {
  return {
    uid: satirAnahtariOku(h.rowKey),
    iban: h.iban,
    banka: h.bankName ?? null,
    hesapSahibi: h.accountHolder,
    paraBirimi: dovizAdFromKod(h.curCode),
    swift: h.swiftCode ?? null,
    aciklama: h.description ?? null,
    varsayilan: h.isDefault,
    yeniDegisti: h.recentlyChanged,
  }
}

/** Varsayılan hesap önce; kendi içinde sunucu sırası korunur. */
export function bankaHesaplariMapla(m: Partner): CariBankaHesabi[] {
  const liste = m.bankAccounts.map(hesapMapla)
  return [...liste.filter((h) => h.varsayilan), ...liste.filter((h) => !h.varsayilan)]
}

export function kepAdresiMapla(m: Partner): string | null {
  return m.kepAddress?.trim() || null
}

/** IBAN'ı dörtlü gruplara böler (gösterim); kopyalama boşluksuz yapılır. */
export function ibanGruplu(iban: string): string {
  return iban.replace(/\s+/g, '').replace(/(.{4})/g, '$1 ').trim()
}
