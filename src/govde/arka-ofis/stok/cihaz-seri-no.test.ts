import { describe, expect, it, vi } from 'vitest'
import { Para } from '@/govde/ortak/para'
import {
  mukerrerMesaji,
  seriAdetTamam,
  seriDenetle,
  seriDurumDegerlendir,
  seriDurumMetni,
  seriDurumSorgusu,
  seriEkle,
  seriListesi,
  seriListesiHatasi,
  serileriAyristir,
  seriSayaci,
  seriSil,
  seriYontemiMi,
  type SeriKaydi,
} from './cihaz-seri-no'

const P = (s: string) => Para.oku(s)
const kayit = (durum: number, stokYeriUid: string | null = null): SeriKaydi => ({ seriNo: 'S1', durum, durumAdi: '', stokYeriUid, stokYeriAdi: 'Arka Depo' })

describe('seri kuralı', () => {
  it('yalnız seri yöntemi (1) seri ister', () => {
    expect(seriYontemiMi(1)).toBe(true)
    expect(seriYontemiMi(2)).toBe(false)
    expect(seriYontemiMi(null)).toBe(false)
  })

  it('tam adet, boşsuz, tekil ve miktar kadar seri', () => {
    expect(seriDenetle(['A'], P('1.5'))).toContain('tam adetle')
    expect(seriDenetle(['A', ' '], P('2'))).toBe('Boş seri numarası olamaz.')
    expect(seriDenetle(['A', 'A'], P('2'))).toBe('Aynı seri numarası iki kez girilmiş.')
    expect(seriDenetle(['A'], P('2'))).toBe('2 adet için 2 seri numarası gerekir; 1 girildi.')
    expect(seriDenetle(['A', 'B'], P('2'))).toBeNull()
  })

  it('ayraçlarla ve GS1 (21) alanıyla ayrıştırır', () => {
    expect(serileriAyristir('A1, A2;A3\nA4\tA5')).toEqual(['A1', 'A2', 'A3', 'A4', 'A5'])
    expect(serileriAyristir('010869000000001721SERI7')).toEqual(['SERI7'])
    expect(serileriAyristir(null)).toEqual([])
  })
})

describe('seri listesi', () => {
  it('ekler, mükerreri ayırır, siler ve sayar', () => {
    let l = seriListesi(P('3'), ['A'])
    const e = seriEkle(l, 'B\nA\nB')
    l = e.liste
    expect(e.eklenen).toEqual(['B'])
    expect(e.mukerrer).toEqual(['A', 'B'])
    expect(seriSayaci(l)).toBe('2 / 3')
    expect(seriAdetTamam(l)).toBe(false)
    expect(seriListesiHatasi(l)).toContain('3 adet için')
    l = seriEkle(l, 'C').liste
    expect(seriAdetTamam(l)).toBe(true)
    expect(seriListesiHatasi(l)).toBeNull()
    expect(seriSil(l, 'A').seriler).toEqual(['B', 'C'])
  })

  it('mükerrer mesajı tek ve çok seri için', () => {
    expect(mukerrerMesaji(['A'])).toBe('A listede zaten var.')
    expect(mukerrerMesaji(['A', 'B', 'C', 'D'])).toBe('4 seri listede zaten var: A, B, C')
  })
})

describe('okutma anı durum denetimi', () => {
  it('giriş fişinde stoktaki seri uyarı, satılmış seri yeniden alış onayı ister', () => {
    expect(seriDurumDegerlendir(true, null, '', 'm1')).toBe('yok')
    expect(seriDurumDegerlendir(true, kayit(1), '', 'm1')).toBe('zatenStokta')
    expect(seriDurumDegerlendir(true, kayit(2), '', 'm1')).toBe('yenidenAlisOnayi')
    expect(seriDurumMetni('yenidenAlisOnayi', 'S1', kayit(2))).toBe('S1 daha önce satıldı. Yeniden alış mı?')
  })

  it('çıkış fişinde seri stokta ve hedef stok yerinde olmalı', () => {
    expect(seriDurumDegerlendir(false, null, '', 'm1')).toBe('stoktaDegil')
    expect(seriDurumDegerlendir(false, kayit(2), '', 'm1')).toBe('stoktaDegil')
    expect(seriDurumDegerlendir(false, kayit(1, 'd9'), '', 'm1')).toBe('baskaStokYerinde')
    expect(seriDurumDegerlendir(false, kayit(1, 'm1'), '', 'm1')).toBe('yok')
    expect(seriDurumMetni('baskaStokYerinde', 'S1', kayit(1, 'd9'))).toBe('S1 başka stok yerinde (Arka Depo).')
  })

  it('sorgu izinsizken ya da kimliksiz üründe kurulmaz; kurulunca kaydı değerlendirir', async () => {
    const bul = vi.fn(async () => kayit(1))
    expect(seriDurumSorgusu(bul, false, 'u1', true, '', 'm1')).toBeNull()
    expect(seriDurumSorgusu(bul, true, '', true, '', 'm1')).toBeNull()
    const sorgu = seriDurumSorgusu(bul, true, 'u1', true, '', 'm1')!
    expect(await sorgu('S1')).toEqual({ uyari: 'zatenStokta', metin: 'S1 zaten stokta.' })
    expect(bul).toHaveBeenCalledWith('u1', 'S1')
  })
})
