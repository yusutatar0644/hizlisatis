// Bu kasanın yerel ayarları (YerelAyarlar): sunucuya gitmez, yerel depodadır. HizliPOS'ta kalan
// alanlar görünüm, renk paleti ve cari seçiminde tedarikçiler; çalışma modu, eşitleme aralıkları
// ve fiş yazıcısı alanları kapsam dışıdır (Y10) — fiş yazıcısı alanları yazıcı ayarlarında yazılır
// (`govde/yazdirma/ayarlar.ts`, `KASA_ANAHTARLARI`). Depo anahtarları Hızlı Satış `KasaAyarlari`
// özellik adlarıdır (önek yok). DOM ve Electron bilmez (Y3).
import type { Gorunum } from '@/bilesen/gorunum'
import { PALETLER } from '@/bilesen/paletler'

export const YEREL_ANAHTARLAR = { gorunum: 'Gorunum', palet: 'Palet', tedarikcileriGoster: 'TedarikcileriGoster' } as const

/** Hızlı Satış'ın `Mod` sıralaması: Sistem · Aydınlık · Karanlık. */
export type YerelGorunum = 'sistem' | 'aydinlik' | 'karanlik'

export interface YerelAyarlar {
  gorunum: YerelGorunum
  /** Palet kodu; boş = marka varsayılanı (fabrika paleti). */
  palet: string
  /** Cari seçiminde tedarikçiler de görünür. */
  tedarikcileriGoster: boolean
}

export const VARSAYILAN_YEREL: Readonly<YerelAyarlar> = Object.freeze({ gorunum: 'aydinlik', palet: '', tedarikcileriGoster: false })

/**
 * Depodaki `Gorunum` değeri: "aydinlik" · "karanlik" · boş = sistem. Hiç seçim yapılmamışsa (kayıt
 * yok) görünüm gündüzdür: işletim sistemi koyu temada olsa da program açık renkte açılır.
 */
function gorunumCoz(v: string | null | undefined): YerelGorunum {
  if (v == null) return VARSAYILAN_YEREL.gorunum
  const s = v.trim().toLowerCase()
  return s === 'aydinlik' ? 'aydinlik' : s === 'karanlik' ? 'karanlik' : 'sistem'
}

function mantiksal(v: string | null | undefined, varsayilan: boolean): boolean {
  if (v == null) return varsayilan
  const s = v.trim().toLowerCase()
  return s === 'true' || s === '1' ? true : s === 'false' || s === '0' ? false : varsayilan
}

export function yerelAyarOku(kayitlar: Readonly<Record<string, string | null | undefined>>): YerelAyarlar {
  return {
    gorunum: gorunumCoz(kayitlar[YEREL_ANAHTARLAR.gorunum]),
    palet: (kayitlar[YEREL_ANAHTARLAR.palet] ?? '').trim(),
    tedarikcileriGoster: mantiksal(kayitlar[YEREL_ANAHTARLAR.tedarikcileriGoster], VARSAYILAN_YEREL.tedarikcileriGoster),
  }
}

/** Depoya yazılacak anahtar/değerler (Hızlı Satış yazımı: "True"/"False", görünüm "aydinlik"/"karanlik"/""). */
export function yerelAyarKayitlari(a: YerelAyarlar): Record<string, string> {
  return {
    [YEREL_ANAHTARLAR.gorunum]: a.gorunum === 'aydinlik' ? 'aydinlik' : a.gorunum === 'karanlik' ? 'karanlik' : '',
    [YEREL_ANAHTARLAR.palet]: a.palet.trim(),
    [YEREL_ANAHTARLAR.tedarikcileriGoster]: a.tedarikcileriGoster ? 'True' : 'False',
  }
}

/** Seçilen görünüm kipinin bileşen setindeki karşılığı (Gündüz · Gece · Sistem). */
export function gorunumKipi(g: YerelGorunum): Gorunum {
  return g === 'aydinlik' ? 'gunduz' : g === 'karanlik' ? 'gece' : 'sistem'
}

/** Palet seçenekleri: marka varsayılanı (boş kod) + yedi palet. */
export function paletSecenekleri(): ReadonlyArray<{ kod: string; etiket: string }> {
  return PALETLER.map((p) => ({ kod: p.kod, etiket: p.etiket }))
}
