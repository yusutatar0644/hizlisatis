// Tuş takımının saf metin işlemi (TbNumpad.Press): rakam ve ayırıcı imlece (seçimin yerine) yazılır,
// ⌫ seçimi ya da imlecin solundaki karakteri siler, C kutuyu boşaltır, Gir metni değiştirmez.
// Ondalık ayırıcı tr-TR virgülüdür (Y6).

export type NumpadTusu = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | ',' | 'sil' | 'temizle' | 'gir'

export interface MetinDurumu {
  metin: string
  secimBas: number
  secimSon: number
}

export function numpadUygula(d: MetinDurumu, tus: NumpadTusu): { metin: string; imlec: number } {
  const bas = Math.max(0, Math.min(d.secimBas, d.secimSon, d.metin.length))
  const son = Math.min(d.metin.length, Math.max(d.secimBas, d.secimSon))
  switch (tus) {
    case 'temizle':
      return { metin: '', imlec: 0 }
    case 'gir':
      return { metin: d.metin, imlec: son }
    case 'sil':
      if (son > bas) return { metin: d.metin.slice(0, bas) + d.metin.slice(son), imlec: bas }
      if (bas === 0) return { metin: d.metin, imlec: 0 }
      return { metin: d.metin.slice(0, bas - 1) + d.metin.slice(bas), imlec: bas - 1 }
    default:
      return { metin: d.metin.slice(0, bas) + tus + d.metin.slice(son), imlec: bas + tus.length }
  }
}
