import { describe, expect, it } from 'vitest'
import { MesajDeposu, TostDeposu, kapanisSonucu, type Zamanlayici } from './bildirim-deposu'

function sahteZaman() {
  const isler = new Map<number, { is: () => void; ms: number }>()
  let n = 0
  const z: Zamanlayici = {
    kur: (is, ms) => {
      isler.set(++n, { is, ms })
      return n
    },
    bozdur: k => isler.delete(k as number),
  }
  return { z, isler }
}

describe('mesaj deposu', () => {
  it('sonuç sözü kapanınca çözülür, başlık önemden gelir', async () => {
    const d = new MesajDeposu()
    const soz = d.ac({ mesaj: 'Silinsin mi?', dugmeler: 'evetHayir', onem: 'uyari' })
    const [m] = d.oku()
    expect(m!.baslik).toBe('Uyarı')
    m!.bitir('evet')
    expect(await soz).toBe('evet')
    expect(d.oku()).toHaveLength(0)
  })
  it('ikinci bitir çağrısı yok sayılır', async () => {
    const d = new MesajDeposu()
    const soz = d.ac({ mesaj: 'x' })
    const m = d.oku()[0]!
    m.bitir('tamam')
    m.bitir('iptal')
    expect(await soz).toBe('tamam')
  })
  it('sonuçsuz kapanış', () => {
    expect(kapanisSonucu('evetHayir')).toBe('hayir')
    expect(kapanisSonucu('tamam')).toBe('iptal')
    expect(kapanisSonucu('evetHayirIptal')).toBe('iptal')
  })
})

describe('tost deposu', () => {
  it('varsayılan 4 sn sonra kalkar, hata kalır', () => {
    const { z, isler } = sahteZaman()
    const d = new TostDeposu(z)
    d.goster({ mesaj: 'kaydedildi' })
    d.goster({ mesaj: 'olmadı', onem: 'hata' })
    expect(isler.size).toBe(1)
    expect([...isler.values()][0]!.ms).toBe(4000)
    ;[...isler.values()][0]!.is()
    expect(d.oku().map(t => t.mesaj)).toEqual(['olmadı'])
  })
  it('en çok beş tost; en eskisi düşer', () => {
    const { z } = sahteZaman()
    const d = new TostDeposu(z)
    for (let i = 1; i <= 7; i++) d.goster({ mesaj: String(i), sure: 0 })
    expect(d.oku().map(t => t.mesaj)).toEqual(['3', '4', '5', '6', '7'])
  })
  it('elle kapatma zamanlayıcıyı bozar', () => {
    const { z, isler } = sahteZaman()
    const d = new TostDeposu(z)
    const k = d.goster({ mesaj: 'a' })
    d.kapat(k)
    expect(isler.size).toBe(0)
    expect(d.oku()).toHaveLength(0)
  })
})
