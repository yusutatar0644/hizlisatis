/**
 * Şifre değiştirme formunun yerel denetimi — sunucuya gitmeden yakalanabilen
 * hatalar. Asıl kural sunucudadır (en az 8 karakter, bilinen varsayılan şifre
 * reddi, eski şifre doğrulaması); burası yalnız kasiyeri boş yere bekletmez.
 */

export const SIFRE_EN_AZ = 8

/** Uygunsa null, değilse Türkçe neden. */
export function sifreDenetle(eski: string | null | undefined, yeni: string | null | undefined, tekrar: string | null | undefined): string | null {
  if (!eski || !yeni) return 'Mevcut ve yeni şifre zorunlu.'
  if (yeni.length < SIFRE_EN_AZ) return `Yeni şifre en az ${SIFRE_EN_AZ} karakter olmalı.`
  if (yeni !== tekrar) return 'Yeni şifreler uyuşmuyor.'
  if (yeni === eski) return 'Yeni şifre mevcut şifreyle aynı olamaz.'
  return null
}
