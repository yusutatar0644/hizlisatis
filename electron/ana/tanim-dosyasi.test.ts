import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { tanimDosyasiOku, tanimMetniCoz } from './tanim-dosyasi'

describe('tanım dosyası', () => {
  it('anahtar=değer okunur; yorum, boş satır, tırnak ve export yok sayılır', () => {
    const r = tanimMetniCoz('﻿# firma\n\nexport SUNUCU = "https://firma.ornek.test"  \n')
    expect(r.tanimlar).toEqual({ sunucu: 'https://firma.ornek.test' })
    expect(r.uyarilar).toEqual([])
  })

  it('tırnaksız değerde satır sonu yorumu atılır; URL içindeki # korunur', () => {
    expect(tanimMetniCoz('sunucu=https://a.test # yorum').tanimlar.sunucu).toBe('https://a.test')
    expect(tanimMetniCoz('sunucu=https://a.test/#x').tanimlar.sunucu).toBe('https://a.test/#x')
  })

  it('bilinmeyen anahtar ve bozuk satır uyarı verir, değeri alınmaz', () => {
    const r = tanimMetniCoz('parola=gizli\nbozuk satir\nsunucu=https://a.test\nsunucu=https://b.test')
    expect(r.tanimlar).toEqual({ sunucu: 'https://b.test' })
    expect(r.uyarilar).toHaveLength(3)
    // Uyarı değeri taşımaz (günlüğe sır düşmez).
    expect(r.uyarilar.join(' ')).not.toContain('gizli')
  })

  it('ilk var olan dosya okunur; hiçbiri yoksa dosya null', () => {
    const d = mkdtempSync(join(tmpdir(), 'hizlipos-tanim-'))
    const a = join(d, 'a.env')
    const b = join(d, 'b.env')
    writeFileSync(b, 'sunucu=https://b.test\n')
    expect(tanimDosyasiOku([a, b])).toMatchObject({ dosya: b, tanimlar: { sunucu: 'https://b.test' } })
    writeFileSync(a, 'sunucu=https://a.test\n')
    expect(tanimDosyasiOku([a, b]).dosya).toBe(a)
    expect(tanimDosyasiOku([join(d, 'yok.env')])).toMatchObject({ dosya: null, tanimlar: {} })
  })
})
