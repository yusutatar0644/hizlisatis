import { describe, expect, it } from 'vitest'
import {
  PROGRAM_API,
  PROGRAM_ERP,
  PROGRAM_POS,
  belgeProgramaUygun,
  modServisAcik,
  modYetkiGecerli,
  modYontemAcik,
  posYalniz,
  posluMu,
} from './mod'

// NhoHesap ürün davranışı; platform genel hak sözleşmesinden bağımsızdır.
describe('görünüm bitleri ve modül politikası', () => {
  it('iki eksen: program kümesi kapatır, modül açar, bilgisiz bağlam kısıtlamaz', () => {
    const erpPos = PROGRAM_ERP | PROGRAM_POS
    // Program ekseni.
    expect(modYontemAcik(PROGRAM_POS, 'stok.TransferFisiServisi/Olustur', [])).toBe(false)
    expect(modYontemAcik(PROGRAM_ERP, 'stok.TransferFisiServisi/Olustur', [])).toBe(true)
    // API biti dış erişim ekidir: ERP verisi getirmez, Hızlı Satış sınırı sürer.
    expect(modYontemAcik(PROGRAM_POS | PROGRAM_API, 'stok.TransferFisiServisi/Olustur', [])).toBe(false)
    expect(modServisAcik(PROGRAM_POS | PROGRAM_API, 'cari.TedarikciServisi', [])).toBe(false)
    expect(modServisAcik(PROGRAM_POS | PROGRAM_API, 'ebelge.PortalServisi', [])).toBe(false)
    expect(modYetkiGecerli(PROGRAM_POS | PROGRAM_API, 'check.write', [])).toBe(false)
    expect(modYontemAcik(PROGRAM_POS | PROGRAM_API, 'disservisler.ApiAnahtariServisi/Olustur', [])).toBe(true)
    expect(modYontemAcik(PROGRAM_ERP, 'muhasebe.DonemKilidiServisi/Kapat', [])).toBe(true)
    expect(modServisAcik(PROGRAM_ERP, 'hizlisatis.VardiyaServisi', [])).toBe(false)
    expect(modServisAcik(erpPos, 'hizlisatis.VardiyaServisi', [])).toBe(true)
    // Entegratör kapısı yalnız API (dış erişim) bitiyle açılır; API tek başına ERP ekranı açmaz.
    expect(modYontemAcik(PROGRAM_ERP, 'disservisler.ApiAnahtariServisi/Olustur', [])).toBe(false)
    expect(modYontemAcik(PROGRAM_ERP | PROGRAM_API, 'disservisler.ApiAnahtariServisi/Olustur', [])).toBe(true)
    expect(modYontemAcik(PROGRAM_API, 'disservisler.ApiAnahtariServisi/Olustur', [])).toBe(true)
    expect(modServisAcik(PROGRAM_API, 'cari.CariServisi', [])).toBe(false)
    expect(modYetkiGecerli(PROGRAM_API, 'invoice.read', [])).toBe(false)
    // Modül ekseni: hak yoksa kapalı, hakla açık, satılamayan kümede hakla bile kapalı.
    expect(modServisAcik(PROGRAM_ERP, 'cari.BayiServisi', [])).toBe(false)
    expect(modServisAcik(PROGRAM_ERP, 'cari.BayiServisi', ['WEB_YONETIM'])).toBe(true)
    expect(modServisAcik(PROGRAM_POS, 'cari.BayiServisi', ['WEB_YONETIM'])).toBe(false)
    expect(modYontemAcik(PROGRAM_ERP, 'satiskanallari.KanalServisi/Olustur', [])).toBe(false)
    expect(modYontemAcik(PROGRAM_ERP, 'satiskanallari.KanalServisi/Olustur', ['WEB_YONETIM'])).toBe(true)
    expect(modYontemAcik(PROGRAM_ERP, 'satiskanallari.IlanServisi/Listele', [])).toBe(true) // okuma açık (M39)
    expect(modYontemAcik(erpPos, 'disservisler.McpAnahtariServisi/Olustur', [])).toBe(false)
    expect(modYontemAcik(erpPos, 'disservisler.McpAnahtariServisi/Olustur', ['YAPAYZEKA_MCP'])).toBe(true)
    expect(modYetkiGecerli(PROGRAM_ERP, 'channel.write', [])).toBe(true)
    expect(modYetkiGecerli(PROGRAM_POS, 'channel.write', ['WEB_YONETIM'])).toBe(false)
    expect(modYetkiGecerli(erpPos, 'ai.use', [])).toBe(false)
    expect(modYetkiGecerli(erpPos, 'ai.use', ['YAPAYZEKA_MCP'])).toBe(true)
    expect(modYetkiGecerli(PROGRAM_ERP, 'ledger.read', [])).toBe(true)
    expect(modYetkiGecerli(PROGRAM_POS, 'ledger.read', ['WEB_YONETIM'])).toBe(false)
    // Eksik modül listesi modül sahipli kapıyı açmaz.
    expect(modServisAcik(PROGRAM_ERP, 'cari.BayiServisi')).toBe(false)
    expect(modYontemAcik(PROGRAM_ERP, 'satiskanallari.KanalServisi/Olustur')).toBe(false)
    // Bilinmeyen ve boş program kapalıdır.
    expect(modYontemAcik(0, 'stok.TransferFisiServisi/Olustur', [])).toBe(false)
    expect(modServisAcik(undefined, 'cari.BayiServisi', [])).toBe(false)
    expect(modYetkiGecerli(-1, 'ledger.read', [])).toBe(false)
    expect(modYontemAcik(PROGRAM_POS, undefined)).toBe(true)
    expect(modServisAcik(PROGRAM_ERP, undefined)).toBe(true)
    expect(modYetkiGecerli(PROGRAM_POS, 'pos.session')).toBe(true)
    expect(modYetkiGecerli(PROGRAM_ERP, 'pos.session')).toBe(false)
    expect(posluMu(PROGRAM_ERP)).toBe(false)
    expect(posluMu(erpPos)).toBe(true)
    expect(posluMu(0)).toBe(false)
    expect(posYalniz(PROGRAM_POS)).toBe(true)
    expect(posYalniz(PROGRAM_POS | PROGRAM_API)).toBe(true) // dış erişim ERP verisi değildir
    expect(posYalniz(erpPos)).toBe(false)
  })

  it('belge damgası: program kodu ve modül belirteci', () => {
    expect(belgeProgramaUygun(['erp'], PROGRAM_POS)).toBe(false)
    expect(belgeProgramaUygun(['erp'], PROGRAM_ERP | PROGRAM_POS)).toBe(true)
    expect(belgeProgramaUygun(['api'], PROGRAM_ERP)).toBe(false)
    expect(belgeProgramaUygun(['api'], PROGRAM_API)).toBe(false) // emekli kod
    expect(belgeProgramaUygun([], PROGRAM_POS)).toBe(true)
    expect(belgeProgramaUygun(['erp'], 0)).toBe(false)
    expect(belgeProgramaUygun(['erp'], PROGRAM_ERP, ['WEB_YONETIM'], [])).toBe(false)
    expect(belgeProgramaUygun(['erp'], PROGRAM_ERP, ['WEB_YONETIM'], ['WEB_YONETIM'])).toBe(true)
    expect(belgeProgramaUygun(['erp'], PROGRAM_ERP, ['WEB_YONETIM'])).toBe(false)
    // paket: satırı merkezin satış kaydına göre süzer; paket verilmezse etiketli belge kapalıdır.
    expect(belgeProgramaUygun(['erp'], PROGRAM_ERP, [], undefined, ['P2', 'P3'], 'P2')).toBe(true)
    expect(belgeProgramaUygun(['erp'], PROGRAM_ERP, [], undefined, ['P2', 'P3'], 'P1')).toBe(false)
    expect(belgeProgramaUygun(['erp'], PROGRAM_ERP, [], undefined, ['P2', 'P3'])).toBe(false)
    expect(belgeProgramaUygun(['pos'], PROGRAM_ERP, [], undefined, ['P2'], 'P2')).toBe(false)
  })
})

