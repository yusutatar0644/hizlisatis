// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { ilkOdak, odaklanabilirler, tabDondur } from './odak'

function kap(): HTMLElement {
  document.body.innerHTML = `
    <button id="dis">dış</button>
    <div id="kap" tabindex="-1">
      <input id="a" />
      <button id="b" disabled>b</button>
      <button id="c">c</button>
      <span tabindex="-1" id="d">d</span>
      <button id="e" data-ilk-odak>e</button>
    </div>`
  return document.getElementById('kap')!
}

describe('odak tuzağı', () => {
  it('odaklanabilir öğeler devre dışını ve tabindex -1i atlar', () => {
    expect(odaklanabilirler(kap()).map(e => e.id)).toEqual(['a', 'c', 'e'])
  })
  it('sonda Tab başa, başta Shift+Tab sona döner', () => {
    const k = kap()
    document.getElementById('e')!.focus()
    expect(tabDondur(k, false)).toBe(true)
    expect(document.activeElement?.id).toBe('a')
    expect(tabDondur(k, true)).toBe(true)
    expect(document.activeElement?.id).toBe('e')
  })
  it('ortada tarayıcıya bırakılır', () => {
    const k = kap()
    document.getElementById('c')!.focus()
    expect(tabDondur(k, false)).toBe(false)
  })
  it('dışarıdaki odak içeri alınır', () => {
    const k = kap()
    document.getElementById('dis')!.focus()
    tabDondur(k, false)
    expect(document.activeElement?.id).toBe('a')
  })
  it('ilk odak işaretli öğeye gider', () => {
    const k = kap()
    ilkOdak(k)
    expect(document.activeElement?.id).toBe('e')
  })
})
