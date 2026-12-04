// Barkod ayarlarının tel katmanı: firma demetindeki ekspres karakterleri ve mağaza demetindeki
// terazi tanımları. Okuma ham demetten gövde okuyucusuyla; yazım demeti HARMANLAR (Y4/H4): taze
// okunur, yalnız bu iki konunun anahtarları değişir, geri yazılır.
import { demetAc } from '@/govde/ayar/demet'
import { barkodKarakterleriOku, barkodKarakterleriYaz } from '@/govde/ayar/barkod-karakterleri'
import { teraziSatirlariOku, teraziSatirlariYaz, type TeraziSatiri } from '@/govde/ayar/terazi'
import type { EkspresKarakterleri } from '@/govde/satis/barkod-cozumleyici'
import { firmaDemetiGuncelle, firmaDemetiOku, magazaDemetiGuncelle, magazaDemetiOku } from './demet'

export const barkodQk = {
  kok: ['ayar', 'barkod'] as const,
  karakterler: () => ['ayar', 'barkod', 'karakterler'] as const,
  terazi: () => ['ayar', 'barkod', 'terazi'] as const,
}

export async function barkodKarakterleriYukle(): Promise<EkspresKarakterleri> {
  return barkodKarakterleriOku(demetAc(await firmaDemetiOku()))
}

export function barkodKarakterleriKaydet(ayar: EkspresKarakterleri): Promise<void> {
  return firmaDemetiGuncelle((kok) => barkodKarakterleriYaz(kok, ayar))
}

export async function teraziYukle(): Promise<TeraziSatiri[]> {
  return teraziSatirlariOku(await magazaDemetiOku())
}

export function teraziKaydet(satirlar: readonly TeraziSatiri[]): Promise<void> {
  return magazaDemetiGuncelle((kok) => teraziSatirlariYaz(kok, satirlar))
}
