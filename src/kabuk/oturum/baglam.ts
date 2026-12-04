// Oturum bağlamı sözleşmesi: bütün ekranlar oturum bilgisini bu kancayla
// okur. Sağlayıcıyı kabuk kurar (giriş sonrası `OturumServisi/Getir` ve
// düzenli tazeleme, G55). Görünürlük içindir; kapı Core'dadır (G67).
import { createContext, useContext } from 'react'
import type { FirmaModuluKodu } from '@/govde/yetki/firma-modulu'

/** Oturum kullanıcısının görünüm modeli (G34). */
export interface OturumKullanicisi {
  uid: string
  kullaniciAdi: string
  adSoyad: string
  eposta: string
  epostaDogrulandi: boolean
  /** 1 Admin, 2 Mağaza Yöneticisi, 3 Personel. */
  rolTipi: number
  magazaUid: string
  /** Varsayılan kasa hesabı (tahsilatta nakit kasası). */
  varsayilanKasaUid: string
  /** Ham izin JSON'u ve gerekçe listesi (yetki sorusunun girdisi). */
  izinler: string | null
  gerekceIzinleri: string | null
}

/** Güncel hak bağlamı (G55, G69). */
export interface OturumHakBaglami {
  programlar: number
  moduller: string[]
  yetenekler: string[]
  firmaModulleri: string[]
  saltOkunur: boolean
  lisansBitisi: Date | null
  erisimBitisi: Date | null
}

export interface OturumDurumu {
  origin: string
  firmaUid: string
  kullanici: OturumKullanicisi
  hak: OturumHakBaglami
  /** Kullanıcı yetkisi (rol ∩ izin ∩ mod ∩ salt okuma). */
  yetkili(kod: string): boolean
  gerekceGerekli(kod: string): boolean
  modulAcik(kod: FirmaModuluKodu): boolean
  yetenekAcik(kod: string): boolean
  yonetici: boolean
  sistemYoneticisi: boolean
  /** Kullanıcı ve hak bağlamını sunucudan yeniden okur. */
  tazele(): Promise<void>
  cikis(): Promise<void>
}

export const OturumBaglami = createContext<OturumDurumu | null>(null)

/** Oturum açıkken çizilen her ekran kullanır; sağlayıcı dışında hata verir. */
export function useOturum(): OturumDurumu {
  const o = useContext(OturumBaglami)
  if (!o) throw new Error('useOturum oturum sağlayıcısı dışında çağrıldı')
  return o
}
