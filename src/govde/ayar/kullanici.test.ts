import { describe, expect, it } from 'vitest'
import { AyarHatasi } from './hata'
import { takvimiKutulardanKur } from './erisim-kisiti'
import {
  gerekceJson, girisGuvenligiGirdisi, kullaniciGirdisiKur, veriCoz, veriJson, yetkileriOku, yetkiJson,
  type KullaniciFormu, type KullaniciItem,
} from './kullanici'

const form: KullaniciFormu = {
  kullaniciAdi: 'ayse', sifre: 'parola123', adSoyad: ' Ayşe ', email: 'a@x.com', cepTel: ' 555 ', telegramChatId: '',
  rol: 3, magazaUid: 'm1', personelUid: '', kasaUid: 'k1', aktif: true,
  yetkiler: new Set(['b.x', 'a.y']), gerekce: new Set(['a.y', 'z.z']),
  girisGuvenligi: 'standart', guvenilirCihazIzni: true, ipSatirlari: [], gunKutulari: null,
}
const onceki: KullaniciItem = {
  uid: 'u', username: 'ayse', fullName: 'Ayşe', email: 'a@x.com', cepTel: '', telegramChatId: '', dataJson: '{"baska":1}',
  roleType: 3, subeUid: 'm1', personelUid: '', permissions: '[]', reasonPermissions: '[]', varsayilanKasaUid: 'k1', status: true,
  lastLogin: '', epostaDogrulandi: false, epostaDogrulamaZamani: '', girisGuvenligi: 'standart', guvenilirCihazIzni: true,
  erisimIpListesi: [], erisimTakvimi: [],
}
const kur = (f: KullaniciFormu, o: KullaniciItem | null, y = true) => kullaniciGirdisiKur(f, o, y, takvimiKutulardanKur)

describe('kullanıcı girdisi', () => {
  it('yetki ve gerekçe: personelde sıralı ve kesişimli, yöneticide boş / aynen', () => {
    expect(yetkiJson(3, ['b.x', 'a.y'])).toBe('["a.y","b.x"]')
    expect(yetkiJson(2, ['a.y'])).toBe('[]')
    expect(gerekceJson(3, ['a.y', 'z.z'], ['a.y'])).toBe('["a.y"]')
    expect(gerekceJson(1, ['z.z', 'a.y'], [])).toBe('["a.y","z.z"]')
    expect(yetkileriOku('["a.b","x",1]')).toEqual(['a.b'])
    expect(yetkileriOku('{bozuk')).toEqual([])
  })
  it('data_json bilinmeyen anahtarı korur', () => {
    expect(JSON.parse(veriJson('{"baska":1}', ' 5 ', 't'))).toEqual({ baska: 1, cepTel: '5', telegramChatId: 't' })
    expect(veriCoz('{"cepTel":"1"}')).toEqual({ cepTel: '1', telegramChatId: '' })
  })
  it('yeni kart: zorunlular', () => {
    expect(kur(form, null)).toMatchObject({ fullName: 'Ayşe', cepTel: '555', permissions: '["a.y","b.x"]', reasonPermissions: '["a.y"]', status: true })
    for (const k of [{ kullaniciAdi: ' ' }, { adSoyad: '' }, { email: '' }, { sifre: 'kisa' }, { magazaUid: '' }, { kasaUid: '' }] as const) {
      expect(() => kur({ ...form, ...k }, null)).toThrow(AyarHatasi)
    }
  })
  it('düzeltmede şifre istenmez; durum formdan', () => {
    expect(kur({ ...form, sifre: '', aktif: false }, onceki).status).toBe(false)
  })
  it('giriş güvenliği ve erişim kısıtı yalnız yönetici ve yalnız değişen', () => {
    const g = kur(form, onceki)
    expect(g).not.toHaveProperty('girisGuvenligi')
    expect(g).not.toHaveProperty('erisimIpListesi')
    expect(g).not.toHaveProperty('erisimTakvimi')
    const d = kur({ ...form, girisGuvenligi: 'giriste-kod', ipSatirlari: ['1.1.1.1'], gunKutulari: ['08:00-18:00', '', '', '', '', '', ''] }, onceki)
    expect(d).toMatchObject({ girisGuvenligi: 'giriste-kod', erisimIpListesi: ['1.1.1.1'] })
    expect(d.erisimTakvimi).toHaveLength(1)
    const y = kur({ ...form, girisGuvenligi: 'giriste-kod', ipSatirlari: ['1.1.1.1'] }, onceki, false)
    expect(y).not.toHaveProperty('girisGuvenligi')
    expect(y).not.toHaveProperty('erisimIpListesi')
  })
  it('geçersiz IP ya da saat kaydı durdurur', () => {
    expect(() => kur({ ...form, ipSatirlari: ['x'] }, onceki)).toThrow(AyarHatasi)
    expect(() => kur({ ...form, gunKutulari: ['', '', '', '', '', '', ''] }, onceki)).toThrow(AyarHatasi)
  })
  it('giriş güvenliği PATCH', () => {
    const o = { girisGuvenligi: 'dogrulama-zorunlu' as const, guvenilirCihazIzni: true }
    expect(girisGuvenligiGirdisi(false, o, { girisGuvenligi: 'giriste-kod', guvenilirCihazIzni: false })).toEqual({})
    expect(girisGuvenligiGirdisi(true, o, { girisGuvenligi: 'dogrulama-zorunlu', guvenilirCihazIzni: false })).toEqual({ guvenilirCihazIzni: false })
    expect(girisGuvenligiGirdisi(true, null, { girisGuvenligi: 'standart', guvenilirCihazIzni: true })).toEqual({})
  })
})

import { kullaniciSuz } from './kullanici'
describe('kullanıcı liste süzgeci', () => {
  const a = { ...onceki, uid: '1', username: 'IŞIL', fullName: 'Işıl Öztürk', email: 'i@x.com', cepTel: '0555', status: true }
  const b = { ...onceki, uid: '2', username: 'veli', fullName: 'Veli', email: 'v@x.com', cepTel: '', status: false }
  it('Türkçe harf ve aksan duyarsız', () => {
    expect(kullaniciSuz([a, b], 'tumu', 'isil ozturk', 'tumu').map((k) => k.uid)).toEqual(['1'])
    expect(kullaniciSuz([a, b], 'kullanici', 'ışıl', 'tumu')).toHaveLength(1)
    expect(kullaniciSuz([a, b], 'email', 'v@', 'tumu').map((k) => k.uid)).toEqual(['2'])
  })
  it('durum süzgeci ve boş terim', () => {
    expect(kullaniciSuz([a, b], 'tumu', '', 'pasif').map((k) => k.uid)).toEqual(['2'])
    expect(kullaniciSuz([a, b], 'tumu', '', 'tumu')).toHaveLength(2)
  })
})
