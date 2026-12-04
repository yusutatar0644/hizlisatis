// Komutla açılan pencerelerin ortak imzası. Her pencere kendi `<Diyalog>`
// çerçevesini çizer (bileşen seti) ve kapanınca `kapat()` çağırır.
import type { ComponentType } from 'react'

export interface PencereOzellikleri<S = undefined> {
  kapat: () => void
  /** Komutun pencereye verdiği seçenek (ör. Hesaplar için tür, fiş tasarımı için fiş türü). */
  secenek: S
}

export type Pencere<S = undefined> = ComponentType<PencereOzellikleri<S>>
