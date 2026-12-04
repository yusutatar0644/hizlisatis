import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { evrakSayfalariHtml } from '@/govde/evrak/render'
import { evrakTasarimCoz, varsayilanEvrakTasarim, type EvrakTasarim, type EvrakTip } from '@/govde/evrak/tasarim'
import { ornekEvrakVerisi } from '@/govde/evrak/ornek'
import { evrakSayfalari, evrakYerlesimi, metniSar, satirTabanlari, sayfalamaPlani, type SayfaOgesi } from './yerlesim'
import { code128Cizimi, karekodCizimi, sigdir } from './barkod'
import ornek from './ornekler/evrak-oge-kutulari.json'

/**
 * Ortak yerleşim (HTML önizleme + PDF): sayfalama, "Sayfa X / Y", sarma ve
 * masaüstüyle eşlik. Eşlik iki kaynaktan sınanır:
 *  - `ornekler/evrak-oge-kutulari.json`: tasarım + kalem sayısı → öğe kutuları
 *    (sayfa mm); masaüstü kurallarının bağımsız hesabıdır, masaüstü testi de
 *    aynı dosyayı okur (±0,1 mm);
 *  - Hızlı Satış Programı'nın altını `test/altin/evrak-yerlesim.json`
 *    (bant ve satır konumları; kaynak `hizlisatis/Tests/Altin`).
 */

const TOLERANS = 0.1

function kalemler(n: number) {
  return Array.from({ length: n }, (_, i) => ({ sira: String(i + 1), ad: `Ürün ${i + 1}`, tutar: '1,00' }))
}

function tasarim(tip: string, sayfaTipi: 'A4' | 'A5'): EvrakTasarim {
  const t = varsayilanEvrakTasarim(tip as EvrakTip)
  t.sayfaTipi = sayfaTipi
  return t
}

describe('sayfalama', () => {
  it('kalemsiz belge tek sayfadır: başlık, tablo başlığı, kuyruk', () => {
    const [s, ...diger] = evrakSayfalari(tasarim('invoice', 'A4'), 0)
    expect(diger).toHaveLength(0)
    expect(s).toMatchObject({ baslikY: 0, tabloBaslikY: 47, toplamY: 54, dipnotY: 267, sayfaMetni: 'Sayfa 1 / 1' })
  })

  it('29 kalem ilk sayfaya kuyrukla sığar; 30 kalemde kuyruk yeni sayfaya geçer', () => {
    expect(sayfalamaPlani(tasarim('invoice', 'A4'), 29)).toHaveLength(1)
    const p = sayfalamaPlani(tasarim('invoice', 'A4'), 30)
    expect(p).toEqual([
      { kalemBaslangic: 0, kalemAdet: 30, baslikVar: true, kuyrukVar: false },
      { kalemBaslangic: 30, kalemAdet: 0, baslikVar: false, kuyrukVar: true },
    ])
  })

  it('"Sayfa X / Y" alanı her sayfanın kendi değeridir; kalem tablosu bölünür, başlık yinelenir', () => {
    const y = evrakYerlesimi(tasarim('invoice', 'A4'), { alanlar: { firmaAdi: 'F' }, kalemler: kalemler(90) })
    expect(y.sayfalar.map((s) => s.alanlar.sayfa)).toEqual(['Sayfa 1 / 3', 'Sayfa 2 / 3', 'Sayfa 3 / 3'])
    const satir = y.sayfalar.flatMap((s) => s.ogeler.filter((o) => o.tur === 'kalemSatiri'))
    expect(satir).toHaveLength(90)
    expect(y.sayfalar.every((s) => s.ogeler.some((o) => o.tur === 'tabloBaslik'))).toBe(true)
    expect(y.sayfalar[0].alanlar.firmaAdi).toBe('F')
  })

  it('HTML önizleme aynı yerleşimden sayfa çizer', () => {
    const html = evrakSayfalariHtml(tasarim('invoice', 'A4'), { alanlar: {}, kalemler: kalemler(90) })
    expect(html.match(/class="sayfa"/g)).toHaveLength(3)
    expect(html).toContain('Sayfa 3 / 3')
  })
})

describe('metin', () => {
  // Her karakter 1 mm sayılır.
  const olc = (s: string) => s.length

  it('boşluktan sarar; uzun sözcük kendi satırında taşar; satır sonu paragraf açar', () => {
    expect(metniSar('bir iki üç', olc, 7)).toEqual(['bir iki', 'üç'])
    expect(metniSar('uzunsozcuk a', olc, 4)).toEqual(['uzunsozcuk', 'a'])
    expect(metniSar('a\n\nb', olc, 10)).toEqual(['a', '', 'b'])
  })

  it('para ve tarih metni olduğu gibi kalır (yeniden biçimlenmez)', () => {
    expect(metniSar('1.250,75 ₺', olc, 100)).toEqual(['1.250,75 ₺'])
    const y = evrakYerlesimi(varsayilanEvrakTasarim('invoice'), ornekEvrakVerisi('invoice'))
    expect(y.sayfalar[0].alanlar.genelToplam).toBe(ornekEvrakVerisi('invoice').alanlar.genelToplam)
    const ilkSatir = y.sayfalar[0].ogeler.find((o): o is Extract<SayfaOgesi, { tur: 'kalemSatiri' }> => o.tur === 'kalemSatiri')
    expect(ilkSatir?.kalem.birimFiyat).toBe('108,25')
  })

  it('taban çizgileri yarım aralık modelindedir; kutudan taşan satır yazılmaz', () => {
    const olcu = { yukselen: 0.8, alcalan: 0.2 }
    // boy 4 mm, satır 5 mm: ilk taban = 0 + (5 − 4)/2 + 3,2 = 3,7
    expect(satirTabanlari(3, 4, olcu, 0, 5, 100)).toEqual([3.7, 8.7, 13.7])
    expect(satirTabanlari(3, 4, olcu, 0, 5, 6)).toEqual([3.7, 8.7])
  })
})

