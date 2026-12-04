// Biçimlendirme — para, sayı ve tarih. Tümü tr-TR yereli kullanır
// (binlik nokta, ondalık virgül, gg.aa.yyyy). TurboMobilOLD `lib/format.ts` portu.
//
// Para alan biçimleyiciler hem opak `Para`'yı hem düz sayıyı alır: görünüm
// modeli parayı `Para` taşır (G5), miktar ve oran sayı kalır; ikisi de aynı
// biçimden geçer. Sayıya iniş yalnız GÖSTERİM içindir.

import { Para } from './para'

/** Para metni: number'a inmez, yeni tutar üretmez ve ince kesri yuvarlamaz. */
export function paraMetni(n: Para, hane: number): string {
  if (!Number.isInteger(hane) || hane < 0 || hane > 8) throw new Error('Para küçük birimi geçersiz.')
  const [tam, kesir = ''] = n.metin().split('.')
  if (kesir.length > hane && /[1-9]/.test(kesir.slice(hane))) throw new Error('Para tutarı hassasiyetini aşıyor.')
  const grouped = tam.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return hane ? `${grouped},${kesir.slice(0, hane).padEnd(hane, '0')}` : grouped
}

const PARA_SEMBOLLERI: Record<string, string> = {
  TRY: '₺',
  TL: '₺',
  USD: '$',
  EUR: '€',
  GBP: '£',
}

/** 1234.5 → "1.234,50 ₺" */
export function para(tutar: number | Para, doviz = 'TRY'): string {
  const sembol = PARA_SEMBOLLERI[doviz.toUpperCase()] ?? doviz
  return `${sayi(tutar, 2)} ${sembol}`
}

/** Sembolsüz para — sütun hizalı tablolarda. */
export function sayi(deger: number | Para, ondalik = 2): string {
  if (deger instanceof Para) deger = deger.sayi()
  if (!Number.isFinite(deger)) return '0,00'
  return deger.toLocaleString('tr-TR', {
    minimumFractionDigits: ondalik,
    maximumFractionDigits: ondalik,
  })
}

/** Miktar — gereksiz ",00" gösterilmez (3 → "3", 1.5 → "1,5"). */
export function miktar(deger: number): string {
  if (!Number.isFinite(deger)) return '0'
  return Number.isInteger(deger) ? String(deger) : sayi(deger, 3).replace(/,?0+$/, '')
}

/** %20 → "%20" (KDV oranı gösterimi). */
export function yuzde(oran: number): string {
  return `%${miktar(oran)}`
}

/** "2026-07-28" veya ISO damgası → "28.07.2026" */
export function tarih(deger: string | null | undefined): string {
  if (!deger) return '—'
  const d = tarihe(deger)
  if (!d) return String(deger)
  return d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** ISO damgası → "28.07.2026 14:32" */
export function tarihSaat(deger: string | null | undefined): string {
  if (!deger) return '—'
  const d = tarihe(deger)
  if (!d) return String(deger)
  return `${tarih(deger)} ${d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`
}

/** Bugünün tarihi backend'in beklediği "yyyy-aa-gg" biçiminde. */
export function bugun(): string {
  return isoTarih(new Date())
}

/** Date → "yyyy-aa-gg" (tel tarih alanlarının biçimi). */
export function isoTarih(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Date → "ss:dd:ss" */
export function isoSaat(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

function tarihe(deger: string): Date | null {
  const d = new Date(deger)
  return Number.isNaN(d.getTime()) ? null : d
}

/** Ada göre baş harf üretir ("Ahmet Yılmaz" → "AY"). */
export function basHarfleri(ad: string): string {
  const temiz = ad.trim()
  if (!temiz) return '?'
  const parcalar = temiz.split(/\s+/)
  const harfler = parcalar.length > 1 ? parcalar[0][0] + parcalar[1][0] : temiz.slice(0, 2)
  return harfler.toLocaleUpperCase('tr')
}

/**
 * Türkçe duyarlı arama eşleşmesi. Kullanıcı "sisli" yazınca "Şişli" bulunmalı;
 * aksanlar sadeleştirilir ve karşılaştırma küçük harfte yapılır.
 */
export function eslesir(saman: string | null | undefined, igne: string): boolean {
  if (!igne) return true
  if (!saman) return false
  return katla(saman).includes(katla(igne))
}

/** Türkçe karakterleri ASCII karşılığına indirger (arama karşılaştırması). */
export function katla(s: string): string {
  return s
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/â/g, 'a')
    .replace(/î/g, 'i')
    .replace(/û/g, 'u')
}
