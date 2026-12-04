// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import SatilabilirSeriDialog, { type SatilabilirSeriDialogSecenek, type SatilabilirSeriDialogSonuc } from './SatilabilirSeriDialog'
import { diyalogAcTest, dugmeTikla, girdi, olcuTaklidi, panel, satirSec, tusaBas, yaz, type AcikDiyalog } from './test-araclari'

const S = (seriNo: string, ad = 'Telefon') => ({ seriNo, urunUid: 'u1', urunKodu: 'T1', urunAdi: ad })
const LISTE = [S('AAA1'), S('AAA2'), S('BBB3')]

let acik: AcikDiyalog<SatilabilirSeriDialogSonuc> | undefined
olcuTaklidi()
afterEach(async () => acik?.kapat())
const ac = async () => (acik = await diyalogAcTest<SatilabilirSeriDialogSecenek, SatilabilirSeriDialogSonuc>(SatilabilirSeriDialog, { urunAdi: 'Telefon', liste: LISTE }))

describe('SatilabilirSeriDialog', () => {
  it('açılır; başlık ürün adını taşır, sayaç yazılır, arama süzer', async () => {
    await ac()
    expect(panel().textContent).toContain('Seri seç — Telefon')
    expect(panel().textContent).toContain('0 seçili · 3 satılabilir seri')
    yaz(girdi(), 'bbb')
    expect(panel().textContent).toContain('BBB3')
    expect(panel().textContent).not.toContain('AAA1')
  })

  it('satıra dokunmak işaretler, yeniden dokunmak kaldırır; Sepete Ekle işaretlenenleri verir', async () => {
    const d = await ac()
    satirSec('AAA2')
    expect(panel().textContent).toContain('1 seçili')
    satirSec('BBB3')
    satirSec('AAA2')
    satirSec('AAA2')
    dugmeTikla('Sepete Ekle')
    expect(d.sonuc()?.map((s) => s.seriNo)).toEqual(['AAA2', 'BBB3'])
  })

  it('hiç işaret yokken Sepete Ekle reddedilir', async () => {
    const d = await ac()
    dugmeTikla('Sepete Ekle')
    expect(d.bitti()).toBe(false)
    expect(panel().textContent).toContain('en az bir seri işaretleyin')
  })

  it('tam seri okutulup Enter işaretler ve kutuyu boşaltır; kutu boşken Enter ekler', async () => {
    const d = await ac()
    yaz(girdi(), 'AAA1')
    tusaBas(girdi(), 'Enter')
    expect(girdi().value).toBe('')
    expect(d.bitti()).toBe(false)
    tusaBas(girdi(), 'Enter')
    expect(d.sonuc()?.map((s) => s.seriNo)).toEqual(['AAA1'])
  })

  it('listede olmayan seri okutulunca uyarır; Tümünü Seç görünenleri işaretler; Esc vazgeçer', async () => {
    const d = await ac()
    yaz(girdi(), 'ZZZ')
    tusaBas(girdi(), 'Enter')
    expect(panel().textContent).toContain('ZZZ bu listede yok')
    yaz(girdi(), 'aaa')
    dugmeTikla('Tümünü Seç')
    expect(panel().textContent).toContain('2 seçili')
    tusaBas(girdi(), 'Escape')
    expect(d.sonuc()).toBeNull()
  })
})
