// Onay Kodu ayarının saf kuralları (OnayAyari, AyarNesneleri.cs). Firma geneli ayardır
// (yonetim.OnayKoduServisi.AyarGetir/AyarGuncelle, sunucuda yönetici bekçili). Sabit kod yazma-yalnızdır:
// boş bırakılırsa kayıtlı olan korunur. Yüklenmeden kaydedilemez — boş form sunucudaki ayarı ezerdi.
import { AyarHatasi } from './hata'

/** 0 kapalı · 1 sabit kod · 2 tek kullanımlık. */
export type OnayKaynagi = 0 | 1 | 2
/** 1 e-posta · 2 Telegram · 3 SMS. */
export type OnayKanali = 1 | 2 | 3
export type OnayAlicisi = 'yonetici' | 'isleyen'

export const ONAY_KAYNAGI_KAPALI: OnayKaynagi = 0
export const ONAY_KAYNAGI_SABIT: OnayKaynagi = 1
export const ONAY_KAYNAGI_OTP: OnayKaynagi = 2

export interface OnayIslemleri {
  belgeSilme: boolean
  belgeDuzeltme: boolean
  belgeIptali: boolean
  kartSilme: boolean
  kdvOrani: boolean
  posSatirSilme: boolean
  posFisIptali: boolean
}

export type OnayIslemAnahtari = keyof OnayIslemleri

/** Korunan işlem kutuları, ekrandaki sırayla. */
export const ONAY_ISLEM_SIRASI: readonly OnayIslemAnahtari[] = [
  'belgeSilme',
  'belgeDuzeltme',
  'belgeIptali',
  'kartSilme',
  'kdvOrani',
  'posSatirSilme',
  'posFisIptali',
]

export interface OnayAyari extends OnayIslemleri {
  kaynak: OnayKaynagi
  sabitKod: string
  kanal: OnayKanali
  alici: OnayAlicisi
  yoneticiEposta: string
  yoneticiTelegram: string
  yoneticiTelefon: string
  /** Sunucuda sabit kod tanımlı mı (kodun kendisi dönmez). */
  kodTanimli: boolean
}

/** Telden gelen ham ayar (web OnayAyari ile aynı alanlar). */
export interface OnayAyariTel {
  source: number
  hasCode: boolean
  otpChannel: number
  recipientMode: string
  recipientEmail: string
  recipientChatId: string
  recipientPhone: string
  ops: {
    documentDelete: boolean
    documentUpdate: boolean
    documentVoid: boolean
    cardDelete: boolean
    vatRateChange: boolean
    posLineVoid: boolean
    posReceiptVoid: boolean
  }
}

export interface OnayAyarGirdisi {
  source: number
  code: string
  otpChannel: number
  recipientMode: string
  recipientEmail: string
  recipientChatId: string
  recipientPhone: string
  ops: OnayAyariTel['ops']
}

export function bosOnayAyari(): OnayAyari {
  return {
    kaynak: 0,
    sabitKod: '',
    kanal: 1,
    alici: 'yonetici',
    yoneticiEposta: '',
    yoneticiTelegram: '',
    yoneticiTelefon: '',
    belgeSilme: false,
    belgeDuzeltme: false,
    belgeIptali: false,
    kartSilme: false,
    kdvOrani: false,
    posSatirSilme: false,
    posFisIptali: false,
    kodTanimli: false,
  }
}

export function onayAyariOku(r: OnayAyariTel): OnayAyari {
  return {
    kaynak: Math.min(2, Math.max(0, Math.trunc(r.source))) as OnayKaynagi,
    sabitKod: '',
    kanal: (r.otpChannel >= 1 && r.otpChannel <= 3 ? r.otpChannel : 1) as OnayKanali,
    alici: r.recipientMode === 'actor' ? 'isleyen' : 'yonetici',
    yoneticiEposta: r.recipientEmail,
    yoneticiTelegram: r.recipientChatId,
    yoneticiTelefon: r.recipientPhone,
    belgeSilme: r.ops.documentDelete,
    belgeDuzeltme: r.ops.documentUpdate,
    belgeIptali: r.ops.documentVoid,
    kartSilme: r.ops.cardDelete,
    kdvOrani: r.ops.vatRateChange,
    posSatirSilme: r.ops.posLineVoid,
    posFisIptali: r.ops.posReceiptVoid,
    kodTanimli: r.hasCode,
  }
}

