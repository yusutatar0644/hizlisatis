// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const depo = new Map<string, string>()
const yazilan: Array<[string, string | null]> = []
const seriYazilan: Array<{ yol: string; baud: number; veri: number[] }> = []

function koprukur() {
  ;(window as unknown as { hizlipos: unknown }).hizlipos = {
    depo: {
      ayarOku: async (a: string) => depo.get(a) ?? null,
      ayarYaz: async (a: string, d: string | null) => void yazilan.push([a, d]),
      ayarlar: async (onek: string) => Object.fromEntries([...depo].filter(([k]) => k.startsWith(onek))),
    },
    yazici: { listele: async () => [{ ad: 'POS-80', varsayilan: true }], hamGonder: async () => {}, htmlBas: async () => {}, pdfUret: async () => new Uint8Array(), pdfKaydet: async () => true },
    seri: {
      listele: async () => [{ yol: 'COM2', aciklama: '' }],
      yaz: async (yol: string, baud: number, veri: Uint8Array) => void seriYazilan.push({ yol, baud, veri: [...veri] }),
      cerceveOku: async () => 'ST,GS,  1.235kg',
    },
  }
}

import YaziciAyarlariPenceresi from './YaziciAyarlariPenceresi'
import TeraziAyarlariPenceresi from './TeraziAyarlariPenceresi'
import { BaskiSecimiKatmani, baskiSecimiSifirla, baskiSecimiSor } from './BaskiSecimiKatmani'

let kok: Root
let kap: HTMLDivElement
beforeEach(() => {
  depo.clear()
  yazilan.length = 0
  seriYazilan.length = 0
  koprukur()
  kap = document.createElement('div')
  document.body.append(kap)
  kok = createRoot(kap)
})
afterEach(() => {
  act(() => kok.unmount())
  kap.remove()
  baskiSecimiSifirla()
})

const bekle = () => act(async () => void (await new Promise((r) => setTimeout(r, 20))))
const dugme = (metin: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.includes(metin)) as HTMLButtonElement | undefined

describe('Yazıcı Ayarları penceresi', () => {
  it('açılır, kayıtlı profili gösterir ve Ctrl+S ile yazar', async () => {
    depo.set('cihaz.FisYaziciProfili', JSON.stringify({ Dil: 'EscPosMetin', Baglanti: 'Ag', Adres: '10.0.0.5', Port: 9100 }))
    await act(async () => kok.render(<YaziciAyarlariPenceresi kapat={() => {}} secenek={undefined} />))
    await bekle()
    expect(document.body.textContent).toContain('Fiş / Rulo yazıcısı')
    expect((document.querySelector('input[value="10.0.0.5"]') as HTMLInputElement | null) !== null).toBe(true)
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true }))
    })
    await bekle()
    expect(yazilan).toHaveLength(1)
    expect(yazilan[0][0]).toBe('cihaz.FisYaziciProfili')
    expect(JSON.parse(yazilan[0][1] as string)).toMatchObject({ Adres: '10.0.0.5' })
  })

  it('geçersiz adres kaydedilmez', async () => {
    depo.set('cihaz.FisYaziciProfili', JSON.stringify({ Dil: 'EscPosMetin', Baglanti: 'Ag', Adres: 'x y', Port: 9100 }))
    await act(async () => kok.render(<YaziciAyarlariPenceresi kapat={() => {}} secenek={undefined} />))
    await bekle()
    await act(async () => void dugme('Ayarları Kaydet')?.click())
    await bekle()
    expect(yazilan).toHaveLength(0)
  })
})

describe('Terazi Ayarları penceresi', () => {
  it('kaydetmek bütün cihaz anahtarlarını yazar; ağırlık denemesi bant gösterir', async () => {
    await act(async () => kok.render(<TeraziAyarlariPenceresi kapat={() => {}} secenek={undefined} />))
    await bekle()
    await act(async () => void dugme('Ağırlık oku')?.click())
    await bekle()
    expect(document.body.textContent).toContain('1.235')
    await act(async () => void dugme('Ayarları Kaydet')?.click())
    await bekle()
    expect(yazilan.map(([a]) => a)).toContain('cihaz.TeraziProtokol')
    expect(yazilan.map(([a]) => a)).toContain('cihaz.CekmeceKickHex')
  })

  it('çekmece denemesi kick baytlarını seri porta yazar', async () => {
    await act(async () => kok.render(<TeraziAyarlariPenceresi kapat={() => {}} secenek={undefined} />))
    await bekle()
    await act(async () => void dugme('Aç (kick)')?.click())
    await bekle()
    expect(seriYazilan[0].veri).toEqual([0x1b, 0x70, 0x00, 0x19, 0xfa])
  })
})

describe('baskı seçimi sorusu', () => {
  it('üç seçenek gösterir ve seçimi döner', async () => {
    await act(async () => kok.render(<BaskiSecimiKatmani />))
    let sonuc: string | null = null
    await act(async () => {
      void baskiSecimiSor({ tur: 'baglanamadi', mesaj: 'Bağlanılamadı', yaziciAdi: 'x', ayrinti: '' }).then((s) => (sonuc = s))
    })
    expect(document.body.textContent).toContain('Yeniden dene')
    expect(document.body.textContent).toContain('Sistem yazıcısıyla yazdır')
    await act(async () => void dugme('Yeniden dene')?.click())
    await bekle()
    expect(sonuc).toBe('yenidenDene')
  })
})
void vi
