// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import KuponDialog, { kuponKodu, type KuponDialogSecenek, type KuponDialogSonuc } from './KuponDialog'
import { diyalogAcTest, dugmeTikla, girdi, panel, tusaBas, yaz, type AcikDiyalog } from './test-araclari'

let acik: AcikDiyalog<KuponDialogSonuc> | undefined
afterEach(async () => acik?.kapat())
const ac = async (s: Partial<KuponDialogSecenek> = {}) =>
  (acik = await diyalogAcTest<KuponDialogSecenek, KuponDialogSonuc>(KuponDialog, { mevcutKod: '', uygulananKampanya: '', ...s }))

describe('KuponDialog', () => {
  it('kuponKodu kırpar ve büyütür', () => {
    expect(kuponKodu('  yilbasi25 ')).toBe('YILBASI25')
  })

  it('açılır; uygulanan kampanya adı varsa açıklamanın yerine yazılır', async () => {
    await ac({ mevcutKod: 'ABC', uygulananKampanya: '2 al 1 öde' })
    expect(panel().textContent).toContain('2 al 1 öde')
    expect(girdi().value).toBe('ABC')
  })

  it('Enter büyük harfli kodu verir', async () => {
    const d = await ac()
    yaz(girdi(), 'yaz10')
    tusaBas(girdi(), 'Enter')
    expect(d.sonuc()).toBe('YAZ10')
  })

  it('boş kodla Uygula kuponu kaldırır (boş metin, null değil)', async () => {
    const d = await ac({ mevcutKod: 'X' })
    yaz(girdi(), '')
    dugmeTikla('Uygula')
    expect(d.sonuc()).toBe('')
  })

  it('Esc vazgeçer', async () => {
    const d = await ac()
    tusaBas(girdi(), 'Escape')
    expect(d.sonuc()).toBeNull()
  })
})
