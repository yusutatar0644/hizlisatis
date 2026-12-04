// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { OdemeYontemi } from '@/govde/satis'
import { sahteOturum } from './test-araclari'

const durum = vi.hoisted(() => ({ silinen: [] as string[], liste: [] as unknown[] }))

vi.mock('@/govde/satis', async (orijinal) => ({
  ...(await orijinal<typeof import('@/govde/satis')>()),
  askiSunucusu: () => ({}),
  SunucuAski: class {
    async listele() {
      return durum.liste
    }
    async getir() {
      return null
    }
    async sil(uid: string) {
      durum.silinen.push(uid)
    }
  },
}))

import AskiDialog, { type AskiDialogSecenek, type AskiDialogSonuc } from './AskiDialog'
import { bekle, diyalogAcTest, dugme, dugmeTikla, girdi, olcuTaklidi, panel, satirSec, tusaBas, yaz, type AcikDiyalog } from './test-araclari'

const ozet = (uid: string, no: string, musteri: string) => ({ uid, no, baslik: `Bekleyen ${no}`, musteri, tutar: Para.oku('125.5'), zaman: new Date('2026-12-01T10:00:00'), acikMi: false })

let acik: AcikDiyalog<AskiDialogSonuc> | undefined
olcuTaklidi()
beforeEach(() => {
  durum.silinen = []
  durum.liste = [ozet('a1', '101', 'Ahmet Kaya'), ozet('a2', '102', 'Zeynep Ak')]
})
afterEach(async () => acik?.kapat())
const ac = async (yonetici = false) => {
  acik = await diyalogAcTest<AskiDialogSecenek, AskiDialogSonuc>(AskiDialog, {}, sahteOturum({ yonetici }))
  await bekle(6)
  return acik
}

describe('AskiDialog', () => {
  it('açılır; sunucu askıları listelenir, arama kelime kelime süzer', async () => {
    await ac()
    expect(panel().textContent).toContain('Ahmet Kaya')
    yaz(girdi(), 'zeynep 102')
    expect(panel().textContent).not.toContain('Ahmet Kaya')
    expect(panel().textContent).toContain('Zeynep Ak')
  })

  it('Çağır ilk askıyı tahsilatsız verir', async () => {
    const d = await ac()
    dugmeTikla('Çağır')
    expect(d.sonuc()?.secilen.uid).toBe('a1')
    expect(d.sonuc()?.tahsilat).toBeNull()
  })

  it('Enter çağırır; F6 kart tahsilatıyla çağırır', async () => {
    const d = await ac()
    satirSec('Zeynep Ak')
    tusaBas(girdi(), 'F6')
    expect(d.sonuc()).toMatchObject({ secilen: { uid: 'a2' }, tahsilat: OdemeYontemi.Kart })
  })

  it('Nakit (F5) düğmesi nakit tahsilatıyla çağırır', async () => {
    const d = await ac()
    dugmeTikla('Nakit (F5)')
    expect(d.sonuc()?.tahsilat).toBe(OdemeYontemi.Nakit)
  })

  it('Sil düğmesi yalnız yöneticide görünür', async () => {
    await ac(false)
    expect(dugme('Sil')).toBeUndefined()
    await acik!.kapat()
    await ac(true)
    expect(dugme('Sil')).toBeDefined()
  })

  it('liste boşken Çağır kapalı, Esc vazgeçer', async () => {
    durum.liste = []
    const d = await ac()
    expect(panel().textContent).toContain('Askıda satış yok.')
    tusaBas(girdi(), 'Enter')
    expect(d.bitti()).toBe(false)
    tusaBas(girdi(), 'Escape')
    expect(d.sonuc()).toBeNull()
  })
})
