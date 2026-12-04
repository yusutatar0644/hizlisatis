// Hızlı tuş paleti: açılış paleti dolu bir palete düşer; seçenekler yalnız
// dolu paletleri (ve etkin olanı) gösterir. "" genel palettir.
export interface PaletliKategori {
  readonly paletUid: string
  readonly sira: number
}

export interface HizliTusPaleti {
  readonly uid: string
  readonly ad: string
}

const dolu = (kategoriler: readonly PaletliKategori[], paletUid: string): boolean => kategoriler.some((k) => k.paletUid === paletUid)

/** Paletin kategorileri, sırasıyla. */
export function paletKategorileri<T extends PaletliKategori>(kategoriler: readonly T[], paletUid: string): T[] {
  return kategoriler.filter((k) => k.paletUid === paletUid).sort((a, b) => a.sira - b.sira)
}

/** İstenen palet varsa ve doluysa o; değilse genel, sonra ilk dolu palet; hiçbiri doluysa istenen. */
export function acilisPaleti(kategoriler: readonly PaletliKategori[], paletler: readonly HizliTusPaleti[], istenen: string): string {
  const secim = istenen && paletler.some((p) => p.uid === istenen) ? istenen : ''
  if (dolu(kategoriler, secim)) return secim
  for (const id of ['', ...paletler.map((p) => p.uid)]) if (dolu(kategoriler, id)) return id
  return secim
}

export function paletSecenekleri(kategoriler: readonly PaletliKategori[], paletler: readonly HizliTusPaleti[], aktif: string, genelAdi: string): HizliTusPaleti[] {
  return [{ uid: '', ad: genelAdi }, ...paletler].filter((s) => s.uid === aktif || dolu(kategoriler, s.uid))
}