describe('barkod modeli', () => {
  it('Code 128: çubuklar modül genişliğinin katı, yazı altta', () => {
    const c = code128Cizimi('KRG123', true)!
    expect(c.cubuklar.length).toBeGreaterThan(10)
    expect(c.cubuklar.every((r) => r.w % 2 === 0 && r.x % 2 === 0)).toBe(true)
    // Code 128: başlangıç 11 + 6 karakter × 11 + sağlama 11 + bitiş 13 = 101 modül.
    expect(c.genislik).toBe(101 * 2)
    expect(c.yukseklik).toBe(48 + 14 + 1)
    expect(c.yazi).toBe('KRG123')
    expect(code128Cizimi('KRG123', false)!.yukseklik).toBe(48)
    expect(code128Cizimi('  ', true)).toBeNull()
  })

  it('karekod: modül sayısı ve 4 modül sessiz bölge', () => {
    const q = karekodCizimi('KRG123')!
    expect(q.modul).toBe(21)
    expect(q.kenar).toBe(29)
    expect(q.koyu(0, 0)).toBe(true) // konum işaretinin köşesi
    expect(karekodCizimi('')).toBeNull()
  })

  it('kutuya oranıyla sığar ve ortalanır', () => {
    expect(sigdir(100, 22, 180, 63)).toEqual({ olcek: 22 / 63, dx: (100 - 180 * (22 / 63)) / 2, dy: 0 })
  })
})

type OrnekOge = { tur: string; bant?: string; sira?: number; kalem?: number; x: number; y: number; w: number; h: number }

describe('masaüstü eşliği', () => {
  for (const d of ornek.durumlar) {
    it(`${d.tip} / ${d.tasarim.sayfaTipi} / ${d.kalemSayisi} kalem: öğe kutuları ±0,1 mm`, () => {
      const t = evrakTasarimCoz(d.tip as EvrakTip, JSON.stringify(d.tasarim))
      const y = evrakYerlesimi(t, { alanlar: {}, kalemler: kalemler(d.kalemSayisi) })
      expect(y.sayfalar).toHaveLength(d.sayfalar.length)
      d.sayfalar.forEach((beklenen, i) => {
        const s = y.sayfalar[i]
        expect(s.alanlar.sayfa).toBe(beklenen.sayfa)
        expect(s.ogeler).toHaveLength(beklenen.ogeler.length)
        ;(beklenen.ogeler as OrnekOge[]).forEach((b, j) => {
          const o = s.ogeler[j]
          expect(o.tur).toBe(b.tur)
          if (o.tur === 'eleman' && b.bant != null) expect(o.eleman).toBe(t.bantlar[b.bant as 'baslik'].elemanlar[b.sira!])
          for (const k of ['x', 'y', 'w', 'h'] as const) expect(Math.abs(o.kutu[k] - b[k]), `sayfa ${i + 1} öğe ${j} ${k}`).toBeLessThanOrEqual(TOLERANS)
        })
      })
    })
  }

  const altin = fileURLToPath(new URL('../../../test/altin/evrak-yerlesim.json', import.meta.url))
  it('altın: Hızlı Satış altınındaki bant ve satır konumları (test/altin/evrak-yerlesim.json)', () => {
    const durumlar = JSON.parse(readFileSync(altin, 'utf8')) as {
      tip: string
      sayfaTipi: 'A4' | 'A5'
      kalemSayisi: number
      sayfalar: { baslik: boolean; kuyruk: boolean; bantlar: { y: number; h: number }[]; tabloBaslikY: number | null; satirlarY: number[]; ilkKalem: number | null; kalemAdet: number; sayfa: string | null }[]
    }[]
    expect(durumlar.length).toBeGreaterThan(0)
    for (const d of durumlar) {
      const t = tasarim(d.tip, d.sayfaTipi)
      const sayfalar = evrakSayfalari(t, d.kalemSayisi)
      expect(sayfalar).toHaveLength(d.sayfalar.length)
      d.sayfalar.forEach((w, i) => {
        const k = sayfalar[i]
        expect(k.baslikY != null).toBe(w.baslik)
        expect(k.toplamY != null).toBe(w.kuyruk)
        const bantlar: { y: number; h: number }[] = []
        if (k.baslikY != null) bantlar.push({ y: k.baslikY, h: t.bantlar.baslik.yukMm })
        if (k.toplamY != null) bantlar.push({ y: k.toplamY, h: t.bantlar.toplam.yukMm })
        if (k.dipnotY != null) bantlar.push({ y: k.dipnotY, h: t.bantlar.dipnot.yukMm })
        expect(bantlar).toEqual(w.bantlar)
        expect(k.tabloBaslikY).toBe(w.tabloBaslikY)
        expect(k.satirlar.map((s) => s.y)).toEqual(w.satirlarY)
        expect(k.satirlar[0]?.kalem ?? null).toBe(w.ilkKalem)
        expect(k.dipnotY != null ? k.sayfaMetni : null).toBe(w.sayfa)
      })
    }
  })
})
