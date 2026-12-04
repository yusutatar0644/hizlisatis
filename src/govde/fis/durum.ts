import type { YaziciHataKodu } from './hata'
import type { YaziciDili } from './kodlayici/index'
import type { Tasima } from './tasima'

/**
 * YAZICI DURUM SORGUSU ("Durum sorgusu sözleşmesi" — istemcilerde aynı; HizliPOS'ta
 * yalnız ESC/POS, Y10). Basmadan önce, taşıma okumayı destekliyorsa yazıcıya durum sorulur.
 * Yanıt toplam 1500 ms içinde gelmezse, taşıma okuyamıyorsa ya da yanıt
 * eksik/bozuksa sonuç `bilinmiyor` olur ve baskı sürer: durum sorgusu baskıyı
 * hiçbir zaman bloklamaz. Sonuç bayrak kümesidir; boş küme hazırdır.
 *
 * Sorgu baytları ve çözümleyiciler saftır; `durumSor` taşımayı kullanır.
 * Bit ve alan anlamları üretici belgelerinden alındı; gerçek cihaz kabulünde
 * doğrulanır, farklıysa sözleşme ve dört test birlikte düzeltilir.
 */
export type DurumBayragi = 'kagitYok' | 'kapakAcik' | 'duraklatildi' | 'sikisma'
export type YaziciDurumu = ReadonlySet<DurumBayragi> | 'bilinmiyor'

/** Bütün sorguların toplam bekleme süresi (ms). */
export const DURUM_ZAMAN_ASIMI_MS = 1500

export interface DurumSorgusu {
  baytlar: Uint8Array
  /** Biriken yanıt bu sorgu için tamam mı (erken bitiş). */
  tamam: (yanit: Uint8Array) => boolean
}

const enAzBirBayt = (y: Uint8Array) => y.length >= 1

/** Dil başına sorgular — sırayla gönderilir, her biri kendi yanıtını bekler. */
export const DURUM_SORGULARI: Readonly<Record<YaziciDili, readonly DurumSorgusu[]>> = {
  escpos: [
    { baytlar: Uint8Array.of(0x10, 0x04, 0x04), tamam: enAzBirBayt },
    { baytlar: Uint8Array.of(0x10, 0x04, 0x02), tamam: enAzBirBayt },
  ],
}

const bayrakli = (b: DurumBayragi[]): ReadonlySet<DurumBayragi> => new Set(b)

/** ESC/POS yanıt baytının sabit bitleri: bit 1 ve 4 bir, bit 0 ve 7 sıfır. */
const escposGecerli = (b: number | undefined): b is number => b !== undefined && (b & 0x93) === 0x12

/**
 * ESC/POS: `10 04 04` (rulo kâğıt sensörü) yanıtında `0x60` bitlerinden biri
 * kâğıt yok; `10 04 02` (çevrim dışı nedeni) yanıtında `0x04` kapak açık.
 * Eksik ya da sabit bitleri tutmayan yanıt `bilinmiyor`.
 */
export function escposDurumCoz(kagitBayti: number | undefined, cevrimDisiBayti: number | undefined): YaziciDurumu {
  if (!escposGecerli(kagitBayti) || !escposGecerli(cevrimDisiBayti)) return 'bilinmiyor'
  const s: DurumBayragi[] = []
  if (kagitBayti & 0x60) s.push('kagitYok')
  if (cevrimDisiBayti & 0x04) s.push('kapakAcik')
  return bayrakli(s)
}

/** Dilin sorgu yanıtlarını (DURUM_SORGULARI sırasıyla) çözer. */
export function durumCoz(dil: YaziciDili, yanitlar: readonly Uint8Array[]): YaziciDurumu {
  switch (dil) {
    case 'escpos':
      return escposDurumCoz(yanitlar[0]?.[0], yanitlar[1]?.[0])
  }
}

/**
 * Yazıcıya durumu sorar. Taşıma okumuyorsa, süre dolarsa, taşıma hata
 * verirse ya da yanıt çözülemezse `bilinmiyor` — hiçbir zaman yükselmez.
 * Süre bütün sorguların toplamıdır; taşımanın kendi beklemesi de bu sınırla
 * kesilir.
 */
export async function durumSor(t: Tasima, dil: YaziciDili, toplamMs = DURUM_ZAMAN_ASIMI_MS): Promise<YaziciDurumu> {
  const sorgula = t.sorgula?.bind(t)
  if (!sorgula) return 'bilinmiyor'
  const son = Date.now() + toplamMs
  let zamanlayici: ReturnType<typeof setTimeout> | undefined
  const sure = new Promise<null>((coz) => {
    zamanlayici = setTimeout(() => coz(null), Math.max(0, toplamMs))
  })
  try {
    const yanitlar: Uint8Array[] = []
    for (const s of DURUM_SORGULARI[dil]) {
      const kalan = son - Date.now()
      if (kalan <= 0) return 'bilinmiyor'
      const y = await Promise.race([sorgula(s.baytlar, kalan, s.tamam), sure])
      if (!y || !s.tamam(y)) return 'bilinmiyor'
      yanitlar.push(y)
    }
    return durumCoz(dil, yanitlar)
  } catch {
    return 'bilinmiyor'
  } finally {
    clearTimeout(zamanlayici)
  }
}

/**
 * Gönderimi durduran bayrağın hata kodu; hazır ya da bilinmiyorsa null.
 * Birden çok bayrakta önce fiziksel neden gösterilir: kapak, kâğıt, sıkışma,
 * en son duraklatma (çoğu zaman öncekilerin sonucudur).
 */
const ONCELIK: readonly DurumBayragi[] = ['kapakAcik', 'kagitYok', 'sikisma', 'duraklatildi']

export function durumHataKodu(d: YaziciDurumu): Extract<YaziciHataKodu, DurumBayragi> | null {
  if (d === 'bilinmiyor') return null
  return ONCELIK.find((b) => d.has(b)) ?? null
}

/** Yazıcılar ekranındaki durum adları. */
export const DURUM_ADLARI: Record<DurumBayragi, string> = {
  kagitYok: 'Kâğıt yok',
  kapakAcik: 'Kapak açık',
  duraklatildi: 'Duraklatılmış',
  sikisma: 'Kâğıt sıkışmış',
}

export const DURUM_HAZIR = 'Hazır'
export const DURUM_OKUNAMADI = 'Durum okunamadı (yazıcı bu bağlantıda durum bildirmiyor)'

/** Durumun kullanıcı metni ("Hazır", "Kâğıt yok, Kapak açık", …). */
export function durumMetni(d: YaziciDurumu): string {
  if (d === 'bilinmiyor') return DURUM_OKUNAMADI
  if (d.size === 0) return DURUM_HAZIR
  return ONCELIK.filter((b) => d.has(b))
    .map((b) => DURUM_ADLARI[b])
    .join(', ')
}
