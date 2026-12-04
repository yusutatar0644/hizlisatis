// Doğrudan baskının sonucu ve kararı (Hızlı Satış `DogrudanBaski` aynası):
//
//   bağlanılamadı / yazıcı bulunamadı (bayt gitmedi)  → "Yeniden dene" / "Sistem yazıcısıyla yazdır" / "Vazgeç"
//   genişlik, uzunluk ya da görüntü engeli (gönderim yok) → "Sistem yazıcısıyla yazdır" / "Vazgeç"
//   durum engeli (kâğıt yok, kapak açık…)             → yalnız mesaj, gönderim yok
//   gönderim başladıktan sonra hata                   → "Baskı yarım kalmış olabilir…", tekrar ve sistem yazdırması YOK
//
// Kendiliğinden başka yola geçilmez: karar kullanıcıdadır. Yazdırma hatası satışı
// ve kaydı etkilemez; çağıran hatayı gösterir, belge kayıtlı kalır.
import { t } from '@/metin'

export type BaskiSonucTuru =
  /** Gönderim tamamlandı. */
  | 'tamam'
  /** Yazıcı seçilmedi, bulunamadı ya da bağlanılamadı: iş baytı gitmedi. */
  | 'baglanamadi'
  /** Görüntü hazırlanamadı ya da genişlik/uzunluk engeli: gönderim yapılmadı. */
  | 'engellendi'
  /** Yazıcı hazır değil (kâğıt yok, kapak açık…): gönderim yapılmadı. */
  | 'durumEngeli'
  /** Gönderim başladıktan sonra kopma ya da hata: iş yarım gitmiş olabilir. */
  | 'yarimKalmis'
  /** Bu cihazda Fiş / Rulo yazıcısı tanımlı değil. */
  | 'yaziciYok'

export interface BaskiSonucu {
  tur: BaskiSonucTuru
  /** Kullanıcıya gösterilecek mesaj. */
  mesaj: string
  /** Ekranda ve günlükte görünen yazıcı adı. */
  yaziciAdi: string
  /** Günlük için teknik ayrıntı. */
  ayrinti: string
}

export const YARIM_KALMIS_MESAJI = 'Baskı yarım kalmış olabilir; yazıcıyı kontrol edip gerekirse yeniden basın.'

export function baskiBasarili(s: BaskiSonucu): boolean {
  return s.tur === 'tamam'
}

/** "Sistem yazıcısıyla yazdır" sunulur mu: iş baytı gitmedi ve engel yazıcının durumu değil. */
export function sistemSecenegiVar(s: BaskiSonucu): boolean {
  return s.tur === 'baglanamadi' || s.tur === 'engellendi'
}

/** "Yeniden dene" sunulur mu (yalnız bağlantı hatası). */
export function yenidenDenenebilir(s: BaskiSonucu): boolean {
  return s.tur === 'baglanamadi'
}

export function tamamSonucu(yaziciAdi: string): BaskiSonucu {
  return { tur: 'tamam', mesaj: '', yaziciAdi, ayrinti: '' }
}

/** Görüntü hazırlığında ya da genişlik/uzunluk denetiminde duran baskı (gönderim yok). */
export class BaskiEngeli extends Error {
  constructor(mesaj: string, neden?: unknown) {
    super(mesaj)
    this.name = 'BaskiEngeli'
    if (neden !== undefined) (this as { cause?: unknown }).cause = neden
  }
}

/** Yazıcı hedefi çözülemediği için bayt gitmedi (profil eksik, port yok). */
export class BaglantiYok extends Error {
  constructor(mesaj: string) {
    super(mesaj)
    this.name = 'BaglantiYok'
  }
}

/** Köprü hata iletisinden ("Error invoking remote method …: Error: …") asıl metni ayıklar. */
export function kopruHataMetni(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e)
  return m.replace(/^Error invoking remote method '[^']*':\s*(Error:\s*)?/, '')
}

// Bayt gitmeden doğan hatalar (ana süreç `yazici.ts`/`seri.ts` iletileri). Tanınmayan hata
// gönderim sırasında doğmuş SAYILIR: bilinmeyende tekrar sunmak çift çıktı riskidir.
const BAGLANTI_IPUCLARI = ['bağlanılamadı', 'Port açılamadı', 'ham gönderim bu sistemde kullanılamıyor', 'adresi geçersiz', 'yazıcı adı boş', 'ayarı geçersiz']

