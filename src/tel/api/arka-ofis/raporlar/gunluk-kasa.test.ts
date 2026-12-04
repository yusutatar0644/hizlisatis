// Günlük Kasa Raporu eşleyicisi ve arşiv biçimi — Hızlı Satış `RaporlarTesti` (SatisOzetiRaporu.Coz,
// WebKasaRaporuJson) örnekleri.
import { describe, expect, it } from 'vitest'
import { bosRapor, kasaRaporuJson } from './gunluk-kasa'
import { ornekSatis } from './test-ornegi'

describe('satisOzetiCoz', () => {
  it('para alanlarını Para, adetleri sayı olarak eşler; boş devir yokluktur', () => {
    const o = ornekSatis()
    expect(o.netCiro.metin()).toBe('1350')
    expect(o.netNakitAkisi.metin()).toBe('1300')
    expect(o.satisAdedi).toBe(12)
    expect(o.hesaplar).toHaveLength(2)
    expect(o.hesaplar[0]!.net.metin()).toBe('800')
    // Devir + Net = Kapanış; zincir gelmemişse (kasiyer süzgeci) NULL kalır.
    expect(o.hesaplar[0]!.devir!.topla(o.hesaplar[0]!.net).esit(o.hesaplar[0]!.kapanis!)).toBe(true)
    expect(o.hesaplar[1]!.devir).toBeNull()
    expect(o.hesaplar[1]!.kapanis).toBeNull()
    expect(o.hesapDetaylari[0]!.evrakAd).toBe('Nakit Tahsilat')
    expect(o.hesapDetaylari[1]!.adet).toBe(4)
    expect(o.fisler[1]!.iade).toBe(true)
    expect(new Date(o.fisler[0]!.zaman).getTime()).toBe(new Date('2026-09-15T10:00:00+03:00').getTime())
    expect(o.vardiyalar[1]!.kapanis).toBeNull()
    expect(o.vardiyalar[1]!.sayilan).toBeNull()
    expect(o.vardiyalar[0]!.fark!.metin()).toBe('-5')
    expect([o.askidaAdet, o.askidaTutar.metin(), o.silinenAdet, o.iptalFisAdet]).toEqual([10, '4912.45', 3, 1])
  })

  it('boş rapor sıfırdır, listeler boştur', () => {
    const b = bosRapor()
    expect(b.kart.sifirMi()).toBe(true)
    expect(b.fisler).toEqual([])
  })
})

describe('kasaRaporuJson', () => {
  it('web arşiv biçimi: para JSON sayısıdır, yokluk null, açık vardiyanın kapanışı boş metin', () => {
    const json = kasaRaporuJson(ornekSatis())
    expect(json).not.toContain('__para__')
    const o = JSON.parse(json)
    expect(o.nakit).toBe(900)
    expect(o.netPara).toBe(1300)
    expect(o.askidaTutar).toBe(4912.45)
    expect(o.fisSayisi).toBe(12)
    expect(o.dilimler).toEqual([])
    expect(o.hesaplar[0].devir).toBe(250)
    expect(o.hesaplar[1].devir).toBeNull()
    expect(o.vardiyalar[1].kapanis).toBe('')
    expect(o.vardiyalar[1].sayilan).toBeNull()
    expect(o.vardiyalar[0].fark).toBe(-5)
    expect(o.fisler[1]).toEqual({ docNum: 'MRK-POS-2', zaman: '2026-09-15T08:00:00.000Z', kasiyer: 'Ayşe', tutar: -50, iadeMi: true, odemeOzeti: 'Nakit' })
    expect(o.hesapDetaylari[0]).toMatchObject({ payAccountUid: 'h5', transType: 1046, adet: 12, tutar: 900 })
  })
})
