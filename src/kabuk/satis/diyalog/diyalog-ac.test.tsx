// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { diyalogAc, diyalogAcikMi, diyaloglariKapat, SatisDiyalogKatmani, type SatisDiyalogOzellikleri } from './diyalog-ac'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function Deneme({ secenek, bitir }: SatisDiyalogOzellikleri<string, number>) {
  return (
    <button type="button" onClick={() => bitir(secenek.length)}>
      {secenek}
    </button>
  )
}

let kok: Root
let kap: HTMLDivElement
beforeEach(() => {
  kap = document.createElement('div')
  document.body.appendChild(kap)
  kok = createRoot(kap)
  act(() => kok.render(<SatisDiyalogKatmani />))
})
afterEach(() => {
  act(() => kok.unmount())
  kap.remove()
})

describe('diyalogAc', () => {
  it('diyaloğu çizer ve sonucu verir', async () => {
    let p!: Promise<number | null>
    act(() => {
      p = diyalogAc(Deneme, 'abc')
    })
    expect(diyalogAcikMi()).toBe(true)
    act(() => kap.querySelector('button')!.click())
    await expect(p).resolves.toBe(3)
    expect(diyalogAcikMi()).toBe(false)
    expect(kap.querySelector('button')).toBeNull()
  })

  it('toplu kapatma vazgeç (null) verir', async () => {
    let p!: Promise<number | null>
    act(() => {
      p = diyalogAc(Deneme, 'x')
    })
    act(() => diyaloglariKapat())
    await expect(p).resolves.toBeNull()
  })
})
