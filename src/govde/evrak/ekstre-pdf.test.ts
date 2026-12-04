import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PDFDocument } from 'pdf-lib'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { EvrakSablonu } from '@/tel/api/evrak-sablon'
import { ornekEkstreVerisi } from './ekstre'
import { varsayilanEvrakTasarim } from './tasarim'
import { DUZEN_SURUMU, DUZEN_SURUMU_ANAHTARI } from '../ortak/sablon-surumu'
import { ekstrePdfAdi, ekstrePdfDosyasi } from './ekstre-pdf'

// Testte yazı tipleri dosyadan okunur (tarayıcıdaki ?url yüklemesinin yerine).
vi.mock('../pdf/yazi-tipi', async (asil) => {
  const m = await asil<typeof import('../pdf/yazi-tipi')>()
  const dizin = fileURLToPath(new URL('../pdf/yazi-tipleri/', import.meta.url))
  const oku = (ad: string) => new Uint8Array(readFileSync(join(dizin, ad)))
  return { ...m, yaziTipleriniYukle: async () => ({ normal: oku('Inter-Regular.ttf'), kalin: oku('Inter-Bold.ttf') }) }
})

afterEach(() => vi.unstubAllGlobals())
// PDF üretimi (yazı tipi alt kümesi) tam paket koşusunda 5 sn'yi aşabilir.
describe('Ekstre PDF dosyası', { timeout: 30_000 }, () => {
  it('dosya adı cari kodu ve seçili dönemi taşır', () => {
    expect(ekstrePdfAdi('MUS/000075', '2026-01-01', '2026-12-31')).toBe('Ekstre-MUS_000075-2026-01-01-2026-12-31.pdf')
  })
})

// PDF üretimi (yazı tipi alt kümesi) tam paket koşusunda 5 sn'yi aşabilir.
describe('Ekstre PDF — bantlı tasarım, eski HTML basılmaz', { timeout: 30_000 }, () => {
  const a5 = { ...varsayilanEvrakTasarim('partner_statement'), sayfaTipi: 'A5' as const }
  const bantli: EvrakSablonu = { uid: 'y1', name: 'A5 ekstre', isDefault: true, design: JSON.stringify({ ...a5, [DUZEN_SURUMU_ANAHTARI]: DUZEN_SURUMU }), updatedAt: '' }
  const eski: EvrakSablonu = { uid: 'e1', name: 'Eski', isDefault: true, design: '', updatedAt: '', eskiHtml: '<p>{CariAd}</p>' }

  async function sayfaOlcusu(sablonlar: EvrakSablonu[]) {
    const dosya = await ekstrePdfDosyasi(ornekEkstreVerisi(), sablonlar, 'Ekstre.pdf', '2026-07-24')
    expect(dosya.type).toBe('application/pdf')
    expect(dosya.name).toBe('Ekstre.pdf')
    const bayt = new Uint8Array(await dosya.arrayBuffer())
    expect(new TextDecoder().decode(bayt.slice(0, 5))).toBe('%PDF-')
    const pdf = await PDFDocument.load(bayt)
    expect(pdf.getTitle()).toBe('Yıldız Market Ltd. Şti. — Ekstre 01.07.2026 – 24.07.2026')
    const { width, height } = pdf.getPage(0).getSize()
    return [Math.round(width), Math.round(height)]
  }

  it('varsayılanı eski HTML şablon olan firmada varsayılan ekstre tasarımı (A4) basılır', async () => {
    expect(await sayfaOlcusu([eski])).toEqual([595, 842])
    expect(await sayfaOlcusu([])).toEqual([595, 842])
  })

  it('firmanın bantlı varsayılanı kendi sayfa tipiyle basılır', async () => {
    expect(await sayfaOlcusu([{ ...eski, isDefault: false }, bantli])).toEqual([420, 595])
  })
})
