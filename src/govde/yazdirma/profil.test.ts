import { describe, expect, it } from 'vitest'
import { FIS_VARSAYILANI, adresGecerliMi, profilHatasi, profilHedefi, profilOku, profilOzeti, profilSistemYazicisi, profilYaz, type YaziciProfili } from './profil'

const ag: YaziciProfili = { ...FIS_VARSAYILANI, dil: 'EscPosGrafik', baglanti: 'Ag', adres: '192.168.1.50', port: 9100 }

describe('yazıcı profili', () => {
  it('boş ve bozuk kayıt varsayılandır', () => {
    for (const ham of [null, undefined, '', '  ', '{bozuk', '[]', '"x"', '{"Dil":"Zpl","Baglanti":"Ag"}']) expect(profilOku(ham)).toEqual(FIS_VARSAYILANI)
  })
  it('varsayılan profil boş yazılır; diğerleri Hızlı Satış alan adlarıyla gidiş-dönüş yapar', () => {
    expect(profilYaz({ ...FIS_VARSAYILANI })).toBe('')
    const ham = profilYaz(ag)
    expect(JSON.parse(ham)).toMatchObject({ Dil: 'EscPosGrafik', Baglanti: 'Ag', Adres: '192.168.1.50', Port: 9100 })
    expect(profilOku(ham)).toEqual(ag)
  })
  it('Hızlı Satış kaydını (sayı metni, etiket alanları) okur', () => {
    const p = profilOku('{"Dil":"EscPosMetin","Baglanti":"BluetoothCom","ComPort":"COM5","Baud":"115200","Ortam":"Surekli","BoslukMm":2}')
    expect(p).toMatchObject({ baglanti: 'BluetoothCom', comPort: 'COM5', baud: 115200 })
  })
  it('hedefi köprü biçiminde kurar', () => {
    expect(profilHedefi(ag)).toBe('ag:192.168.1.50:9100')
    expect(profilHedefi({ ...ag, baglanti: 'BluetoothCom', comPort: 'COM5', baud: 115200 })).toBe('seri:COM5:115200')
    expect(profilHedefi({ ...ag, baglanti: 'WindowsYazicisi', windowsAdi: 'POS-80' })).toBe('windows:POS-80')
    expect(profilHedefi({ ...ag, baglanti: 'WindowsYazicisi', windowsAdi: ' ' })).toBeNull()
  })
  it('kasa ayarındaki yazıcı: önce ağ adresi, sonra Windows adı, yoksa hedef yok', () => {
    const p = { ...FIS_VARSAYILANI }
    const kasa = { fisYazicisi: 'POS-80', fisYaziciAdresi: '10.0.0.9', fisYaziciPort: 9101, fisGenislikMm: 80 }
    expect(profilHedefi(p, kasa)).toBe('ag:10.0.0.9:9101')
    expect(profilHedefi(p, { ...kasa, fisYaziciAdresi: '' })).toBe('windows:POS-80')
    expect(profilHedefi(p, { ...kasa, fisYaziciAdresi: '', fisYazicisi: '' })).toBeNull()
    expect(profilSistemYazicisi(p, kasa)).toBe('POS-80')
  })
  it('doğrulama', () => {
    expect(profilHatasi(ag)).toBeNull()
    expect(profilHatasi({ ...ag, adres: 'http://x' })).toMatch(/adresi geçersiz/)
    expect(profilHatasi({ ...ag, port: 70000 })).toMatch(/port/i)
    expect(profilHatasi({ ...ag, dil: 'WindowsCizimi' })).toMatch(/Windows çizimi/)
    expect(profilHatasi({ ...ag, baglanti: 'WindowsYazicisi' })).toMatch(/adını seçin/)
    expect(profilHatasi({ ...ag, baglanti: 'BluetoothCom' })).toMatch(/seri port/)
    expect(profilHatasi({ ...ag, dpi: 50 })).toMatch(/dpi/)
  })
  it('adres denetimi', () => {
    expect(adresGecerliMi('192.168.1.50')).toBe(true)
    expect(adresGecerliMi('yazici-1.lan')).toBe(true)
    expect(adresGecerliMi('300.1.1.1')).toBe(false)
    expect(adresGecerliMi('a b')).toBe(false)
    expect(adresGecerliMi('')).toBe(false)
  })
  it('özet', () => {
    expect(profilOzeti(ag)).toBe('ESC/POS grafik · tcp://192.168.1.50:9100')
  })
})
