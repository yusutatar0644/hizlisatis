import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { evrakKurlariSonucu, evrakKuruSatirlari } from './evrak-kurlari'

const k = (a: string, s: string) => ({ alis: Para.oku(a), satis: Para.oku(s) })

describe('evrak kurları', () => {
  it('satırlar dövizler ∪ kur anahtarlarıdır; TL/TRY ve tekrar düşer', () => {
    const s = evrakKuruSatirlari({ TL: k('1', '1'), EUR: k('36.1', '36.5') }, ['USD', 'TRY', 'EUR'])
    expect(s.map(x => x.kod)).toEqual(['USD', 'EUR'])
    expect(s[0]).toEqual({ kod: 'USD', alis: '0', satis: '0' })
    expect(s[1]).toEqual({ kod: 'EUR', alis: '36.1', satis: '36.5' })
  })

  it('tek kur kipinde 0 alış boş görünür', () => {
    const s = evrakKuruSatirlari({}, ['USD'], true)
    expect(s[0]!.alis).toBeNull()
  })

  it('sonuç TL 1/1 taşır, negatif 0 olur, tek kurda satış = alış', () => {
    const r = evrakKurlariSonucu([{ kod: 'USD', alis: '32.12345678', satis: '-1' }])
    expect(r.TL!.alis.metin()).toBe('1')
    expect(r.USD!.alis.metin()).toBe('32.12345678')
    expect(r.USD!.satis.metin()).toBe('0')
    const tek = evrakKurlariSonucu([{ kod: 'EUR', alis: '35', satis: null }], true)
    expect(tek.EUR!.satis.metin()).toBe('35')
    expect(evrakKurlariSonucu([{ kod: 'EUR', alis: null, satis: null }]).EUR!.alis.sifirMi()).toBe(true)
  })
})
