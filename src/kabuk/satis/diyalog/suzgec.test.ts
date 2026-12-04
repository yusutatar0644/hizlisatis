import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import type { UrunOzeti } from '@/govde/satis'
import { askiSuz, kelimeleriAyir, musteriSuz, personelSuz, urunSuz, type AskiSatiri, type MusteriSatiri } from './suzgec'

const aski = (no: string, aciklama: string, musteri: string): AskiSatiri => ({
  no,
  zaman: new Date(0),
  musteri,
  aciklama,
  toplam: Para.SIFIR,
  acikMi: false,
  uid: no,
})

const urun = (ad: string, kod: string, barkod: string): UrunOzeti => ({
  uid: kod,
  kod,
  ad,
  barkod,
  posFiyat: '1',
  kdvOrani: 20,
  kdvDepartmanUid: '',
  birim: 'Adet',
  tartili: false,
  listeIskontosu: null,
  takipYontemi: 0,
})

describe('kelime araması', () => {
  it('kelimeleri tr-TR küçük harfe çevirir ve boşluğa göre ayırır', () => {
    expect(kelimeleriAyir('  IŞIK  İstanbul ')).toEqual(['ışık', 'istanbul'])
    expect(kelimeleriAyir(null)).toEqual([])
  })

  it('askıda sıra önemsizdir, bütün kelimeler gerekir', () => {
    const liste = [aski('A-1', 'kırmızı montlu', 'Ahmet Kola'), aski('A-2', 'mavi', 'Veli')]
    expect(askiSuz(liste, 'kola ahmet').map((a) => a.no)).toEqual(['A-1'])
    expect(askiSuz(liste, 'ahmet mavi')).toEqual([])
    expect(askiSuz(liste, '  ')).toHaveLength(2)
  })

  it('müşteride kod, ünvan, telefon ve tür taranır', () => {
    const m = (kod: string, ad: string, telefon: string, tedarikci?: boolean): MusteriSatiri => ({
      uid: kod,
      kod,
      ad,
      telefon,
      eposta: '',
      bakiye: '0',
      tedarikci,
    })
    const liste = [m('M1', 'Mehmet Kasap', '0532', false), m('T1', 'Ali Toptan', '0212', true)]
    expect(musteriSuz(liste, 'meh kas', 'Tedarikçi').map((x) => x.kod)).toEqual(['M1'])
    expect(musteriSuz(liste, 'tedarikçi', 'Tedarikçi').map((x) => x.kod)).toEqual(['T1'])
    expect(musteriSuz(liste, '0212', 'Tedarikçi').map((x) => x.kod)).toEqual(['T1'])
  })

  it('personelde kod ve ad birlikte taranır', () => {
    const p = [{ uid: '1', kod: 'P1', ad: 'Ayşe Yıldız' }, { uid: '2', kod: 'P2', ad: 'Can' }]
    expect(personelSuz(p, 'p1 ayşe')).toHaveLength(1)
    expect(personelSuz(p, 'yok')).toHaveLength(0)
  })

  it('üründe tam eşleşen öne çıkar ve liste kesilir', () => {
    const liste = [urun('Su 0.5', 'S2', '111'), urun('Su', 'su', '222'), urun('Soda su', 'S3', '333')]
    expect(urunSuz(liste, 'su').map((u) => u.uid)).toEqual(['su', 'S2', 'S3'])
    expect(urunSuz(liste, '333').map((u) => u.uid)).toEqual(['S3'])
    expect(urunSuz(liste, '', 2)).toHaveLength(2)
  })
})
