// İSKONTO ORANI GİRİŞİ ve ortak sayı okuma — fiyat listesinin ve satırının iskonto önerisi kutusu
// (Hızlı Satış `ListeIskontoOrani`, web `iskontoOraniCoz` / `iskontoOraniMetni`). Oran fiyata
// katılmaz; satış evrakında ayrı satır iskontosu olarak önerilir (G10/G61). Para `number` ile
// hesaplanmaz (G5): değerler `Para` ondalığıdır, tele kanonik metin gider.
import { Para } from '@/govde/ortak/para'
import { sayi } from '@/govde/ortak/bicim'
import { sayiMetniniCoz } from '@/govde/ortak/sayi'

/**
 * Kullanıcının yazdığı ondalığı okur (son ayraç ondalık; binlik ayracı kabul). Boş metin 0'dır;
 * okunamayan metin hata fırlatır (Hızlı Satış `KartAktarimi.ParaCoz`).
 */
export function ondalikOku(metin: string | null | undefined): Para {
  const s = (metin ?? '').replace(/\s/g, '')
  if (s.length === 0) return Para.SIFIR
  return Para.oku(sayiMetniniCoz(s))
}

/** Ekrandaki biçim ("1.234,50"); yokluk "—". */
export function fiyatBicimi(v: Para | null | undefined): string {
  return v ? sayi(v, 2) : '—'
}

export interface IskontoOraniCozumu {
  /** Tele gidecek ondalık metin; '' = öneriyi kaldır / listenin genelini kullan; hata varsa null. */
  oran: string | null
  hata: string | null
}

/**
 * Kullanıcının yazdığını çözer (baştaki "%" atılır). Boş metin `oran = ''` döner. Kabul:
 * 0 ≤ oran < 100, en çok 8 ondalık (G61 §2).
 */
export function iskontoOraniCoz(ham: string | null | undefined): IskontoOraniCozumu {
  let s = (ham ?? '').trim()
  if (s.startsWith('%')) s = s.slice(1).trim()
  if (s.length === 0) return { oran: '', hata: null }
  let p: Para
  try {
    p = ondalikOku(s)
  } catch {
    return { oran: null, hata: 'İskonto oranı geçerli bir sayı olmalı.' }
  }
  if (p.negatifMi() || !p.kucuk(Para.sayidan(100))) return { oran: null, hata: 'İskonto oranı 0 ile 100 arasında olmalı (100 hariç).' }
  if (p.us > 8) return { oran: null, hata: 'İskonto oranı en çok 8 ondalık hane taşır.' }
  return { oran: p.metin(), hata: null }
}

/** Oranı kutuda/ızgarada Türkçe gösterir ("12.50" → "12,5"); yoksa ''. */
export function iskontoOraniMetni(oran: string | null | undefined): string {
  if (oran == null || oran === '') return ''
  try {
    return Para.oku(oran).metin().replace('.', ',')
  } catch {
    return oran
  }
}
