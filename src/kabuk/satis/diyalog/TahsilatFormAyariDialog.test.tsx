// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const durum = vi.hoisted(() => ({
  demet: '{"Teraziler":[1],"TahsilatFormu":{"Yabanci":1}}',
  yazilan: null as string | null,
  yazimHatasi: false,
}))

vi.mock('@/tel/api/ayar/demet', () => ({
  magazaDemetiOku: async () => durum.demet,
  magazaDemetiGuncelle: async (uygula: (kok: Record<string, unknown>) => void) => {
    if (durum.yazimHatasi) throw new Error('Sunucu yazmadı')
    const kok = JSON.parse(durum.demet) as Record<string, unknown>
    uygula(kok)
    durum.yazilan = JSON.stringify(kok)
  },
}))
vi.mock('../tel/satis-tel', () => ({
  tahsilatHesaplariOku: async () => [
    { uid: 'k1', kod: 'KS1', ad: 'Ana Kasa', tip: 1, aktif: true, paraKodu: 1 },
    { uid: 'k2', kod: '', ad: 'Yedek Kasa', tip: 1, aktif: true, paraKodu: 1 },
    { uid: 'kd', kod: 'USD', ad: 'Dolar Kasa', tip: 1, aktif: true, paraKodu: 2 },
    { uid: 'b1', kod: 'B1', ad: 'Banka', tip: 2, aktif: true, paraKodu: 1 },
  ],
}))

import TahsilatFormAyariDialog, { type TahsilatFormAyariDialogSecenek, type TahsilatFormAyariDialogSonuc } from './TahsilatFormAyariDialog'
import { bekle, diyalogAcTest, dugmeTikla, panel, sahteOturum, tikla, tusaBas, type AcikDiyalog } from './test-araclari'

let acik: AcikDiyalog<TahsilatFormAyariDialogSonuc> | undefined
beforeEach(() => {
  durum.yazilan = null
  durum.yazimHatasi = false
})
afterEach(async () => acik?.kapat())
const ac = async (dovizAcik = false) => {
  acik = await diyalogAcTest<TahsilatFormAyariDialogSecenek, TahsilatFormAyariDialogSonuc>(TahsilatFormAyariDialog, {}, sahteOturum({ modulAcik: () => dovizAcik }))
  await bekle(8)
  return acik
}
const kutular = () => [...document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]
const yildizlar = () => [...document.querySelectorAll<HTMLButtonElement>('button[data-yildiz], button[aria-label="Ön seçili yap"]')]

describe('TahsilatFormAyariDialog', () => {
  it('açılır; kasa ve bankalar listelenir, döviz hesabı döviz modülü kapalıyken yoktur', async () => {
    await ac()
    expect(panel().textContent).toContain('Ana Kasa  (KS1)')
    expect(panel().textContent).toContain('Yedek Kasa')
    expect(panel().textContent).toContain('Banka  (B1)')
    expect(panel().textContent).not.toContain('Dolar Kasa')
  })

  it('döviz modülü açıkken döviz hesabı da çıkar', async () => {
    await ac(true)
    expect(panel().textContent).toContain('Dolar Kasa')
  })

  it('işaretlenen hesap ve yıldız mağaza demetine yalnız kendi bölümüne yazılır', async () => {
    const d = await ac()
    tikla(kutular()[1])
    tikla(yildizlar()[0])
    dugmeTikla('Kaydet')
    await bekle(6)
    expect(d.sonuc()).toMatchObject({ nakitHesaplar: ['k2', 'k1'], varsayilanNakit: 'k1' })
    const yazilan = JSON.parse(durum.yazilan!)
    expect(yazilan.Teraziler).toEqual([1])
    expect(yazilan.TahsilatFormu).toMatchObject({ Yabanci: 1, NakitHesaplar: ['k2', 'k1'], VarsayilanNakit: 'k1' })
  })

  it('yazım hatası bantta gösterilir ve diyalog açık kalır', async () => {
    durum.yazimHatasi = true
    const d = await ac()
    dugmeTikla('Kaydet')
    await bekle(6)
    expect(d.bitti()).toBe(false)
    expect(panel().textContent).toContain('Sunucu yazmadı')
  })

  it('Esc vazgeçer', async () => {
    const d = await ac()
    tusaBas(kutular()[0], 'Escape')
    expect(d.sonuc()).toBeNull()
  })
})
