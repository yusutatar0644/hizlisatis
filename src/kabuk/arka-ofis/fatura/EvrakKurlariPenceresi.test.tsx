// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { ciz, dugmeBul, metinBul, tikla, tus, yaz, type Cizim } from '../ortak/test-araclari'
import EvrakKurlariPenceresi from './EvrakKurlariPenceresi'

let cizim: Cizim | null = null
afterEach(() => {
  cizim?.kaldir()
  cizim = null
})

describe('EvrakKurlariPenceresi', { timeout: 30_000 }, () => {
  it('dövizleri listeler; onay yeni kur tablosunu TL 1/1 ile döner', async () => {
    const kapat = vi.fn()
    cizim = await ciz(
      <EvrakKurlariPenceresi kurlar={{ USD: { alis: Para.oku('32'), satis: Para.oku('32.5') } }} dovizler={['TL', 'USD', 'EUR']} kapat={kapat} />,
    )
    expect(metinBul('Evrak Kurları')).not.toBeNull()
    expect(metinBul('USD')).not.toBeNull()
    expect(metinBul('EUR')).not.toBeNull()
    const kutu = document.querySelector<HTMLInputElement>('input[aria-label="EUR Satış"]')
    await yaz(kutu, '35,25')
    // Enter kutuyu okur ve pencereyi onaylar: onay okunan son değeri görür.
    await tus(kutu, 'Enter')
    if (!kapat.mock.calls.length) await tikla(dugmeBul('Uygula'))
    expect(kapat).toHaveBeenCalledOnce()
    const sonuc = kapat.mock.calls[0]![0] as Record<string, { alis: Para; satis: Para }>
    expect(sonuc.TL!.alis.metin()).toBe('1')
    expect(sonuc.USD!.satis.metin()).toBe('32.5')
    expect(sonuc.EUR!.satis.metin()).toBe('35.25')
  })

  it('vazgeçince null döner; döviz yoksa bilgi yazar', async () => {
    const kapat = vi.fn()
    cizim = await ciz(<EvrakKurlariPenceresi kurlar={{}} dovizler={['TL']} tekKur kapat={kapat} />)
    expect(metinBul('Seçili döviz birimi yok')).not.toBeNull()
    await tikla(dugmeBul('İptal'))
    expect(kapat).toHaveBeenCalledWith(null)
  })
})
