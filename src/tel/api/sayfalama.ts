/**
 * Cari liste uçlarının SAYFA DÖNGÜSÜ.
 *
 * Sunucu tek sayfada en çok 1000 satır verir (cari_depo.go kelepçesi —
 * tek istekte sınırsız satır, tel boyutunu ve belleği patlatmasın diye).
 * İstemciler eskiden tek sayfa çekip bırakıyordu: 20.000 müşterisi olan
 * tenant listede 1.000 kayıt görüyordu — geri kalanı HİÇ istenmiyordu.
 *
 * Bu yardımcı kısa sayfa gelene dek arka arkaya çeker. Grid'ler zaten
 * sanallaştırılmış (react-virtual) ve süzme istemcide; 20-30 bin satır
 * sorunsuz taşınır. İleride sunucu taraflı arama/sayfalama gerekirse bu
 * fonksiyonun ÇAĞIRANLARI değişir, sözleşme değişmez.
 */

/** Sunucunun sayfa kelepçesiyle AYNI değer — daha büyüğü istemek boşunadır. */
export const CARI_SAYFA_BOYU = 1000

/** Bir sayfanın satırları ve sonraki sayfa belirteci (boş = son sayfa). */
export interface SayfaSonucu<T> {
  satirlar: T[]
  sonrakiBelirtec: string
}

/**
 * getir(pageToken, pageSize) ile sayfaları, sunucu "sonraki belirteç" boş
 * dönene dek toplar (sözleşme: `page_size` + `page_token` →
 * `next_page_token`). Sayfalar SIRAYLA istenir (paralel değil): belirteç bir
 * öncekinin yanıtından gelir.
 */
export async function tumSayfalar<T>(
  getir: (pageToken: string, pageSize: number) => Promise<SayfaSonucu<T>>,
): Promise<T[]> {
  const hepsi: T[] = []
  let belirtec = ''
  for (;;) {
    const parca = await getir(belirtec, CARI_SAYFA_BOYU)
    hepsi.push(...parca.satirlar)
    if (!parca.sonrakiBelirtec) return hepsi
    belirtec = parca.sonrakiBelirtec
  }
}

// ---- Numaralı sayfa görünümü (belirteç zinciri) ----
//
// Ekranlar "N. sayfa" ister; sözleşme yalnız ileri belirteç verir. Her süzgeç
// anahtarı için sayfa başı belirteçleri sunucunun ürettiği sırayla öğrenilir
// ve saklanır: ileri/geri gezinti ek istek istemez, atlama ara sayfaları
// SIRAYLA ister (belirteç bir öncekinin yanıtındadır).

const belirtecZincirleri = new Map<string, string[]>()
const EN_COK_ZINCIR = 40

/**
 * `sayfa` (1 tabanlı) için `getir(belirteç)` çağırır. `anahtar` süzgeci ve
 * sayfa boyunu tanımlar (süzgeç değişince zincir yeniden kurulur). Sunucu
 * son sayfadan ötesi istenirse son sayfa döner.
 */
export async function numarali<R>(
  anahtar: string,
  sayfa: number,
  getir: (pageToken: string) => Promise<R>,
  sonraki: (yanit: R) => string,
): Promise<R> {
  let zincir = belirtecZincirleri.get(anahtar)
  if (!zincir) {
    if (belirtecZincirleri.size >= EN_COK_ZINCIR) belirtecZincirleri.delete(belirtecZincirleri.keys().next().value as string)
    zincir = ['']
    belirtecZincirleri.set(anahtar, zincir)
  }
  // Hedef sayfanın belirteci bilinene dek ara sayfaları sırayla ilerle.
  while (zincir.length < sayfa) {
    const ara = await getir(zincir[zincir.length - 1])
    const sonrakiBelirtec = sonraki(ara)
    if (!sonrakiBelirtec) return ara // son sayfa: ötesi yok
    zincir.push(sonrakiBelirtec)
  }
  const yanit = await getir(zincir[sayfa - 1])
  const n = sonraki(yanit)
  if (n) zincir[sayfa] = n
  else zincir.length = Math.min(zincir.length, sayfa)
  return yanit
}

/** Test/çıkış için zincirleri sıfırlar (oturum ya da firma değişince). */
export function sayfaZincirleriniSifirla(): void {
  belirtecZincirleri.clear()
}
