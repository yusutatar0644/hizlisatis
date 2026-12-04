/**
 * MAĞAZA ODAĞI — Admin'in okuma görüşünü tek mağazaya daraltması.
 *
 * Admin her mağazayı konsolide görür (G21). Odak seçildiğinde her Connect
 * isteğine `X-Magaza-Odak: <mağaza uid>` başlığı eklenir; sunucu bunu YALNIZ
 * Admin için okur, liste ve rapor süzgecini o mağazaya çeker (magazaSuzgeci).
 * Yazma damgası değişmez: Admin yine kendi mağazası adına yazar.
 *
 * Değer burada bellekte durur; kalıcılığı (localStorage) head'in işidir —
 * ortak paket tarayıcı deposuna dokunmaz (RN'de yoktur).
 */

let odak = ''

/** Seçili odak (mağaza uid'i); boş = konsolide. */
export function magazaOdak(): string {
  return odak
}

/** Odağı ayarlar; boş string konsolideye döner. Sorgu önbelleğini çağıran tazeler. */
export function magazaOdakAyarla(uid: string): void {
  odak = (uid ?? '').trim()
}

/** Sunucunun okuduğu başlık adı (interceptor.MagazaOdakHeader ile aynı). */
export const MAGAZA_ODAK_BASLIGI = 'X-Magaza-Odak'
