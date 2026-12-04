import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'

import { ornekEvrakVerisi } from '@/govde/evrak/ornek'
import { varsayilanEvrakTasarim, type EvrakTasarim } from '@/govde/evrak/tasarim'
import { Para } from '@/govde/ortak/para'
import type { EkstreVeri } from '@/govde/evrak/ekstre-render'
import { evrakPdf, renkCoz } from './cizici'
import { ekstreBasligi, ekstreYerlesimVerisi } from '@/govde/evrak/ekstre'
import { glifleriHizala, yaziOlculeri, type YaziTipiBaytlari } from './yazi-tipi'

/**
 * Vektörel PDF çizicisi: PDF imzası, sayfa sayısı, Türkçe glifin alt kümede
 * bulunması ve önceden biçimlenmiş metnin olduğu gibi basılması. Görsel
 * denetim için `PDF_KARE_DIZINI` verilirse üretilen PDF'ler oraya yazılır.
 */

const dizin = fileURLToPath(new URL('./yazi-tipleri/', import.meta.url))
const yaziTipleri: YaziTipiBaytlari = {
  normal: new Uint8Array(readFileSync(join(dizin, 'Inter-Regular.ttf'))),
  kalin: new Uint8Array(readFileSync(join(dizin, 'Inter-Bold.ttf'))),
}

function kaydet(ad: string, pdf: Uint8Array) {
  const d = process.env.PDF_KARE_DIZINI
  if (d) writeFileSync(join(d, ad), pdf)
}

/** PDF'teki sayfa sayısı. */
async function sayfaSayisi(pdf: Uint8Array) {
  return (await PDFDocument.load(pdf)).getPageCount()
}

function bas(pdf: Uint8Array) {
  return new TextDecoder('latin1').decode(pdf.subarray(0, 5))
}

describe('yazı tipi', () => {
  it('glifleri 2 bayta hizalar, ölçüleri korur; ikinci hizalama dokunmaz', () => {
    const hizali = glifleriHizala(yaziTipleri.normal)
    expect(hizali.length).toBeGreaterThan(yaziTipleri.normal.length)
    expect(yaziOlculeri(hizali)).toEqual(yaziOlculeri(yaziTipleri.normal))
    expect(glifleriHizala(hizali)).toBe(hizali)
    const o = yaziOlculeri(yaziTipleri.normal)
    expect(o.yukselen).toBeGreaterThan(0.9)
    expect(o.alcalan).toBeGreaterThan(0.2)
  })
})

describe('renk', () => {
  it('kısa ve uzun onaltılık rengi okur, boş/saydamı tanımaz', () => {
    expect(renkCoz('#fff')).toEqual(renkCoz('#ffffff'))
    expect(renkCoz('#16a34a')?.green).toBeCloseTo(0xa3 / 255)
    expect(renkCoz('')).toBeNull()
    expect(renkCoz('transparent')).toBeNull()
  })
})

