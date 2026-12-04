// Yeniden gönderim düğmesinin geri sayımı (Hızlı Satış DispatcherTimer + GeriSayim): kalan süre
// saatten hesaplanır (gövde `GeriSayim`), zamanlayıcı yalnız ekranı tazeler.
import { GeriSayim } from '@/govde/oturum/eposta'
import { useCallback, useEffect, useRef, useState } from 'react'

export function useGeriSayim(ilkSaniye = 0): { kalan: number; baslat: (saniye: number) => void } {
  const sayim = useRef<GeriSayim | null>(null)
  if (sayim.current === null) {
    sayim.current = new GeriSayim()
    sayim.current.baslat(ilkSaniye, Date.now())
  }
  const [kalan, setKalan] = useState(() => sayim.current!.kalan(Date.now()))
  const [surum, setSurum] = useState(0)

  useEffect(() => {
    const s = sayim.current!
    setKalan(s.kalan(Date.now()))
    if (s.bitti(Date.now())) return
    const z = setInterval(() => {
      const k = s.kalan(Date.now())
      setKalan(k)
      if (k === 0) clearInterval(z)
    }, 1000)
    return () => clearInterval(z)
  }, [surum])

  const baslat = useCallback((saniye: number) => {
    sayim.current!.baslat(saniye, Date.now())
    setSurum((x) => x + 1)
  }, [])

  return { kalan, baslat }
}
