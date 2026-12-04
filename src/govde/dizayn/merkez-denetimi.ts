// MERKEZDEN AL — merkezin başlangıç tasarımlarının KATI okunuşu (Hızlı Satış `MerkezTasarimDenetimi`).
// Dışarıdan gelen tasarım bozuksa ya da tasarımcının türüne uymuyorsa açık hatayla reddedilir
// (varsayılana sessizce dönülmez); bu programın bildiğinden yeni düzen sürümü "daha yeni sürüm"
// mesajıyla reddedilir. İkisinde de tasarımcıdaki çalışma değişmez.
import type { FisSablon } from '../fis/cizim/fis-sablon'
import { ruloBelgeOku, ruloOkumaGecerli, RULO_DUZEN_SURUMU, type RuloBelgeSablonu } from '../fis/cizim/rulo-belge'
import { evrakSablonuRuloMu, ruloDestekleniyorMu } from '../evrak/rulo'
import { evrakTasarimCoz, type EvrakTasarim, type EvrakTip } from '../evrak/tasarim'
import { SablonSurumHatasi, YENI_SURUM_MESAJI } from '../ortak/sablon-surumu'
import { FIS_DUZEN_SURUMU, fisTasarimOku } from './fis-tasarim-json'
import type { FisTasarimTuru } from './fis-yer-tutuculari'

export const MERKEZ_BOZUK_MESAJI = 'Merkez tasarımı okunamadı: tasarım bozuk ya da bu tasarımcının türüne uymuyor.'

/** Evrak/makbuz/ekstre tasarımcısının tanıdığı en yüksek düzen sürümü (rulo düzeni 4). */
export const EVRAK_EN_YUKSEK = RULO_DUZEN_SURUMU
/** Fiş tasarımcısının tanıdığı en yüksek düzen sürümü. */
export const FIS_EN_YUKSEK = FIS_DUZEN_SURUMU

export type MerkezOkuma<T> = { gecerli: true; deger: T } | { gecerli: false; yeniSurum: boolean; mesaj: string }

const yeni = <T>(): MerkezOkuma<T> => ({ gecerli: false, yeniSurum: true, mesaj: YENI_SURUM_MESAJI })
const bozuk = <T>(ayrinti?: string): MerkezOkuma<T> => ({
  gecerli: false,
  yeniSurum: false,
  mesaj: ayrinti ? MERKEZ_BOZUK_MESAJI + ' ' + ayrinti : MERKEZ_BOZUK_MESAJI,
})

/** Künyenin düzen sürümü bu programın bildiğinden yeni mi. */
export function kunyeYeniMi(s: { duzenSurumu: number }, enYuksek: number): boolean {
  return s.duzenSurumu > enYuksek
}

/** Evrak merkez tasarımı: A4/A5 düzeni ya da rulo düzeni. */
export type EvrakMerkezTasarimi = { a4: EvrakTasarim; rulo: null } | { a4: null; rulo: RuloBelgeSablonu }

export function evrakMerkezOku(tip: EvrakTip, tasarim: string | null | undefined): MerkezOkuma<EvrakMerkezTasarimi> {
  if (evrakSablonuRuloMu(tasarim)) {
    if (!ruloDestekleniyorMu(tip)) return bozuk()
    const o = ruloBelgeOku(tasarim)
    if (ruloOkumaGecerli(o)) return { gecerli: true, deger: { a4: null, rulo: o.sablon } }
    return o.yeniSurum ? yeni() : bozuk(o.hatalar.join(' '))
  }
  if (!tasarim) return bozuk()
  let o: unknown
  try {
    o = JSON.parse(tasarim)
  } catch {
    return bozuk()
  }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return bozuk()
  const r = o as Record<string, unknown>
  if (!r.bantlar || typeof r.bantlar !== 'object' || !r.tablo || typeof r.tablo !== 'object') return bozuk()
  try {
    return { gecerli: true, deger: { a4: evrakTasarimCoz(tip, tasarim), rulo: null } }
  } catch (e) {
    if (e instanceof SablonSurumHatasi) return yeni()
    return bozuk()
  }
}

export function fisMerkezOku(tur: FisTasarimTuru, tasarim: string | null | undefined): MerkezOkuma<FisSablon> {
  const o = fisTasarimOku(tur, tasarim)
  if (o.sablon) return { gecerli: true, deger: o.sablon }
  return o.yeniSurum ? yeni() : bozuk()
}
