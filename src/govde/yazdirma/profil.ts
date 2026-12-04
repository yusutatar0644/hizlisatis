// Fiş / Rulo yazıcısı profili (Hızlı Satış `YaziciProfili` aynası). Profil cihaza
// aittir: cihaz ayarlarında `cihaz.FisYaziciProfili` anahtarında JSON olarak
// durur (Y4). Boş ya da bozuk kayıt varsayılan davranıştır: ESC/POS metin +
// Kasa Ayarları'ndaki yazıcı. HizliPOS'ta etiket yoktur (Y10): barkod yazıcısı
// profili, ZPL/CPCL/TSPL dilleri ve etiket ölçüleri bu modelde bulunmaz.

export type YaziciDili = 'WindowsCizimi' | 'EscPosMetin' | 'EscPosGrafik'
export type YaziciBaglantisi = 'KasaAyari' | 'WindowsYazicisi' | 'Ag' | 'BluetoothCom'

/** Profil kayıt anahtarı (cihaz ayarı; `cihaz.` önekini depo katmanı ekler). */
export const FIS_PROFIL_ANAHTARI = 'FisYaziciProfili'

export const VARSAYILAN_PORT = 9100
export const VARSAYILAN_DPI = 203
export const VARSAYILAN_BAUD = 9600

export const YAZICI_DILLERI: readonly YaziciDili[] = ['EscPosMetin', 'EscPosGrafik', 'WindowsCizimi']
export const YAZICI_BAGLANTILARI: readonly YaziciBaglantisi[] = ['KasaAyari', 'WindowsYazicisi', 'Ag', 'BluetoothCom']
export const DPILER: readonly number[] = [203, 300, 600]

export interface YaziciProfili {
  dil: YaziciDili
  baglanti: YaziciBaglantisi
  /** Windows yazıcı kuyruğunun adı. */
  windowsAdi: string
  /** Ağ yazıcısının IP'si ya da adı. */
  adres: string
  port: number
  /** Seri port yolu ("COM5"). */
  comPort: string
  baud: number
  dpi: number
  /** Basım genişliği (nokta); 0 = otomatik. */
  genislikNokta: number
}

/** Bugünkü davranış: ESC/POS metin, Kasa Ayarları'ndaki yazıcı. */
export const FIS_VARSAYILANI: Readonly<YaziciProfili> = Object.freeze({
  dil: 'EscPosMetin',
  baglanti: 'KasaAyari',
  windowsAdi: '',
  adres: '',
  port: VARSAYILAN_PORT,
  comPort: '',
  baud: VARSAYILAN_BAUD,
  dpi: VARSAYILAN_DPI,
  genislikNokta: 0,
})

/** Kasa Ayarları'ndaki fiş yazıcısı alanları (profil "Kasa ayarlarındaki yazıcı" ise bunlar kullanılır). */
export interface KasaYaziciAyari {
  /** Windows yazıcı adı. */
  fisYazicisi: string
  /** Ağ yazıcısı adresi. */
  fisYaziciAdresi: string
  fisYaziciPort: number
  /** 58 ya da 80. */
  fisGenislikMm: number
}

export const KASA_YAZICI_VARSAYILANI: Readonly<KasaYaziciAyari> = Object.freeze({
  fisYazicisi: '',
  fisYaziciAdresi: '',
  fisYaziciPort: VARSAYILAN_PORT,
  fisGenislikMm: 80,
})

function tamSayi(v: unknown, varsayilan: number): number {
  if (typeof v === 'number' && Number.isInteger(v)) return v
  if (typeof v === 'string' && /^-?\d+$/.test(v.trim())) return Number(v)
  return varsayilan
}

function metin(v: unknown): string {
  return typeof v === 'string' ? v : ''
}

