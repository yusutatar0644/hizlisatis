import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { HATA_BEKLEYEN_SINIRI, YerelDepo } from './depo'

const dizin = () => mkdtempSync(join(tmpdir(), 'hizlipos-depo-'))

describe('yerel depo (Y4)', () => {
  it('yeni dosyayı açar, şemayı kurar, ayar ve sepet yazar', () => {
    const d = new YerelDepo(join(dizin(), 'a', 'hizlipos.db'))
    expect(d.durum.saglam).toBe(true)
    d.ayarYaz('cihaz.yazici', '{"dil":"EscPosMetin"}')
    expect(d.ayarOku('cihaz.yazici')).toBe('{"dil":"EscPosMetin"}')
    expect(d.ayarlarOnekle('cihaz.')).toEqual({ 'cihaz.yazici': '{"dil":"EscPosMetin"}' })
    d.sepetYaz('1', '{"satirlar":[]}')
    expect(d.sepetler()).toEqual([{ sekme: '1', govde: '{"satirlar":[]}' }])
    d.sepetYaz('1', null)
    expect(d.sepetler()).toEqual([])
    d.kapat()
  })

  it('yeniden açılışta şema göçü tekrar koşmaz, veri kalır', () => {
    const yol = join(dizin(), 'hizlipos.db')
    const a = new YerelDepo(yol)
    a.ayarYaz('x', '1')
    a.kapat()
    const b = new YerelDepo(yol)
    expect(b.durum.saglam).toBe(true)
    expect(b.ayarOku('x')).toBe('1')
    b.kapat()
  })

  it('bozuk dosyada satış başlamaz ve dosya silinmez', () => {
    const yol = join(dizin(), 'hizlipos.db')
    const bozuk = Buffer.from('bu bir sqlite dosyası değil'.repeat(200))
    writeFileSync(yol, bozuk)
    const d = new YerelDepo(yol)
    expect(d.durum.saglam).toBe(false)
    expect(d.durum.neden).toMatch(/Yerel veri dosyası/)
    expect(existsSync(yol)).toBe(true)
    expect(readFileSync(yol).equals(bozuk)).toBe(true)
    expect(() => d.ayarOku('x')).toThrow()
  })

  it('bekleyen hata tekilleşir ve üst sınırı aşmaz (Y7)', () => {
    const d = new YerelDepo(join(dizin(), 'hizlipos.db'))
    d.hataEkle('a|b', '{}')
    d.hataEkle('a|b', '{}')
    expect(d.bekleyenHatalar()).toHaveLength(1)
    expect(d.bekleyenHatalar()[0].adet).toBe(2)
    for (let i = 0; i < HATA_BEKLEYEN_SINIRI + 10; i++) d.hataEkle('h' + i, '{}')
    expect(d.bekleyenHatalar(1000)).toHaveLength(HATA_BEKLEYEN_SINIRI)
    d.kapat()
  })
})
