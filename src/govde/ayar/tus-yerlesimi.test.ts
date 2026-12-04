import { describe, expect, it } from 'vitest'
import {
  VARSAYILAN_TUS_YERLESIMI,
  dikeyOrtalanir,
  noktadakiler,
  tusDuzeniKur,
  tusDuzeniYerlesimi,
  tusYerlesimiAyristir,
  tusYerlesimiCoz,
  tusYerlesimiVarsayilanMi,
  tusYerlesimiYaz,
} from './tus-yerlesimi'

describe('tuş yerleşimi', () => {
  it('boş, bozuk ya da nesne olmayan JSON varsayılana düşer', () => {
    expect(tusYerlesimiAyristir('')).toBeNull()
    expect(tusYerlesimiAyristir('{bozuk')).toBeNull()
    expect(tusYerlesimiAyristir('[1]')).toBeNull()
    expect(tusYerlesimiCoz('')).toBe(VARSAYILAN_TUS_YERLESIMI)
  })

  it('varsayılan yazımı web ile aynı anahtar sırasındadır ve gidiş-dönüş eşittir', () => {
    const json = tusYerlesimiYaz(VARSAYILAN_TUS_YERLESIMI)
    expect(json).toBe(
      '{"resim":{"goster":true,"konum":"ust","bosluk":0,"sira":1},"ad":{"goster":true,"konum":"alt","bosluk":0,"sira":1},"detay":{"goster":true,"konum":"alt","bosluk":0,"sira":2},"fiyat":{"goster":true,"konum":"alt","bosluk":0,"sira":3},"resimBoyu":45}',
    )
    expect(tusYerlesimiAyristir(json)).toEqual(VARSAYILAN_TUS_YERLESIMI)
    expect(tusYerlesimiVarsayilanMi(VARSAYILAN_TUS_YERLESIMI)).toBe(true)
  })

  it('alanlar kıstırılır: boşluk 0-24, sıra 1-9, resim boyu 10-100', () => {
    const y = tusYerlesimiCoz('{"ad":{"goster":false,"konum":"sag","bosluk":99,"sira":0},"resimBoyu":5}')
    expect(y.ad).toEqual({ goster: false, konum: 'sag', bosluk: 24, sira: 1 })
    expect(y.resimBoyu).toBe(10)
  })

  it('kaplayan konum yazıya yazılmışsa orta noktaya iner, resimde kalır', () => {
    const y = tusYerlesimiCoz('{"resim":{"konum":"zemin"},"ad":{"konum":"kapla"}}')
    expect(y.resim.konum).toBe('zemin')
    expect(y.ad.konum).toBe('orta')
  })

  it('eski yığın biçimi (hiza + dikey) dokuz noktaya çevrilir', () => {
    const y = tusYerlesimiCoz('{"dikey":"alt","ad":{"hiza":"sol"},"detay":{"hiza":"orta"},"fiyat":{"hiza":"sag"},"resim":{"hiza":"kapla"}}')
    expect(y.ad.konum).toBe('sol-alt')
    expect(y.detay.konum).toBe('alt')
    expect(y.fiyat.konum).toBe('sag-alt')
    expect(y.resim.konum).toBe('kapla')
  })

  it('noktadaki öğeler görünür olanlar, sıra ile', () => {
    const y = tusYerlesimiCoz('{"ad":{"sira":3},"detay":{"sira":1},"fiyat":{"goster":false}}')
    expect(noktadakiler(y, 'alt')).toEqual(['detay', 'ad'])
    expect(noktadakiler(y, 'ust')).toEqual(['resim'])
  })

  it('tek dikey banda düşen blok ortalanır; kaplayan resimde ortalanmaz', () => {
    expect(dikeyOrtalanir(VARSAYILAN_TUS_YERLESIMI, false, true, true)).toBe(true)
    expect(dikeyOrtalanir(VARSAYILAN_TUS_YERLESIMI, true, true, true)).toBe(false)
    expect(dikeyOrtalanir(tusYerlesimiCoz('{"resim":{"konum":"zemin"}}'), true, true, true)).toBe(false)
  })

  it('düzen penceresi resim öğesini ve resim boyunu mevcut düzenden AYNEN taşır', () => {
    const mevcut = tusYerlesimiCoz('{"resim":{"goster":true,"konum":"kapla","bosluk":4,"sira":2},"resimBoyu":70,"ad":{"konum":"ust"}}')
    const n = { ...tusDuzeniKur(mevcut), fiyatKonum: 'sag-alt' as const, fiyatBosluk: 3.4, adGoster: false }
    const y = tusDuzeniYerlesimi(n, mevcut)
    expect(y.resim).toEqual(mevcut.resim)
    expect(y.resimBoyu).toBe(70)
    expect(y.fiyat).toMatchObject({ konum: 'sag-alt', bosluk: 3 })
    expect(y.ad.goster).toBe(false)
    expect(y.ad.konum).toBe('ust')
  })

  it('düzen değişmediyse varsayılan sayılır ve boş yazılabilir', () => {
    const y = tusDuzeniYerlesimi(tusDuzeniKur(VARSAYILAN_TUS_YERLESIMI), VARSAYILAN_TUS_YERLESIMI)
    expect(tusYerlesimiVarsayilanMi(y)).toBe(true)
  })
})