/** Depodaki JSON'u okur; boş ya da bozuk kayıt varsayılanı döner. Bilinmeyen alan (eski etiket alanları) yok sayılır. */
export function profilOku(ham: string | null | undefined): YaziciProfili {
  if (!ham || ham.trim() === '') return { ...FIS_VARSAYILANI }
  let o: unknown
  try {
    o = JSON.parse(ham)
  } catch {
    return { ...FIS_VARSAYILANI }
  }
  if (typeof o !== 'object' || o === null || Array.isArray(o)) return { ...FIS_VARSAYILANI }
  const k = o as Record<string, unknown>
  const dil = YAZICI_DILLERI.find((d) => d === k.Dil)
  const baglanti = YAZICI_BAGLANTILARI.find((b) => b === k.Baglanti)
  // Tanınmayan dil (eski kayıttaki Zpl/Cpcl/Tspl) sessizce başka dile çevrilmez: kayıt bozuk sayılır.
  if (!dil || !baglanti) return { ...FIS_VARSAYILANI }
  return {
    dil,
    baglanti,
    windowsAdi: metin(k.WindowsAdi),
    adres: metin(k.Adres),
    port: tamSayi(k.Port, VARSAYILAN_PORT),
    comPort: metin(k.ComPort),
    baud: tamSayi(k.Baud, VARSAYILAN_BAUD),
    dpi: tamSayi(k.Dpi, VARSAYILAN_DPI),
    genislikNokta: tamSayi(k.GenislikNokta, 0),
  }
}

/** Profil varsayılana eşit mi. */
export function varsayilanMi(p: YaziciProfili): boolean {
  const v = FIS_VARSAYILANI
  return (
    p.dil === v.dil &&
    p.baglanti === v.baglanti &&
    p.windowsAdi === v.windowsAdi &&
    p.adres === v.adres &&
    p.port === v.port &&
    p.comPort === v.comPort &&
    p.baud === v.baud &&
    p.dpi === v.dpi &&
    p.genislikNokta === v.genislikNokta
  )
}

/** Depoya yazılacak değer: varsayılana eşit profil BOŞ yazılır (eski kurulumla aynı kayıt); alanlar Hızlı Satış adlarıyla. */
export function profilYaz(p: YaziciProfili): string {
  if (varsayilanMi(p)) return ''
  return JSON.stringify({
    Dil: p.dil,
    Baglanti: p.baglanti,
    WindowsAdi: p.windowsAdi,
    Adres: p.adres,
    Port: p.port,
    ComPort: p.comPort,
    Baud: p.baud,
    Dpi: p.dpi,
    GenislikNokta: p.genislikNokta,
  })
}