/** Hatayı sınıflar (bkz. dosya başı). */
export function baskiSinifla(e: unknown, yaziciAdi = ''): BaskiSonucu {
  if (e instanceof BaskiEngeli) return { tur: 'engellendi', mesaj: e.message, yaziciAdi, ayrinti: e.message }
  if (e instanceof BaglantiYok) return { tur: 'baglanamadi', mesaj: e.message, yaziciAdi, ayrinti: e.message }
  const metin = kopruHataMetni(e)
  if (BAGLANTI_IPUCLARI.some((i) => metin.includes(i))) return { tur: 'baglanamadi', mesaj: metin, yaziciAdi, ayrinti: metin }
  return { tur: 'yarimKalmis', mesaj: YARIM_KALMIS_MESAJI, yaziciAdi, ayrinti: metin }
}

export type BaskiSecimi = 'vazgec' | 'yenidenDene' | 'sistem'

export interface BaskiAkisi {
  /** Son doğrudan deneme. */
  son: BaskiSonucu
  /** Kullanıcı "Sistem yazıcısıyla yazdır"ı seçti. */
  sistemeGecildi: boolean
  /** Sistem yazdırması hatasız gönderildi. */
  sistemBasarili: boolean
  /** Bu cihazda o tipin yazıcısı yok: doğrudan denenmeden sistem yazdırmasına gidildi. */
  eslemeYok: boolean
  /** Sistem yazdırması denenip başarısız olduysa nedeni. */
  sistemHatasi?: string
}

/** Bir akışın sonunda çıktı basıldı mı (doğrudan ya da sistem yazdırmasıyla). */
export function basildiMi(a: BaskiAkisi): boolean {
  return a.sistemeGecildi ? a.sistemBasarili : baskiBasarili(a.son)
}

/**
 * Akış: doğrudan dener; bağlantı ya da engel hatasında kullanıcıya sorar —
 * "Yeniden dene" (yalnız bağlantı hatasında) yeniden dener, "Sistem yazıcısıyla
 * yazdır" `sistem`'i çağırır, "Vazgeç" durur. Durum engeli ve yarım kalmış
 * gönderim SORULMAZ, yinelenmez ve sisteme geçmez.
 */
export async function baskiAkisi(
  dogrudan: () => Promise<BaskiSonucu>,
  sor: (s: BaskiSonucu) => Promise<BaskiSecimi>,
  sistem: () => Promise<boolean>,
): Promise<BaskiAkisi> {
  for (;;) {
    const s = await dogrudan()
    if (baskiBasarili(s) || !sistemSecenegiVar(s)) return { son: s, sistemeGecildi: false, sistemBasarili: false, eslemeYok: false }
    const secim = await sor(s)
    if (secim === 'yenidenDene' && yenidenDenenebilir(s)) continue
    if (secim === 'sistem') return { son: s, sistemeGecildi: true, sistemBasarili: await sistem(), eslemeYok: false }
    return { son: s, sistemeGecildi: false, sistemBasarili: false, eslemeYok: false }
  }
}

export interface BaskiSorusuSecenegi {
  kod: BaskiSecimi
  metin: string
}

/** Üç seçenekli sorunun içeriği: UI (`src/kabuk/cihaz/BaskiSecimiKatmani`) yalnız bunu çizer. */
export interface BaskiSorusu {
  baslik: string
  mesaj: string
  /** Soldan sağa: Yeniden dene (varsa), Sistem yazıcısıyla yazdır, Vazgeç. */
  secenekler: BaskiSorusuSecenegi[]
}

/** Sonuca göre soru: bağlantı hatasında üç, engelde iki seçenek (Hızlı Satış `BaskiSecimiIstemi`). */
export function baskiSorusu(s: BaskiSonucu): BaskiSorusu {
  const secenekler: BaskiSorusuSecenegi[] = []
  if (yenidenDenenebilir(s)) secenekler.push({ kod: 'yenidenDene', metin: t('Yazici.Secim.YenidenDene') })
  secenekler.push({ kod: 'sistem', metin: t('Yazici.Secim.Sistem') })
  secenekler.push({ kod: 'vazgec', metin: t('Yazici.Secim.Vazgec') })
  return { baslik: t('Yazici.Secim.BaslikRulo'), mesaj: s.mesaj, secenekler }
}
