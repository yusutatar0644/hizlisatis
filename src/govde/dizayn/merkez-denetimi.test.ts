import { describe, expect, it } from 'vitest'
import { varsayilanEvrakTasarim } from '../evrak/tasarim'
import { varsayilanRuloSablonu, ruloBelgeYaz } from '../fis/cizim/rulo-belge'
import { fisSablonYaz } from '../fis/cizim/fis-sablon'
import { YENI_SURUM_MESAJI } from '../ortak/sablon-surumu'
import { evrakDuzenJson } from './evrak-tasarimcisi'
import { fisYeniTasarim } from './fis-tasarim-json'
import { evrakMerkezOku, EVRAK_EN_YUKSEK, FIS_EN_YUKSEK, fisMerkezOku, kunyeYeniMi, MERKEZ_BOZUK_MESAJI } from './merkez-denetimi'

describe('merkez tasarımı denetimi', () => {
  it('künyenin düzen sürümü bilinen en yüksekten büyükse yenidir', () => {
    expect(kunyeYeniMi({ duzenSurumu: EVRAK_EN_YUKSEK }, EVRAK_EN_YUKSEK)).toBe(false)
    expect(kunyeYeniMi({ duzenSurumu: EVRAK_EN_YUKSEK + 1 }, EVRAK_EN_YUKSEK)).toBe(true)
    expect(kunyeYeniMi({ duzenSurumu: 2 }, FIS_EN_YUKSEK)).toBe(true)
  })

  it('A4 evrak tasarımı okunur', () => {
    const o = evrakMerkezOku('invoice', evrakDuzenJson(varsayilanEvrakTasarim('invoice')))
    expect(o.gecerli).toBe(true)
    if (o.gecerli) expect(o.deger.a4?.evrak).toBe('invoice')
  })

  it('bozuk ya da bantsız tasarım açık hatayla reddedilir (varsayılana dönülmez)', () => {
    for (const t of ['', '{', '[]', '{"a":1}', null]) {
      const o = evrakMerkezOku('invoice', t)
      expect(o.gecerli).toBe(false)
      if (!o.gecerli) {
        expect(o.yeniSurum).toBe(false)
        expect(o.mesaj.startsWith(MERKEZ_BOZUK_MESAJI)).toBe(true)
      }
    }
  })

  it('bilinmeyen yeni düzen sürümü "daha yeni sürüm" ile reddedilir', () => {
    const t = JSON.stringify({ ...varsayilanEvrakTasarim('invoice'), layout_version: 99 })
    const o = evrakMerkezOku('invoice', t)
    expect(o).toEqual({ gecerli: false, yeniSurum: true, mesaj: YENI_SURUM_MESAJI })
  })

  it('rulo düzeni yalnız rulo destekleyen türde okunur', () => {
    const r = ruloBelgeYaz(varsayilanRuloSablonu('TahsilatMakbuzu', 'rulo80'))
    const o = evrakMerkezOku('collection_receipt', r)
    expect(o.gecerli).toBe(true)
    if (o.gecerli) expect(o.deger.rulo?.sayfaTipi).toBe('rulo80')
    expect(evrakMerkezOku('partner_statement', r).gecerli).toBe(false)
  })

  it('fiş tasarımı okunur; bozuk düzen reddedilir; yeni sürüm ayrı mesajdır', () => {
    expect(fisMerkezOku('aski', fisSablonYaz(fisYeniTasarim('aski'))).gecerli).toBe(true)
    const b = fisMerkezOku('satis', 'bozuk')
    expect(b.gecerli).toBe(false)
    const y = fisMerkezOku('satis', JSON.stringify({ layout_version: 7, header: { satirlar: [] } }))
    expect(y).toEqual({ gecerli: false, yeniSurum: true, mesaj: YENI_SURUM_MESAJI })
  })
})
