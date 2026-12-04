// Oturumun aşaması (giriş ekranı ↔ ana pencere). Belirteç ana süreçtedir (Y2);
// burada yalnız açık oturumun origin'i ve firma UID'si, girişe dönüş nedeni ve
// bu oturumda ertelenen e-posta önerisi tutulur. Oturum açılırken ve kapanırken
// sunucu verisi önbelleği temizlenir: başka firmanın ya da kullanıcının verisi
// yeni oturuma taşınmaz (G44, G67).
import { useSyncExternalStore } from 'react'

export interface AcikOturum {
  origin: string
  firmaUid: string
}

let acik: AcikOturum | null = null
let kapanisNedeni: string | null = null
let epostaErtelendi = false
let temizleyici: (() => void) | null = null
const dinleyiciler = new Set<() => void>()

function degisti(): void {
  for (const d of dinleyiciler) d()
}

function abone(d: () => void): () => void {
  dinleyiciler.add(d)
  return () => dinleyiciler.delete(d)
}

/** Sunucu verisi önbelleğini temizleyen işlevi bağlar (kök, QueryClient.clear). */
export function onbellekTemizleyiciBagla(f: (() => void) | null): void {
  temizleyici = f
}

/** Giriş akışı tamamlandı: ana pencereye geçilir. */
export function oturumAcildi(o: AcikOturum, ertelendi = false): void {
  temizleyici?.()
  acik = { ...o }
  kapanisNedeni = null
  epostaErtelendi = ertelendi
  degisti()
}

/**
 * Oturum bitti (çıkış, sunucu reddi, adres değişimi, erişim kısıtı): giriş
 * ekranına dönülür; `neden` verilirse giriş ekranı onu bir kez gösterir.
 */
export function oturumKapandi(neden?: string | null): void {
  const oncedenAcik = acik !== null
  acik = null
  epostaErtelendi = false
  if (neden) kapanisNedeni = neden
  temizleyici?.()
  if (oncedenAcik || neden) degisti()
}

/** Girişe dönüş nedenini bir kez verir (Hızlı Satış `KapanisNedeniniAl`). */
export function kapanisNedeniniAl(): string | null {
  const n = kapanisNedeni
  kapanisNedeni = null
  return n
}

/** Doğrulama önerisi bu oturumda ertelendi mi ("Sonra"). */
export function epostaOnerisiErtelendi(): boolean {
  return epostaErtelendi
}

export function epostaOnerisiniErtele(): void {
  epostaErtelendi = true
}

export function acikOturum(): AcikOturum | null {
  return acik
}

/** Açık oturum değişince yeniden çizilir. */
export function useAcikOturum(): AcikOturum | null {
  return useSyncExternalStore(abone, () => acik)
}

/** Testler için. */
export function oturumAsamasiSifirla(): void {
  acik = null
  kapanisNedeni = null
  epostaErtelendi = false
  temizleyici = null
  degisti()
}
