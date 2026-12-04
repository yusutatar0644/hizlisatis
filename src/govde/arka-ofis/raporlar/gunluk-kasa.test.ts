// Günlük Kasa Raporu gövdesi — Hızlı Satış `RaporlarTesti` (KartFarki, rulo döküm, PDF HTML'i, dosya adı,
// kasiyer seçimi) örnekleri.
import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { ornekSatis } from '@/tel/api/arka-ofis/raporlar/test-ornegi'
import {
  anlikKur,
  disaAktarimDosyaAdi,
  disaAktarimTablosu,
  dosyaAdi,
  gunlukKasaHtml,
  gunlukKasaRulo,
  kartFarki,
  kasaRaporuKaydiKur,
  kasiyerSecenekleri,
  posSayimiTel,
  sar,
  trSayiCoz,
  type GunlukKasaAnligi,
} from './gunluk-kasa'

const KART = Para.oku('400')
const anlik = (pos: Para | null = Para.oku('410.50'), aciklama = ''): GunlukKasaAnligi => ({
  rapor: ornekSatis(),
  gun: '2026-10-29',
  kasiyer: 'Ayşe',
  posGunSonu: pos,
  aciklama,
  basimAni: new Date(2026, 9, 29, 18, 30),
})

describe('POS gün sonu ve kart farkı', () => {
  it('kart farkı = POS gün sonu − sistem kartı; boş ya da okunamayan POS null', () => {
    expect(kartFarki('410,50', KART)!.metin()).toBe('10.5')
    expect(kartFarki('0', KART)!.metin()).toBe('-400')
    expect(kartFarki('', KART)).toBeNull()
    expect(kartFarki('abc', KART)).toBeNull()
  })

  it('tr-TR okur: nokta binlik ayraçtır, ondalık değildir', () => {
    expect(trSayiCoz('1.250,50')!.metin()).toBe('1250.5')
    expect(trSayiCoz('1.250')!.metin()).toBe('1250')
    expect(trSayiCoz(' -12,5 ')!.metin()).toBe('-12.5')
    expect(trSayiCoz(',5')!.metin()).toBe('0.5')
    for (const k of ['', '  ', 'abc', '1,2,3', '12a', ',', '.', '1e5']) expect(trSayiCoz(k)).toBeNull()
  })

  it('tel: boş boş gider, değer iki haneye yuvarlı biçimsiz, okunamayan uyarı hatası', () => {
    expect(posSayimiTel('')).toBe('')
    expect(posSayimiTel('1.250,505')).toBe('1250.51')
    expect(posSayimiTel('410,50')).toBe('410.5')
    expect(() => posSayimiTel('abc')).toThrowError(expect.objectContaining({ name: 'DogrulamaHatasi', message: expect.stringContaining('"abc"') }))
  })

  it('anlık hâl ekrandaki POS ve açıklamayı alır; kayıt girdisi POS metnini telde biçimsiz taşır', () => {
    const r = ornekSatis()
    const a = anlikKur(r, '2026-10-29', 'Ayşe', '410,50', 'not', new Date())
    expect(a.posGunSonu!.metin()).toBe('410.5')
    expect(anlikKur(r, '2026-10-29', 'Ayşe', '', '', new Date()).posGunSonu).toBeNull()
    expect(() => anlikKur(r, '2026-10-29', 'Ayşe', 'x', '', new Date())).toThrow()
    const k = kasaRaporuKaydiKur('u7', '2026-10-29', 'not', '1.250,50', '{}', new Uint8Array([1]))
    expect(k).toEqual({ kullaniciUid: 'u7', gun: '2026-10-29', not: 'not', posGunSonu: '1250.5', veri: '{}', pdf: new Uint8Array([1]) })
  })
})

describe('kasiyer seçenekleri', () => {
  const ben = { uid: 'u7', ad: 'Ayşe' }
  it('liste alınamazsa yalnız kendisi; listede yoksa başa eklenir; varsa sıra korunur', () => {
    expect(kasiyerSecenekleri(ben, null)).toEqual([ben])
    expect(kasiyerSecenekleri(ben, [{ uid: 'u9', ad: 'ali' }])).toEqual([ben, { uid: 'u9', ad: 'ali' }])
    expect(kasiyerSecenekleri(ben, [ben, { uid: 'u9', ad: 'ali' }]).map(k => k.ad)).toEqual(['Ayşe', 'ali'])
  })
})

