import { describe, expect, it } from 'vitest'
import { demetAc } from '@/govde/ayar/demet'
import { BOS_TAHSILAT_FORM_AYARI, tahsilatFormAyariOku, kisaListe } from '../tahsilat/tahsilat-formu'
import { listeyiDegistir, tahsilatFormAyariYaz, yildiziDegistir } from './tahsilat-form-ayari-kurali'

describe('tahsilat form ayarı kuralları', () => {
  it('hesabı listeye alır ve çıkarır', () => {
    const a = listeyiDegistir(BOS_TAHSILAT_FORM_AYARI, true, 'k1')
    expect(a.nakitHesaplar).toEqual(['k1'])
    expect(listeyiDegistir(a, true, 'k1').nakitHesaplar).toEqual([])
    expect(listeyiDegistir(a, false, 'b1').bankaHesaplar).toEqual(['b1'])
  })

  it('yıldızlı hesap listeden çıkarsa yıldız düşer; öteki hesapta yıldız korunur', () => {
    let a = yildiziDegistir(BOS_TAHSILAT_FORM_AYARI, true, 'k1')
    a = listeyiDegistir(a, true, 'k2')
    expect(listeyiDegistir(a, true, 'k2').varsayilanNakit).toBe('k1')
    expect(listeyiDegistir(a, true, 'k1').varsayilanNakit).toBe('')
  })

  it('yıldızlamak hesabı listeye de alır; ikinci kez yıldızlamak yıldızı kaldırır ama listede bırakır', () => {
    const a = yildiziDegistir(BOS_TAHSILAT_FORM_AYARI, false, 'b1')
    expect(a).toMatchObject({ bankaHesaplar: ['b1'], varsayilanBanka: 'b1' })
    expect(yildiziDegistir(a, false, 'b1')).toMatchObject({ bankaHesaplar: ['b1'], varsayilanBanka: '' })
  })

  it('nakit ve banka bağımsızdır', () => {
    const a = yildiziDegistir(yildiziDegistir(BOS_TAHSILAT_FORM_AYARI, true, 'k1'), false, 'b1')
    expect(a).toMatchObject({ nakitHesaplar: ['k1'], varsayilanNakit: 'k1', bankaHesaplar: ['b1'], varsayilanBanka: 'b1' })
  })

  it('boş seçim hesapların tamamını gösterir; seçim sırasını korur', () => {
    const h = [{ uid: 'a' }, { uid: 'b' }, { uid: 'c' }]
    expect(kisaListe(h, [])).toEqual(h)
    expect(kisaListe(h, ['c', 'a']).map((x) => x.uid)).toEqual(['c', 'a'])
  })

  it('yazım yalnız dört anahtarı değiştirir; tanınmayan anahtarlar korunur ve okunabilir', () => {
    const kok = demetAc(JSON.stringify({ TahsilatFormu: { Yabanci: 1 }, Teraziler: [1, 2] }))
    const ayar = yildiziDegistir(listeyiDegistir(BOS_TAHSILAT_FORM_AYARI, true, 'k2'), true, 'k1')
    tahsilatFormAyariYaz(kok, ayar)
    expect(kok.Teraziler).toEqual([1, 2])
    expect((kok.TahsilatFormu as Record<string, unknown>).Yabanci).toBe(1)
    expect(tahsilatFormAyariOku(JSON.stringify(kok))).toEqual(ayar)
  })
})