// PDF üretimi (yazı tipi alt kümesi) tam paket koşusunda 5 sn'yi aşabilir.
describe('evrak PDF', { timeout: 30_000 }, () => {
  it('fatura: PDF imzası, tek sayfa, A4 ölçüsü', async () => {
    const pdf = await evrakPdf(varsayilanEvrakTasarim('invoice'), ornekEvrakVerisi('invoice'), { yaziTipleri, baslik: 'Fatura FT-2026-0042' })
    kaydet('fatura.pdf', pdf)
    expect(bas(pdf)).toBe('%PDF-')
    const doc = await PDFDocument.load(pdf)
    expect(doc.getPageCount()).toBe(1)
    const { width, height } = doc.getPage(0).getSize()
    expect(width).toBeCloseTo((210 * 72) / 25.4, 1)
    expect(height).toBeCloseTo((297 * 72) / 25.4, 1)
    expect(doc.getTitle()).toBe('Fatura FT-2026-0042')
    // Alt küme: iki yazı tipi birlikte birkaç on KB'tan küçük kalır (tam gömme ~620 KB).
    expect(pdf.length).toBeLessThan(120_000)
  })

  it('uzun kalem listesi sayfalara bölünür; sayfa sayısı yerleşimle aynıdır', async () => {
    const veri = ornekEvrakVerisi('invoice')
    const kalemler = Array.from({ length: 90 }, (_, i) => ({ ...veri.kalemler[i % veri.kalemler.length], sira: String(i + 1) }))
    const pdf = await evrakPdf(varsayilanEvrakTasarim('invoice'), { ...veri, kalemler }, { yaziTipleri })
    kaydet('fatura-90.pdf', pdf)
    expect(await sayfaSayisi(pdf)).toBe(3)
  })

  it('makbuz ve kargo fişi (A5, Code 128) aynı çizicidir', async () => {
    const makbuz = await evrakPdf(varsayilanEvrakTasarim('collection_receipt'), ornekEvrakVerisi('collection_receipt'), { yaziTipleri })
    kaydet('makbuz.pdf', makbuz)
    expect(await sayfaSayisi(makbuz)).toBe(1)
    const kargo = await evrakPdf(varsayilanEvrakTasarim('shipping_label'), ornekEvrakVerisi('shipping_label'), { yaziTipleri })
    kaydet('kargo.pdf', kargo)
    const doc = await PDFDocument.load(kargo)
    expect(doc.getPage(0).getSize().width).toBeCloseTo((148 * 72) / 25.4, 1)
  })

  it('karekod, resim, geçersiz barkod ve italik öğe PDF üretimini kesmez', async () => {
    const t: EvrakTasarim = varsayilanEvrakTasarim('shipping_label')
    // 1×1 PNG
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
    t.bantlar.baslik.elemanlar.push(
      { id: 'q', tur: 'barkod', alan: 'kargoTakipKodu', sembol: 'qr', metinGoster: true, x: 100, y: 100, w: 25, h: 25 },
      { id: 'r', tur: 'resim', veri: png, sigdir: 'oran', x: 0, y: 100, w: 10, h: 20 },
      { id: 'b', tur: 'resim', veri: 'data:image/png;base64,bozuk', sigdir: 'uzat', x: 0, y: 100, w: 10, h: 20 },
      { id: 'i', tur: 'metin', metin: 'İtalik Şğ', x: 0, y: 0, w: 40, h: 5, fontPt: 8, kalin: false, italik: true, hiza: 'orta', renk: '#000' },
    )
    const pdf = await evrakPdf(t, ornekEvrakVerisi('shipping_label'), { yaziTipleri })
    kaydet('kargo-karekod.pdf', pdf)
    expect(await sayfaSayisi(pdf)).toBe(1)
  })
})

// PDF üretimi (yazı tipi alt kümesi) tam paket koşusunda 5 sn'yi aşabilir.
describe('ekstre PDF', { timeout: 30_000 }, () => {
  const veri: EkstreVeri = {
    firmaAdi: 'Örnek Firma Ltd.',
    cari: { uid: '1', kod: 'MUS-001', unvan: 'Yıldız Market Ltd.', vergiNo: '1234567890', adres: 'Atatürk Cad. No:45 Kadıköy/İstanbul' },
    baslangic: '2026-07-01',
    bitis: '2026-07-24',
    devir: Para.oku('1250'),
    curCode: 1,
    currencyCode: 'TL',
    minorUnits: 2,
    toplamBorc: Para.oku('1800'),
    toplamAlacak: Para.oku('2000'),
    kapanis: Para.oku('1050'),
    hareketler: [],
  }

  it('devir satırı, para biçimi ve başlık ekstrenin biçimindedir', async () => {
    const y = ekstreYerlesimVerisi(veri, '2026-07-24')
    expect(y.kalemler[0]).toMatchObject({ aciklama: 'Devir (önceki dönem)', bakiye: '1.250,00 TL (B)' })
    expect(y.alanlar.toplamBorc).toBe('1.800,00 TL')
    expect(y.alanlar.donem).toBe('01.07.2026 – 24.07.2026')
    expect(y.alanlar.yerelKapamaBaslik).toBeUndefined()
    expect(ekstreBasligi('Yıldız Market Ltd.', '2026-07-01', '2026-07-24')).toBe('Yıldız Market Ltd. — Ekstre 01.07.2026 – 24.07.2026')
    const pdf = await evrakPdf(varsayilanEvrakTasarim('partner_statement'), y, { yaziTipleri })
    kaydet('ekstre.pdf', pdf)
    expect(bas(pdf)).toBe('%PDF-')
    expect(await sayfaSayisi(pdf)).toBe(1)
  })

  it('TL dışı ekstre yerel kapama bilgisini taşır', () => {
    const y = ekstreYerlesimVerisi(
      { ...veri, curCode: 2, currencyCode: 'USD', localMatch: { entries: [], localDifference: Para.oku('-1.25'), openLocalDebit: Para.oku('100'), openLocalCredit: Para.oku('40'), openLocalBalance: Para.oku('60') } },
      '2026-07-24',
    )
    expect(y.alanlar.yerelKapamaFark).toBe('Seçili dönemdeki kapamaların kayıtlı TL farkı: -1,25 TL')
    expect(y.alanlar.bakiye).toBe('1.050,00 USD (B)')
  })
})
