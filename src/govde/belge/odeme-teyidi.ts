/**
 * Siparişin ödeme teyidi görünümü (G9, G20) — Web Ticari `lib/odeme-teyidi.ts`
 * ile aynı kural.
 *
 * Firmanın kendi internet satışında (Web, Sosyal) kart ya da havaleyle ödenen
 * sipariş, entegratörün ödeme teyidini bekler. Teyit gelmeden ya da ret
 * geldiyse sevk ve fatura kesimi sunucuda kapalıdır
 * (PAYMENT_CONFIRMATION_PENDING). İnsan oturumu teyit/ret YAPMAZ — o
 * entegratörün işidir; ekran yalnız durumu gösterir ve kesim eylemlerini
 * nedeniyle kapatır. Kapı Core'dadır.
 */

/** Sunucunun ödeme teyidi durumunun Türkçe görünümü. */
export type OdemeTeyidi = 'gerekmez' | 'bekliyor' | 'onaylandi' | 'reddedildi'

/**
 * Tel kodunu (OrderListItem.payment_confirmation: 0 gerekmez, 1 bekliyor,
 * 2 onaylandı, 3 reddedildi) görünüme çevirir. Bilinmeyen kod kesimi AÇMAZ.
 */
export function odemeTeyidiOku(kod: number | undefined): OdemeTeyidi {
  switch (kod ?? 0) {
    case 0:
      return 'gerekmez'
    case 2:
      return 'onaylandi'
    case 3:
      return 'reddedildi'
    default:
      return 'bekliyor'
  }
}

/** Rozet metni ve tonu; teyit gerekmeyen siparişte rozet yoktur. */
export const ODEME_TEYIDI_ROZETI: Readonly<Record<OdemeTeyidi, { etiket: string; ton: 'uyari' | 'basari' | 'yikici' } | null>> = {
  gerekmez: null,
  bekliyor: { etiket: 'Ödeme teyidi bekliyor', ton: 'uyari' },
  onaylandi: { etiket: 'Ödeme onaylandı', ton: 'basari' },
  reddedildi: { etiket: 'Ödeme reddedildi', ton: 'yikici' },
}

/** Sevk ve fatura kesimini kapatan neden; kesim açıksa null. */
export function odemeTeyidiKesimEngeli(t: OdemeTeyidi): string | null {
  if (t === 'bekliyor') return 'Ödeme teyidi bekleniyor — teyit gelmeden sevk ve fatura kesilmez'
  if (t === 'reddedildi') return 'Ödeme reddedildi — sipariş sevk edilmez ve faturalanmaz'
  return null
}
