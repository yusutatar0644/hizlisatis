// Küresel hata yakalayıcı (Y7; Hızlı Satış `HataYakalayici` + `HataKaydi.Yakala`). Programda doğan
// beklenmedik hata ana sürece (`hata.bildir`) gider; ana süreç onu sunucunun hata kaydına
// (`sistem.HataKaydiServisi/Bildir`) iletir, ağ yokken bekletir ve tekrarını sınırlar. Sunucu
// reddi, ağ kesintisi ve iptal bildirilmez (süzme gövdede: `bildirilmeli`). Kullanıcı hatayı mesaj
// kutusunda görür. Rapora sır ve kişisel veri eklenmez: yalnız tür, mesaj, yer ve yığın gider.
import { mesajGoster } from '@/bilesen'
import { bildirilmeli } from '@/govde/oturum/hata-sinifi'
import type { HataRaporu } from '@/kopru-tipi'

/** Hatanın raporu (tür, mesaj, yer, yığın). */
export function hataRaporu(e: unknown, yer: string): HataRaporu {
  if (e instanceof Error) return { tur: e.name || 'Error', mesaj: e.message, yer, yigin: e.stack ?? '' }
  return { tur: typeof e, mesaj: String(e), yer, yigin: '' }
}

/** Çağıranın yeri: yığının çağıran çerçevesi (Hızlı Satış'ta derleyicinin verdiği yer). */
function cagiranYeri(): string {
  const satirlar = (new Error().stack ?? '').split('\n').map((s) => s.trim()).filter((s) => s.startsWith('at '))
  // 0: cagiranYeri, 1: hataYakala, 2: çağıran
  const s = satirlar[2] ?? ''
  const m = /^at (?:async )?([^\s(]+)/.exec(s)
  return m?.[1] ?? 'Pencere'
}

/**
 * Yakalanan hatayı bildirir (catch bloklarının ilk satırı; Hızlı Satış `HataKaydi.Yakala`).
 * Bildirilmeyen sınıf (sunucu reddi, ağ, iptal) sessizce geçer. Bildirim hatası yutulur:
 * bildirici ikinci hata doğurmaz. `yer` verilmezse çağıranın adı yığından alınır.
 */
export function hataYakala(e: unknown, yer?: string): void {
  if (!bildirilmeli(e)) return
  try {
    void window.hizlipos?.hata.bildir(hataRaporu(e, yer ?? cagiranYeri())).catch(() => {})
  } catch {
    /* köprü yoksa (test) bildirilmez */
  }
}

/** Yakalanmamış hata: bildirilir ve kullanıcıya mesaj kutusunda gösterilir. */
export function yakalanmamisHata(e: unknown, yer: string): void {
  if (!bildirilmeli(e)) return
  hataYakala(e, yer)
  const mesaj = e instanceof Error ? e.message || e.name : String(e)
  void mesajGoster({ mesaj, onem: 'hata' })
}

type OlayHedefi = Pick<Window, 'addEventListener' | 'removeEventListener'>

/** `window.onerror` ve `unhandledrejection` dinleyicilerini kurar; kaldırıcı döner. */
export function hataYakalayiciKur(hedef: OlayHedefi = window): () => void {
  const hata = (o: ErrorEvent) => yakalanmamisHata(o.error ?? new Error(o.message), 'Pencere')
  const red = (o: PromiseRejectionEvent) => yakalanmamisHata(o.reason, 'GozlenmeyenSoz')
  hedef.addEventListener('error', hata as EventListener)
  hedef.addEventListener('unhandledrejection', red as EventListener)
  return () => {
    hedef.removeEventListener('error', hata as EventListener)
    hedef.removeEventListener('unhandledrejection', red as EventListener)
  }
}
