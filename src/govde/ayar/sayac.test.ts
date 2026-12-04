import { describe, expect, it } from 'vitest'
import { sayacGirdisi, sayacOrnegi, sayacSayisi, yeniSayac } from './sayac'

describe('kart sayaçları', () => {
  it('yeni sayaç web gibi artışlı doğar ve girdi kurulur', () => {
    const s = { ...yeniSayac(), ad: ' Cari ', onek: ' CR-', sonraki: 7, dolgu: 4 }
    expect(sayacGirdisi(s)).toEqual({ counterType: 20, name: 'Cari', prefix: 'CR-', value: 7, padding: 4, postIncrement: true, active: true })
  })

  it('kayıttaki post_increment geri yazılır', () => {
    expect(sayacGirdisi({ ...yeniSayac(), uid: 'u', ad: 'A', sonradanArtir: false }).postIncrement).toBe(false)
  })

  it('ad boş ve sıradaki numara 1 den küçük reddedilir; dolgu 0-12 arasına kıstırılır', () => {
    expect(() => sayacGirdisi({ ...yeniSayac(), ad: '  ' })).toThrow('Sayaç adı boş olamaz.')
    expect(() => sayacGirdisi({ ...yeniSayac(), ad: 'A', sonraki: 0 })).toThrow("Sıradaki numara 1'den küçük olamaz.")
    expect(sayacGirdisi({ ...yeniSayac(), ad: 'A', dolgu: 99 }).padding).toBe(12)
    expect(sayacGirdisi({ ...yeniSayac(), ad: 'A', dolgu: -3 }).padding).toBe(0)
  })

  it('örnek: önek + dolgulu numara', () => {
    expect(sayacOrnegi({ onek: 'CR-', sonraki: 7, dolgu: 4 })).toBe('CR-0007')
    expect(sayacOrnegi({ onek: '', sonraki: 12345, dolgu: 3 })).toBe('12345')
  })

  it('sayı hücresi', () => {
    expect(sayacSayisi(' 15 ')).toBe(15)
    expect(sayacSayisi('1,2')).toBeNull()
  })
})
