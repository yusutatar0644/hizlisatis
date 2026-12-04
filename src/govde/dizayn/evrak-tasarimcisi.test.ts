import { describe, expect, it } from 'vitest'
import { varsayilanEvrakTasarim } from '../evrak/tasarim'
import { ResimHatasi, RESIM_EN_COK_KARAKTER } from '../ortak/sablon-resim'
import {
  evrakSablonEtiketi,
  evrakOnizlemeBasligi,
  evrakPdfAdi,
  evrakTuvalOrnegi,
  boyutla,
  EvrakTasarimcisi,
  evrakKayitGirdisi,
  evrakOzeti,
  izgara,
  kolonOzeti,
  ruloKayitGirdisi,
  SablonAdiGerekliHatasi,
  TABLO,
  tasi,
} from './evrak-tasarimcisi'

function kur() {
  let an = 0
  const d = new EvrakTasarimcisi('invoice', varsayilanEvrakTasarim('invoice'), () => an)
  return { d, ilerle: (ms: number) => (an += ms) }
}

describe('evrak tasarımcısı geometrisi', () => {
  it('ızgara 0,5 mm, taşıma bant sınırına kıskaçlı', () => {
    expect(izgara(1.26)).toBe(1.5)
    expect(izgara(1.24)).toBe(1)
    expect(tasi({ x: 0, y: 0, w: 10, h: 5 }, 190, 30, 500, 500)).toEqual({ x: 188, y: 29 })
    expect(tasi({ x: 0, y: 0, w: 10, h: 5 }, 190, 30, -500, -500)).toEqual({ x: -8, y: -3 })
  })

  it('boyutlandırma en az 1 mm genişlik, 0,2 mm yükseklik', () => {
    expect(boyutla({ x: 5, y: 5, w: 10, h: 5 }, 'se', -50, -50)).toEqual({ x: 5, y: 5, w: 1, h: 0.2 })
    const k = boyutla({ x: 5, y: 5, w: 10, h: 5 }, 'nw', 2, 1)
    expect(k).toEqual({ x: 7, y: 6, w: 8, h: 4 })
  })

  it('özet metinleri', () => {
    const t = varsayilanEvrakTasarim('invoice')
    expect(evrakOzeti('invoice', t)).toMatch(/^Fatura · A4 · içerik /)
    expect(kolonOzeti(t)).toMatch(/ \/ .* mm$/)
  })
})