/** Ağ adresi: IP (v4/v6) ya da DNS adı; boşluk, şema ve port içeren metin geçersizdir. */
export function adresGecerliMi(adres: string | null | undefined): boolean {
  const a = (adres ?? '').trim()
  if (a === '' || /[\s/\\@]/.test(a)) return false
  if (/^\d+\.\d+\.\d+\.\d+$/.test(a)) return a.split('.').every((p) => Number(p) <= 255)
  if (a.includes(':')) return /^[0-9a-fA-F:]+$/.test(a) // IPv6
  return a.length <= 253 && a.split('.').every((e) => /^[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(e))
}

/** Profil geçerli mi; değilse kullanıcıya gösterilecek Türkçe gerekçe. */
export function profilHatasi(p: YaziciProfili): string | null {
  if (!YAZICI_DILLERI.includes(p.dil)) return 'Yazıcı dili tanınmıyor.'
  if (!YAZICI_BAGLANTILARI.includes(p.baglanti)) return 'Yazıcı bağlantısı tanınmıyor.'
  if (p.dil === 'WindowsCizimi' && p.baglanti !== 'WindowsYazicisi' && p.baglanti !== 'KasaAyari')
    return 'Windows çizimi yalnız Windows yazıcısıyla kullanılır; ağ ya da Bluetooth için yazıcının dilini seçin.'
  if (p.dpi < 100 || p.dpi > 1200) return 'Çözünürlük 100–1200 dpi arasında olmalı (çoğu yazıcıda 203).'
  if (p.genislikNokta < 0 || p.genislikNokta > 4096) return 'Basım genişliği 0–4096 nokta arasında olmalı (0 = otomatik).'
  switch (p.baglanti) {
    case 'WindowsYazicisi':
      if (p.windowsAdi.trim() === '') return 'Windows yazıcısının adını seçin.'
      break
    case 'Ag':
      if (!adresGecerliMi(p.adres)) return `Ağ yazıcısı adresi geçersiz: '${p.adres}' (örn. 192.168.1.50).`
      if (p.port < 1 || p.port > 65535) return 'Yazıcı portu 1-65535 arasında olmalı (çoğu yazıcıda 9100).'
      break
    case 'BluetoothCom':
      if (p.comPort.trim() === '') return 'Bluetooth yazıcının seri portunu (COM) seçin.'
      if (p.baud < 300 || p.baud > 921600) return 'Baud hızı 300–921600 arasında olmalı (çoğu Bluetooth yazıcıda 9600 ya da 115200).'
      break
    default:
      break
  }
  return null
}

const DIL_ADLARI: Record<YaziciDili, string> = {
  WindowsCizimi: 'Windows çizimi',
  EscPosMetin: 'ESC/POS metin',
  EscPosGrafik: 'ESC/POS grafik',
}

export function dilAdi(d: YaziciDili): string {
  return DIL_ADLARI[d]
}

/** Raster (1 bit görüntü) kodlayan dil mi. */
export function rasterMi(p: Pick<YaziciProfili, 'dil'>): boolean {
  return p.dil === 'EscPosGrafik'
}

/**
 * Profilin köprü hedefi (`ag:host:port`, `windows:<ad>`, `seri:<yol>:<baud>`).
 * "Kasa ayarlarındaki yazıcı" bağlantısında sıra: ağ adresi, Windows adı; ikisi de
 * boşsa hedef yoktur (null) — Hızlı Satış'ın dosyaya yazma yolu HizliPOS'ta yoktur.
 */
export function profilHedefi(p: YaziciProfili, kasa: KasaYaziciAyari = KASA_YAZICI_VARSAYILANI): string | null {
  switch (p.baglanti) {
    case 'Ag':
      return `ag:${p.adres.trim()}:${p.port}`
    case 'BluetoothCom':
      return `seri:${p.comPort.trim()}:${p.baud}`
    case 'WindowsYazicisi':
      return p.windowsAdi.trim() === '' ? null : `windows:${p.windowsAdi.trim()}`
    default: {
      const adres = kasa.fisYaziciAdresi.trim()
      if (adres !== '') return `ag:${adres}:${kasa.fisYaziciPort}`
      const ad = kasa.fisYazicisi.trim()
      return ad !== '' ? `windows:${ad}` : null
    }
  }
}

/** Sistem yazdırmasında (Windows çizimi, A4) kullanılacak yazıcı adı; yoksa null (varsayılan yazıcı). */
export function profilSistemYazicisi(p: YaziciProfili, kasa: KasaYaziciAyari = KASA_YAZICI_VARSAYILANI): string | null {
  if (p.baglanti === 'WindowsYazicisi') return p.windowsAdi.trim() || null
  if (p.baglanti === 'KasaAyari') return kasa.fisYazicisi.trim() || null
  return null
}

/** Bağlantının ekran adı: Windows yazıcı adı, "tcp://adres:port" ya da COM portu. */
export function baglantiAdi(p: YaziciProfili, kasa: KasaYaziciAyari = KASA_YAZICI_VARSAYILANI): string {
  const h = profilHedefi(p, kasa)
  if (!h) return 'Kasa ayarları'
  if (h.startsWith('ag:')) return 'tcp://' + h.slice(3)
  if (h.startsWith('windows:')) return h.slice(8)
  const [, yol] = h.split(':')
  return yol ?? h
}

/** Ekranda gösterilen kısa özet ("ESC/POS grafik · tcp://192.168.1.50:9100"). */
export function profilOzeti(p: YaziciProfili, kasa: KasaYaziciAyari = KASA_YAZICI_VARSAYILANI): string {
  return `${dilAdi(p.dil)} · ${baglantiAdi(p, kasa)}`
}

/** Raster dilde görüntü eni (nokta) profilin basım genişliğini aşıyor mu; aşıyorsa Türkçe engel metni. */
export function genislikEngeli(kagitMm: number, goruntuGenisligi: number, p: YaziciProfili): string | null {
  if (p.genislikNokta <= 0 || p.dil === 'EscPosMetin') return null
  if (goruntuGenisligi <= p.genislikNokta) return null
  const basilabilir = kagitMm <= 58 ? 48 : 72
  const yaziciMm = p.genislikNokta / (p.dpi === 203 ? 8 : p.dpi / 25.4)
  const g = (mm: number) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 }).format(mm)
  return `Şablon ${g(basilabilir)} mm, yazıcı en çok ${g(yaziciMm)} mm basar. Şablonu ya da yazıcı ayarını düzeltin.`
}
