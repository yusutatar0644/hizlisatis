// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import AskiyaAlDialog, { type AskiyaAlDialogSecenek, type AskiyaAlDialogSonuc } from './AskiyaAlDialog'
import { diyalogAcTest, dugme, dugmeTikla, girdi, olcuTaklidi, panel, tusaBas, yaz, type AcikDiyalog } from './test-araclari'

const MUSTERI = { uid: 'c1', kod: 'C1', ad: 'Mehmet Kasap', telefon: '0532', eposta: '', bakiye: '0' }
const SECENEK: AskiyaAlDialogSecenek = { musteri: '', yazdirOnDeger: true, musteriler: [MUSTERI], sepetToplami: '125.5' }

let acik: AcikDiyalog<AskiyaAlDialogSonuc> | undefined
olcuTaklidi()
afterEach(async () => acik?.kapat())
const ac = async (ek: Partial<AskiyaAlDialogSecenek> = {}) => (acik = await diyalogAcTest(AskiyaAlDialog, { ...SECENEK, ...ek }))
const kutular = () => [...document.querySelectorAll<HTMLInputElement>('[role="dialog"] input[type="text"], [role="dialog"] input:not([type])')]

describe('AskiyaAlDialog', () => {
  it('açılır; sepet toplamı ve fiş onayı gösterilir', async () => {
    await ac()
    expect(panel().textContent).toContain('125,50')
    expect(panel().querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked).toBe(true)
  })

  it('Askıya al (Enter) künyeyi verir; serbest ad ve telefon kırpılır', async () => {
    const d = await ac({ yazdirOnDeger: false })
    const [aciklama, ad, tel] = kutular()
    yaz(aciklama, ' Kasada bekler ')
    yaz(ad, ' kırmızı montlu ')
    yaz(tel, ' 0555 ')
    tusaBas(girdi(), 'Enter')
    expect(d.sonuc()).toEqual({ aciklama: 'Kasada bekler', musteri: 'kırmızı montlu', secilenMusteri: null, telefon: '0555', yazdir: false })
  })

  it('bağlı müşteri varsa künye carinin ünvanıdır; ad boş döner, telefon karttan dolar', async () => {
    const d = await ac({ bagliMusteri: MUSTERI, musteri: 'eski ad' })
    expect(panel().textContent).toContain('Mehmet Kasap')
    dugmeTikla('Askıya al')
    expect(d.sonuc()).toMatchObject({ musteri: '', secilenMusteri: MUSTERI, telefon: '0532' })
  })

  it('müşteri listesi yoksa Seç… düğmesi görünmez', async () => {
    await ac({ musteriler: [] })
    expect(dugme('Seç…')).toBeUndefined()
  })

  it('Esc vazgeçer', async () => {
    const d = await ac()
    tusaBas(girdi(), 'Escape')
    expect(d.sonuc()).toBeNull()
  })
})
