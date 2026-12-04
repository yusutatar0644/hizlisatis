// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import type { IptalSebebi } from '@/govde/satis'
import IptalGerekceDialog, { sebepSirasi, type IptalGerekceDialogSecenek, type IptalGerekceDialogSonuc } from './IptalGerekceDialog'
import { diyalogAcTest, dugmeTikla, girdi, panel, tikla, tusaBas, yaz, type AcikDiyalog } from './test-araclari'

const SEBEPLER: IptalSebebi[] = [
  { kod: 'wrongScan', etiket: 'Yanlış okuttum', notZorunlu: false },
  { kod: 'customer', etiket: 'Müşteri vazgeçti', notZorunlu: false },
  { kod: 'other', etiket: 'Diğer', notZorunlu: true },
]

let acik: AcikDiyalog<IptalGerekceDialogSonuc> | undefined
afterEach(async () => acik?.kapat())
const ac = async (s: Partial<IptalGerekceDialogSecenek> = {}) =>
  (acik = await diyalogAcTest<IptalGerekceDialogSecenek, IptalGerekceDialogSonuc>(IptalGerekceDialog, {
    baslik: 'Gerekce.SatirSil',
    aciklama: 'Su × 2',
    sebepler: SEBEPLER,
    sebepZorunlu: false,
    ...s,
  }))
const sebepDugmesi = (ad: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.includes(ad)) as HTMLButtonElement

describe('IptalGerekceDialog', () => {
  it('rakam tuşu sırayı verir', () => {
    expect(sebepSirasi('1')).toBe(0)
    expect(sebepSirasi('9')).toBe(8)
    expect(sebepSirasi('0')).toBe(-1)
    expect(sebepSirasi('a')).toBe(-1)
  })

  it('açılır; sebepler, açıklama ve Gerekçesiz sil görünür', async () => {
    await ac()
    expect(panel().textContent).toContain('Su × 2')
    expect(sebepDugmesi('Yanlış okuttum')).toBeTruthy()
    expect(panel().textContent).toContain('Gerekçesiz sil')
  })

  it('sebep zorunluysa Gerekçesiz sil çizilmez', async () => {
    await ac({ sebepZorunlu: true })
    expect(panel().textContent).not.toContain('Gerekçesiz sil')
  })

  it('Gerekçesiz sil boş gerekçeyle bitirir', async () => {
    const d = await ac()
    dugmeTikla('Gerekçesiz sil')
    expect(d.sonuc()).toMatchObject({ gerekcesiz: true, gerekce: { sebepKodu: '', not: '' } })
  })

  it('sebebe dokunup Enter ile onaylar', async () => {
    const d = await ac()
    tikla(sebepDugmesi('Müşteri vazgeçti'))
    tusaBas(girdi(), 'Enter')
    expect(d.sonuc()).toMatchObject({ gerekcesiz: false, gerekce: { sebepKodu: 'customer' } })
  })

  it('rakam tuşu sebep seçer; seçili düğmeye yeniden basmak kaldırır', async () => {
    const d = await ac()
    tusaBas(sebepDugmesi('Yanlış okuttum'), '2')
    expect(sebepDugmesi('Müşteri vazgeçti').getAttribute('aria-pressed')).toBe('true')
    tusaBas(sebepDugmesi('Yanlış okuttum'), '2')
    expect(sebepDugmesi('Müşteri vazgeçti').getAttribute('aria-pressed')).toBe('false')
    expect(d.bitti()).toBe(false)
  })

  it('not isteyen sebep notsuz reddedilir, notla kabul edilir', async () => {
    const d = await ac()
    tikla(sebepDugmesi('Diğer'))
    dugmeTikla('Sil')
    expect(d.bitti()).toBe(false)
    expect(document.querySelector('[role="alert"]')).not.toBeNull()
    yaz(girdi(), 'bozuk ürün')
    dugmeTikla('Sil')
    expect(d.sonuc()).toMatchObject({ gerekce: { sebepKodu: 'other', not: 'bozuk ürün' } })
  })

  it('hızlı silmede yanlış okuttum ön seçilir ve Enter onaylar', async () => {
    const d = await ac({ hizli: true })
    expect(sebepDugmesi('Yanlış okuttum').getAttribute('aria-pressed')).toBe('true')
    tusaBas(girdi(), 'Enter')
    expect(d.sonuc()).toMatchObject({ gerekce: { sebepKodu: 'wrongScan' } })
  })

  it('sebep zorunluyken boş geçilemez', async () => {
    const d = await ac({ sebepZorunlu: true })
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
