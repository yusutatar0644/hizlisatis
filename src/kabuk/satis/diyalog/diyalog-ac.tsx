// Satış diyaloglarının ortak açıcısı: Hızlı Satış'taki `await new XDialog(...).ShowDialog<T>(owner)`
// karşılığı. Her diyalog `({ secenek, bitir }: SatisDiyalogOzellikleri<S, R>)` imzalı bir bileşendir;
// kendi `<Diyalog acik ...>` çerçevesini çizer, kapanınca `bitir(sonuc)` (vazgeçte `bitir(null)`) çağırır.
// Satış ekranı `<SatisDiyalogKatmani />`'nı bir kez yerleştirir; çağıran `diyalogAc(X, secenek)` bekler.
import { useSyncExternalStore, type ComponentType } from 'react'

export interface SatisDiyalogOzellikleri<S, R> {
  secenek: S
  /** Diyaloğu kapatır; `null` vazgeçtir. Birden çok çağrıda yalnız ilki sayılır. */
  bitir: (sonuc: R | null) => void
}

export type SatisDiyalogu<S, R> = ComponentType<SatisDiyalogOzellikleri<S, R>>

interface AcikDiyalog {
  kimlik: number
  Bilesen: SatisDiyalogu<unknown, unknown>
  secenek: unknown
  bitir: (sonuc: unknown) => void
}

let sayac = 0
let acik: readonly AcikDiyalog[] = []
const dinleyiciler = new Set<() => void>()

function yayinla(): void {
  for (const d of dinleyiciler) d()
}

/** Diyaloğu açar; kapanınca sonucu (vazgeçte `null`) verir. Diyaloglar üst üste açılabilir. */
export function diyalogAc<S, R>(Bilesen: SatisDiyalogu<S, R>, secenek: S): Promise<R | null> {
  return new Promise<R | null>((coz) => {
    const kimlik = ++sayac
    let bitti = false
    const d: AcikDiyalog = {
      kimlik,
      Bilesen: Bilesen as SatisDiyalogu<unknown, unknown>,
      secenek,
      bitir: (sonuc) => {
        if (bitti) return
        bitti = true
        acik = acik.filter((x) => x.kimlik !== kimlik)
        yayinla()
        coz((sonuc ?? null) as R | null)
      },
    }
    acik = [...acik, d]
    yayinla()
  })
}

/** Açık diyalog var mı (barkoda dönüş ve kısayollar bunu sorar). */
export function diyalogAcikMi(): boolean {
  return acik.length > 0
}

/** Bütün açık diyalogları vazgeçle kapatır (oturum kapanışı, sepet değişimi). */
export function diyaloglariKapat(): void {
  for (const d of [...acik]) d.bitir(null)
}

const dinle = (f: () => void) => {
  dinleyiciler.add(f)
  return () => {
    dinleyiciler.delete(f)
  }
}
const oku = () => acik

/** Açık satış diyaloglarını sırayla çizer. Satış ekranında bir kez yerleşir. */
export function SatisDiyalogKatmani() {
  const liste = useSyncExternalStore(dinle, oku)
  return (
    <>
      {liste.map((d) => (
        <d.Bilesen key={d.kimlik} secenek={d.secenek} bitir={d.bitir} />
      ))}
    </>
  )
}
