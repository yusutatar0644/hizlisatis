// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { FiyatListesiBaslangicKipi, VARSAYILAN_FIYAT_LISTESI_BASLANGICI } from '@/govde/satis'
import FiyatListesiAyarDialog, { type FiyatListesiAyarDialogSecenek, type FiyatListesiAyarDialogSonuc } from './FiyatListesiAyarDialog'
import { diyalogAcTest, dugmeTikla, panel, tikla, tusaBas, type AcikDiyalog } from './test-araclari'

const LISTELER = [
  { uid: 'l1', ad: 'Toptan', sira: 1, bitisTarihi: '' },
  { uid: 'l2', ad: 'Bayi', sira: 2, bitisTarihi: '' },
]

let acik: AcikDiyalog<FiyatListesiAyarDialogSonuc> | undefined
afterEach(async () => acik?.kapat())
const ac = async (mevcut = VARSAYILAN_FIYAT_LISTESI_BASLANGICI) =>
  (acik = await diyalogAcTest<FiyatListesiAyarDialogSecenek, FiyatListesiAyarDialogSonuc>(FiyatListesiAyarDialog, { mevcut, listeler: LISTELER }))
const radyolar = () => [...document.querySelectorAll<HTMLInputElement>('input[type="radio"]')]

describe('FiyatListesiAyarDialog', () => {
  it('açılır; mevcut kip işaretlidir, varsayılan Satış Fiyatı ile kaydedilir', async () => {
    const d = await ac()
    expect(radyolar().map((r) => r.checked)).toEqual([true, false, false])
    dugmeTikla('Kaydet')
    expect(d.sonuc()).toEqual({ kip: FiyatListesiBaslangicKipi.SatisFiyati, sabitListeUid: '', sabitListeAdi: '' })
  })

  it('Seçili listede kal kaydedilir', async () => {
    const d = await ac()
    tikla(radyolar()[1])
    dugmeTikla('Kaydet')
    expect(d.sonuc()?.kip).toBe(FiyatListesiBaslangicKipi.SonSecilen)
  })

  it('sabit liste seçilmeden kaydedilmez ve neden yazılır', async () => {
    const d = await ac()
    tikla(radyolar()[2])
    dugmeTikla('Kaydet')
    expect(d.bitti()).toBe(false)
    expect(panel().textContent).toContain('Başlanacak listeyi seçin.')
  })

  it('kayıtlı sabit liste panelde yoksa kutuda "(panelde yok)" ile kalır ve aynen geri verilir', async () => {
    const d = await ac({ kip: FiyatListesiBaslangicKipi.SabitListe, sabitListeUid: 'eski', sabitListeAdi: 'Eski Liste' })
    expect(panel().textContent).toContain('Eski Liste (panelde yok)')
    dugmeTikla('Kaydet')
    expect(d.sonuc()).toEqual({ kip: FiyatListesiBaslangicKipi.SabitListe, sabitListeUid: 'eski', sabitListeAdi: 'Eski Liste' })
  })

  it('Esc vazgeçer', async () => {
    const d = await ac()
    tusaBas(radyolar()[0], 'Escape')
    expect(d.sonuc()).toBeNull()
  })
})
