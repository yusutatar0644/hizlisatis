/**
 * Oturum bağlamı izleyicisi (G55): Ben hemen, sonra düzenli aralıkla ve
 * pencere yeniden görünür/odaklı olunca sorulur. Aynı anda tek sorgu yürür;
 * hata yutulur (oturum düşmesini ana süreç ayrıca bildirir).
 */

export interface IzleyiciSecenekleri {
  /** Ben'i sorar. */
  sor: () => Promise<unknown>
  /** Düzenli aralık; varsayılan 5 dakika. */
  aralikMs?: number
  /** Görünürlük/odak olayları; yoksa yalnız zamanlayıcı. */
  hedef?: {
    pencere?: Pick<Window, 'addEventListener' | 'removeEventListener'>
    belge?: Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState'>
  }
  /** Hemen sorulsun mu; varsayılan evet. */
  hemen?: boolean
}

export const IZLEME_ARALIGI_MS = 5 * 60_000

/** İzlemeyi başlatır; durdurucu döner. */
export function oturumIzle(s: IzleyiciSecenekleri): () => void {
  let suruyor = false
  let durdu = false
  const tetikle = () => {
    if (durdu || suruyor) return
    suruyor = true
    s.sor()
      .catch(() => {})
      .finally(() => {
        suruyor = false
      })
  }
  const zaman = setInterval(tetikle, s.aralikMs ?? IZLEME_ARALIGI_MS)
  const pencere = s.hedef?.pencere
  const belge = s.hedef?.belge
  const gorunurluk = () => {
    if (!belge || belge.visibilityState === 'visible') tetikle()
  }
  pencere?.addEventListener('focus', tetikle)
  belge?.addEventListener('visibilitychange', gorunurluk)
  if (s.hemen !== false) tetikle()
  return () => {
    durdu = true
    clearInterval(zaman)
    pencere?.removeEventListener('focus', tetikle)
    belge?.removeEventListener('visibilitychange', gorunurluk)
  }
}