describe('evrak tasarımcısı işlemleri', () => {
  it('öğe ekleme seçili banda, yoksa başlığa; geri al kaldırır', () => {
    const { d } = kur()
    const n = d.tasarim.bantlar.baslik.elemanlar.length
    const e = d.elemanEkle('metin')
    expect(d.tasarim.bantlar.baslik.elemanlar.length).toBe(n + 1)
    expect(d.seciliId).toBe(e.id)
    d.bantSec('dipnot')
    d.elemanEkle('cizgi')
    expect(d.tasarim.bantlar.dipnot.elemanlar.at(-1)?.tur).toBe('cizgi')
    d.geriAl()
    d.geriAl()
    expect(d.tasarim.bantlar.baslik.elemanlar.length).toBe(n)
    expect(d.yinelenebilir).toBe(true)
  })

  it('kopyala 2 mm kaydırır, sil kaldırır, ok tuşları iter', () => {
    const { d } = kur()
    const e = d.elemanEkle('kutu')
    const k = d.elemanKopyala('baslik', e.id)!
    expect([k.x, k.y]).toEqual([e.x + 2, e.y + 2])
    const [x0, y0] = [k.x, k.y]
    expect(d.tus('Sag', false, true)).toBe(true)
    expect(d.secili?.x).toBe(x0 + 2)
    expect(d.tus('Yukari', false, false)).toBe(true)
    expect(d.secili?.y).toBe(y0 - 0.5)
    expect(d.tus('Sil', false, false)).toBe(true)
    expect(d.eleman('baslik', k.id)).toBeNull()
    expect(d.tus('Esc', false, false)).toBe(false)
    expect(d.tus('Z', true, false)).toBe(true)
    expect(d.eleman('baslik', k.id)).not.toBeNull()
  })

  it('sürükleme geçmişe yalnız ilk gerçek harekette yazar; tek adımdır', () => {
    const { d } = kur()
    const e = d.elemanEkle('metin')
    const once = d.gecmisSayisi
    d.surukleBasla('baslik', e.id, 'tasi')
    d.surukleHareket(0, 0)
    expect(d.gecmisSayisi).toBe(once)
    d.surukleHareket(3, 1)
    d.surukleHareket(6, 2)
    d.surukleBitir()
    expect(d.gecmisSayisi).toBe(once + 1)
    expect(d.secili?.x).toBe(e.x)
    d.geriAl()
    expect(d.eleman('baslik', e.id)?.x).toBe(2)
  })

  it('özellik ızgarasında aynı alana art arda yazım tek adımdır', () => {
    const { d, ilerle } = kur()
    const e = d.elemanEkle('metin')
    const once = d.gecmisSayisi
    for (const v of ['M', 'Me', 'Met']) {
      d.ozellikYaz('metin', () => {
        ;(d.secili as { metin: string }).metin = v
      })
      ilerle(200)
    }
    expect(d.gecmisSayisi).toBe(once + 1)
    d.geriAl()
    expect((d.eleman('baslik', e.id) as { metin: string }).metin).toBe('Metin')
  })

  it('kolon ekle/taşı/sil; seçim tabloya döner', () => {
    const { d } = kur()
    const n = d.tasarim.tablo.kolonlar.length
    const k = d.kolonEkle()
    expect(d.seciliBant).toBe(TABLO)
    expect(d.seciliKolon?.baslik).toBe('Yeni Kolon')
    expect(d.kolonTasi(k.id, 1)).toBe(false)
    expect(d.kolonTasi(k.id, -1)).toBe(true)
    expect(d.tasarim.tablo.kolonlar[n - 1].id).toBe(k.id)
    expect(d.kolonSil(k.id)).toBe(true)
    expect(d.seciliKolonId).toBeNull()
    expect(d.tasarim.tablo.kolonlar.length).toBe(n)
  })

  it('ekstrede yeni kolonun alanı Açıklama', () => {
    const d = new EvrakTasarimcisi('partner_statement', varsayilanEvrakTasarim('partner_statement'))
    expect(d.kolonEkle().alan).toBe('aciklama')
  })

  it('resim öğesi data URI taşır; sınırı aşan resim reddedilir', () => {
    const { d } = kur()
    const e = d.resimEkle({ veri: 'data:image/png;base64,AAAA', genislikPx: 200, yukseklikPx: 100 })
    expect(e.sigdir).toBe('oran')
    expect(e.w).toBeGreaterThan(0)
    expect(() => d.resimEkle({ veri: 'x'.repeat(RESIM_EN_COK_KARAKTER + 1), genislikPx: 1, yukseklikPx: 1 })).toThrow(ResimHatasi)
    expect(d.resmiDegistir('baslik', e.id, { veri: 'data:image/png;base64,BBBB', genislikPx: 1, yukseklikPx: 1 })).toBe(true)
    expect((d.eleman('baslik', e.id) as { veri: string }).veri).toBe('data:image/png;base64,BBBB')
  })

  it('yükleme seçimi ve geçmişi sıfırlar', () => {
    const { d } = kur()
    d.elemanEkle('alan')
    d.yukle('order', varsayilanEvrakTasarim('order'))
    expect(d.tip).toBe('order')
    expect(d.seciliId).toBeNull()
    expect(d.geriAlinabilir).toBe(false)
  })
})

describe('evrak şablon kaydı girdisi', () => {
  it('ad zorunlu; ilk şablon varsayılan; düzen damgası 3', () => {
    const t = varsayilanEvrakTasarim('invoice')
    expect(() => evrakKayitGirdisi('  ', t, null, 0)).toThrow(SablonAdiGerekliHatasi)
    const g = evrakKayitGirdisi(' Ana ', t, null, 0)
    expect(g.ad).toBe('Ana')
    expect(g.varsayilan).toBe(true)
    expect(JSON.parse(g.tasarim).layout_version).toBe(3)
    expect(evrakKayitGirdisi('Ana', t, null, 2).varsayilan).toBe(false)
    expect(evrakKayitGirdisi('Ana', t, { varsayilan: true }, 2).varsayilan).toBe(true)
  })

  it('rulo kaydı düzeni verilen yazıcıdan alır', () => {
    expect(ruloKayitGirdisi('R', () => '{"x":1}', null, 1)).toEqual({ ad: 'R', varsayilan: false, tasarim: '{"x":1}' })
    expect(() => ruloKayitGirdisi('', () => '', null, 0)).toThrow(SablonAdiGerekliHatasi)
  })
})

describe('evrak şablon etiketi', () => {
  it('eski HTML ve varsayılan şablonu adın yanında işaretler', () => {
    expect(evrakSablonEtiketi({ ad: 'A', varsayilan: false })).toBe('A')
    expect(evrakSablonEtiketi({ ad: 'A', varsayilan: true })).toBe('A · varsayılan')
    expect(evrakSablonEtiketi({ ad: 'E', varsayilan: true, eskiHtml: '<p/>' })).toBe('E · eski şablon (HTML) · varsayılan')
  })
})

describe('evrak önizleme yardımcıları', () => {
  it('başlık, PDF adı ve tuval örneği', () => {
    expect(evrakOnizlemeBasligi('invoice')).toBe('Fatura Önizleme')
    expect(evrakPdfAdi('offer', new Date(2026, 11, 4, 9, 5))).toBe('evrak-sablonu-offer-20261204-0905.pdf')
    expect(evrakTuvalOrnegi('invoice').alanlar.sayfa).toBe('Sayfa 1 / 1')
  })
})
