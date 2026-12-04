import { describe, expect, it } from 'vitest'
import { sahteTuval } from '../fis/test-araclari'
import type { FisVerisi } from '../fis/cizim/fis-sablon'
import { bosRuloVerisi, varsayilanRuloSablonu } from '../fis/cizim/rulo-belge'
import { KASA_VARSAYILANI, type AyarKaynagi, type YazdirmaKasaAyarlari } from './ayarlar'
import { yazdirmaHizmeti } from './hizmet'
import { FIS_VARSAYILANI, type YaziciProfili } from './profil'
import { sablonKaynagi, varsayilanFisSablonu } from './sablon'
import { VARSAYILAN_CIHAZ } from '../donanim/donanim'

const veri: FisVerisi = {
  fis: { MAGAZA_ADI: 'DEMO', FIS_NO: 'F-1', TOPLAM: '10,00', PARA_BIRIMI: 'TL' },
  urunler: [{ URUN_ADI: 'Çay', ADET: '1', BIRIM: 'Adet', BIRIM_FIYAT: '10,00', SATIR_TOPLAM: '10,00' }],
}

function kur(profil: YaziciProfili, kasa: Partial<YazdirmaKasaAyarlari> = {}, o: { hata?: Error; seriKayitli?: boolean; liste?: boolean } = {}) {
  const gonderilen: Array<{ hedef: string; veri: Uint8Array }> = []
  const html: Array<{ yazici: string; html: string; secenek: string }> = []
  const seri: Array<{ yol: string; baud: number; veri: Uint8Array }> = []
  const ayarlar: AyarKaynagi = {
    profil: async () => profil,
    kasa: async () => ({ ...KASA_VARSAYILANI, ...kasa }),
    cihaz: async () => ({ ...VARSAYILAN_CIHAZ }),
    cekmeceSeriKayitli: async () => o.seriKayitli ?? false,
  }
  const h = yazdirmaHizmeti({
    yazici: {
      listele: async () => [{ ad: 'Varsayılan', varsayilan: true }],
      hamGonder: async (hedef, v) => {
        if (o.hata) throw o.hata
        gonderilen.push({ hedef, veri: v })
      },
      htmlBas: async (yazici, h2, secenek) => void html.push({ yazici, html: h2, secenek }),
      pdfUret: async () => new Uint8Array([1]),
      pdfKaydet: async () => true,
    },
    seri: { yaz: async (yol, baud, v) => void seri.push({ yol, baud, veri: v }) },
    ayarlar,
    sablonlar: sablonKaynagi(async () => []),
    tuval: sahteTuval,
  })
  return { h, gonderilen, html, seri }
}

const ag: YaziciProfili = { ...FIS_VARSAYILANI, baglanti: 'Ag', adres: '10.0.0.5', port: 9100 }

describe('fiş basma', () => {
  it('ESC/POS metin: ağ hedefine CP857 baytları', async () => {
    const { h, gonderilen } = kur(ag)
    const a = await h.fisBas(veri, 'satis')
    expect(a.son.tur).toBe('tamam')
    expect(gonderilen).toHaveLength(1)
    expect(gonderilen[0].hedef).toBe('ag:10.0.0.5:9100')
    expect([...gonderilen[0].veri.slice(0, 5)]).toEqual([0x1b, 0x40, 0x1b, 0x74, 13])
    expect(Buffer.from(gonderilen[0].veri).includes(Buffer.from([0x80, 0x61, 0x79]))).toBe(true) // "Çay"
  })
  it('ESC/POS grafik: GS v 0 raster', async () => {
    const { h, gonderilen } = kur({ ...ag, dil: 'EscPosGrafik' })
    expect((await h.fisBas(veri, 'satis')).son.tur).toBe('tamam')
    expect([...gonderilen[0].veri.slice(0, 6)]).toEqual([0x1b, 0x40, 0x1d, 0x76, 0x30, 0x00])
  })
  it('basım genişliği dar profilde gönderim yok, engel', async () => {
    const { h, gonderilen } = kur({ ...ag, dil: 'EscPosGrafik', genislikNokta: 200 })
    const a = await h.fisBas(veri, 'satis')
    expect(a.son.tur).toBe('engellendi')
    expect(a.son.mesaj).toMatch(/yazıcı en çok/)
    expect(gonderilen).toHaveLength(0)
  })
  it('Windows çizimi sistem yazıcısına HTML basar', async () => {
    const { h, html } = kur({ ...FIS_VARSAYILANI, dil: 'WindowsCizimi', baglanti: 'WindowsYazicisi', windowsAdi: 'POS-80' })
    expect((await h.fisBas(veri, 'satis')).son.tur).toBe('tamam')
    expect(html[0].yazici).toBe('POS-80')
    expect(html[0].html).toContain('SATIŞ FİŞİ')
    expect(JSON.parse(html[0].secenek).sayfa.genislikMikron).toBe(80000)
  })
  it('yazıcı tanımsızken fiş basılmaz (yaziciYok), hata yok', async () => {
    const { h, gonderilen, html } = kur(FIS_VARSAYILANI)
    const a = await h.fisBas(veri, 'iade')
    expect(a.son.tur).toBe('yaziciYok')
    expect(a.eslemeYok).toBe(true)
    expect(gonderilen.length + html.length).toBe(0)
  })
  it('bağlantı hatasında soru; sistem seçimi varsayılan yazıcıya basar', async () => {
    const { h, html } = kur(ag, {}, { hata: new Error("Error invoking remote method 'yazici.hamGonder': Error: Yazıcıya bağlanılamadı (10.0.0.5:9100): ECONNREFUSED") })
    h.soruAyarla(async (s) => (s.tur === 'baglanamadi' ? 'sistem' : 'vazgec'))
    const a = await h.fisBas(veri, 'aski')
    expect(a.sistemeGecildi).toBe(true)
    expect(a.sistemBasarili).toBe(true)
    expect(html[0].yazici).toBe('Varsayılan')
    expect(html[0].html).toContain('ASKI')
  })
  it('soru kurulu değilse vazgeç sayılır; yarım gönderimde sorulmaz', async () => {
    const a = await kur(ag, {}, { hata: new Error('Yazıcıya bağlanılamadı (x)') }).h.fisBas(veri, 'satis')
    expect(a.sistemeGecildi).toBe(false)
    expect(a.son.tur).toBe('baglanamadi')
    let sorulan = 0
    const k = kur(ag, {}, { hata: new Error('Yazıcı yanıt vermedi') })
    k.h.soruAyarla(async () => (++sorulan, 'sistem'))
    expect((await k.h.fisBas(veri, 'satis')).son.tur).toBe('yarimKalmis')
    expect(sorulan).toBe(0)
  })
})

