import { describe, expect, it } from 'vitest'
import { PROGRAM_POS } from './mod'
import { KULLANICI_YETKISI, ROL, gerekceGerekli, yetkili } from './yetki'
import { yetenekPolitikasiCoz } from './yetenek-politikasi'

const pos = yetenekPolitikasiCoz(['ops.pos'])
const baglam = { programlar: pos.programlar, moduller: pos.moduller, saltOkunur: false }

describe('kullanıcı yetkisi', () => {
  it('yönetici her koda sahiptir, personel yalnız listesine', () => {
    expect(pos.programlar & PROGRAM_POS).toBe(PROGRAM_POS)
    expect(yetkili({ roleType: ROL.Admin }, KULLANICI_YETKISI.PosFisIptal, baglam)).toBe(true)
    expect(yetkili({ roleType: ROL.MagazaYoneticisi }, KULLANICI_YETKISI.PosSatirSil, baglam)).toBe(true)
    const personel = { roleType: ROL.Personel, permissions: '["pos.delete"]' }
    expect(yetkili(personel, KULLANICI_YETKISI.PosSatirSil, baglam)).toBe(true)
    expect(yetkili(personel, KULLANICI_YETKISI.PosFisIptal, baglam)).toBe(false)
    expect(yetkili(null, KULLANICI_YETKISI.PosFisIptal, baglam)).toBe(false)
  })

  it('bilinmeyen program her kodu kapatır; salt okumada yazma kapalıdır', () => {
    expect(yetkili({ roleType: ROL.Admin }, KULLANICI_YETKISI.PosFisIptal, { programlar: 0, moduller: [], saltOkunur: false })).toBe(false)
    expect(yetkili({ roleType: ROL.Admin }, KULLANICI_YETKISI.PosFisIptal, { ...baglam, saltOkunur: true })).toBe(false)
  })

  it('gerekçe işareti ayrı listedir', () => {
    const k = { roleType: ROL.Personel, permissions: '["pos.delete"]', reasonPermissions: '["pos.delete"]' }
    expect(gerekceGerekli(k, 'pos.delete')).toBe(true)
    expect(gerekceGerekli(k, 'pos.void')).toBe(false)
  })
})
