import { fisHtml } from './cizim/fis-html'
import { ruloBelgeEngeli } from './cizim/fis'
import type { FisCiktisi } from './cizim/fis-sablon'
import { ruloResimleriniHazirla, type RuloResimCozucu } from './cizim/rulo-resim'
import type { FisYazisi } from './cizim/yazi-tipi'
import { YaziciHatasi } from './hata'

/**
 * RULO BELGE BASKISININ SAF PARÇASI — rulo şablonlu makbuz ve evrakın (fatura,
 * irsaliye, sipariş, teklif) hazırlığı ve sistem yazdırması HTML'i.
 *
 * Kaynakta bu dosya baskı yönlendirmesini de (yazıcı eşlemesi, WebUSB/
 * WebBluetooth taşıması, "Yeniden dene / Sistem yazıcısıyla yazdır" akışı)
 * yürütüyordu. HizliPOS'ta taşıma ana süreçtedir ve yönlendirme Hızlı Satış
 * Programı'nın üç seçenekli sorusuyla kabukta kurulur; gövdede yalnız
 * yönlendirmeden bağımsız parça kalır:
 *
 *   - resim satırlarının resimleri çizimden hemen sonra, yerleşimden ve
 *     uzunluk denetiminden ÖNCE çözülür (cizim/rulo-resim.ts); okunamayan
 *     resim basılmaz, baskı sürer;
 *   - sistem yazdırması rulo görüntüsüyle, kâğıt genişliğinde yapılır
 *     (fis-html.ts) ve 2000 mm sınırına tabidir (203 dpi sayılır).
 */
export interface RuloHazirligi {
  cikti: FisCiktisi
  /** Sistem yazdırma penceresinin başlığı ("Tahsilat Makbuzu MRK-TM-2026-000184"). */
  baslik: string
}

/** Rulo çıktısının resimlerini çözer; hazırlığı olduğu gibi döner. */
export async function ruloHazirla(hazirla: () => Promise<RuloHazirligi>, cozucu?: RuloResimCozucu): Promise<RuloHazirligi> {
  const h = await hazirla()
  await ruloResimleriniHazirla(h.cikti.satirlar, cozucu)
  return h
}

/** Sistem yazdırmasının engeli (203 dpi, yalnız 2000 mm sınırı); yoksa null. */
export function ruloSistemEngeli(c: FisCiktisi): string | null {
  return ruloBelgeEngeli({ kagitMm: c.kagitMm, ruloBelge: c.ruloBelge, satirlar: c.satirlar }, 203)
}

/**
 * Rulo çıktısının sistem yazdırması HTML'i; 2000 mm'yi aşan rulo belgede
 * YaziciHatasi('uzunluk'). `yazi` Fiş / Rulo yazıcısı profilinin glif
 * yazısıdır (yoksa DejaVu Sans Mono Kalın).
 */
export function ruloSistemHtml(c: FisCiktisi, baslik: string, yazi?: FisYazisi): string {
  const engel = ruloSistemEngeli(c)
  if (engel) throw new YaziciHatasi('uzunluk', undefined, engel)
  return fisHtml(c.satirlar, c.kagitMm, c.sutun, baslik, yazi)
}
