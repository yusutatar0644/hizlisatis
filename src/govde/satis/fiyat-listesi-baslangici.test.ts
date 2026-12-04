import { describe, expect, it } from 'vitest'
import { BOS_FIYAT_LISTESI_SECENEKLERI, type FiyatListesiSecenekleri } from './fiyat-teklifi'
import {
  FiyatListesiBaslangicKipi,
  fiyatListesiBaslangiciCoz,
  fiyatListesiBaslangiciOku,
  fiyatListesiBaslangiciYaz,
  SATIS_FIYATI_BASLANGICI,
  VARSAYILAN_FIYAT_LISTESI_BASLANGICI,
  type FiyatListesiBaslangici,
} from './fiyat-listesi-baslangici'
import { acilisPaleti, paletKategorileri, paletSecenekleri, type HizliTusPaleti } from './hizli-tus-palet-kurali'

const PANEL: FiyatListesiSecenekleri = {
  listeler: [
    { uid: 't1', ad: 'Toptan', sira: 1, bitisTarihi: '' },
    { uid: 'b1', ad: 'Bayi', sira: 2, bitisTarihi: '' },
  ],
  secebilirMi: true,
}

describe('fiyat listesi başlangıcı (G59/6)', () => {
  it('ayar metinle gidip gelir; bozuk ya da listesiz sabit varsayılandır', () => {
    const ayarlar: FiyatListesiBaslangici[] = [
      VARSAYILAN_FIYAT_LISTESI_BASLANGICI,
      { kip: FiyatListesiBaslangicKipi.SonSecilen, sabitListeUid: '', sabitListeAdi: '' },
      { kip: FiyatListesiBaslangicKipi.SabitListe, sabitListeUid: 't1', sabitListeAdi: 'Toptan' },
    ]
    for (const a of ayarlar) expect(fiyatListesiBaslangiciOku(fiyatListesiBaslangiciYaz(a))).toEqual(a)
    for (const ham of [null, '', '{bozuk', '[]', '{"kip":"sabit"}', '{"kip":"sabit","listeUid":"  "}', '{"kip":"baska"}']) {
      expect(fiyatListesiBaslangiciOku(ham)).toEqual(VARSAYILAN_FIYAT_LISTESI_BASLANGICI)
    }
    expect(fiyatListesiBaslangiciOku('{"kip":"son","listeUid":"t1"}')).toEqual({ kip: FiyatListesiBaslangicKipi.SonSecilen, sabitListeUid: '', sabitListeAdi: '' })
  })

  it('çözüm kipe göre liste seçer; panelde olmayanı uygulamaz ve adını söyler', () => {
    expect(fiyatListesiBaslangiciCoz(VARSAYILAN_FIYAT_LISTESI_BASLANGICI, 't1', 'Toptan', PANEL)).toBe(SATIS_FIYATI_BASLANGICI)
    const son: FiyatListesiBaslangici = { kip: FiyatListesiBaslangicKipi.SonSecilen, sabitListeUid: '', sabitListeAdi: '' }
    expect(fiyatListesiBaslangiciCoz(son, 't1', 'Eski Ad', PANEL)).toEqual({ uid: 't1', ad: 'Toptan', uygulanamayanAd: null })
    expect(fiyatListesiBaslangiciCoz(son, null, null, PANEL)).toBe(SATIS_FIYATI_BASLANGICI)
    const sabit: FiyatListesiBaslangici = { kip: FiyatListesiBaslangicKipi.SabitListe, sabitListeUid: 'b1', sabitListeAdi: 'Bayi' }
    expect(fiyatListesiBaslangiciCoz(sabit, null, null, PANEL)).toEqual({ uid: 'b1', ad: 'Bayi', uygulanamayanAd: null })
    const yok = { uid: null, ad: null, uygulanamayanAd: 'Bayi' }
    expect(fiyatListesiBaslangiciCoz(sabit, null, null, { listeler: [PANEL.listeler[0]], secebilirMi: true })).toEqual(yok)
    expect(fiyatListesiBaslangiciCoz(sabit, null, null, { ...PANEL, secebilirMi: false })).toEqual(yok)
    expect(fiyatListesiBaslangiciCoz(sabit, null, null, BOS_FIYAT_LISTESI_SECENEKLERI)).toEqual(yok)
    expect(fiyatListesiBaslangiciCoz({ ...sabit, sabitListeAdi: '' }, null, null, BOS_FIYAT_LISTESI_SECENEKLERI).uygulanamayanAd).toBe('b1')
  })
})

describe('hızlı tuş paleti', () => {
  const kat = (id: number, palet: number) => ({ uid: 'k' + id, paletUid: palet === 0 ? '' : 'p' + palet, sira: id })
  const Kahvalti: HizliTusPaleti = { uid: 'p1', ad: 'Kahvaltı' }
  const Aksam: HizliTusPaleti = { uid: 'p2', ad: 'Akşam' }
  const Bos: HizliTusPaleti = { uid: 'p3', ad: 'Boş' }

  it('açılış paleti', () => {
    expect(acilisPaleti([kat(1, 0), kat(2, 1), kat(3, 2)], [Kahvalti, Aksam], 'p2')).toBe('p2')
    expect(acilisPaleti([kat(2, 1), kat(3, 2)], [Kahvalti, Aksam], '')).toBe('p1')
    expect(acilisPaleti([kat(1, 0), kat(2, 1)], [Kahvalti], '')).toBe('')
    expect(acilisPaleti([kat(3, 2)], [Kahvalti, Aksam], 'p9')).toBe('p2')
    expect(acilisPaleti([kat(3, 2)], [Kahvalti, Aksam, Bos], 'p3')).toBe('p2')
    expect(acilisPaleti([], [Kahvalti], 'p1')).toBe('p1')
    expect(acilisPaleti([], [Kahvalti], 'p9')).toBe('')
  })

  it('seçenekler yalnız dolu takımlardır, Genel başta; açık palet boş olsa da kalır', () => {
    expect(paletSecenekleri([kat(2, 1), kat(3, 2)], [Kahvalti, Aksam, Bos], 'p1', 'Genel').map((s) => s.uid)).toEqual(['p1', 'p2'])
    expect(paletSecenekleri([kat(1, 0), kat(2, 1)], [Kahvalti], 'p1', 'Genel')).toEqual([{ uid: '', ad: 'Genel' }, Kahvalti])
    expect(paletSecenekleri([kat(2, 1)], [Kahvalti, Bos], 'p3', 'Genel').map((s) => s.uid)).toEqual(['p1', 'p3'])
  })

  it('paletin kategorileri yalnız o paletindir, sırayla', () => {
    expect(paletKategorileri([kat(1, 0), kat(2, 1), kat(3, 2)], 'p1').map((k) => k.uid)).toEqual(['k2'])
    expect(paletKategorileri([{ uid: 'b', paletUid: '', sira: 2 }, { uid: 'a', paletUid: '', sira: 1 }], '').map((k) => k.uid)).toEqual(['a', 'b'])
  })
})
