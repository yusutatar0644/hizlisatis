import { describe, expect, it } from 'vitest'
import { BaglantiYok, BaskiEngeli, baskiAkisi, baskiSinifla, baskiSorusu, basildiMi, tamamSonucu, YARIM_KALMIS_MESAJI, type BaskiSonucu } from './baski'

const baglanamadi: BaskiSonucu = baskiSinifla(new Error("Error invoking remote method 'yazici.hamGonder': Error: Yazıcıya bağlanılamadı (1.2.3.4:9100): x"))

describe('baskı sonucu', () => {
  it('sınıflar', () => {
    expect(baglanamadi.tur).toBe('baglanamadi')
    expect(baglanamadi.mesaj.startsWith('Yazıcıya bağlanılamadı')).toBe(true)
    expect(baskiSinifla(new Error('Yazıcı yanıt vermedi (x)')).tur).toBe('yarimKalmis')
    expect(baskiSinifla(new Error('Yazıcı yanıt vermedi (x)')).mesaj).toBe(YARIM_KALMIS_MESAJI)
    expect(baskiSinifla(new BaskiEngeli('çok uzun')).tur).toBe('engellendi')
    expect(baskiSinifla(new BaglantiYok('seçilmedi')).tur).toBe('baglanamadi')
  })
  it('soru: bağlantı hatasında üç, engelde iki seçenek', () => {
    expect(baskiSorusu(baglanamadi).secenekler.map((x) => x.kod)).toEqual(['yenidenDene', 'sistem', 'vazgec'])
    const e = baskiSinifla(new BaskiEngeli('uzun'))
    const q = baskiSorusu(e)
    expect(q.secenekler.map((x) => x.kod)).toEqual(['sistem', 'vazgec'])
    expect(q.baslik).toBe('Fiş / Rulo yazıcısına basılamadı')
    expect(q.mesaj).toBe('uzun')
  })
})

describe('baskı akışı', () => {
  const ok = tamamSonucu('x')
  it('başarıda sorulmaz', async () => {
    const a = await baskiAkisi(async () => ok, () => Promise.reject(new Error('sorulmamalı')), async () => true)
    expect(basildiMi(a)).toBe(true)
  })
  it('yeniden dene tekrar dener, sonra başarır', async () => {
    let n = 0
    const a = await baskiAkisi(async () => (++n < 2 ? baglanamadi : ok), async () => 'yenidenDene', async () => true)
    expect(n).toBe(2)
    expect(basildiMi(a)).toBe(true)
  })
  it('sistem seçimi sistem yazdırmasını çağırır', async () => {
    let sistem = 0
    const a = await baskiAkisi(async () => baglanamadi, async () => 'sistem', async () => (++sistem, true))
    expect(sistem).toBe(1)
    expect(a).toMatchObject({ sistemeGecildi: true, sistemBasarili: true })
    expect(basildiMi(a)).toBe(true)
  })
  it('vazgeç durur', async () => {
    const a = await baskiAkisi(async () => baglanamadi, async () => 'vazgec', async () => true)
    expect(a.sistemeGecildi).toBe(false)
    expect(basildiMi(a)).toBe(false)
  })
  it('yarım kalmış gönderim sorulmaz ve tekrarlanmaz', async () => {
    let n = 0
    const yarim = baskiSinifla(new Error('koptu'))
    const a = await baskiAkisi(async () => (++n, yarim), () => Promise.reject(new Error('sorulmamalı')), async () => true)
    expect(n).toBe(1)
    expect(a.son.tur).toBe('yarimKalmis')
  })
  it('yeniden dene yalnız bağlantı hatasında geçerlidir', async () => {
    let n = 0
    const a = await baskiAkisi(async () => (++n, baskiSinifla(new BaskiEngeli('x'))), async () => 'yenidenDene', async () => true)
    expect(n).toBe(1)
    expect(a.sistemeGecildi).toBe(false)
  })
})
