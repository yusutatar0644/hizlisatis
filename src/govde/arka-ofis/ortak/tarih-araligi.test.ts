// Tarih aralığı kuralları — Hızlı Satış `Tests/TarihAraligiTesti.cs` örnekleri aynen (web ve masaüstü
// Ticari ile ortak örnek kümesi). Ay numarası 1–12'dir.
import { describe, expect, it } from 'vitest'
import {
  BICIM_HATASI,
  AYLAR_KISA,
  GUN_BASLIKLARI,
  acilisAylari,
  aralikHatasi,
  aralikMetni,
  ayAraligi,
  ayBasligi,
  ayEkle,
  ayIzgarasi,
  aySecilebilir,
  bicim,
  bugunYerel,
  elleTarih,
  gunDurumunuBul,
  gunNo,
  gunSecilebilir,
  gunTikla,
  haftaGunu,
  onAyar,
  seciliAy,
  tarihCoz,
  type AralikSecimi,
  type TarihOnAyari,
} from './tarih-araligi'

const S = (bas: string | null, bit: string | null): AralikSecimi => ({ bas, bit })
const BOS = S(null, null)

describe('ay ızgarası ve hazır aralıklar', () => {
  it('AY IZGARASI her zaman 42 gün, PAZARTESİ başlar, ardışık ve ayın tümünü kapsar', () => {
    for (const ay of ['2026-01-01', '2026-02-01', '2026-09-01']) expect(ayIzgarasi(ay)).toHaveLength(42)
    const g = ayIzgarasi('2026-09-01')
    expect(haftaGunu(g[0]!)).toBe(0)
    for (let i = 1; i < g.length; i++) expect(gunNo(g[i]!)).toBe(gunNo(g[i - 1]!) + 1)
    expect(g.filter(d => d.slice(5, 7) === '09')).toHaveLength(30)
  })

  it('AY EKLE ay sonunda taşmaz ve yıl sınırını geçer', () => {
    expect(ayEkle('2026-01-31', 1)).toBe('2026-02-01')
    expect(ayEkle('2026-12-15', 1).slice(0, 4)).toBe('2027')
    expect(ayEkle('2026-01-15', -1).slice(0, 4)).toBe('2025')
  })

  // 25.09.2026 bir Cuma.
  const ornekler: Array<[TarihOnAyari, string]> = [
    ['bugun', '25.09.2026 – 25.09.2026'],
    ['dun', '24.09.2026 – 24.09.2026'],
    ['son7Gun', '18.09.2026 – 25.09.2026'],
    ['son30Gun', '26.08.2026 – 25.09.2026'],
    ['buHafta', '21.09.2026 – 27.09.2026'],
    ['gecenHafta', '14.09.2026 – 20.09.2026'],
    ['buAy', '01.09.2026 – 30.09.2026'],
    ['gecenAy', '01.08.2026 – 31.08.2026'],
    ['buYil', '01.01.2026 – 31.12.2026'],
  ]
  it.each(ornekler)('HAZIR ARALIK %s web ile aynı uçları verir', (anahtar, beklenen) => {
    const r = onAyar(anahtar, '2026-09-25')
    expect(aralikMetni(r.baslangic, r.bitis)).toBe(beklenen)
  })

  it('HAZIR ARALIK pazar günü haftanın son günüdür', () => {
    expect(onAyar('buHafta', '2026-09-27')).toEqual({ baslangic: '2026-09-21', bitis: '2026-09-27' })
  })
})

