import { describe, expect, it } from 'vitest'

import { Para } from '@/govde/ortak/para'
import { ruloBelgeCiz, varsayilanRuloSablonu } from '@/govde/fis/cizim/rulo-belge'
import { makbuzEvrakVerisi, makbuzRuloVerisi, makbuzTipi, odemeTuruAdi, type MakbuzGirdisi } from './makbuz'

/** Makbuzun A4 ve rulo verisi aynı girdiden: gerçek firma/cari künyesi, her ödeme satırı ayrı ve vadesiyle. */
const G: MakbuzGirdisi = {
  tip: 'collection_receipt',
  belgeNo: 'MRK-TM-2026-000184',
  tarih: '21.10.2026',
  saat: '',
  aciklama: 'Ekim tahsilatı',
  duzenleyen: 'ayse',
  firma: { ad: 'ÖZTÜRK GIDA LTD. ŞTİ.', vergiNo: '6470012345', vergiDairesi: 'Kadıköy', telefon: '0216 555 12 34', gsm: '', email: '', adres: 'Bağdat Cad. No:128/2', ilIlce: 'İstanbul Kadıköy' },
  cari: { unvan: 'Güneş İnşaat A.Ş.', kod: 'C-00412', vkn: '3810045671', vergiDairesi: 'Üsküdar', adres: 'Çamlıca Mah. Üsküdar', tel: '', eposta: '' },
  satirlar: [
    { odemeTuru: 'Nakit', aciklama: 'Kasa', vade: '', tutar: Para.oku('1250'), doviz: 'TL' },
    { odemeTuru: 'Çek', aciklama: 'No: 0045812 · Ziraat', vade: '15.12.2026', tutar: Para.oku('8000'), doviz: 'TL' },
  ],
  toplam: Para.oku('9250'),
  paraBirimi: 'TL',
}

describe('makbuz verisi', () => {
  it('A4: firma ve cari künyesi gerçek veriden, satırlar vadesiyle', () => {
    const v = makbuzEvrakVerisi(G)
    expect(v.alanlar).toMatchObject({ firmaAdi: 'ÖZTÜRK GIDA LTD. ŞTİ.', belgeAdi: 'TAHSİLAT MAKBUZU', cariVkn: '3810045671', cariVergiDairesi: 'Üsküdar', cariAdres: 'Çamlıca Mah. Üsküdar', genelToplam: '9.250,00 TL', genelToplamYaziyla: 'DokuzBinİkiYüzElli TL' })
    expect(v.kalemler).toEqual([
      { sira: '1', kod: 'Nakit', ad: 'Kasa', vade: '', tutar: '1.250,00', birim: 'TL' },
      { sira: '2', kod: 'Çek', ad: 'No: 0045812 · Ziraat', vade: '15.12.2026', tutar: '8.000,00', birim: 'TL' },
    ])
    expect(JSON.stringify(v)).not.toContain('Örnek Ticaret')
  })

  it('rulo: içerik bandı her ödeme satırı için; TL dışı toplam yazıyla "<tutar> <birim>"', () => {
    const r = makbuzRuloVerisi(G)
    expect(r.tur).toBe('TahsilatMakbuzu')
    expect(r.odemeSatirlari.map((o) => [o.odemeTuru, o.vade, o.tutar])).toEqual([['Nakit', '', '1.250,00'], ['Çek', '15.12.2026', '8.000,00']])
    const c = ruloBelgeCiz(varsayilanRuloSablonu('TahsilatMakbuzu', 'rulo80'), r).satirlar.map((s) => s.metin)
    expect(c).toContain('   Vade: 15.12.2026')
    expect(c.some((s) => s.startsWith('Yalnız: DokuzBinİkiYüzElli TL'))).toBe(true)
    expect(makbuzRuloVerisi({ ...G, tip: 'payment_receipt', paraBirimi: 'USD' }).tur).toBe('OdemeMakbuzu')
    expect(makbuzEvrakVerisi({ ...G, paraBirimi: 'USD' }).alanlar.genelToplamYaziyla).toBe('9.250,00 USD')
  })

  it('işlem türü adları ve makbuz tipi', () => {
    expect([1047, 1048, 1052, 1049, 1050, 1051, 1053, 1054].map(odemeTuruAdi)).toEqual(['Nakit', 'Kredi Kartı', 'Havale', 'Nakit', 'Kredi Kartı', 'Havale', 'Alacak Dekontu', 'Borç Dekontu'])
    expect([1047, 1048, 1052, 1053, 2001].map(makbuzTipi).every((t) => t === 'collection_receipt')).toBe(true)
    expect([1049, 1050, 1051, 1054, 2002].map(makbuzTipi).every((t) => t === 'payment_receipt')).toBe(true)
  })
})
