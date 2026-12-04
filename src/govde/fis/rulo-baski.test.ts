// Rulo belge baskısının saf parçası: sistem yazdırmasının rulo görüntüsü ve
// uzunluk engeli. Yönlendirme (yazıcı eşlemesi, üç seçenekli soru) kabuktadır.

import { describe, expect, it } from 'vitest'

import { ruloBelgeCiz, varsayilanRuloSablonu, bosRuloVerisi, type RuloBelgeVerisi } from './cizim/rulo-belge'
import { YaziciHatasi } from './hata'
import { ruloHazirla, ruloSistemEngeli, ruloSistemHtml } from './rulo-baski'

function makbuz(odemeSayisi: number): RuloBelgeVerisi {
  const v = bosRuloVerisi('TahsilatMakbuzu')
  v.belge = { ...v.belge, belgeAdi: 'TAHSİLAT MAKBUZU', belgeNo: 'MRK-TM-1', toplam: '10,00', paraBirimi: 'TL' }
  v.odemeSatirlari = Array.from({ length: odemeSayisi }, (_, i) => ({ odemeTuru: 'Nakit', aciklama: `Satır ${i}`, vade: '', tutar: '10,00', doviz: 'TL' }))
  return v
}

const cikti = (odemeSayisi: number, sayfa: 'rulo58' | 'rulo80' = 'rulo80') => ruloBelgeCiz(varsayilanRuloSablonu('TahsilatMakbuzu', sayfa), makbuz(odemeSayisi))

describe('rulo belge baskısı (saf parça)', () => {
  it('sistem yazdırması rulo görüntüsüyle (kâğıt genişliğinde)', async () => {
    const h = await ruloHazirla(async () => ({ cikti: cikti(2), baslik: 'Tahsilat Makbuzu MRK-TM-1' }))
    const html = ruloSistemHtml(h.cikti, h.baslik)
    expect(html).toContain('@page { size: 80mm auto; margin: 0; }')
    expect(html).toContain('<title>Tahsilat Makbuzu MRK-TM-1</title>')
    expect(html).toContain('TAHSİLAT MAKBUZU')
  })

  it('58 mm şablon 58 mm kâğıtta basılır', () => {
    expect(ruloSistemHtml(cikti(1, 'rulo58'), 'x')).toContain('@page { size: 58mm auto; margin: 0; }')
  })

  it('2000 mm aşan belge sistem yazdırmasında da engellenir', () => {
    const uzun = cikti(800)
    expect(ruloSistemEngeli(uzun)).toMatch(/^Belge rulo için çok uzun/)
    expect(() => ruloSistemHtml(uzun, 'x')).toThrow(YaziciHatasi)
    expect(ruloSistemEngeli(cikti(2))).toBeNull()
  })
})
