// Açılır pencerenin (Avalonia Popup) konumu: saf hesap. Popup çapanın altına yerleşir; aşağıda yer
// yoksa ve yukarıda varsa üste çevrilir (Avalonia'nın FlipY davranışı); yatayda pencereye sığdırılır.

export interface Dikdortgen {
  sol: number
  ust: number
  genislik: number
  yukseklik: number
}

export interface Boyut {
  genislik: number
  yukseklik: number
}

/** BottomEdgeAlignedLeft → 'altSol', BottomEdgeAlignedRight → 'altSag'. */
export type AcilirYerlesimi = 'altSol' | 'altSag'

export interface AcilirKonumu {
  sol: number
  ust: number
  /** Aşağıda yer olmadığı için üste açıldı. */
  yukari: boolean
}

export function acilirKonumu(capa: Dikdortgen, boyut: Boyut, pencere: Boyut, yerlesim: AcilirYerlesimi, ofset = 0): AcilirKonumu {
  const alt = capa.ust + capa.yukseklik
  let ust = alt + ofset
  let yukari = false
  if (ust + boyut.yukseklik > pencere.yukseklik) {
    const yukaridaki = capa.ust - ofset - boyut.yukseklik
    if (yukaridaki >= 0) {
      ust = yukaridaki
      yukari = true
    }
  }
  let sol = yerlesim === 'altSol' ? capa.sol : capa.sol + capa.genislik - boyut.genislik
  sol = Math.min(sol, pencere.genislik - boyut.genislik)
  sol = Math.max(0, sol)
  return { sol, ust, yukari }
}
