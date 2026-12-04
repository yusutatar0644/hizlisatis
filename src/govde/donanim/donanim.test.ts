import { describe, expect, it } from 'vitest'
import {
  VARSAYILAN_CIHAZ,
  cihazAyarlariOku,
  cihazAyarlariYaz,
  donanim,
  gostergeBaytlari,
  gostergeSatiri,
  kickBaytlari,
  teraziCercevesiCoz,
} from './donanim'

describe('terazi çerçevesi', () => {
  it('ağırlığı ve kararlılığı ayrıştırır', () => {
    expect(teraziCercevesiCoz('ST,GS,  1.235kg\r\n')).toEqual({ kg: '1.235', kararli: true })
    expect(teraziCercevesiCoz('US,GS,  0,540kg')).toEqual({ kg: '0.540', kararli: false })
    expect(teraziCercevesiCoz('  2.5 ')).toEqual({ kg: '2.5', kararli: true })
    expect(teraziCercevesiCoz('-0.010')).toEqual({ kg: '-0.010', kararli: true })
    expect(teraziCercevesiCoz('3.')).toEqual({ kg: '3', kararli: true })
  })
  it('sayısız çerçeve okunamaz', () => {
    const o = teraziCercevesiCoz('ERR')
    expect(o.kg).toBeNull()
    expect(o.kararli).toBe(false)
    expect(o.mesaj).toContain('ERR')
  })
})

describe('müşteri göstergesi', () => {
  it('satırı 20 karaktere sabitler', () => {
    expect(gostergeSatiri('TOPLAM')).toBe('TOPLAM'.padEnd(20))
    expect(gostergeSatiri('x'.repeat(25))).toBe('x'.repeat(20))
    expect(gostergeSatiri(null)).toBe(' '.repeat(20))
  })
  it('temizle + iki satır, ASCII dışı ? olur', () => {
    const b = gostergeBaytlari('Şeker', '12,50')
    expect(b.length).toBe(41)
    expect(b[0]).toBe(0x0c)
    expect(String.fromCharCode(...b.slice(1, 6))).toBe('?eker')
    expect(String.fromCharCode(...b.slice(21, 26))).toBe('12,50')
  })
})

describe('çekmece', () => {
  it('kick baytlarını çözer', () => {
    expect([...kickBaytlari('1B 70 00 19 FA')]).toEqual([0x1b, 0x70, 0x00, 0x19, 0xfa])
    expect(() => kickBaytlari('1B ZZ')).toThrow()
  })
})

describe('cihaz ayarları', () => {
  it('eksik ya da bozuk değer varsayılana düşer, yazılan geri okunur', () => {
    expect(cihazAyarlariOku({})).toEqual(VARSAYILAN_CIHAZ)
    expect(cihazAyarlariOku({ 'cihaz.TeraziBaud': 'abc', 'cihaz.TeraziProtokol': 'X' }).TeraziBaud).toBe(9600)
    const c = { ...VARSAYILAN_CIHAZ, TeraziProtokol: 'Digi' as const, EkranBaud: 19200 }
    expect(cihazAyarlariOku(cihazAyarlariYaz(c))).toEqual(c)
  })
  it('işlemler doğru porta doğru baytı yazar', async () => {
    const yazilan: [string, number, number[]][] = []
    const d = donanim(
      { yaz: async (y, b, v) => void yazilan.push([y, b, [...v]]), cerceveOku: async () => 'ST 0.750' },
      { ...VARSAYILAN_CIHAZ, EkranComPort: 'COM5' },
    )
    expect((await d.teraziOku()).kg).toBe('0.750')
    await d.teraziSifirla()
    await d.cekmeceAc()
    await d.gostergeTemizle()
    expect(yazilan).toEqual([
      ['COM2', 9600, [0x5a]],
      ['COM3', 9600, [0x1b, 0x70, 0x00, 0x19, 0xfa]],
      ['COM5', 9600, [0x0c]],
    ])
  })
})
