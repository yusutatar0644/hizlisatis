import { describe, expect, it } from 'vitest'
import { FIS_VARSAYILANI } from './profil'
import { alanGorunurlugu, windowsYazicisiSecildi } from './profil-form'

describe('yazıcı formu görünürlüğü', () => {
  it('varsayılan: kasa ayarı notu, Windows kutusu yalnız yazıcı varsa', () => {
    expect(alanGorunurlugu(FIS_VARSAYILANI, false)).toMatchObject({ windows: false, adres: false, dpi: false, not: 'Yazici.Not.KasaAyari' })
    expect(alanGorunurlugu(FIS_VARSAYILANI, true).windows).toBe(true)
  })
  it('ağ: adres ve port; grafik: dpi ve genişlik', () => {
    const g = alanGorunurlugu({ ...FIS_VARSAYILANI, baglanti: 'Ag', dil: 'EscPosGrafik' }, true)
    expect(g).toMatchObject({ adres: true, port: true, com: false, dpi: true, genislik: true, not: 'Yazici.Not.Raster' })
  })
  it('Bluetooth: com ve baud, bluetooth notu', () => {
    expect(alanGorunurlugu({ ...FIS_VARSAYILANI, baglanti: 'BluetoothCom' }, true)).toMatchObject({ com: true, baud: true, not: 'Yazici.Not.Bluetooth' })
  })
  it('Windows yazıcısı yokken uyarı notu', () => {
    expect(alanGorunurlugu({ ...FIS_VARSAYILANI, baglanti: 'WindowsYazicisi' }, false).not).toBe('Yazici.Not.WindowsYazicisiYok')
  })
  it('kasa ayarında yazıcı seçmek bağlantıyı Windows yazıcısı yapar', () => {
    expect(windowsYazicisiSecildi(FIS_VARSAYILANI, 'POS-80')).toMatchObject({ baglanti: 'WindowsYazicisi', windowsAdi: 'POS-80' })
    expect(windowsYazicisiSecildi({ ...FIS_VARSAYILANI, baglanti: 'Ag' }, 'POS-80').baglanti).toBe('Ag')
  })
})
