// Seri donanım çerçeveleri (Hızlı Satış Kabuk/Cihaz/Donanim aynası). Saf
// işlevlerdir; porta yazma ve okuma köprüden ana süreçte yapılır (Y2).
// Ağırlık metin olarak taşınır, `number` ile hesaplanmaz (G5).

/** Cihaz ayarları; yerel depoda `cihaz.` önekiyle tutulur (Y4). */
export interface CihazAyarlari {
  TeraziProtokol: 'Genel' | 'Baxtran' | 'Digi' | 'Aval'
  TeraziComPort: string
  TeraziBaud: number
  EkranComPort: string
  EkranBaud: number
  CekmeceComPort: string
  CekmeceKickHex: string
}

export const CIHAZ_ONEKI = 'cihaz.'

export const VARSAYILAN_CIHAZ: Readonly<CihazAyarlari> = {
  TeraziProtokol: 'Genel',
  TeraziComPort: 'COM2',
  TeraziBaud: 9600,
  EkranComPort: 'COM3',
  EkranBaud: 9600,
  CekmeceComPort: 'COM3',
  CekmeceKickHex: '1B 70 00 19 FA',
}

const PROTOKOLLER = new Set(['Genel', 'Baxtran', 'Digi', 'Aval'])

function baud(v: string | undefined, varsayilan: number): number {
  if (v === undefined || !/^\d+$/.test(v)) return varsayilan
  const n = Number(v)
  return n >= 300 && n <= 921600 ? n : varsayilan
}

/** Depodaki `cihaz.*` kayıtlarından ayarları okur; eksik/bozuk değer varsayılana düşer. */
export function cihazAyarlariOku(kayitlar: Readonly<Record<string, string>>): CihazAyarlari {
  const a = (ad: keyof CihazAyarlari) => kayitlar[CIHAZ_ONEKI + ad]
  const protokol = a('TeraziProtokol')
  return {
    TeraziProtokol: (protokol && PROTOKOLLER.has(protokol) ? protokol : 'Genel') as CihazAyarlari['TeraziProtokol'],
    TeraziComPort: a('TeraziComPort') ?? VARSAYILAN_CIHAZ.TeraziComPort,
    TeraziBaud: baud(a('TeraziBaud'), VARSAYILAN_CIHAZ.TeraziBaud),
    EkranComPort: a('EkranComPort') ?? VARSAYILAN_CIHAZ.EkranComPort,
    EkranBaud: baud(a('EkranBaud'), VARSAYILAN_CIHAZ.EkranBaud),
    CekmeceComPort: a('CekmeceComPort') ?? VARSAYILAN_CIHAZ.CekmeceComPort,
    CekmeceKickHex: a('CekmeceKickHex') ?? VARSAYILAN_CIHAZ.CekmeceKickHex,
  }
}

/** Ayarları depo kayıtlarına çevirir (değişmez kültür). */
export function cihazAyarlariYaz(c: CihazAyarlari): Record<string, string> {
  const d: Record<string, string> = {}
  for (const [k, v] of Object.entries(c)) d[CIHAZ_ONEKI + k] = String(v)
  return d
}

export interface TeraziOkumasi {
  /** Kilogram, ondalık ayracı nokta (`1.235`); okunamadıysa null. */
  kg: string | null
  kararli: boolean
  mesaj?: string
}

const AGIRLIK = /(-?\d+[.,]?\d*)/

/**
 * Terazi çerçevesini ayrıştırır. İlk sayı ağırlıktır; "ST" varsa kararlı,
 * "US" varsa kararsız, ikisi de yoksa kararlı sayılır.
 */
export function teraziCercevesiCoz(cerceve: string): TeraziOkumasi {
  const temiz = cerceve.trim()
  const m = AGIRLIK.exec(temiz)
  if (!m) return { kg: null, kararli: false, mesaj: 'Ağırlık ayrıştırılamadı: ' + temiz.slice(0, 40) }
  let kg = m[1].replace(',', '.')
  if (kg.endsWith('.')) kg = kg.slice(0, -1)
  const buyuk = temiz.toUpperCase()
  const kararli = buyuk.includes('ST') || !buyuk.includes('US')
  return { kg, kararli }
}

/** Terazi sıfırlama komutu (yaygın protokol). */
export const TERAZI_SIFIRLA = new Uint8Array([0x5a])

const TEMIZLE = 0x0c
const GENISLIK = 20

/** Satırı 20 karaktere sabitler: kısaysa boşlukla doldurur, uzunsa kırpar. */
export function gostergeSatiri(s: string | null | undefined): string {
  const v = s ?? ''
  return v.length > GENISLIK ? v.slice(0, GENISLIK) : v.padEnd(GENISLIK, ' ')
}

/** ASCII dışı karakter `?` olur (seri portun varsayılan kodlaması). */
function ascii(s: string): number[] {
  return [...s].map((c) => {
    const k = c.charCodeAt(0)
    return k < 0x80 ? k : 0x3f
  })
}

/** Müşteri göstergesine iki satır: önce temizle (0x0C), sonra 20'şer karakter. */
export function gostergeBaytlari(satir1: string, satir2: string): Uint8Array {
  return new Uint8Array([TEMIZLE, ...ascii(gostergeSatiri(satir1)), ...ascii(gostergeSatiri(satir2))])
}

export const GOSTERGE_TEMIZLE = new Uint8Array([TEMIZLE])

/** "1B 70 00 19 FA" gibi boşluklu onaltılığı bayta çevirir; geçersiz parça hata verir. */
export function kickBaytlari(hex: string): Uint8Array {
  const parcalar = hex.split(/\s+/).filter((p) => p.length > 0)
  return new Uint8Array(
    parcalar.map((p) => {
      if (!/^[0-9a-fA-F]{1,2}$/.test(p)) throw new Error(`geçersiz onaltılık bayt: ${p}`)
      return parseInt(p, 16)
    }),
  )
}

/** Köprünün seri yüzeyi (sınamada sahtesi verilir). */
export interface SeriYuzeyi {
  yaz(yol: string, baud: number, veri: Uint8Array): Promise<void>
  cerceveOku(yol: string, baud: number): Promise<string>
}

/** Ayarlara bağlı donanım işlemleri. Hata çağırana yükselir; kabuk bildirir. */
export function donanim(seri: SeriYuzeyi, c: CihazAyarlari) {
  return {
    async teraziOku(): Promise<TeraziOkumasi> {
      return teraziCercevesiCoz(await seri.cerceveOku(c.TeraziComPort, c.TeraziBaud))
    },
    teraziSifirla: () => seri.yaz(c.TeraziComPort, c.TeraziBaud, TERAZI_SIFIRLA),
    gostergeYaz: (s1: string, s2: string) => seri.yaz(c.EkranComPort, c.EkranBaud, gostergeBaytlari(s1, s2)),
    gostergeTemizle: () => seri.yaz(c.EkranComPort, c.EkranBaud, GOSTERGE_TEMIZLE),
    // Çekmece portu açılırken baud verilmez; seri port varsayılanı 9600'dür.
    cekmeceAc: () => seri.yaz(c.CekmeceComPort, 9600, kickBaytlari(c.CekmeceKickHex)),
  }
}
