// Arka ofis penceresinin iş durumu: Hızlı Satış `ArkaOfisDialog`'unun bant + meşgul örtüsü +
// `CalistirAsync` / `TekYazimAsync` / `AlanUyarisi` / `SecimVarMi` karşılığı (kanca).
//
// - `calistir(is, basari?)`: örtüyü açar, hatayı Türkçe bantta gösterir; başarıda true.
// - `tekYazim(is, basari?)`: yazma TEK SEFERDİR — sürerken gelen ikinci istek hiç başlamaz (false).
// - `alanUyarisi(mesaj, ...anahtarlar)`: eksik alan uyarısı; `alanDegisti(anahtar)` çağrılınca düşer.
// - `secimVarMi(secili)`: seçim yoksa "Önce listeden bir satır seçin." der.
// Pencere meşgulken kapanmaz (ArkaOfisPenceresi/ListePenceresi `mesgul`'a bakar).
import { useCallback, useMemo, useRef, useState } from 'react'
import type { Onem } from '@/bilesen'
import { t } from '@/metin'
import { RpcHatasi } from '@/tel/api/connect'
import { AgHatasi, YetkiHatasi } from '@/tel/api/istemci'
import type { BantDurumu } from './MesajBandi'

export interface ArkaOfisIsi {
  bant: BantDurumu | null
  bantGoster: (mesaj: string, onem?: Onem, baglanti?: { metin: string; tik: () => void }) => void
  bantKapat: () => void
  mesgul: boolean
  /** Bir yazma işi sürüyor mu. */
  yaziyor: boolean
  calistir: (is: () => Promise<unknown>, basariMesaji?: string) => Promise<boolean>
  tekYazim: (is: () => Promise<unknown>, basariMesaji?: string) => Promise<boolean>
  alanUyarisi: (mesaj: string, ...alanlar: string[]) => void
  /** Alanın değeri değişti; o alana bağlı uyarı varsa bant kapanır. */
  alanDegisti: (alan: string) => void
  secimVarMi: (secili: unknown) => boolean
}

/** Hatanın banttaki metni ve önemi. Sunucu reddi mesajıyla, ağ hatası "sunucuya ulaşılamıyor"la. */
export function hataBandi(e: unknown): { mesaj: string; onem: Onem } {
  if (e instanceof RpcHatasi || e instanceof AgHatasi || e instanceof YetkiHatasi) return { mesaj: e.message, onem: 'hata' }
  if (e instanceof RangeError || e instanceof TypeError) return { mesaj: e.message, onem: 'hata' }
  if (e instanceof Error) return { mesaj: e.message, onem: e.name === 'DogrulamaHatasi' ? 'uyari' : 'hata' }
  return { mesaj: String(e), onem: 'hata' }
}

/**
 * Girdi doğrulama hatası (C# `ArgumentException` karşılığı): bantta UYARI olarak görünür. Gövde
 * kurucuları eksik/geçersiz girdide bunu fırlatır.
 */
export class DogrulamaHatasi extends Error {
  constructor(mesaj: string) {
    super(mesaj)
    this.name = 'DogrulamaHatasi'
  }
}

export function useArkaOfisIsi(): ArkaOfisIsi {
  const [bant, setBant] = useState<BantDurumu | null>(null)
  const [mesgulSayaci, setMesgulSayaci] = useState(0)
  const [yaziyor, setYaziyor] = useState(false)
  const yaziyorRef = useRef(false)
  const uyari = useRef<{ mesaj: string; alanlar: Set<string> } | null>(null)

  const bantGoster = useCallback((mesaj: string, onem: Onem = 'bilgi', baglanti?: { metin: string; tik: () => void }) => {
    uyari.current = null
    setBant({ mesaj, onem, baglantiMetni: baglanti?.metin, baglanti: baglanti?.tik })
  }, [])
  const bantKapat = useCallback(() => {
    uyari.current = null
    setBant(null)
  }, [])

  const calistir = useCallback(async (is: () => Promise<unknown>, basariMesaji?: string) => {
    setMesgulSayaci(s => s + 1)
    try {
      await is()
      if (basariMesaji !== undefined) bantGoster(basariMesaji, 'basari')
      return true
    } catch (e) {
      const h = hataBandi(e)
      bantGoster(h.mesaj, h.onem)
      return false
    } finally {
      setMesgulSayaci(s => s - 1)
    }
  }, [bantGoster])

  const tekYazim = useCallback(async (is: () => Promise<unknown>, basariMesaji?: string) => {
    if (yaziyorRef.current) return false
    yaziyorRef.current = true
    setYaziyor(true)
    try {
      return await calistir(is, basariMesaji)
    } finally {
      yaziyorRef.current = false
      setYaziyor(false)
    }
  }, [calistir])

  const alanUyarisi = useCallback((mesaj: string, ...alanlar: string[]) => {
    setBant({ mesaj, onem: 'uyari' })
    uyari.current = { mesaj, alanlar: new Set(alanlar) }
  }, [])

  const alanDegisti = useCallback((alan: string) => {
    const u = uyari.current
    if (!u || !u.alanlar.has(alan)) return
    uyari.current = null
    setBant(b => (b && b.mesaj === u.mesaj ? null : b))
  }, [])

  const secimVarMi = useCallback((secili: unknown) => {
    if (secili !== null && secili !== undefined) return true
    bantGoster(t('ArkaOfis.SecimYok'), 'bilgi')
    return false
  }, [bantGoster])

  return useMemo(
    () => ({ bant, bantGoster, bantKapat, mesgul: mesgulSayaci > 0, yaziyor, calistir, tekYazim, alanUyarisi, alanDegisti, secimVarMi }),
    [bant, bantGoster, bantKapat, mesgulSayaci, yaziyor, calistir, tekYazim, alanUyarisi, alanDegisti, secimVarMi],
  )
}
