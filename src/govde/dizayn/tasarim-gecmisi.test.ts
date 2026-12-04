import { describe, expect, it } from 'vitest'
import { BIRLESIM_SURESI_MS, GECMIS_SINIRI, TasarimGecmisi } from './tasarim-gecmisi'

function kur() {
  const d = { v: 0, bildirim: 0, an: 1000 }
  const g = new TasarimGecmisi(
    () => String(d.v),
    (j) => {
      d.v = Number(j)
    },
    () => {
      d.bildirim++
    },
    () => d.an,
  )
  return { d, g }
}

describe('tasarım geçmişi', () => {
  it('kaydet → geri al → yinele hâli geri getirir', () => {
    const { d, g } = kur()
    g.kaydet()
    d.v = 5
    expect(g.geriAlinabilir).toBe(true)
    expect(g.geriAl()).toBe(true)
    expect(d.v).toBe(0)
    expect(g.yinelenebilir).toBe(true)
    expect(g.yinele()).toBe(true)
    expect(d.v).toBe(5)
    expect(d.bildirim).toBe(2)
  })

  it('boş yığında geri al/yinele iş yapmaz', () => {
    const { g } = kur()
    expect(g.geriAl()).toBe(false)
    expect(g.yinele()).toBe(false)
  })

  it('yeni adım yinele yığınını boşaltır', () => {
    const { d, g } = kur()
    g.kaydet()
    d.v = 1
    g.geriAl()
    g.kaydet()
    d.v = 2
    expect(g.yinelenebilir).toBe(false)
  })

  it(`yığın en çok ${GECMIS_SINIRI} adımdır`, () => {
    const { d, g } = kur()
    for (let i = 0; i < GECMIS_SINIRI + 10; i++) {
      g.kaydet()
      d.v = i + 1
    }
    expect(g.sayi).toBe(GECMIS_SINIRI)
  })

  it('aynı alana süre içinde art arda yazım tek adımdır; süre geçince yeni adım', () => {
    const { d, g } = kur()
    let x = g.duzenlemeBaslat('genislik')
    d.v = 1
    x.bitir()
    d.an += 500
    x = g.duzenlemeBaslat('genislik')
    d.v = 12
    x.bitir()
    expect(g.sayi).toBe(1)
    d.an += BIRLESIM_SURESI_MS + 1
    x = g.duzenlemeBaslat('genislik')
    d.v = 123
    x.bitir()
    expect(g.sayi).toBe(2)
    g.geriAl()
    expect(d.v).toBe(12)
    g.geriAl()
    expect(d.v).toBe(0)
  })

  it('başka alan ya da birleşimi kesen adım yeni adım açar; değişmeyen düzenleme adım yazmaz', () => {
    const { d, g } = kur()
    let x = g.duzenlemeBaslat('a')
    d.v = 1
    x.bitir()
    x = g.duzenlemeBaslat('b')
    d.v = 2
    x.bitir()
    expect(g.sayi).toBe(2)
    g.birlesimiKes()
    x = g.duzenlemeBaslat('b')
    d.v = 3
    x.bitir()
    expect(g.sayi).toBe(3)
    x = g.duzenlemeBaslat('c')
    x.bitir()
    expect(g.sayi).toBe(3)
  })

  it('temizle iki yığını boşaltır', () => {
    const { d, g } = kur()
    g.kaydet()
    d.v = 1
    g.geriAl()
    g.temizle()
    expect(g.geriAlinabilir || g.yinelenebilir).toBe(false)
  })
})
