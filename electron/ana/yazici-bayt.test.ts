// Sahte TCP yazıcıyla bayt eşliği (plan 3 kabulü): gövdenin ürettiği ESC/POS
// baytları, ana sürecin `hamGonder` (ag:) yolundan yazıcı soketine BİREBİR ulaşır.
import net from 'node:net'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import { KASA_VARSAYILANI, type AyarKaynagi } from '@/govde/yazdirma/ayarlar'
import { VARSAYILAN_CIHAZ } from '@/govde/donanim/donanim'
import { escposMetinKodla } from '@/govde/yazdirma/escpos-metin'
import { yazdirmaHizmeti } from '@/govde/yazdirma/hizmet'
import { FIS_VARSAYILANI, type YaziciProfili } from '@/govde/yazdirma/profil'
import { sablonKaynagi, varsayilanFisSablonu } from '@/govde/yazdirma/sablon'
import { fisCiz, type FisVerisi } from '@/govde/fis/cizim/fis-sablon'
import { fisRasteri } from '@/govde/fis/cizim/fis'
import { kodla } from '@/govde/fis/kodlayici'
import { sahteTuval } from '@/govde/fis/test-araclari'
import { hamGonder, tcpGonder } from './yazici'

interface SahteYazici {
  port: number
  alinan: Promise<Buffer>
  kapat(): Promise<void>
}

/** Bağlantıdaki bütün baytları toplayan sahte ham port yazıcısı. */
async function sahteYazici(): Promise<SahteYazici> {
  let coz!: (b: Buffer) => void
  const alinan = new Promise<Buffer>((c) => (coz = c))
  const sunucu = net.createServer((s) => {
    const parcalar: Buffer[] = []
    s.on('data', (d: Buffer) => parcalar.push(d))
    s.on('end', () => coz(Buffer.concat(parcalar)))
  })
  await new Promise<void>((c) => sunucu.listen(0, '127.0.0.1', c))
  return { port: (sunucu.address() as AddressInfo).port, alinan, kapat: () => new Promise((c) => sunucu.close(() => c())) }
}

const veri: FisVerisi = {
  fis: { MAGAZA_ADI: 'ÇAĞRI MARKET', FIS_NO: 'POS-1', TARIH: '04.12.2026', SAAT: '10:15', TOPLAM: '1.249,90', PARA_BIRIMI: 'TL' },
  urunler: [
    { URUN_ADI: 'Şeker 1 kg', ADET: '2', BIRIM: 'Adet', BIRIM_FIYAT: '49,95', SATIR_TOPLAM: '99,90' },
    { URUN_ADI: 'Çay', ADET: '1', BIRIM: 'Adet', BIRIM_FIYAT: '1.150,00', SATIR_TOPLAM: '1.150,00' },
  ],
}

let yazici: SahteYazici | null = null
afterEach(async () => {
  await yazici?.kapat()
  yazici = null
})

function hizmet(profil: YaziciProfili) {
  const ayarlar: AyarKaynagi = {
    profil: async () => profil,
    kasa: async () => ({ ...KASA_VARSAYILANI }),
    cihaz: async () => ({ ...VARSAYILAN_CIHAZ }),
    cekmeceSeriKayitli: async () => false,
  }
  return yazdirmaHizmeti({
    // Gerçek ana süreç yolu: köprüdeki `yazici.hamGonder` kanalının çağırdığı işlev.
    yazici: { listele: async () => [], hamGonder, htmlBas: async () => {}, pdfUret: async () => new Uint8Array(), pdfKaydet: async () => false },
    seri: { yaz: async () => {} },
    ayarlar,
    sablonlar: sablonKaynagi(async () => []),
    tuval: sahteTuval,
  })
}

describe('sahte TCP yazıcı bayt eşliği', () => {
  it('ham baytlar olduğu gibi gelir', async () => {
    yazici = await sahteYazici()
    const gonderilen = Uint8Array.from({ length: 5000 }, (_, i) => i % 256)
    await tcpGonder('127.0.0.1', yazici.port, gonderilen)
    expect(Buffer.compare(await yazici.alinan, Buffer.from(gonderilen))).toBe(0)
  })

  it('ESC/POS metin fişi birebir aynı baytlarla ulaşır', async () => {
    yazici = await sahteYazici()
    const p: YaziciProfili = { ...FIS_VARSAYILANI, baglanti: 'Ag', adres: '127.0.0.1', port: yazici.port }
    const a = await hizmet(p).fisBas(veri, 'satis')
    expect(a.son.tur).toBe('tamam')
    const beklenen = escposMetinKodla(fisCiz(varsayilanFisSablonu('satis', 80), veri))
    const gelen = await yazici.alinan
    expect(gelen.length).toBeGreaterThan(100)
    expect(Buffer.compare(gelen, Buffer.from(beklenen))).toBe(0)
  })

  it('ESC/POS grafik fişi birebir aynı baytlarla ulaşır', async () => {
    yazici = await sahteYazici()
    const p: YaziciProfili = { ...FIS_VARSAYILANI, dil: 'EscPosGrafik', baglanti: 'Ag', adres: '127.0.0.1', port: yazici.port }
    const a = await hizmet(p).fisBas(veri, 'satis')
    expect(a.son.tur).toBe('tamam')
    const cikti = fisCiz(varsayilanFisSablonu('satis', 80), veri)
    const beklenen = kodla('escpos', fisRasteri(cikti.satirlar, cikti.kagitMm, 203, { tuval: sahteTuval }), { ortam: 'fis' })
    expect(Buffer.compare(await yazici.alinan, Buffer.from(beklenen))).toBe(0)
  })

  it('çekmece kick baytları yazıcıya gider', async () => {
    yazici = await sahteYazici()
    const p: YaziciProfili = { ...FIS_VARSAYILANI, baglanti: 'Ag', adres: '127.0.0.1', port: yazici.port }
    expect(await hizmet(p).cekmeceAc()).toEqual({ yol: 'yazici' })
    expect([...(await yazici.alinan)]).toEqual([0x1b, 0x70, 0x00, 0x19, 0xfa])
  })

  it('kapalı porta bağlanılamaz: baskı "bağlanılamadı" sınıflanır', async () => {
    const gecici = await sahteYazici()
    const port = gecici.port
    await gecici.kapat()
    const p: YaziciProfili = { ...FIS_VARSAYILANI, baglanti: 'Ag', adres: '127.0.0.1', port }
    const a = await hizmet(p).fisBas(veri, 'satis')
    expect(a.son.tur).toBe('baglanamadi')
  })
})
