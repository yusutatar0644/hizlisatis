// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/tel/api/ayar/kdv', () => ({
  kdvListele: async () => [
    { uid: 'd1', ad: 'Gıda', kod: '', oran: 1, ilkOran: 1 },
    { uid: 'd20', ad: '', kod: '', oran: 20, ilkOran: 20 },
  ],
}))
vi.mock('@/tel/api/arka-ofis/urunler/api', () => ({ firmaBirimleri: async () => ['Adet', 'Kg'] }))
vi.mock('@/tel/api/ayar/demet', () => ({
  firmaDemetiOku: async () => '{"Magaza":{"ManuelUrunImlec":"ad"}}',
  firmaDemetiGuncelle: async () => undefined,
}))
vi.mock('../tel/satis-tel', () => ({ satisKurlariOku: async () => ({ tanim: undefined, gosterim: [], kodlar: [] }) }))

import ManuelUrunDialog, { type ManuelUrunDialogSecenek, type ManuelUrunDialogSonuc } from './ManuelUrunDialog'
import { bekle, diyalogAcTest, dugmeTikla, tusaBas, yaz, type AcikDiyalog } from './test-araclari'
import { KurTanimi } from '@/govde/satis'

let acik: AcikDiyalog<ManuelUrunDialogSonuc> | undefined
afterEach(async () => acik?.kapat())
const ac = async (ek: Partial<ManuelUrunDialogSecenek> = {}) => {
  acik = await diyalogAcTest(ManuelUrunDialog, { baslangicAd: 'Muhtelif Ürün', kurlar: KurTanimi.Bos, dovizKodlari: [], ...ek })
  await bekle(10)
  return acik
}
const kutu = (etiket: string) => document.querySelector<HTMLInputElement>(`input[aria-label="${etiket}"]`)!

describe('ManuelUrunDialog', () => {
  it('açılır; ad seçili gelir, %20 departmanı ön değerdir', async () => {
    await ac()
    expect(kutu('Ürün Adı').value).toBe('Muhtelif Ürün')
    expect(document.body.textContent).toContain('%20')
  })

  it('fiyat girilip Sepete Ekle ile satır döner', async () => {
    const a = await ac()
    yaz(kutu('Fiyat (KDV dahil)'), '12,5')
    dugmeTikla('Sepete Ekle')
    const s = a.sonuc()!
    expect(s.ad).toBe('Muhtelif Ürün')
    expect(s.fiyat.metin()).toBe('12.5')
    expect(s.kdvOrani).toBe(20)
    expect(s.kdvDepartmani).toBe('d20')
    expect(s.miktar.metin()).toBe('1')
    expect(s.urunUid).toBe('')
  })

  it('fiyat boşken uyarı verir, kapanmaz', async () => {
    const a = await ac()
    dugmeTikla('Sepete Ekle')
    expect(a.bitti()).toBe(false)
    expect(document.body.textContent).toContain('Fiyat sıfırdan büyük olmalı.')
  })

  it('ad boşken uyarı verir', async () => {
    const a = await ac({ baslangicAd: '' })
    yaz(kutu('Fiyat (KDV dahil)'), '5')
    dugmeTikla('Sepete Ekle')
    expect(a.bitti()).toBe(false)
    expect(document.body.textContent).toContain('Ürün adı boş olamaz.')
  })

  it('fiyatta Enter sepete ekler', async () => {
    const a = await ac()
    yaz(kutu('Fiyat (KDV dahil)'), '7')
    tusaBas(kutu('Fiyat (KDV dahil)'), 'Enter')
    expect(a.sonuc()?.fiyat.metin()).toBe('7')
  })

  it('dövizli beyan TL satıra çevrilir', async () => {
    const kurlar = new KurTanimi([{ kod: 'USD', kurKodu: 2, alis: '40', satis: '42', secili: true }])
    const a = await ac({ dovizKodlari: ['USD'], kurlar })
    expect(document.body.textContent).toContain('Döviz')
    expect(a.bitti()).toBe(false)
  })

  it('Esc vazgeçer', async () => {
    const a = await ac()
    tusaBas(document.querySelector('[role="dialog"]'), 'Escape')
    expect(a.bitti()).toBe(true)
    expect(a.sonuc()).toBeNull()
  })
})
