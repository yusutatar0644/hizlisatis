// Ayar pencerelerinin ortak durumu (ArkaOfisDialog karşılığı): ileti bandı, meşgul örtüsü,
// sunucu işini koşturma ve yazmanın tek seferlik olması. Hata KODDAN okunur (G35); sunucunun
// Türkçe iletisi bantta aynen görünür.
import { useCallback, useRef, useState } from 'react'
import type { Onem } from '@/bilesen'
import { AyarHatasi } from '@/govde/ayar/hata'
import { AgHatasi, YetkiHatasi } from '@/tel/api/istemci'

export interface Bant {
  mesaj: string
  onem: Onem
}

export interface AyarPenceresiDurumu {
  bant: Bant | null
  bantGoster: (mesaj: string, onem?: Onem) => void
  bantKapat: () => void
  mesgul: boolean
  /** Sunucu işini koşturur: örtü + hata bandı. Başarıda true. */
  calistir: (is: () => Promise<void>, basari?: string) => Promise<boolean>
  /** Yazma tek seferdir: sürerken gelen ikinci istek hiç başlamaz ve false döner. */
  tekYazim: (is: () => Promise<void>, basari?: string) => Promise<boolean>
}

/** Bir hatayı bant iletisine ve önemine çevirir. */
export function hataBandi(e: unknown): Bant {
  if (e instanceof AyarHatasi) return { mesaj: e.message, onem: 'uyari' }
  if (e instanceof AgHatasi) return { mesaj: e.message, onem: 'uyari' }
  if (e instanceof YetkiHatasi) return { mesaj: e.message, onem: 'uyari' }
  return { mesaj: e instanceof Error ? e.message : String(e), onem: 'hata' }
}

export function useAyarPenceresi(): AyarPenceresiDurumu {
  const [bant, setBant] = useState<Bant | null>(null)
  const [mesgul, setMesgul] = useState(false)
  const yaziyor = useRef(false)

  const bantGoster = useCallback((mesaj: string, onem: Onem = 'uyari') => setBant({ mesaj, onem }), [])
  const bantKapat = useCallback(() => setBant(null), [])

  const calistir = useCallback(async (is: () => Promise<void>, basari?: string) => {
    setMesgul(true)
    try {
      await is()
      if (basari) setBant({ mesaj: basari, onem: 'basari' })
      return true
    } catch (e) {
      setBant(hataBandi(e))
      return false
    } finally {
      setMesgul(false)
    }
  }, [])

  const tekYazim = useCallback(
    async (is: () => Promise<void>, basari?: string) => {
      if (yaziyor.current) return false
      yaziyor.current = true
      try {
        return await calistir(is, basari)
      } finally {
        yaziyor.current = false
      }
    },
    [calistir],
  )

  return { bant, bantGoster, bantKapat, mesgul, calistir, tekYazim }
}
