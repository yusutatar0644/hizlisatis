/**
 * Profilim formunun girdisi: ad soyad zorunlu, boşluklar kırpılır. E-posta bu
 * girdide yoktur (G70); adres kodla doğrulanarak değişir.
 */

export interface ProfilGirdisi {
  adSoyad: string
  cepTel: string
}

/** Girdiyi kurar; ad soyad boşsa Türkçe nedenli hata fırlatır. */
export function profilGirdisi(adSoyad: string | null | undefined, cepTel: string | null | undefined): ProfilGirdisi {
  const ad = (adSoyad ?? '').trim()
  if (ad.length === 0) throw new ProfilGirdiHatasi('Ad soyad boş olamaz.')
  return { adSoyad: ad, cepTel: (cepTel ?? '').trim() }
}

/** Girdi doğrulama hatası: bantta uyarı olarak görünür. */
export class ProfilGirdiHatasi extends Error {
  constructor(mesaj: string) {
    super(mesaj)
    this.name = 'DogrulamaHatasi'
  }
}

/** Son giriş zamanı "gg.aa.yyyy SS:dd" (tr-TR, yerel saat); yoksa "—". */
export function sonGirisMetni(t: Date | null): string {
  if (!t) return '—'
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(t.getDate())}.${p(t.getMonth() + 1)}.${t.getFullYear()} ${p(t.getHours())}:${p(t.getMinutes())}`
}
