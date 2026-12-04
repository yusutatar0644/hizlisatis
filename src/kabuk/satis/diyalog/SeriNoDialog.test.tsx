// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import SeriNoDialog, { SeriNoPaneli, type SeriNoDialogSecenek, type SeriNoDialogSonuc } from './SeriNoDialog'
import { diyalogAcTest, dugmeTikla, panel, tusaBas, yaz, type AcikDiyalog } from './test-araclari'

let acik: AcikDiyalog<SeriNoDialogSonuc> | undefined
afterEach(async () => acik?.kapat())
const secenek = (ek: Partial<SeriNoDialogSecenek> = {}): SeriNoDialogSecenek => ({ urun: 'Telefon', miktar: '2', mevcut: [], ...ek })
const kutu = () => panel().querySelector('textarea') as HTMLTextAreaElement

describe('SeriNoDialog', () => {
  it('açılır; ürün adı ve açıklama gösterilir, mevcut seriler kutuya dolar', async () => {
    acik = await diyalogAcTest(SeriNoDialog, secenek({ mevcut: ['A1'] }))
    expect(panel().textContent).toContain('Telefon')
    expect(panel().textContent).toContain('2 adet için 2 seri numarası')
    expect(kutu().value).toBe('A1')
  })

  it('adet miktara eşitken Tamam serileri verir', async () => {
    acik = await diyalogAcTest(SeriNoDialog, secenek())
    yaz(kutu(), 'S1\nS2')
    dugmeTikla('Tamam')
    expect(acik.sonuc()).toEqual(['S1', 'S2'])
  })

  it('adet uyuşmazsa onay reddedilir ve neden yazar', async () => {
    acik = await diyalogAcTest(SeriNoDialog, secenek())
    yaz(kutu(), 'S1')
    dugmeTikla('Tamam')
    expect(acik.bitti()).toBe(false)
    expect(panel().textContent).toContain('2 adet için 2 seri numarası gerekir; 1 girildi.')
  })

  it('aynı seri iki kez girilemez', async () => {
    acik = await diyalogAcTest(SeriNoDialog, secenek())
    yaz(kutu(), 'S1 S1')
    dugmeTikla('Tamam')
    expect(panel().textContent).toContain('Aynı seri numarası iki kez girilmiş.')
  })

  it('panel kabuğu da aynı kuralla çalışır; Esc vazgeçer', async () => {
    acik = await diyalogAcTest(SeriNoPaneli, secenek({ miktar: '1' }))
    yaz(kutu(), 'X9')
    dugmeTikla('Tamam')
    expect(acik.sonuc()).toEqual(['X9'])
    await acik.kapat()
    acik = await diyalogAcTest(SeriNoPaneli, secenek())
    tusaBas(kutu(), 'Escape')
    expect(acik.sonuc()).toBeNull()
  })
})
