// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { act } from 'react'
import KayitBulunamadiPenceresi, { type KayitBulunamadiPenceresiSecenek, type KayitBulunamadiPenceresiSonuc } from './KayitBulunamadiPenceresi'
import { diyalogAcTest, panel, tikla, type AcikDiyalog } from './test-araclari'

let acik: AcikDiyalog<KayitBulunamadiPenceresiSonuc> | undefined
afterEach(async () => acik?.kapat())
const ac = async (arama = '8690001') => (acik = await diyalogAcTest<KayitBulunamadiPenceresiSecenek, KayitBulunamadiPenceresiSonuc>(KayitBulunamadiPenceresi, { arama }))
const tus = (key: string) => act(() => void document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })))

describe('KayitBulunamadiPenceresi', () => {
  it('açılır; başlık, bulunamayan kod ve ipucu yazılır', async () => {
    await ac()
    expect(panel().textContent).toContain('Kayıt bulunamadı')
    expect(panel().textContent).toContain('8690001')
    expect(panel().textContent).toContain('Kapatmak için ESC tuşuna basın')
  })

  it('boş arama satırı çizmez', async () => {
    await ac('')
    expect(panel().textContent).not.toContain('8690001')
  })

  it('Enter ve öteki tuşlar kapatmaz; yalnız Esc kapatır (null)', async () => {
    const d = await ac()
    tus('Enter')
    tus('5')
    expect(d.bitti()).toBe(false)
    tus('Escape')
    expect(d.sonuc()).toBeNull()
  })

  it('tuşlar belgedeki öteki dinleyicilere sızmaz', async () => {
    await ac()
    let sizan = 0
    const dinleyici = () => sizan++
    window.addEventListener('keydown', dinleyici)
    tus('Enter')
    window.removeEventListener('keydown', dinleyici)
    expect(sizan).toBe(0)
  })

  it('kapat simgesi fare içindir ve kapatır', async () => {
    const d = await ac()
    tikla(document.querySelector('button[aria-label="Kapat (ESC)"]'))
    expect(d.sonuc()).toBeNull()
    expect(d.bitti()).toBe(true)
  })
})
