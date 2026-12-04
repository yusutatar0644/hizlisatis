// Satış gövdesindeki sürüklenir ayracın saf kuralları (SatisGorunumu.SolYuzde / SolGenisligiYaz).

/** Sol kartın yüzdesi %30–70 arasında tutulur. */
export const AYRAC_EN_AZ = 30
export const AYRAC_EN_COK = 70
/** Sol kart hiçbir yüzdede 380 px'ten dar olmaz. */
export const SOL_KART_EN_AZ = 380

/** İmlecin gövdeye göre x konumundan yüzde; gövde ölçüsüzse null. */
export function ayracYuzdesi(x: number, govdeGenisligi: number): number | null {
  if (!(govdeGenisligi > 0)) return null
  return yuzdeSinirla((x / govdeGenisligi) * 100)
}

export function yuzdeSinirla(y: number): number {
  return Math.min(AYRAC_EN_COK, Math.max(AYRAC_EN_AZ, y))
}

/** Sol kartın piksel genişliği: max(380, gövde × yüzde). */
export function solKartGenisligi(govdeGenisligi: number, yuzde: number): number {
  return Math.max(SOL_KART_EN_AZ, (govdeGenisligi * yuzdeSinirla(yuzde)) / 100)
}