describe('rulo makbuz', () => {
  const v = bosRuloVerisi('TahsilatMakbuzu')
  const sablon = varsayilanRuloSablonu('TahsilatMakbuzu', 'rulo80')
  it('yazıcı varsa doğrudan', async () => {
    const { h, gonderilen } = kur(ag)
    expect((await h.ruloMakbuzBas(sablon, v, 'Makbuz')).son.tur).toBe('tamam')
    expect(gonderilen).toHaveLength(1)
  })
  it('yazıcı yoksa sistem yazdırması', async () => {
    const { h, html } = kur(FIS_VARSAYILANI)
    const a = await h.ruloMakbuzBas(sablon, v, 'Makbuz')
    expect(a).toMatchObject({ sistemeGecildi: true, sistemBasarili: true, eslemeYok: true })
    expect(html).toHaveLength(1)
  })
})

describe('çekmece, A4, PDF, ayarlar', () => {
  it('seri çekmece kayıtlıysa seri porttan kick', async () => {
    const { h, seri, gonderilen } = kur(ag, {}, { seriKayitli: true })
    expect(await h.cekmeceAc()).toEqual({ yol: 'seri' })
    expect(seri[0]).toMatchObject({ yol: 'COM3', baud: 9600 })
    expect([...seri[0].veri]).toEqual([0x1b, 0x70, 0x00, 0x19, 0xfa])
    expect(gonderilen).toHaveLength(0)
  })
  it('seri kayıt yoksa fiş yazıcısından; yazıcı da yoksa yok', async () => {
    const a = kur(ag)
    expect(await a.h.cekmeceAc()).toEqual({ yol: 'yazici' })
    expect(a.gonderilen[0].hedef).toBe('ag:10.0.0.5:9100')
    expect(await kur(FIS_VARSAYILANI).h.cekmeceAc()).toEqual({ yol: 'yok' })
  })
  it('çekmece hatası fırlatmaz', async () => {
    const r = await kur(ag, {}, { hata: new Error('Yazıcıya bağlanılamadı (x)') }).h.cekmeceAc()
    expect(r.yol).toBe('yok')
    expect(r.hata).toMatch(/bağlanılamadı/)
  })
  it('A4 ve PDF', async () => {
    const k = kur(ag)
    expect((await k.h.a4Bas('<p>x</p>')).tamam).toBe(true)
    expect(k.html[0]).toMatchObject({ yazici: 'Varsayılan', secenek: '{"sayfa":"A4"}' })
    expect(await k.h.pdfKaydet('x.pdf', '<p>x</p>')).toBe(true)
  })
  it('otomatik basma ayarları varsayılanı ve kaydı okur', async () => {
    expect(await kur(ag).h.otomatikAyarlari()).toEqual({ fisOtomatikBas: true, askiFisiYazdir: false })
    expect(await kur(ag, { fisOtomatikBas: false, askiFisiYazdir: true }).h.otomatikAyarlari()).toMatchObject({ fisOtomatikBas: false, askiFisiYazdir: true })
  })
  it('deneme baskısı kutulardaki profille; geçersiz profil engellenir', async () => {
    const k = kur(FIS_VARSAYILANI)
    expect((await k.h.denemeBas(ag)).tur).toBe('tamam')
    expect(k.gonderilen[0].hedef).toBe('ag:10.0.0.5:9100')
    expect((await k.h.denemeBas({ ...ag, adres: 'x y' })).tur).toBe('engellendi')
    expect((await k.h.denemeBas(FIS_VARSAYILANI)).tur).toBe('baglanamadi')
  })
})

describe('şablonlar', () => {
  it('askı varsayılanı', () => {
    const d = varsayilanFisSablonu('aski', 58)
    expect(d.header.satirlar[0].sol).toBe('ASKI FİŞİ')
    expect(d.genislikMm).toBe(58)
  })
  it('okunamayan liste varsayılana düşer; liste önbelleğe alınır', async () => {
    let n = 0
    const k = sablonKaynagi(async () => {
      n++
      throw new Error('ağ')
    })
    expect((await k.sablon('satis', 80)).genislikMm).toBe(80)
    let m = 0
    const k2 = sablonKaynagi(async () => (m++, [{ uid: '1', name: 'a', isDefault: true, design: '{"genislikMm":58}' }]))
    expect((await k2.sablon('iade', 80)).genislikMm).toBe(58)
    await k2.sablon('iade', 80)
    expect([n, m]).toEqual([1, 1])
  })
})
