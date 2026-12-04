// TarihKutusu'nun saf kuralları (Hızlı Satış TarihKutusu.Coz/Yaz/GunleriYaz). Tarih takvim günüdür
// ve `YYYY-MM-DD` metni olarak taşınır (G73); saat dilimi dönüşümü yoktur.

const NOKTALI = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/
const ISO = /^(\d{4})-(\d{1,2})-(\d{1,2})$/

const AY_ADLARI = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık']

/** Takvimin gün başlıkları (pazartesi başlar). */
export const GUN_ADLARI = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'] as const

const iki = (n: number) => String(n).padStart(2, '0')

export function aydakiGun(yil: number, ay: number): number {
  return new Date(Date.UTC(yil, ay, 0)).getUTCDate()
}

function kur(y: number, a: number, g: number): string | null {
  if (a < 1 || a > 12 || y < 1 || g < 1 || g > aydakiGun(y, a)) return null
  return `${String(y).padStart(4, '0')}-${iki(a)}-${iki(g)}`
}

/**
 * Esnek ayrıştırma: gg.aa.yyyy, g.a.yyyy, gg/aa/yyyy, yyyy-aa-gg. Takvimde olmayan gün (31.02.2026)
 * geçersizdir. Boş ya da geçersiz metinde null; sonuç `YYYY-MM-DD`.
 */
export function tarihCoz(metin: string | null | undefined): string | null {
  const ham = (metin ?? '').trim()
  if (ham.length === 0) return null
  const m = NOKTALI.exec(ham)
  if (m) return kur(Number(m[3]), Number(m[2]), Number(m[1]))
  const i = ISO.exec(ham)
  return i ? kur(Number(i[1]), Number(i[2]), Number(i[3])) : null
}

/** `YYYY-MM-DD` → "gg.aa.yyyy"; boş/geçersizde boş metin. */
export function tarihYaz(tarih: string | null | undefined): string {
  if (!tarih) return ''
  const i = ISO.exec(tarih)
  return i ? `${iki(Number(i[3]))}.${iki(Number(i[2]))}.${i[1]}` : ''
}

/** Yerel saatle bugünün `YYYY-MM-DD` karşılığı. */
export function bugun(simdi: Date = new Date()): string {
  return `${simdi.getFullYear()}-${iki(simdi.getMonth() + 1)}-${iki(simdi.getDate())}`
}

export interface AyAnahtari {
  yil: number
  /** 1..12 */
  ay: number
}

export function ayOf(tarih: string): AyAnahtari {
  const [y, a] = tarih.split('-').map(Number) as [number, number]
  return { yil: y, ay: a }
}

export function ayKaydir(a: AyAnahtari, yon: number): AyAnahtari {
  const t = a.yil * 12 + (a.ay - 1) + yon
  return { yil: Math.floor(t / 12), ay: (((t % 12) + 12) % 12) + 1 }
}

/** "aralık 2026" — Hızlı Satış'ın tr-TR ay adı + yıl başlığı. */
export function ayBasligi(a: AyAnahtari): string {
  return `${AY_ADLARI[a.ay - 1]} ${a.yil}`
}

export interface TakvimGunu {
  tarih: string
  gun: number
  /** Görünen ayın dışında (soluk çizilir). */
  disarida: boolean
}

/** Görünen ayın 6×7 = 42 günü; pazartesi başlar, komşu ayların taşan günleri dahil. */
export function takvimGunleri(a: AyAnahtari): TakvimGunu[] {
  const ilk = new Date(Date.UTC(a.yil, a.ay - 1, 1))
  const geri = (ilk.getUTCDay() + 6) % 7
  const sonuc: TakvimGunu[] = []
  for (let i = 0; i < 42; i++) {
    const d = new Date(Date.UTC(a.yil, a.ay - 1, 1 - geri + i))
    sonuc.push({
      tarih: `${String(d.getUTCFullYear()).padStart(4, '0')}-${iki(d.getUTCMonth() + 1)}-${iki(d.getUTCDate())}`,
      gun: d.getUTCDate(),
      disarida: d.getUTCMonth() !== a.ay - 1,
    })
  }
  return sonuc
}
