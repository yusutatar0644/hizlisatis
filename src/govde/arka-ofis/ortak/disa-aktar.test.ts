import { describe, expect, it } from 'vitest'
import { csvMetni, disaAktarimDosyasi, excelHtml } from './disa-aktar'

describe('dışa aktarım', () => {
  const tablo = { basliklar: ['Kod', 'Ad'], satirlar: [['A1', 'Su; 0,5 L'], ['B"2', 'Çay']] }

  it('CSV BOM, noktalı virgül ve tırnak kaçışıyla yazılır', () => {
    expect(csvMetni(tablo)).toBe('﻿Kod;Ad\r\nA1;"Su; 0,5 L"\r\n"B""2";Çay\r\n')
  })

  it('Excel HTML kaçışlı tablo üretir', () => {
    const h = excelHtml({ basliklar: ['<a>'], satirlar: [['x&y']] })
    expect(h).toContain('<th>&lt;a&gt;</th>')
    expect(h).toContain('<td>x&amp;y</td>')
  })

  it('uzantı türe göre seçilir', () => {
    expect(disaAktarimDosyasi(tablo, true).uzanti).toBe('xls')
    expect(disaAktarimDosyasi(tablo, false).uzanti).toBe('csv')
  })
})
