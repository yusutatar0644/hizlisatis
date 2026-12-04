// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import MiktarDialog, { type MiktarDialogSecenek, type MiktarDialogSonuc } from './MiktarDialog'
import { diyalogAcTest, dugmeTikla, girdi, panel, tusaBas, yaz, type AcikDiyalog } from './test-araclari'

let acik: AcikDiyalog<MiktarDialogSonuc> | undefined
afterEach(async () => acik?.kapat())
const ac = async (mevcut: Para | string = '1') => (acik = await diyalogAcTest<MiktarDialogSecenek, MiktarDialogSonuc>(MiktarDialog, { urunAdi: 'Su 0,5 LT', mevcut }))

describe('MiktarDialog', () => {
  it('açılır; ürün adı ve mevcut miktar görünür', async () => {
    await ac(Para.oku('2.5'))
    expect(panel().textContent).toContain('Su 0,5 LT')
    expect(girdi().value).toBe('2,5')
  })

  it('Enter yeni miktarı verir', async () => {
    const d = await ac()
    yaz(girdi(), '3')
    tusaBas(girdi(), 'Enter')
    expect(d.sonuc()?.metin()).toBe('3')
  })

  it('Tamam düğmesi miktarı verir', async () => {
    const d = await ac()
    yaz(girdi(), '1,25')
    dugmeTikla('Tamam')
    expect(d.sonuc()?.metin()).toBe('1.25')
  })

  it('sıfır ve boş kabul edilmez, uyarı çıkar', async () => {
    const d = await ac()
    yaz(girdi(), '0')
    tusaBas(girdi(), 'Enter')
    expect(d.bitti()).toBe(false)
    expect(document.querySelector('[role="alert"]')).not.toBeNull()
    yaz(girdi(), '')
    tusaBas(girdi(), 'Enter')
    expect(d.bitti()).toBe(false)
  })

  it('Esc vazgeçer (null)', async () => {
    const d = await ac()
    tusaBas(girdi(), 'Escape')
    expect(d.bitti()).toBe(true)
    expect(d.sonuc()).toBeNull()
  })
})
