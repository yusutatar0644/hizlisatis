// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import UrunAraDialog, { type UrunAraDialogSecenek, type UrunAraDialogSonuc } from './UrunAraDialog'
import { bekle, diyalogAcTest, dugme, dugmeTikla, girdi, olcuTaklidi, panel, satirSec, tusaBas, yaz, type AcikDiyalog } from './test-araclari'

const U = (uid: string, kod: string, ad: string, posFiyat: string, barkod = '') => ({
  uid, kod, ad, barkod, posFiyat, kdvOrani: 20, kdvDepartmanUid: '', birim: 'Adet', tartili: false, listeIskontosu: null, takipYontemi: 0,
})
const URUNLER = [U('u1', 'K1', 'Kırmızı Kalem', '12.5', '8690001'), U('u2', 'K2', 'Mavi Kalem', '10'), U('u3', 'D1', 'Defter', '')]

let acik: AcikDiyalog<UrunAraDialogSonuc> | undefined
olcuTaklidi()
afterEach(async () => acik?.kapat())
const ac = async (ek: Partial<UrunAraDialogSecenek> = {}) =>
  (acik = await diyalogAcTest<UrunAraDialogSecenek, UrunAraDialogSonuc>(UrunAraDialog, {
    urunler: URUNLER,
    fiyatGor: false,
    ilkArama: '',
    stokBakiyeleri: async () => [{ yer: 'Merkez', miktar: Para.oku('4.5') }],
    ...ek,
  }))

describe('UrunAraDialog', () => {
  it('açılır; ürünler listelenir, ilk satır seçili, kelime araması süzer', async () => {
    await ac()
    expect(panel().textContent).toContain('3 ürün')
    expect(panel().textContent).toContain('Kırmızı Kalem · Adet')
    yaz(girdi(), 'kalem mavi')
    expect(panel().textContent).toContain('1 ürün')
  })

  it('Enter seçili ürünü sepete ekler', async () => {
    const d = await ac()
    tusaBas(girdi(), 'ArrowDown')
    tusaBas(girdi(), 'Enter')
    expect(d.sonuc()?.secilen.uid).toBe('u2')
  })

  it('satıra dokunup Sepete Ekle; onay metni değiştirilebilir', async () => {
    const d = await ac({ onayMetni: 'Fişe Ekle' })
    satirSec('Defter')
    expect(panel().textContent).toContain('—')
    dugmeTikla('Fişe Ekle')
    expect(d.sonuc()?.secilen.uid).toBe('u3')
  })

  it('seçili ürünün stoğu durulunca yazılır', async () => {
    await ac()
    await new Promise((r) => setTimeout(r, 300))
    await bekle(6)
    expect(panel().textContent).toContain('Stok — Merkez: 4,5')
  })

  it('bağlam fiyatı verilmişse o gösterilir', async () => {
    await ac({ listeFiyatlari: async () => new Map([['u1', Para.oku('9.9')]]) })
    await bekle(6)
    expect(document.querySelector('[data-secilen-fiyat]')?.textContent).toBe('9,90 ₺')
  })

  it('Fiyat Gör: onay düğmesi yok, Enter kapatmaz; Esc vazgeçer', async () => {
    const d = await ac({ fiyatGor: true })
    expect(dugme('Sepete Ekle')).toBeUndefined()
    expect(panel().textContent).toContain('Fiyat Gör')
    tusaBas(girdi(), 'Enter')
    expect(d.bitti()).toBe(false)
    tusaBas(girdi(), 'Escape')
    expect(d.sonuc()).toBeNull()
  })

  it('eşleşme yoksa boş durum yazılır', async () => {
    await ac()
    yaz(girdi(), 'yokböyle')
    expect(panel().textContent).toContain('Eşleşen ürün yok.')
  })
})
