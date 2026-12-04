// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const durum = vi.hoisted(() => ({
  demet: '{"Magaza":{"ManuelUrunImlec":"fiyat","ManuelUrunDoviz":"USD","ManuelUrunBirim":"kg","VarsayilanKdvDepartmani":"d1","Yabanci":true},"Baska":1}',
  yazilan: null as string | null,
}))
vi.mock('@/tel/api/ayar/demet', () => ({
  firmaDemetiOku: async () => durum.demet,
  firmaDemetiGuncelle: async (uygula: (kok: Record<string, unknown>) => void) => {
    const kok = JSON.parse(durum.demet) as Record<string, unknown>
    uygula(kok)
    durum.yazilan = JSON.stringify(kok)
  },
}))

import ManuelUrunAyarDialog, { type ManuelUrunAyarDialogSecenek, type ManuelUrunAyarDialogSonuc } from './ManuelUrunAyarDialog'
import { bekle, diyalogAcTest, dugmeTikla, panel, tusaBas, type AcikDiyalog } from './test-araclari'

const SECENEK: ManuelUrunAyarDialogSecenek = {
  dovizler: ['USD', 'EUR'],
  birimler: ['Adet', 'Kg'],
  departmanlar: [
    { uid: 'd1', ad: 'Gıda', oran: 1 },
    { uid: 'd20', ad: '', oran: 20 },
  ],
}

let acik: AcikDiyalog<ManuelUrunAyarDialogSonuc> | undefined
beforeEach(() => {
  durum.yazilan = null
})
afterEach(async () => acik?.kapat())
const ac = async (ek: Partial<ManuelUrunAyarDialogSecenek> = {}) => {
  acik = await diyalogAcTest(ManuelUrunAyarDialog, { ...SECENEK, ...ek })
  await bekle(8)
  return acik
}

describe('ManuelUrunAyarDialog', () => {
  it('açılır; kayıtlı ayar sunucudan okunup kutulara yazılır', async () => {
    await ac()
    const t = panel().textContent ?? ''
    expect(t).toContain('Fiyat')
    expect(t).toContain('USD')
    expect(t).toContain('Kg')
    expect(t).toContain('Gıda %1')
  })

  it('Kaydet yalnız Magaza bölümünün dört anahtarını yazar, geri kalanı korur', async () => {
    const d = await ac()
    dugmeTikla('Kaydet')
    await bekle(6)
    expect(d.sonuc()).toEqual({ imlec: 'fiyat', doviz: 'USD', birim: 'Kg', kdvDepartmanUid: 'd1' })
    const y = JSON.parse(durum.yazilan!)
    expect(y.Baska).toBe(1)
    expect(y.Magaza).toMatchObject({ Yabanci: true, ManuelUrunImlec: 'fiyat', ManuelUrunDoviz: 'USD', ManuelUrunBirim: 'Kg', VarsayilanKdvDepartmani: 'd1' })
  })

  it('listede olmayan döviz TL, olmayan departman %20 kuralına düşer', async () => {
    const d = await ac({ dovizler: [], departmanlar: [SECENEK.departmanlar[1]] })
    dugmeTikla('Kaydet')
    await bekle(6)
    expect(d.sonuc()).toMatchObject({ doviz: '', kdvDepartmanUid: 'd20' })
  })

  it('Esc vazgeçer', async () => {
    const d = await ac()
    tusaBas(panel(), 'Escape')
    expect(d.sonuc()).toBeNull()
  })
})