describe('ayrılan servisler kaynaklarının sınıfındadır', () => {
  const erpPos = PROGRAM_ERP | PROGRAM_POS
  it('katalog okuması ürün kartı servisiyle aynı kümelerde açıktır', () => {
    for (const bits of [PROGRAM_ERP, PROGRAM_POS, erpPos]) {
      expect(modServisAcik(bits, 'urun.KatalogServisi', [])).toBe(modServisAcik(bits, 'urun.UrunServisi', []))
      expect(modServisAcik(bits, 'urun.KatalogServisi', [])).toBe(true)
    }
    expect(modServisAcik(PROGRAM_API, 'urun.KatalogServisi', [])).toBe(false)
  })

  it('dosyadan aktarım servisleri kendi kart ailesinin servisini izler', () => {
    const cifter: [string, string][] = [
      ['dosyadanaktar.MusteriAktarimServisi', 'cari.MusteriServisi'],
      ['dosyadanaktar.TedarikciAktarimServisi', 'cari.TedarikciServisi'],
      ['dosyadanaktar.PersonelAktarimServisi', 'cari.PersonelServisi'],
      ['dosyadanaktar.BayiAktarimServisi', 'cari.BayiServisi'],
      ['dosyadanaktar.PazaryeriAktarimServisi', 'cari.PazaryeriServisi'],
      ['dosyadanaktar.UrunResmiAktarimServisi', 'dosyadanaktar.UrunAktarimServisi'],
    ]
    for (const bits of [PROGRAM_ERP, PROGRAM_POS, erpPos, PROGRAM_API]) {
      for (const moduller of [[], ['WEB_YONETIM']]) {
        for (const [aktarim, kaynak] of cifter) {
          expect(modServisAcik(bits, aktarim, moduller), `${aktarim} [${bits}] ${moduller}`).toBe(modServisAcik(bits, kaynak, moduller))
        }
      }
    }
  })
})
