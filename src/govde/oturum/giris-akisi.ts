/**
 * Giriş akışının sırası (G70): parola → giriş kodu (varsa) → zorunlu şifre
 * değişimi → e-posta adımı → ana ekran. Kod adımından vazgeçen ya da bileti
 * düşen kullanıcı parola adımında kalır; zorunlu şifre değişiminden vazgeçen
 * oturumu kapatılarak girişe döner; kilitli e-posta adımından yalnız oturum
 * kapatılarak çıkılır, öneri ertelenebilir.
 */
import type { EpostaAdimi, IkinciAdim } from './eposta'

/** Giriş ya da kod doğrulama yanıtının görünüm modeli. */
export interface GirisYaniti {
  /** Oturum açıldı mı (ana süreç belirteci aldı). */
  oturumAcik: boolean
  sifreDegismeli: boolean
  ikinciAdim: IkinciAdim | null
  epostaAdimi: EpostaAdimi
  maskeliEposta: string
}

export type GirisAdimi = 'kod' | 'sifre' | 'eposta' | 'tamam'

/** Yanıta göre sıradaki adım. */
export function siradakiAdim(y: GirisYaniti, epostaErtelendi = false): GirisAdimi {
  if (y.ikinciAdim) return 'kod'
  if (y.sifreDegismeli) return 'sifre'
  if (y.epostaAdimi !== 'yok' && !(epostaErtelendi && y.epostaAdimi === 'onerilen')) return 'eposta'
  return 'tamam'
}

/** E-posta penceresinin kapanış biçimi. */
export type EpostaPencereSonucu = 'dogrulandi' | 'ertelendi' | 'oturumKapat' | 'vazgecildi'

/** Kipin varsayılan kapanışı (pencere vazgeçilerek kapanırsa). */
export function epostaVarsayilanSonuc(adim: EpostaAdimi, degisiklik: boolean): EpostaPencereSonucu {
  if (degisiklik) return 'vazgecildi'
  return adim === 'onerilen' ? 'ertelendi' : 'oturumKapat'
}

/** E-posta penceresi kilitli mi (yalnız "Oturumu kapat"). */
export function epostaKilitli(adim: EpostaAdimi, degisiklik: boolean): boolean {
  return !degisiklik && adim !== 'onerilen'
}
