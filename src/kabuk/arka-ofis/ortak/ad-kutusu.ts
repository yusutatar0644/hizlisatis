// Ad kutusunun yazım biçimi (Hızlı Satış `AdKutusuDavranisi`):
// - Biçim yazarken değil, kutudan ÇIKARKEN ve kayıttan önce (`bicimle`) uygulanır.
// - Yalnız değer açılıştaki değerden farklıysa uygulanır: eski kart açılıp kaydedilince adı değişmez.
// - YAPIŞTIRMA MUAFİYETİ: yapıştırma yapıldıysa biçim uygulanmaz; kutu tamamen boşalırsa muafiyet düşer.
// - Satır sonu her durumda tek boşluktur — yapıştırmada da (metnin tamamı alınır).
import { adBicimiUygula, satirSonuTemizle } from '@/govde/arka-ofis/ortak/ad-bicimi'
import { useCallback, useRef, type ChangeEvent, type ClipboardEvent } from 'react'

export interface AdKutusu {
  /** `<input>`'a yayılacak olay işleyicileri (value/onChange çağıranındır; `onChange` buradan geçer). */
  girdi: {
    onPaste: (e: ClipboardEvent<HTMLInputElement>) => void
    onBlur: () => void
    onChange: (e: ChangeEvent<HTMLInputElement>) => void
  }
  /** Kutudaki değeri kurala göre biçimler ve biçimli değeri döndürür (kayıttan önce). */
  bicimle: () => string
  /** Programın doldurduğu değer: yapıştırma sayılmaz, hemen biçimlenir. */
  disaridanYaz: (deger: string) => void
  /** Açılış değerini yeniden yazar (kutu programla doldurulduğunda karşılaştırma tabanı). */
  acilisDegeri: (deger: string) => void
  yapistirildi: () => boolean
}

/** @param kip firma ayarı `urunFormVarsayilan.adBicimi` (`aynen` · `kelime` · `buyuk`). */
export function useAdKutusu(deger: string, degistir: (v: string) => void, kip: string | null | undefined): AdKutusu {
  const acilis = useRef<string | null>(null)
  if (acilis.current === null) acilis.current = deger
  const yapistirildi = useRef(false)
  const guncel = useRef(deger)
  guncel.current = deger

  const bicimle = useCallback(() => {
    const metin = guncel.current
    const temiz = satirSonuTemizle(metin)
    const yeni = yapistirildi.current || temiz === acilis.current ? temiz : adBicimiUygula(temiz, kip)
    if (yeni !== metin) {
      guncel.current = yeni
      degistir(yeni)
    }
    return yeni
  }, [degistir, kip])

  const girdi = {
    onPaste: (e: ClipboardEvent<HTMLInputElement>) => {
      e.preventDefault()
      const ek = satirSonuTemizle(e.clipboardData.getData('text'))
      if (!ek) return
      const k = e.currentTarget
      const t = k.value
      const bas = Math.min(k.selectionStart ?? t.length, k.selectionEnd ?? t.length)
      const son = Math.max(k.selectionStart ?? t.length, k.selectionEnd ?? t.length)
      yapistirildi.current = true
      const yeni = t.slice(0, bas) + ek + t.slice(son)
      guncel.current = yeni
      degistir(yeni)
      const imlec = bas + ek.length
      requestAnimationFrame(() => k.setSelectionRange(imlec, imlec))
    },
    onBlur: () => {
      bicimle()
    },
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      if (e.target.value.length === 0) yapistirildi.current = false
      guncel.current = e.target.value
      degistir(e.target.value)
    },
  }

  return {
    girdi,
    bicimle,
    disaridanYaz: (v: string) => {
      yapistirildi.current = false
      const y = adBicimiUygula(v, kip)
      guncel.current = y
      degistir(y)
    },
    acilisDegeri: (v: string) => {
      acilis.current = v
    },
    yapistirildi: () => yapistirildi.current,
  }
}
