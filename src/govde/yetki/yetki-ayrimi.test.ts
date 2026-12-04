import { expect, it } from 'vitest'
import { baskaMagazaEvrakIzniVar, yetkiDegerlendirici } from './yetkiler'
it('eski geniş izinler yeni hakları otomatik açmaz', () => {
 const can = yetkiDegerlendirici(3, '["partner.write","product.write","invoice.write"]')
 expect(can('customer.create')).toBe(false)
 expect(can('partner.write')).toBe(false)
 expect(can('product.write')).toBe(false)
 expect(can('invoice.write')).toBe(false)
})
it('yeni haklar genel ekrana girişi sağlar, diğer aileyi ve eylemi açmaz', () => {
 const can = yetkiDegerlendirici(3, '["supplier.list","supplier.create"]')
 expect(can('partner.read')).toBe(true)
 expect(can('partner.write')).toBe(true)
 expect(can('supplier.create')).toBe(true)
 expect(can('supplier.update')).toBe(false)
 expect(can('customer.create')).toBe(false)
})
it('başka mağaza adına evrak izni Admin dışında açık atama ister', () => {
 expect(baskaMagazaEvrakIzniVar(1, '[]')).toBe(true)
 expect(baskaMagazaEvrakIzniVar(2, '[]')).toBe(false)
 expect(baskaMagazaEvrakIzniVar(3, '["invoice.sales"]')).toBe(false)
 expect(baskaMagazaEvrakIzniVar(3, '["document.other_store"]')).toBe(true)
 expect(baskaMagazaEvrakIzniVar(2, '["document.other_store"]')).toBe(true)
})
