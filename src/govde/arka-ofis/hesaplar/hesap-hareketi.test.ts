import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import {
  bacakKurMetni,
  bacakTutarMetni,
  dekontGuncellemeIstegi,
  dekontIstegi,
  tanimKuru,
  virmanIstegi,
  virmanKurlariniUyarla,
  virmanKurTohumu,
  virmanYabanciParalari,
  type DekontGirdisi,
  type KurTanimi,
  type VirmanGirdisi,
} from './hesap-hareketi'

const P = (s: string) => Para.oku(s)
const kurlar: KurTanimi = new Map([
  [2, { alis: P('41.5'), satis: P('42') }],
  [3, { alis: null, satis: P('45') }],
])

const dekont = (o: Partial<DekontGirdisi> = {}): DekontGirdisi => ({
  hesapUid: 'k1',
  giris: true,
  tutar: P('100.005'),
  aciklama: 'a',
  tarih: '2026-12-04',
  paraKodu: 1,
  kur: P('1'),
  ...o,
})

describe('dekont', () => {
  it('tanım kuru: giriş satış, çıkış alış; TL ve tanımsız 1', () => {
    expect(tanimKuru(2, true, kurlar).metin()).toBe('42')
    expect(tanimKuru(2, false, kurlar).metin()).toBe('41.5')
    expect(tanimKuru(3, false, kurlar).metin()).toBe('1')
    expect(tanimKuru(1, true, kurlar).metin()).toBe('1')
    expect(tanimKuru(0, true, kurlar).metin()).toBe('1')
  })

  it('istek: tutar kuruşa yuvarlanır, TL kuru 1', () => {
    expect(dekontIstegi(dekont())).toEqual({ payAccountUid: 'k1', entry: true, issueDate: '2026-12-04', docNum: '', amount: '100.01', curCode: 1, exchRate: 1, description: 'a' })
    expect(dekontIstegi(dekont({ paraKodu: 2, kur: P('42') })).exchRate).toBe(42)
  })

  it('hesapsız ya da sıfır tutar reddedilir (uyarı)', () => {
    expect(() => dekontIstegi(dekont({ hesapUid: ' ' }))).toThrow('Kasa/banka hesabı seçilmeli.')
    const e = (() => {
      try {
        dekontIstegi(dekont({ tutar: Para.SIFIR }))
      } catch (x) {
        return x as Error
      }
    })()
    expect(e?.message).toBe('Tutar sıfırdan büyük olmalı.')
    expect(e?.name).toBe('DogrulamaHatasi')
  })

  it('düzeltme: no, para, kur, revizyon ve etiketler okunandan gider; yön değişemez', () => {
    const okunan = { transUid: 't1', docNum: 'D-1', entry: true, curCode: 2, exchRate: 40, documentRevision: 3n, tags: [{ slot: 1, valueUid: 'v' }] }
    expect(dekontGuncellemeIstegi(okunan, dekont({ tutar: P('5'), aciklama: 'yeni' }))).toEqual({
      transUid: 't1',
      issueDate: '2026-12-04',
      docNum: 'D-1',
      amount: '5',
      curCode: 2,
      exchRate: 40,
      description: 'yeni',
      documentRevision: 3n,
      tags: [{ slot: 1, valueUid: 'v' }],
    })
    expect(() => dekontGuncellemeIstegi(okunan, dekont({ giris: false }))).toThrow('yönü değişemez')
    expect(() => dekontGuncellemeIstegi({ ...okunan, documentRevision: 0n }, dekont())).toThrow('revizyonu')
  })
})

describe('virman', () => {
  const g = (o: Partial<VirmanGirdisi> = {}): VirmanGirdisi => ({
    kaynakUid: 'k1',
    hedefUid: 'b1',
    tutar: P('250'),
    islemParaKodu: 0,
    aciklama: '',
    tarih: '2026-12-04',
    evrakNo: ' V-1 ',
    evrakKurlari: new Map([
      [3, P('45.25')],
      [2, P('0')],
      [1, P('1')],
    ]),
    istemciUid: 'i1',
    ...o,
  })

  it('istek: tek tutar, işlem dövizi, sıfır ve TL kuru gönderilmez', () => {
    expect(virmanIstegi(g())).toEqual({
      fromPayAccountUid: 'k1',
      toPayAccountUid: 'b1',
      issueDate: '2026-12-04',
      docNum: 'V-1',
      amount: '250',
      curCode: 1,
      description: '',
      clientUid: 'i1',
      exchRates: [{ curCode: 3, exchRate: 45.25, exchRateText: '45.25' }],
    })
  })

  it('doğrulama', () => {
    expect(() => virmanIstegi(g({ hedefUid: '' }))).toThrow('Giriş hesabı seçilmeli.')
    expect(() => virmanIstegi(g({ hedefUid: 'k1' }))).toThrow('farklı olmalı')
    expect(() => virmanIstegi(g({ tutar: Para.SIFIR }))).toThrow('sıfırdan büyük')
    expect(() => virmanIstegi(g({ evrakKurlari: new Map([[2, P('-1')]]) }))).toThrow('negatif')
  })

  it('kur tohumu alış kuruyla; yabancı paralar tekil', () => {
    expect([...virmanKurTohumu(2, 3, kurlar).entries()].map(([k, v]) => [k, v.metin()])).toEqual([[2, '41.5']])
    expect(virmanYabanciParalari(0, 2)).toEqual([2])
    expect(virmanYabanciParalari(2, 2)).toEqual([2])
  })

  it('giriş hesabı değişince kalan para korunur, yeni para tohumlanır; döviz kapalıysa kur yok', () => {
    const mevcut = new Map([[3, P('46')]])
    const yeni = virmanKurlariniUyarla(mevcut, 3, 2, kurlar, true)
    expect([...yeni.entries()].map(([k, v]) => [k, v.metin()])).toEqual([
      [3, '46'],
      [2, '41.5'],
    ])
    expect(virmanKurlariniUyarla(mevcut, 3, 2, kurlar, false).size).toBe(0)
  })

  it('önizleme bacağı metni çevirmeden yazılır', () => {
    const b = { tutar: P('18.5'), para: 3, kur: P('45.25') }
    expect(bacakTutarMetni(b, 2, 'EUR')).toBe('18,50 EUR')
    expect(bacakKurMetni(b)).toBe('45,25')
    expect(bacakKurMetni({ ...b, para: 1 })).toBeNull()
  })
})
