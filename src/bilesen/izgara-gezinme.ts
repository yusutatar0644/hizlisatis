// Izgaranın klavye gezinmesi (TbDataGrid / Avalonia DataGrid satır seçimi karşılığı): saf işlev.

export type GezinmeTusu = 'ArrowUp' | 'ArrowDown' | 'PageUp' | 'PageDown' | 'Home' | 'End'

export function gezinmeTusuMu(tus: string): tus is GezinmeTusu {
  return tus === 'ArrowUp' || tus === 'ArrowDown' || tus === 'PageUp' || tus === 'PageDown' || tus === 'Home' || tus === 'End'
}

/**
 * Seçili satır sırasından (-1 = seçim yok) yeni sırayı hesaplar. Sınırda durur, döngü yapmaz.
 * Seçim yokken ↓ ilk satırı, ↑ son satırı seçer (DataGrid davranışı: ilk tuş bir satıra iner).
 * `sayfaSatiri`, görünen satır sayısıdır (PageUp/PageDown adımı; en az 1).
 */
export function sonrakiSatir(secili: number, adet: number, tus: GezinmeTusu, sayfaSatiri = 10): number {
  if (adet <= 0) return -1
  const son = adet - 1
  const adim = Math.max(1, Math.floor(sayfaSatiri))
  if (secili < 0 || secili > son) {
    if (tus === 'ArrowUp' || tus === 'End' || tus === 'PageUp') return tus === 'PageUp' ? 0 : son
    return 0
  }
  switch (tus) {
    case 'ArrowUp':
      return Math.max(0, secili - 1)
    case 'ArrowDown':
      return Math.min(son, secili + 1)
    case 'PageUp':
      return Math.max(0, secili - adim)
    case 'PageDown':
      return Math.min(son, secili + adim)
    case 'Home':
      return 0
    case 'End':
      return son
  }
}

/** Veri değişince seçimi geçerli tut: taşan sıra son satıra çekilir, boş listede -1. */
export function secimiSinirla(secili: number, adet: number): number {
  if (adet <= 0) return -1
  if (secili < 0) return -1
  return Math.min(secili, adet - 1)
}

/** Sütun genişliğini sınırlar (sürükleyerek boyutlandırma). */
export function genislikSinirla(genislik: number, enAz = 40, enCok = 2000): number {
  return Math.round(Math.min(enCok, Math.max(enAz, genislik)))
}
