// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useEffect } from 'react'
import { ListePenceresi } from './ListePenceresi'
import { WebIzgara } from './WebIzgara'
import { useArkaOfisIsi, DogrulamaHatasi, type ArkaOfisIsi } from './is-durumu'
import { ciz, dugmeBul, metinBul, tikla, type Cizim } from './test-araclari'

interface Satir {
  uid: string
  ad: string
}

let cizim: Cizim | null = null
afterEach(() => {
  cizim?.kaldir()
  cizim = null
})

function Deneme({ kapat, isAl }: { kapat: () => void; isAl?: (i: ArkaOfisIsi) => void }) {
  const is = useArkaOfisIsi()
  useEffect(() => {
    isAl?.(is)
  })
  const veri: Satir[] = [
    { uid: '1', ad: 'Elma' },
    { uid: '2', ad: 'Armut' },
  ]
  return (
    <ListePenceresi baslik="Ürünler" simge="PackageVariant" altBaslik="Ürün kartları" kayitSayisi={veri.length} kapat={kapat} is={is}>
      <WebIzgara
        veri={veri}
        sutunlar={[{ kimlik: 'ad', baslik: 'Ad', deger: s => s.ad, metin: s => s.ad }]}
        satirKimligi={s => s.uid}
        secili={null}
        seciliDegisti={() => {}}
        dosyaAdi="urunler"
      />
    </ListePenceresi>
  )
}

describe('arka ofis ortak', { timeout: 30_000 }, () => {
  it('liste penceresi başlığı, alt başlığı ve ızgara durumunu çizer; kapat çalışır', async () => {
    const kapat = vi.fn()
    cizim = await ciz(<Deneme kapat={kapat} />)
    expect(metinBul('Ürün kartları · 2 kayıt')).not.toBeNull()
    expect(document.querySelector('[data-izgara-durum]')?.textContent).toContain('2')
    await tikla(dugmeBul('Kapat'))
    expect(kapat).toHaveBeenCalled()
  })

  it('iş hatası bantta görünür; doğrulama hatası uyarıdır; tek yazım ikinciyi başlatmaz', async () => {
    let is: ArkaOfisIsi | null = null
    cizim = await ciz(<Deneme kapat={() => {}} isAl={i => (is = i)} />)
    await is!.calistir(async () => {
      throw new DogrulamaHatasi('Ad zorunlu')
    })
    await cizim.bosalt()
    expect(document.querySelector('[data-bant-onem="uyari"]')?.textContent).toContain('Ad zorunlu')
    let bitir: () => void = () => {}
    const ilk = is!.tekYazim(() => new Promise<void>(r => (bitir = r)))
    const ikinci = await is!.tekYazim(async () => {})
    expect(ikinci).toBe(false)
    bitir()
    expect(await ilk).toBe(true)
  })
})
