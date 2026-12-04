import tr from './tr.json'

/** `tr.json` anahtarları; bilinmeyen anahtar derleme hatasıdır. */
export type MetinAnahtari = keyof typeof tr

const metinler: Readonly<Record<string, string>> = tr

/**
 * Metni döndürür; .NET `string.Format` biçimli `{0}`, `{1}` yer tutucularını
 * doldurur. Sayı değerleri açıkça tr-TR ile biçimlenir (Y6). Metinde
 * yer tutucuya karşılık değer yoksa ya da bilinmeyen anahtar verilirse hata
 * fırlatır (resx'te anahtar `{0:N2}` gibi biçim belirteci taşımaz).
 * Not: kaynakta `_` erişim tuşu (mnemonic) kullanılmaz; ayrı işlev gerekmez.
 */
export function t(anahtar: MetinAnahtari, ...degerler: Array<string | number>): string {
  const metin = metinler[anahtar]
  if (metin === undefined) throw new Error(`Bilinmeyen metin anahtarı: ${String(anahtar)}`)
  return metin.replace(/\{(\d+)\}/g, (_tam, sira: string) => {
    const deger = degerler[Number(sira)]
    if (deger === undefined) throw new Error(`Metin "${String(anahtar)}": {${sira}} değeri verilmedi`)
    return typeof deger === 'number' ? deger.toLocaleString('tr-TR') : deger
  })
}

/** Anahtar çalışma anında dize olarak geliyorsa (ör. komut defteri) doğrular. */
export function metinVarMi(anahtar: string): anahtar is MetinAnahtari {
  return Object.hasOwn(metinler, anahtar)
}
