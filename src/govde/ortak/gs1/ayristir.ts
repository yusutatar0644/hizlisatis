// GS1 barkod ayrıştırıcı (GS1-128, DataMatrix, QR). Hızlı Satış Programı'nın
// ayrıştırıcısıyla aynı davranış: sembol öneki (]d2, ]C1, ]e0, ]Q3) ya da GS
// (0x1D) ayracı yoksa en az iki uygulama tanımlayıcısı (AI) gerekir; tek AI'lı
// düz rakam dizisi sıradan barkoddur.

export const GS = String.fromCharCode(0x1d)

export interface Gs1Veri {
  /** (01) GTIN */
  gtin: string | null
  /** (10) lot/parti */
  lot: string | null
  /** (21) seri */
  seri: string | null
  /** (17) son kullanma tarihi, YYYY-AA-GG */
  skt: string | null
  /** (11) üretim tarihi, YYYY-AA-GG */
  uretim: string | null
  /** (30) adet */
  adet: number | null
  /** Bütün AI → değer. */
  tumu: Readonly<Record<string, string>>
  ham: string
}

const SABIT: Record<string, number> = {
  '00': 18, '01': 14, '02': 14, '03': 14, '04': 16,
  '11': 6, '12': 6, '13': 6, '14': 6, '15': 6, '16': 6, '17': 6, '18': 6, '19': 6,
  '20': 2, '31': 6, '32': 6, '33': 6, '34': 6, '35': 6, '36': 6, '41': 13,
}
const DORT_HANELI = new Set(['31', '32', '33', '34', '35', '36', '39', '40', '42', '43', '80', '81', '82', '90', '91', '92', '93', '94', '95', '96', '97', '98', '99'])
const UC_HANELI = new Set(['24', '25', '41'])
const SEMBOL_ONEKI = /^\](d2|C1|e0|Q3)/i

const rakam = (s: string): boolean => /^[0-9]*$/.test(s)

function aiOku(s: string, i: number): string | null {
  if (s.length - i < 2) return null
  const iki = s.substring(i, i + 2)
  if (!rakam(iki)) return null
  if (DORT_HANELI.has(iki)) {
    if (s.length - i < 4) return null
    const dort = s.substring(i, i + 4)
    return rakam(dort) ? dort : null
  }
  if (UC_HANELI.has(iki)) {
    if (s.length - i < 3) return null
    const uc = s.substring(i, i + 3)
    return rakam(uc) ? uc : null
  }
  return iki
}

function ayGunu(yil: number, ay: number): number {
  return new Date(Date.UTC(yil, ay, 0)).getUTCDate()
}

/**
 * YYAAGG → YYYY-AA-GG. Yüzyıl bugüne en yakın 100 yıllık pencereden seçilir;
 * gün 00 ayın son günüdür; ayda olmayan gün ya da geçersiz ay null.
 */
export function gs1TarihCoz(yymmdd: string, bugun: Date = new Date()): string | null {
  if (yymmdd.length !== 6 || !rakam(yymmdd)) return null
  const yy = Number.parseInt(yymmdd.slice(0, 2), 10)
  const ay = Number.parseInt(yymmdd.slice(2, 4), 10)
  let gun = Number.parseInt(yymmdd.slice(4, 6), 10)
  if (ay < 1 || ay > 12) return null
  const buYil = bugun.getFullYear()
  let yil = Math.floor(buYil / 100) * 100 + yy
  if (yil - buYil > 50) yil -= 100
  else if (buYil - yil > 50) yil += 100
  const son = ayGunu(yil, ay)
  if (gun === 0) gun = son
  if (gun > son) return null
  return `${String(yil).padStart(4, '0')}-${String(ay).padStart(2, '0')}-${String(gun).padStart(2, '0')}`
}

export function gs1Ayristir(ham: string | null | undefined, bugun?: Date): Gs1Veri | null {
  if (!ham) return null
  let s = ham
  let onekliydi = false
  if (SEMBOL_ONEKI.test(s)) {
    s = s.slice(3)
    onekliydi = true
  }
  const ayracliydi = s.includes(GS)
  while (s.startsWith(GS)) s = s.slice(1)
  if (s.length === 0) return null
  const tumu: Record<string, string> = {}
  let sayi = 0
  let i = 0
  while (i < s.length) {
    const ai = aiOku(s, i)
    if (ai === null) return null
    i += ai.length
    let deger: string
    const sabit = SABIT[ai.slice(0, 2)]
    if (sabit !== undefined && ai.length <= 4) {
      if (s.length - i < sabit) return null
      deger = s.substring(i, i + sabit)
      i += sabit
      if (i < s.length && s[i] === GS) i++
    } else {
      const son = s.indexOf(GS, i)
      deger = son === -1 ? s.slice(i) : s.slice(i, son)
      i = son === -1 ? s.length : son + 1
    }
    if (deger.length === 0) return null
    if (!(ai in tumu)) sayi++
    tumu[ai] = deger
  }
  if (sayi === 0) return null
  if (!onekliydi && !ayracliydi && sayi < 2) return null
  const a = tumu['30']
  const adet = a !== undefined && /^[0-9]+$/.test(a) && Number.parseInt(a, 10) <= 2147483647 ? Number.parseInt(a, 10) : null
  return {
    gtin: tumu['01'] ?? null,
    lot: tumu['10'] ?? null,
    seri: tumu['21'] ?? null,
    skt: tumu['17'] !== undefined ? gs1TarihCoz(tumu['17'], bugun) : null,
    uretim: tumu['11'] !== undefined ? gs1TarihCoz(tumu['11'], bugun) : null,
    adet,
    tumu,
    ham,
  }
}

/** GTIN'in baştaki sıfırları atılmış adayları (en kısa 8 hane): 0869… → 869…. */
export function gtinVaryantlari(gtin: string): string[] {
  const sonuc = [gtin]
  let s = gtin
  while (s.length > 8 && s.startsWith('0')) {
    s = s.slice(1)
    sonuc.push(s)
  }
  return sonuc
}
