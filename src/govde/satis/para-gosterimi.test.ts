import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import {
  bakiyeMetni,
  bakiyeYonu,
  BakiyeYonu,
  gosterimCevir,
  gosterimKuruBul,
  gosterimTlKarsiligi,
  miktarGoster,
  paraGoster,
  tlBicim,
  yabanciBicim,
} from './para-gosterimi'

const p = (v: string | number) => Para.oku(String(v))
const KURLAR = [
  { kod: 'USD', birim: p(1), kur: p('41.62') },
  { kod: 'jpy', birim: p(100), kur: p('27.5') },
  { kod: 'EUR', birim: Para.SIFIR, kur: Para.SIFIR },
]

describe('para gösterimi (Y6)', () => {
  it('TL ve döviz biçimi tr-TR’dir', () => {
    expect(tlBicim(p('1234.5'))).toBe('₺ 1.234,50')
    expect(tlBicim(p('0.005'))).toBe('₺ 0,01')
    expect(yabanciBicim('usd', p('24.03'))).toBe('$ 24,03')
    expect(yabanciBicim('AZN', p(5))).toBe('AZN 5,00')
  })

  it('seçili dövizde gösterim; birimli kur; sıfır kur ve birim 1 sayılır', () => {
    expect(paraGoster(p(1000), null, KURLAR)).toBe('₺ 1.000,00')
    expect(paraGoster(p(1000), 'TL', KURLAR)).toBe('₺ 1.000,00')
    expect(paraGoster(p(1000), 'usd', KURLAR)).toBe('$ 24,03')
    expect(paraGoster(p(1000), 'JPY', KURLAR)).toBe('¥ 3.636,36')
    expect(paraGoster(p(10), 'EUR', KURLAR)).toBe('€ 10,00')
    expect(gosterimKuruBul('gbp', KURLAR)).toEqual({ kod: 'GBP', birim: p(1), kur: p(1) })
    expect(gosterimCevir(p(1000), KURLAR[0]).metin()).toBe('24.03')
    expect(gosterimTlKarsiligi(p('5.97'), KURLAR[0]).metin()).toBe('248.47')
    expect(gosterimTlKarsiligi(p(100), KURLAR[1]).metin()).toBe('27.5')
  })

  it('miktar: tamsa kesirsiz, değilse en çok üç hane', () => {
    expect([miktarGoster(p(3)), miktarGoster(p('1.5')), miktarGoster(p('0.3456')), miktarGoster(p('2.000'))]).toEqual(['3', '1,5', '0,346', '2'])
  })

  it('cari bakiye yönü ve metni', () => {
    expect(bakiyeYonu(p('1234.56'))).toBe(BakiyeYonu.Borc)
    expect(bakiyeYonu(p(-500))).toBe(BakiyeYonu.Alacak)
    expect(bakiyeYonu(Para.SIFIR)).toBe(BakiyeYonu.Kapali)
    expect(bakiyeYonu(p('0.004'))).toBe(BakiyeYonu.Kapali)
    expect(bakiyeYonu(p('-0.004'))).toBe(BakiyeYonu.Kapali)
    expect(bakiyeYonu(p('0.005'))).toBe(BakiyeYonu.Borc)
    expect(bakiyeMetni(p(-500), 'borç', 'alacak')).toBe('₺ 500,00 alacak')
    expect(bakiyeMetni(p('1234.56'), 'borç', 'alacak')).toBe('₺ 1.234,56 borç')
    expect(bakiyeMetni(Para.SIFIR, 'borç', 'alacak')).toBe('₺ 0,00')
  })
})
