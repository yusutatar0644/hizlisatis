import { describe, expect, it } from 'vitest'
import { AyarHatasi } from './hata'
import {
  adresimiEkle, erisimKisitiGirdisi, gunMetni, gunMetniniCoz, ipGecerli, ipListesiHatasi, ipSatirlari,
  ipv6Blok64, ipv6BloklarinaCevir, suAnkiAdresSatiri, takvimHatasi, takvimiKutulardanKur, tekIpv6Mi,
} from './erisim-kisiti'

describe('erişim kısıtı — IP', () => {
  it('IPv6 adresinin /64 bloğu', () => {
    expect(ipv6Blok64('2001:db8:1:2:a:b:c:d')).toBe('2001:db8:1:2::/64')
    expect(ipv6Blok64('192.168.1.1')).toBeNull()
    expect(tekIpv6Mi('2001:db8::/32')).toBe(false)
  })
  it('şu anki adres satırı', () => {
    expect(suAnkiAdresSatiri('85.105.10.20')).toBe('85.105.10.20')
    expect(suAnkiAdresSatiri('2001:db8:1:2:a:b:c:d')).toBe('2001:db8:1:2::/64')
    expect(suAnkiAdresSatiri('::ffff:10.1.2.3')).toBe('10.1.2.3')
    expect(suAnkiAdresSatiri('')).toBeNull()
    expect(suAnkiAdresSatiri('bozuk')).toBeNull()
  })
  it('satırlar bölünür, tekrar teklenir', () => {
    expect(ipSatirlari('1.1.1.1\n 2.2.2.2, 1.1.1.1;;\r\n')).toEqual(['1.1.1.1', '2.2.2.2'])
  })
  it('geçerlilik', () => {
    expect(ipGecerli('192.168.1.0/24')).toBe(true)
    expect(ipGecerli('192.168.1.0/33')).toBe(false)
    expect(ipGecerli('1.2')).toBe(false)
    expect(ipGecerli('2001:db8::/64')).toBe(true)
    expect(ipGecerli('fe80::1%eth0')).toBe(false)
    expect(ipListesiHatasi(['1.1.1.1', 'x'])).toContain('Geçersiz')
    expect(ipListesiHatasi(Array.from({ length: 51 }, (_, i) => `10.0.0.${i}`))).toContain('en çok 50')
    expect(ipListesiHatasi([])).toBeNull()
  })
  it('adresimi ekle yinelemez, /64 çevirme teker', () => {
    expect(adresimiEkle('1.1.1.1', '2.2.2.2')).toBe('1.1.1.1\n2.2.2.2')
    expect(adresimiEkle('2.2.2.2', '2.2.2.2')).toBe('2.2.2.2')
    expect(adresimiEkle('1.1.1.1', '')).toBe('1.1.1.1')
    expect(ipv6BloklarinaCevir(['2001:db8:1:2::1', '2001:db8:1:2::2', '1.1.1.1'])).toEqual(['2001:db8:1:2::/64', '1.1.1.1'])
  })
})

describe('erişim kısıtı — takvim', () => {
  it('gün kutusu çözülür ve geri yazılır', () => {
    const l = gunMetniniCoz(2, '08:30-18:00, 20:00-24:00')
    expect(l).toEqual([{ gun: 2, baslangic: '08:30', bitis: '18:00' }, { gun: 2, baslangic: '20:00', bitis: '24:00' }])
    expect(gunMetni(l, 2)).toBe('08:30-18:00, 20:00-24:00')
    expect(gunMetniniCoz(1, '')).toEqual([])
  })
  it('biçim hatası AyarHatasi', () => {
    expect(() => gunMetniniCoz(1, '8-18')).toThrow(AyarHatasi)
    expect(() => gunMetniniCoz(1, '24:00-10:00')).toThrow(AyarHatasi)
  })
  it('boş takvim kutulardan kurulamaz', () => {
    expect(() => takvimiKutulardanKur(['', '', '', '', '', '', ''])).toThrow(AyarHatasi)
    expect(takvimiKutulardanKur(['08:00-12:00', '', '', '', '', '', ''])).toHaveLength(1)
  })
  it('çakışma, gece aşan aralık ve dört aralık sınırı', () => {
    expect(takvimHatasi([{ gun: 1, baslangic: '08:00', bitis: '12:00' }, { gun: 1, baslangic: '11:00', bitis: '13:00' }])).toContain('çakış')
    expect(takvimHatasi([{ gun: 1, baslangic: '22:00', bitis: '06:00' }, { gun: 2, baslangic: '05:00', bitis: '07:00' }])).toContain('çakış')
    expect(takvimHatasi([{ gun: 1, baslangic: '22:00', bitis: '06:00' }, { gun: 2, baslangic: '06:00', bitis: '07:00' }])).toBeNull()
    expect(takvimHatasi([1, 2, 3, 4, 5].map((i) => ({ gun: 3, baslangic: `0${i}:00`, bitis: `0${i}:30` })))).toContain('en çok 4')
  })
})

describe('erişim kısıtı — PATCH', () => {
  const onceki = { ipListesi: ['1.1.1.1'], takvim: [{ gun: 1, baslangic: '08:00', bitis: '18:00' }] }
  it('yalnız sistem yöneticisi, yalnız değişen', () => {
    expect(erisimKisitiGirdisi(false, onceki, { ipListesi: [], takvim: [] })).toEqual({})
    expect(erisimKisitiGirdisi(true, onceki, { ...onceki })).toEqual({})
    expect(erisimKisitiGirdisi(true, onceki, { ipListesi: [], takvim: onceki.takvim })).toEqual({ erisimIpListesi: [] })
    expect(erisimKisitiGirdisi(true, onceki, { ipListesi: onceki.ipListesi, takvim: [] })).toEqual({ erisimTakvimi: [] })
    expect(erisimKisitiGirdisi(true, null, { ipListesi: [], takvim: [] })).toEqual({})
  })
})