describe('rulo döküm', () => {
  const uzun = 'Gün sonunda POS cihazı iki kez kapatıldı, ikinci gün sonu fişi kasiyerdedir ve yarın teslim edilecek'
  for (const mm of [80, 58]) {
    it(`bölümleri sırayla basar ve satırlar ${mm} mm kâğıda sığar`, () => {
      const sutun = mm <= 58 ? 32 : 48
      const cikti = gunlukKasaRulo(anlik(Para.oku('410.50'), uzun), { ad: 'Merkez Mağaza' }, mm)
      const metin = cikti.map(c => c.metin)
      for (const c of cikti) expect(c.metin.length * (c.buyuk ? 2 : 1), `Taşan satır: '${c.metin}'`).toBeLessThanOrEqual(sutun)
      const satir = (sol: string) => {
        const s = metin.filter(m => m.startsWith(sol + ' '))
        expect(s).toHaveLength(1)
        return s[0]!
      }
      expect(satir('Nakit').endsWith('900,00 TL')).toBe(true)
      expect(satir('POS gün sonu').endsWith('410,50 TL')).toBe(true)
      expect(satir('Fark').endsWith('+10,50 TL')).toBe(true)
      expect(metin.some(m => m.includes('Ana Kasa'))).toBe(true)
      const sira = ['GÜNLÜK KASA RAPORU', 'ÖDEME YÖNTEMİ', 'KART MUTABAKATI', 'CİRO (KESİLEN SATIŞ)', 'AÇIK UÇLAR', 'HESAP DETAYI'].map(b => metin.indexOf(b))
      expect(sira).not.toContain(-1)
      expect([...sira].sort((a, b) => a - b)).toEqual(sira)
      // Açıklama sözcükten sarılır, kaybolmaz.
      const bas = metin.findIndex(m => m.startsWith('Açıklama:'))
      const son = metin.findIndex((m, i) => i > bas && m.startsWith('-'))
      expect(metin.slice(bas, son).join(' ')).toBe('Açıklama: ' + uzun)

      const girilmedi = gunlukKasaRulo(anlik(null), { ad: '' }, mm).map(c => c.metin)
      expect(girilmedi.some(m => m.startsWith('POS gün sonu') && m.endsWith('girilmedi'))).toBe(true)
      expect(girilmedi.some(m => m.startsWith('Fark'))).toBe(false)
    })
  }

  it('sütundan uzun sözcük bölünür', () => {
    expect(sar('abcdefghij kl', 4)).toEqual(['abcd', 'efgh', 'ij', 'kl'])
    expect(sar('', 10)).toEqual([''])
  })
})

describe('PDF HTML ve dosya adı', () => {
  it('aynı anlık veriyi taşır ve girdiyi kaçırır', () => {
    const html = gunlukKasaHtml(anlik(Para.oku('410.50'), '<b>kasa</b> & POS'), { ad: 'Merkez Mağaza', adres: '' })
    expect(html).toContain('&lt;b&gt;kasa&lt;/b&gt; &amp; POS')
    expect(html).not.toContain('<b>kasa</b>')
    for (const b of ['GÜNLÜK KASA RAPORU', 'Merkez Mağaza', '900,00 TL', '410,50 TL', '+10,50 TL', 'Nakit Tahsilat', 'Kredi K.Tahsilat']) expect(html).toContain(b)
  })

  it('dosya adı gün ve dosya adına uygun kasiyer taşır', () => {
    expect(dosyaAdi(anlik())).toBe('gunluk-kasa-raporu-20261029-Ayşe.pdf')
    expect(dosyaAdi({ ...anlik(), kasiyer: '../' })).toBe('gunluk-kasa-raporu-20261029.pdf')
    expect(disaAktarimDosyaAdi('2026-10-29')).toBe('gunluk-kasa-raporu-20261029-20261029')
  })
})

describe('dışa aktarım tabloları', () => {
  it('üç sekme ekrandaki sütunları tr-TR biçimle taşır', () => {
    const r = ornekSatis()
    const h = disaAktarimTablosu(r, 'hesapDetayi')
    expect(h.basliklar).toHaveLength(5)
    expect(h.satirlar[0]).toEqual(['Ana Kasa', 'Kasa', 'Nakit Tahsilat', '12', '900,00'])
    expect(h.satirlar[1]![1]).toBe('Banka')
    expect(disaAktarimTablosu(r, 'islemTuru').satirlar).toEqual([['Nakit Tahsilat', '12', '900,00']])
    const f = disaAktarimTablosu(r, 'fisler')
    expect(f.satirlar[1]!.slice(1)).toEqual(['MRK-POS-2', 'İade', 'Nakit', '-50,00'])
    expect(f.satirlar[0]![0]).toMatch(/^\d{2}:\d{2}$/)
  })
})
