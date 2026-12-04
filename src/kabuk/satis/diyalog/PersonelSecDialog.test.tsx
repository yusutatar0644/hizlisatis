// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import PersonelSecDialog, { type PersonelSecDialogSecenek, type PersonelSecDialogSonuc } from './PersonelSecDialog'
import { diyalogAcTest, dugmeTikla, girdi, olcuTaklidi, panel, satirSec, tusaBas, yaz, type AcikDiyalog } from './test-araclari'

const PERSONELLER = [
  { uid: 'p1', kod: 'P1', ad: 'Ayşe Yıldız' },
  { uid: 'p2', kod: 'P2', ad: 'Can Demir' },
]

let acik: AcikDiyalog<PersonelSecDialogSonuc> | undefined
olcuTaklidi()
afterEach(async () => acik?.kapat())
const ac = async () => (acik = await diyalogAcTest<PersonelSecDialogSecenek, PersonelSecDialogSonuc>(PersonelSecDialog, { personeller: PERSONELLER }))

describe('PersonelSecDialog', () => {
  it('açılır; personeller listelenir, arama süzer', async () => {
    await ac()
    expect(panel().textContent).toContain('Ayşe Yıldız')
    yaz(girdi(), 'can')
    expect(panel().textContent).not.toContain('Ayşe Yıldız')
    expect(panel().textContent).toContain('Can Demir')
  })

  it('satır seçilip Tamam (Seç) basılınca personeli verir', async () => {
    const d = await ac()
    satirSec('Can Demir')
    dugmeTikla('Seç')
    expect(d.sonuc()).toEqual({ secilen: PERSONELLER[1], temizlendi: false })
  })

  it('seçim yokken Tamam kapalıdır', async () => {
    const d = await ac()
    tusaBas(girdi(), 'Enter')
    expect(d.bitti()).toBe(false)
  })

  it('Temizle atamayı kaldırır', async () => {
    const d = await ac()
    dugmeTikla('Temizle')
    expect(d.sonuc()).toEqual({ secilen: null, temizlendi: true })
  })

  it('Esc vazgeçer (null), temizlemez', async () => {
    const d = await ac()
    tusaBas(girdi(), 'Escape')
    expect(d.sonuc()).toBeNull()
  })
})
