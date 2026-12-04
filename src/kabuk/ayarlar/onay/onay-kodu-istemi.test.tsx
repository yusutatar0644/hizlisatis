// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

const sahte = vi.hoisted(() => ({
  dogrulanan: [] as unknown[][],
  gonderilen: [] as unknown[][],
  hata: false,
}))

vi.mock('@/tel/api/onay', async (orijinal) => {
  const o = await orijinal<typeof import('@/tel/api/onay')>()
  return {
    ...o,
    onayKoduGonder: async (...a: unknown[]) => {
      sahte.gonderilen.push(a)
      return 'a***@b.com'
    },
    onayKoduDogrula: async (...a: unknown[]) => {
      sahte.dogrulanan.push(a)
      if (sahte.hata) throw new Error('Kod yanlış')
    },
  }
})

import { OnayKoduIstemiKatmani, onayKoduKancasi } from './onay-kodu-istemi'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let kok: Root
let kap: HTMLDivElement

async function bekle() {
  for (let i = 0; i < 10; i++)
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })
}
async function katman() {
  kap = document.createElement('div')
  document.body.append(kap)
  kok = createRoot(kap)
  await act(async () => kok.render(<OnayKoduIstemiKatmani />))
}
function yaz(g: HTMLInputElement, d: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(g, d)
  g.dispatchEvent(new Event('input', { bubbles: true }))
}
const dugme = (metin: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === metin)!

afterEach(async () => {
  await act(async () => kok.unmount())
  kap.remove()
  sahte.dogrulanan = []
  sahte.gonderilen = []
  sahte.hata = false
})

describe('onayKoduKancasi', () => {
  it('sabit kodda kodu doğrular ve true döner', async () => {
    await katman()
    let sonuc: boolean | undefined
    await act(
      async () =>
        void onayKoduKancasi({
          purpose: 'documentDelete',
          channel: 'fixed',
        }).then((s) => (sonuc = s)),
    )
    expect(document.body.textContent).toContain('Belge silme')
    expect(dugme('Kodu gönder')).toBeUndefined()
    const kod = document.querySelector<HTMLInputElement>('input[type="password"]')!
    await act(async () => yaz(kod, '1234'))
    await act(async () => dugme('Onayla').click())
    await bekle()
    expect(sahte.dogrulanan[0]!.slice(0, 2)).toEqual(['documentDelete', '1234'])
    expect(sonuc).toBe(true)
    expect(document.querySelector('input[type="password"]')).toBeNull()
  })

  it('tek kullanımlıkta kod otomatik gitmez; düğmeyle gider; yanlış kod alanı temizler', async () => {
    await katman()
    await act(async () => void onayKoduKancasi({ purpose: 'cardDelete', channel: 'otp' }))
    expect(sahte.gonderilen).toHaveLength(0)
    await act(async () => dugme('Kodu gönder').click())
    await bekle()
    expect(sahte.gonderilen).toHaveLength(1)
    sahte.hata = true
    const kod = document.querySelector<HTMLInputElement>('input[type="password"]')!
    await act(async () => yaz(kod, '9999'))
    await act(async () => dugme('Onayla').click())
    await bekle()
    expect(document.querySelector<HTMLInputElement>('input[type="password"]')!.value).toBe('')
    // Kuyrukta kalan istem sonraki teste sızmasın.
    await act(async () => dugme('İptal').click())
    await bekle()
  })

  it('vazgeçilirse false döner', async () => {
    await katman()
    let sonuc: boolean | undefined
    await act(
      async () =>
        void onayKoduKancasi({
          purpose: 'documentVoid',
          channel: 'fixed',
        }).then((s) => (sonuc = s)),
    )
    await act(async () => dugme('İptal').click())
    await bekle()
    expect(sonuc).toBe(false)
  })
})
