import { describe, expect, it } from 'vitest'
import { basHarf, epostaDurumuCoz, hakAyniMi, hakCoz, kullaniciAyniMi, kullaniciCoz } from './baglam'
import { PROGRAM_POS } from '@/govde/yetki/mod'

const hamBaglam = {
  capabilities: ['ops.pos', 'ops.pos', 7, ''],
  readOnly: false,
  companyModules: ['foreign_currency', 'bilinmeyen'],
  emailStep: 3,
  maskedEmail: 'k***@ornek.com',
  lisansBitisi: new Date('2027-01-01T00:00:00Z'),
  erisimBitisi: null,
}

describe('oturum bağlamı çözümü', () => {
  it('kullanıcı kartı görünüm modeline iner; eksik alan boş/null olur', () => {
    const k = kullaniciCoz({ uid: 'u1', fullName: 'Ayşe Kasiyer', roleType: 3, emailConfirmed: false })
    expect(k).toEqual({
      uid: 'u1',
      kullaniciAdi: '',
      adSoyad: 'Ayşe Kasiyer',
      eposta: '',
      epostaDogrulandi: false,
      rolTipi: 3,
      magazaUid: '',
      varsayilanKasaUid: '',
      izinler: null,
      gerekceIzinleri: null,
    })
    const dolu = kullaniciCoz({ uid: 'u', storeUid: 's', username: 'kasiyer', email: 'a@b', fullName: 'A', roleType: 2, permissions: '{}', defaultPayAccountUid: 'k', reasonPermissions: '[]', emailConfirmed: true })
    expect(dolu.magazaUid).toBe('s')
    expect(dolu.varsayilanKasaUid).toBe('k')
    expect(dolu.izinler).toBe('{}')
    expect(kullaniciAyniMi(dolu, { ...dolu })).toBe(true)
    expect(kullaniciAyniMi(dolu, { ...dolu, adSoyad: 'B' })).toBe(false)
  })
  it('hak bağlamı yetenekten türer, bilinmeyen modül atılır', () => {
    const h = hakCoz(hamBaglam)
    expect(h.programlar & PROGRAM_POS).toBe(PROGRAM_POS)
    expect(h.yetenekler).toEqual(['ops.pos'])
    expect(h.firmaModulleri).toEqual(['foreign_currency'])
    expect(h.saltOkunur).toBe(false)
    expect(h.lisansBitisi?.toISOString()).toBe('2027-01-01T00:00:00.000Z')
    expect(hakCoz({ ...hamBaglam, readOnly: true }).saltOkunur).toBe(true)
  })
  it('aynılık sırasız liste ve tarih değeriyle karşılaştırılır', () => {
    const a = hakCoz(hamBaglam)
    const b = hakCoz({ ...hamBaglam, lisansBitisi: new Date('2027-01-01T00:00:00Z') })
    expect(hakAyniMi(a, b)).toBe(true)
    expect(hakAyniMi(a, hakCoz({ ...hamBaglam, erisimBitisi: new Date() }))).toBe(false)
    expect(hakAyniMi(a, hakCoz({ ...hamBaglam, companyModules: [] }))).toBe(false)
  })
  it('e-posta durumu ve baş harf', () => {
    expect(epostaDurumuCoz(hamBaglam)).toEqual({ adim: 'onerilen', maskeliEposta: 'k***@ornek.com' })
    expect(basHarf(' ilker')).toBe('İ')
    expect(basHarf('')).toBe('?')
  })
})