describe('seçicinin kuralları', () => {
  it('BAŞLIKLAR kısa ay adı ve Pazartesi başlayan üç harfli gün adları', () => {
    expect(ayBasligi('2026-09-01')).toBe('Eyl 2026')
    expect(AYLAR_KISA).toHaveLength(12)
    expect(GUN_BASLIKLARI).toEqual(['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'])
    expect(bicim('2026-01-01')).toBe('01.01.2026')
    expect(bicim(null)).toBe('')
  })

  it('GÜN TIKLAMA ilk tık başlangıç, ikincisi bitiş, aralık tamken tık yeni başlangıç', () => {
    let s = gunTikla(BOS, '2026-09-30')
    expect(s).toEqual(S('2026-09-30', null))
    s = gunTikla(s, '2026-10-29')
    expect(s).toEqual(S('2026-09-30', '2026-10-29'))
    expect(gunTikla(s, '2026-10-05')).toEqual(S('2026-10-05', null))
  })

  it('GÜN TIKLAMA başlangıçtan önceki gün başlangıcı taşır, aynı gün tek günlük aralıktır', () => {
    expect(gunTikla(S('2026-09-10', null), '2026-09-03')).toEqual(S('2026-09-03', null))
    expect(gunTikla(S('2026-09-10', null), '2026-09-10')).toEqual(S('2026-09-10', '2026-09-10'))
  })

  it('GÜN TIKLAMA en çok gün sınırı: başlangıçtan sonra sınırı aşan gün pasiftir, tık seçimi değiştirmez', () => {
    const s = S('2026-09-09', null)
    const sinir = { maxGun: 31 }
    expect(gunSecilebilir('2026-10-09', s, sinir)).toBe(true)
    expect(gunSecilebilir('2026-10-10', s, sinir)).toBe(false)
    expect(gunTikla(s, '2026-10-10', sinir)).toBe(s)
    // Önceki gün sınırlanmaz (başlangıcı taşır).
    expect(gunSecilebilir('2026-01-01', s, sinir)).toBe(true)
  })

  it('GÜN TIKLAMA takvim sınırı: en geç tarih dışındaki gün pasiftir', () => {
    const sinir = { maxTarih: '2026-11-29' }
    expect(gunSecilebilir('2026-11-30', BOS, sinir)).toBe(false)
    expect(gunSecilebilir('2026-11-29', BOS, sinir)).toBe(true)
  })

  it('GÜN DURUMU uçlar, aradaki günler ve komşu ay günleri', () => {
    const s = S('2026-09-30', '2026-10-29')
    const bugun = '2026-11-29'
    expect(gunDurumunuBul('2026-09-30', '2026-09-01', s, {}, bugun).bas).toBe(true)
    expect(gunDurumunuBul('2026-10-29', '2026-10-01', s, {}, bugun).bit).toBe(true)
    expect(gunDurumunuBul('2026-10-15', '2026-10-01', s, {}, bugun).arada).toBe(true)
    // Eylül ızgarasındaki 1 Ekim komşu ay günüdür: band çizilmez.
    const komsu = gunDurumunuBul('2026-10-01', '2026-09-01', s, {}, bugun)
    expect(komsu.disari).toBe(true)
    expect(komsu.arada).toBe(false)
  })

  it('AY SEÇ ayın ilk ve son günü; içinde bulunulan ay en geç tarihe kırpılır', () => {
    expect(ayAraligi(2026, 2)).toEqual(S('2026-02-01', '2026-02-28'))
    expect(ayAraligi(2026, 11, { maxTarih: '2026-11-29' })).toEqual(S('2026-11-01', '2026-11-29'))
  })

  it('AY SEÇ tamamı sınır dışındaki ay seçilemez', () => {
    expect(aySecilebilir(2026, 12, { maxTarih: '2026-11-29' })).toBe(false)
    expect(aySecilebilir(2026, 11, { maxTarih: '2026-11-29' })).toBe(true)
  })

  it('AY SEÇ tam ay seçimi tanınır, kısmi aralık ay sayılmaz', () => {
    expect(seciliAy(S('2026-09-01', '2026-09-30'))).toEqual({ yil: 2026, ay: 9 })
    expect(seciliAy(S('2026-09-01', '2026-09-29'))).toBeNull()
  })

  it('ONAY KAPISI iki uç zorunlu, en çok gün sınırı uyarır', () => {
    expect(aralikHatasi(S('2026-09-01', null))).toContain('bitiş')
    expect(aralikHatasi(S('2026-09-01', '2026-10-01'), { maxGun: 31 })).toBeNull()
    expect(aralikHatasi(S('2026-09-01', '2026-10-02'), { maxGun: 31 })).toContain('31')
    expect(aralikHatasi(S('2026-09-05', '2026-09-01'))).toContain('önce')
  })

  it('AÇILIŞ sol başlangıcın, sağ bitişin ayı; aynı aydaysa sonraki ay', () => {
    expect(acilisAylari(S('2026-09-30', '2026-10-29'), '2026-11-29')).toEqual({ sol: '2026-09-01', sag: '2026-10-01' })
    expect(acilisAylari(S('2026-09-03', '2026-09-20'), '2026-11-29')).toEqual({ sol: '2026-09-01', sag: '2026-10-01' })
    expect(acilisAylari(BOS, '2026-11-29')).toEqual({ sol: '2026-11-01', sag: '2026-12-01' })
  })

  it('ELLE GİRİŞ boş seçim yok, geçersiz metin reddedilir', () => {
    expect(elleTarih('30.09.2026')).toEqual({ gecerli: true, tarih: '2026-09-30' })
    expect(elleTarih('')).toEqual({ gecerli: true, tarih: null })
    expect(elleTarih('31.02.2026').gecerli).toBe(false)
    expect(BICIM_HATASI).toContain('gg.aa.yyyy')
  })

  it('esnek ayrıştırma: g.a.yyyy, gg/aa/yyyy ve yyyy-aa-gg', () => {
    expect(tarihCoz('3.3.2026')).toBe('2026-03-03')
    expect(tarihCoz('03/03/2026')).toBe('2026-03-03')
    expect(tarihCoz('2026-3-3')).toBe('2026-03-03')
    expect(tarihCoz('29.02.2028')).toBe('2028-02-29')
    expect(tarihCoz('29.02.2026')).toBeNull()
  })

  it('yerel bugün saat dilimi kaymasız gün verir', () => {
    expect(bugunYerel(new Date(2026, 0, 1, 0, 5))).toBe('2026-01-01')
    expect(bugunYerel(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
  })
})
