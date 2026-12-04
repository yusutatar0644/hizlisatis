import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import type { EkstreSatiri } from '@/tel/api/arka-ofis/ortak-modeller'
import {
  DEVIR_ACIKLAMASI,
  defterToplamOzeti,
  defterTutari,
  devirMi,
  hareketSayisi,
  hareketSilmeTuru,
  hesaplariSuz,
  islemTuruAdi,
  silinebilir,
} from './hesap-defteri'

const P = (s: string) => Para.oku(s)

const satir = (o: Partial<EkstreSatiri> = {}): EkstreSatiri => ({
  tarih: '2026-01-02T10:00:00Z',
  belgeNo: 'B1',
  aciklama: '',
  borc: Para.SIFIR,
  alacak: Para.SIFIR,
  bakiye: Para.SIFIR,
  tur: 1060,
  transUid: 't1',
  belgeRevizyonu: 1n,
  paraKodu: 'TRY',
  kucukBirim: 2,
  movementUid: 'm1',
  manuelKapamaBekliyor: false,
  grupUid: '',
  unvan: '',
  hamAciklama: '',
  ...o,
})

describe('hesap defteri', () => {
  it('silme türü ailelere göre; belgesiz satır silinmez', () => {
    expect(hareketSilmeTuru(1047, 'u')).toBe('odeme')
    expect(hareketSilmeTuru(1061, 'u')).toBe('dekont')
    expect(hareketSilmeTuru(1019, 'u')).toBe('fatura')
    expect(hareketSilmeTuru(1011, 'u')).toBe('irsaliye')
    expect(hareketSilmeTuru(1002, 'u')).toBe('siparis')
    expect(hareketSilmeTuru(1106, 'u')).toBe('teklif')
    expect(hareketSilmeTuru(9999, 'u')).toBeNull()
    expect(hareketSilmeTuru(1061, '')).toBeNull()
  })

  it('devir satırı açılmaz, silinmez ve sayılmaz', () => {
    const devir = satir({ tur: 0, transUid: '', aciklama: DEVIR_ACIKLAMASI, hamAciklama: null })
    expect(devirMi(devir)).toBe(true)
    expect(silinebilir(devir)).toBe(false)
    expect(silinebilir(satir())).toBe(true)
    expect(hareketSayisi({ satirlar: [devir, satir(), satir({ movementUid: 'm2' })], toplamlar: [] })).toBe(2)
  })

  it('tutarlar küçük birimle; giriş/çıkışta sıfır boş', () => {
    expect(defterTutari(P('1234.5'), 2, 'TRY')).toBe('1.234,50 TRY')
    expect(defterTutari(P('0'), 2, 'TRY', true)).toBe('')
    expect(defterTutari(P('-3'), 0, '')).toBe('-3')
  })

  it('toplam özeti devir ve kapanışı yazar', () => {
    const t = { paraKodu: 1, dovizKodu: 'TRY', kucukBirim: 2, devir: P('1000'), borc: P('300'), alacak: P('50'), kapanis: P('1250') }
    expect(defterToplamOzeti(t, 'Devir', 'Kapanış')).toBe('Devir 1.000,00 · Kapanış 1.250,00 TRY')
  })

  it('işlem türü adı katalogdan; devirde boş', () => {
    expect(islemTuruAdi(0)).toBe('')
    expect(islemTuruAdi(1060).length).toBeGreaterThan(0)
    expect(islemTuruAdi(987654)).toBe('987654')
  })
})

describe('hesap listesi süzgeci', () => {
  const liste = [
    { kod: 'K1', ad: 'Merkez Kasa', grup: 'Nakit', iban: '', aktif: true },
    { kod: 'B1', ad: 'Ziraat', grup: 'Banka', iban: 'TR33 0001', aktif: false },
  ]

  it('durum: tümü, aktif, pasif', () => {
    expect(hesaplariSuz(liste, '', 'tumu', 0, true)).toHaveLength(2)
    expect(hesaplariSuz(liste, '', 'tumu', 1, true).map(h => h.kod)).toEqual(['K1'])
    expect(hesaplariSuz(liste, '', 'tumu', 2, true).map(h => h.kod)).toEqual(['B1'])
  })

  it('seçili alanda tr küçük harfle arar; IBAN tüm alanlarda yalnız bankada', () => {
    expect(hesaplariSuz(liste, 'merkez', 'ad', 0, false).map(h => h.kod)).toEqual(['K1'])
    expect(hesaplariSuz(liste, 'merkez', 'kod', 0, false)).toHaveLength(0)
    expect(hesaplariSuz(liste, 'tr33', 'tumu', 0, true).map(h => h.kod)).toEqual(['B1'])
    expect(hesaplariSuz(liste, 'tr33', 'tumu', 0, false)).toHaveLength(0)
    expect(hesaplariSuz(liste, 'NAK', 'grup', 0, false).map(h => h.kod)).toEqual(['K1'])
  })
})
