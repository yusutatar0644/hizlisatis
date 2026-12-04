import { describe, expect, it } from 'vitest'
import { epostaKilitli, epostaVarsayilanSonuc, siradakiAdim, type GirisYaniti } from './giris-akisi'

const temel: GirisYaniti = { oturumAcik: true, sifreDegismeli: false, ikinciAdim: null, epostaAdimi: 'yok', maskeliEposta: '' }

describe('giriş akışının sırası', () => {
  it('kod → şifre → e-posta → tamam', () => {
    const kod = { bilet: 'b', maskeliEposta: '', kodSuresiSn: 600, yenidenGonderSn: 60, cihazHatirlanabilir: false }
    expect(siradakiAdim({ ...temel, oturumAcik: false, ikinciAdim: kod, sifreDegismeli: true, epostaAdimi: 'giris' })).toBe('kod')
    expect(siradakiAdim({ ...temel, sifreDegismeli: true, epostaAdimi: 'giris' })).toBe('sifre')
    expect(siradakiAdim({ ...temel, epostaAdimi: 'dogrulama' })).toBe('eposta')
    expect(siradakiAdim(temel)).toBe('tamam')
  })
  it('ertelenen öneri yeniden sorulmaz, kilitli adım ertelenemez', () => {
    expect(siradakiAdim({ ...temel, epostaAdimi: 'onerilen' }, true)).toBe('tamam')
    expect(siradakiAdim({ ...temel, epostaAdimi: 'giris' }, true)).toBe('eposta')
  })
  it('e-posta penceresinin kipleri', () => {
    expect(epostaKilitli('giris', false)).toBe(true)
    expect(epostaKilitli('dogrulama', false)).toBe(true)
    expect(epostaKilitli('onerilen', false)).toBe(false)
    expect(epostaKilitli('giris', true)).toBe(false)
    expect(epostaVarsayilanSonuc('onerilen', false)).toBe('ertelendi')
    expect(epostaVarsayilanSonuc('dogrulama', false)).toBe('oturumKapat')
    expect(epostaVarsayilanSonuc('dogrulama', true)).toBe('vazgecildi')
  })
})
