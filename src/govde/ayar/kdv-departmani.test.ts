import { describe, expect, it } from 'vitest'
import { kdvEtiketi, kdvGirdisi, kdvKullanimMetni, kdvOranCoz, kdvOranMetni, oranDegisiyor, yeniKdvDepartmani } from './kdv-departmani'

describe('KDV departmanı', () => {
  it('yeni departman %20 ile doğar', () => {
    expect(yeniKdvDepartmani().oran).toBe(20)
  })

  it('etiket tek biçimdir: ad %oran, ad boşsa %oran', () => {
    expect(kdvEtiketi({ ad: 'Tekel', oran: 0 })).toBe('Tekel %0')
    expect(kdvEtiketi({ ad: '  ', oran: 1 })).toBe('%1')
    expect(kdvEtiketi({ ad: 'KDV %20', oran: 1 })).toBe('KDV %20 %1')
  })

  it('oran 0-99 tam sayıdır', () => {
    const d = { ...yeniKdvDepartmani(), ad: ' Genel ', kod: ' g1 ' }
    expect(kdvGirdisi({ ...d, oran: 99 })).toEqual({ uid: '', vatName: 'Genel', vatCode: 'g1', vatRate: 99 })
    expect(() => kdvGirdisi({ ...d, oran: 100 })).toThrow('KDV oranı 0-99 arası tam sayı olmalı.')
    expect(() => kdvGirdisi({ ...d, oran: -1 })).toThrow('0-99')
    expect(() => kdvGirdisi({ ...d, oran: 1.5 })).toThrow('0-99')
  })

  it('oran değişimi yalnız kayıtlı departmanda söylenir', () => {
    expect(oranDegisiyor({ ...yeniKdvDepartmani(), oran: 10 })).toBe(false)
    expect(oranDegisiyor({ ...yeniKdvDepartmani(), uid: 'x', oran: 10, ilkOran: 20 })).toBe(true)
    expect(oranDegisiyor({ ...yeniKdvDepartmani(), uid: 'x' })).toBe(false)
  })

  it('metinler', () => {
    expect(kdvOranMetni({ oran: 8 })).toBe('%8')
    expect(kdvKullanimMetni({ kullanim: 3 })).toBe('3 kart')
    expect(kdvKullanimMetni({ kullanim: 0 })).toBe('—')
    expect(kdvOranCoz(' 18 ')).toBe(18)
    expect(kdvOranCoz('1,5')).toBeNull()
  })
})
