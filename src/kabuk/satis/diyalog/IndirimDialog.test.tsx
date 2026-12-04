// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { IndirimTip } from '@/govde/satis'
import IndirimDialog, { type IndirimDialogSecenek, type IndirimDialogSonuc } from './IndirimDialog'
import { diyalogAcTest, dugmeTikla, girdi, panel, tusaBas, yaz, type AcikDiyalog } from './test-araclari'

let acik: AcikDiyalog<IndirimDialogSonuc> | undefined
afterEach(async () => acik?.kapat())
const ac = async (s: Partial<IndirimDialogSecenek> = {}) =>
  (acik = await diyalogAcTest<IndirimDialogSecenek, IndirimDialogSonuc>(IndirimDialog, { altYazi: 'Su × 2', mevcutTip: IndirimTip.Yok, mevcutDeger: Para.SIFIR, ...s }))

describe('IndirimDialog', () => {
  it('açılır; alt yazı görünür, varsayılan yüzdedir', async () => {
    await ac()
    expect(panel().textContent).toContain('Su × 2')
    expect(document.querySelectorAll<HTMLInputElement>('input[type="radio"]')[0].checked).toBe(true)
  })

  it('mevcut tutar indirimi tutar seçili ve değerle yüklenir', async () => {
    await ac({ mevcutTip: IndirimTip.Tutar, mevcutDeger: Para.oku('12.5') })
    expect(document.querySelectorAll<HTMLInputElement>('input[type="radio"]')[1].checked).toBe(true)
    expect(girdi('input[inputmode="decimal"]').value).toBe('12,50')
  })

  it('Enter yüzde indirimini verir', async () => {
    const d = await ac()
    yaz(girdi('input[inputmode="decimal"]'), '10')
    tusaBas(girdi('input[inputmode="decimal"]'), 'Enter')
    expect(d.sonuc()).toMatchObject({ tip: IndirimTip.Yuzde, kaldirildi: false })
    expect(d.sonuc()?.deger.metin()).toBe('10')
  })

  it('%100 üstü reddedilir ve kutu 100 olur', async () => {
    const d = await ac()
    const kutu = girdi('input[inputmode="decimal"]')
    yaz(kutu, '150')
    tusaBas(kutu, 'Enter')
    expect(d.bitti()).toBe(false)
    await act(async () => undefined)
    expect(kutu.value).toBe('100,00')
  })

  it('sıfır reddedilir; tutarda 100 üstü serbesttir', async () => {
    const d = await ac()
    const kutu = girdi('input[inputmode="decimal"]')
    tusaBas(kutu, 'Enter')
    expect(d.bitti()).toBe(false)
    act(() => document.querySelectorAll<HTMLInputElement>('input[type="radio"]')[1].click())
    yaz(kutu, '150')
    tusaBas(kutu, 'Enter')
    expect(d.sonuc()).toMatchObject({ tip: IndirimTip.Tutar })
  })

  it('Kaldır indirimi Yok yapar', async () => {
    const d = await ac({ mevcutTip: IndirimTip.Yuzde, mevcutDeger: Para.oku('5') })
    dugmeTikla('İndirimi kaldır')
    expect(d.sonuc()).toMatchObject({ tip: IndirimTip.Yok, kaldirildi: true })
  })

  it('Esc vazgeçer', async () => {
    const d = await ac()
    tusaBas(girdi(), 'Escape')
    expect(d.sonuc()).toBeNull()
  })
})