/** Doğrular ve tel girdisini kurar; geçersizse AyarHatasi (uyarı bandı). */
export function onayAyarGirdisi(a: OnayAyari): OnayAyarGirdisi {
  if (a.kaynak === ONAY_KAYNAGI_SABIT && !a.kodTanimli && a.sabitKod.trim().length < 4) {
    throw new AyarHatasi('Sabit kod en az 4 karakter olmalı.')
  }
  if (a.kaynak === ONAY_KAYNAGI_OTP && a.alici === 'yonetici') {
    const hedef = a.kanal === 1 ? a.yoneticiEposta : a.kanal === 2 ? a.yoneticiTelegram : a.yoneticiTelefon
    if (hedef.trim() === '') throw new AyarHatasi('Seçilen kanal için yönetici hedefi boş.')
  }
  return {
    source: a.kaynak,
    code: a.sabitKod.trim(),
    otpChannel: a.kanal,
    recipientMode: a.alici === 'isleyen' ? 'actor' : 'admin',
    recipientEmail: a.yoneticiEposta.trim(),
    recipientChatId: a.yoneticiTelegram.trim(),
    recipientPhone: a.yoneticiTelefon.trim(),
    ops: {
      documentDelete: a.belgeSilme,
      documentUpdate: a.belgeDuzeltme,
      documentVoid: a.belgeIptali,
      cardDelete: a.kartSilme,
      vatRateChange: a.kdvOrani,
      posLineVoid: a.posSatirSilme,
      posReceiptVoid: a.posFisIptali,
    },
  }
}

/** Kaynağa, kanala ve alıcıya göre hangi alanın görüneceği ve zorunlu olduğu. */
export interface OnayGorunurlugu {
  kodGorunur: boolean
  kodZorunlu: boolean
  kanalGorunur: boolean
  aliciGorunur: boolean
  yoneticiHedefleriGorunur: boolean
  isleyenNotuGorunur: boolean
  epostaZorunlu: boolean
  telegramZorunlu: boolean
  telefonZorunlu: boolean
  /** Kaynak kapalıyken korunan işlem kutuları pasiftir: kod sorulmayan yerde seçim anlamsız. */
  kutularEtkin: boolean
  /** Yeni firmanın doğum hâli: kaynak sabit, kod hiç atanmamış. */
  kodYokUyarisi: boolean
}

export function onayGorunurlugu(a: OnayAyari, yuklendi: boolean): OnayGorunurlugu {
  const sabit = a.kaynak === ONAY_KAYNAGI_SABIT
  const otp = a.kaynak === ONAY_KAYNAGI_OTP
  const yonetici = a.alici === 'yonetici'
  return {
    kodGorunur: sabit,
    kodZorunlu: !a.kodTanimli,
    kanalGorunur: otp,
    aliciGorunur: otp,
    yoneticiHedefleriGorunur: otp && yonetici,
    isleyenNotuGorunur: otp && !yonetici,
    epostaZorunlu: a.kanal === 1,
    telegramZorunlu: a.kanal === 2,
    telefonZorunlu: a.kanal === 3,
    kutularEtkin: a.kaynak !== ONAY_KAYNAGI_KAPALI,
    kodYokUyarisi: yuklendi && sabit && !a.kodTanimli,
  }
}

/** Onay kodu isteminin kipi: sunucu kanalı "otp" ise kod gönderilir, değilse sabit kod girilir. */
export function onayKanaliOtpMu(kanal: string): boolean {
  return kanal === 'otp'
}
