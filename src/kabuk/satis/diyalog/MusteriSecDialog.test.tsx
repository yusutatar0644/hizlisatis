// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import MusteriSecDialog, { type MusteriSecDialogSecenek, type MusteriSecDialogSonuc } from './MusteriSecDialog'
import { bekle, diyalogAcTest, dugme, dugmeTikla, girdi, olcuTaklidi, panel, satirSec, tusaBas, yaz, type AcikDiyalog } from './test-araclari'
import { musteriOzetiKur, yeniMusteriEkleyici, yeniMusteriEkleyiciKaydet } from './YeniMusteri'

const M = (uid: string, kod: string, ad: string, bakiye = '0', tedarikci = false) => ({ uid, kod, ad, telefon: '0555', eposta: '', bakiye, tedarikci })
const MUSTERILER = [M('c1', 'C1', 'Mehmet Kasap', '150'), M('c2', 'C2', 'Ayşe Manav', '-20'), M('c3', 'C3', 'Kemal Kasap')]

let acik: AcikDiyalog<MusteriSecDialogSonuc> | undefined
olcuTaklidi()
afterEach(async () => acik?.kapat())
const ac = async (ek: Partial<MusteriSecDialogSecenek> = {}) =>
  (acik = await diyalogAcTest<MusteriSecDialogSecenek, MusteriSecDialogSonuc>(MusteriSecDialog, { musteriler: MUSTERILER, ...ek }))

describe('MusteriSecDialog', () => {
  it('açılır; arama kelime kelime süzer, sayı yazılır', async () => {
    await ac()
    expect(panel().textContent).toContain('3 müşteri')
    yaz(girdi(), 'kas meh')
    expect(panel().textContent).toContain('Mehmet Kasap')
    expect(panel().textContent).not.toContain('Ayşe Manav')
    expect(panel().textContent).toContain('1 / 3 müşteri')
  })

  it('aramada tek sonuç kalınca Enter doğrudan seçer', async () => {
    const d = await ac()
    yaz(girdi(), 'manav')
    tusaBas(girdi(), 'Enter')
    expect(d.sonuc()?.secilen?.uid).toBe('c2')
    expect(d.sonuc()?.perakende).toBe(false)
  })

  it('birden çok sonuçta Enter listeye geçer, Seç satırı verir', async () => {
    const d = await ac()
    tusaBas(girdi(), 'Enter')
    expect(d.bitti()).toBe(false)
    satirSec('Kemal Kasap')
    dugmeTikla('Seç')
    expect(d.sonuc()?.secilen?.uid).toBe('c3')
  })

  it('Perakende düğmesi perakende verir; perakendeSecilebilir=false ise yoktur', async () => {
    const d = await ac()
    dugmeTikla('Perakende')
    expect(d.sonuc()).toEqual({ secilen: null, perakende: true })
    await d.kapat()
    await ac({ perakendeSecilebilir: false })
    expect(dugme('Perakende')).toBeUndefined()
  })

  it('tedarikçi varsa Tür sütunu ve cari sayısı çıkar', async () => {
    await ac({ musteriler: [...MUSTERILER, M('t1', 'T1', 'Toptan Ltd', '0', true)] })
    expect(panel().textContent).toContain('Tedarikçi')
    expect(panel().textContent).toContain('4 cari')
  })

  it('Müşteri Ekle yeni kartı listeye alır ve seçili getirir', async () => {
    const d = await ac({ musteriEkle: async () => musteriOzetiKur({ uid: 'n1', kod: 'N1', ad: 'Yeni Müşteri', telefon: '', eposta: '' }) })
    dugmeTikla('Müşteri Ekle')
    await bekle(4)
    expect(panel().textContent).toContain('Yeni Müşteri')
    dugmeTikla('Seç')
    expect(d.sonuc()?.secilen?.uid).toBe('n1')
  })

  it('Müşteri Ekle açıcı yoksa görünmez; Esc vazgeçer', async () => {
    const d = await ac()
    expect(dugme('Müşteri Ekle')).toBeUndefined()
    tusaBas(girdi(), 'Escape')
    expect(d.sonuc()).toBeNull()
  })
})

describe('YeniMusteri kaydı', () => {
  it('açıcı kaydedilir ve kaldırılır; kart bakiyesi sıfırdır', async () => {
    expect(yeniMusteriEkleyici()).toBeNull()
    yeniMusteriEkleyiciKaydet(async () => null)
    expect(yeniMusteriEkleyici()).not.toBeNull()
    yeniMusteriEkleyiciKaydet(null)
    expect(yeniMusteriEkleyici()).toBeNull()
    expect(musteriOzetiKur({ uid: 'x', kod: 'K', ad: 'A', telefon: '1', eposta: 'e' }).bakiye).toBe('0')
  })
})
