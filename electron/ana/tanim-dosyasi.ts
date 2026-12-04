// Programın tanım dosyası (`.env`): kuruluma özgü tanımlar (firma adresi `sunucu` …) buradan
// okunur; program içinde adres girilmez (Y2). Dosya satır satır `anahtar=değer` biçimindedir;
// `#` ile başlayan satır yorumdur, değer tırnaklı yazılabilir. Anahtarlar büyük/küçük harf
// duyarsızdır. Bilinmeyen anahtar yok sayılır ve günlüğe uyarı düşer.
//
// Aranan yerler sırayla (ilk bulunan dosya kullanılır, dosyalar birleştirilmez):
//   1. veri klasörü (`%APPDATA%/HizliPOS/.env`) — kaldırıp yeniden kurmada silinmez;
//   2. programın kurulu olduğu klasör (`HizliPOS.exe` yanında);
//   3. geliştirmede depo kökü.
import { existsSync, readFileSync, statSync } from 'node:fs'

/** Programın tanıdığı anahtarlar ve açıklamaları (örnek dosya ve günlük için). */
export const TANIM_ANAHTARLARI = {
  sunucu: 'Firmanın tam adresi (https://…); kısa ad tamamlanmaz.',
} as const

export type TanimAnahtari = keyof typeof TANIM_ANAHTARLARI
export type Tanimlar = Partial<Record<TanimAnahtari, string>>

export interface TanimDosyasi {
  /** Okunan dosyanın yolu; hiçbiri yoksa null. */
  dosya: string | null
  /** Aranan bütün yollar (sırayla). */
  aranan: string[]
  tanimlar: Tanimlar
  /** Bilinmeyen anahtar, bozuk satır gibi uyarılar (satır numarasıyla). */
  uyarilar: string[]
}

const EN_BUYUK_BOYUT = 64 * 1024

function bilinenMi(a: string): a is TanimAnahtari {
  return Object.prototype.hasOwnProperty.call(TANIM_ANAHTARLARI, a)
}

/** Dosya metnini çözer; saf işlevdir. */
export function tanimMetniCoz(metin: string): { tanimlar: Tanimlar; uyarilar: string[] } {
  const tanimlar: Tanimlar = {}
  const uyarilar: string[] = []
  const satirlar = metin.replace(/^﻿/, '').split(/\r?\n/)
  satirlar.forEach((ham, i) => {
    const no = i + 1
    let satir = ham.trim()
    if (satir === '' || satir.startsWith('#')) return
    if (/^export\s+/i.test(satir)) satir = satir.replace(/^export\s+/i, '')
    const esit = satir.indexOf('=')
    if (esit <= 0) {
      uyarilar.push(`${no}. satır anahtar=değer biçiminde değil`)
      return
    }
    const anahtar = satir.slice(0, esit).trim().toLowerCase()
    let deger = satir.slice(esit + 1).trim()
    const tirnak = deger[0]
    if ((tirnak === '"' || tirnak === "'") && deger.length >= 2 && deger.endsWith(tirnak)) {
      deger = deger.slice(1, -1)
    } else {
      // Tırnaksız değerde boşluktan sonraki `#` yorumdur.
      const yorum = deger.search(/\s#/)
      if (yorum >= 0) deger = deger.slice(0, yorum).trim()
    }
    if (!/^[a-z][a-z0-9_.]*$/.test(anahtar)) {
      uyarilar.push(`${no}. satırdaki anahtar geçersiz`)
      return
    }
    if (!bilinenMi(anahtar)) {
      uyarilar.push(`${no}. satırdaki "${anahtar}" anahtarı tanınmıyor`)
      return
    }
    if (tanimlar[anahtar] !== undefined) uyarilar.push(`"${anahtar}" birden çok kez yazılmış; son değer geçerli`)
    tanimlar[anahtar] = deger
  })
  return { tanimlar, uyarilar }
}

/** Verilen yolların ilk var olanını okur. */
export function tanimDosyasiOku(yollar: string[]): TanimDosyasi {
  for (const yol of yollar) {
    let boyut: number
    try {
      if (!existsSync(yol)) continue
      const s = statSync(yol)
      if (!s.isFile()) continue
      boyut = s.size
    } catch {
      continue
    }
    if (boyut > EN_BUYUK_BOYUT) return { dosya: yol, aranan: yollar, tanimlar: {}, uyarilar: ['dosya çok büyük'] }
    let metin: string
    try {
      metin = readFileSync(yol, 'utf8')
    } catch (e) {
      return { dosya: yol, aranan: yollar, tanimlar: {}, uyarilar: ['dosya okunamadı: ' + (e as Error).message] }
    }
    return { dosya: yol, aranan: yollar, ...tanimMetniCoz(metin) }
  }
  return { dosya: null, aranan: yollar, tanimlar: {}, uyarilar: [] }
}
