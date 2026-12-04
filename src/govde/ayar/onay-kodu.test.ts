import { describe, expect, it } from 'vitest'
import { AyarHatasi } from './hata'
import { bosOnayAyari, onayAyarGirdisi, onayAyariOku, onayGorunurlugu, type OnayAyari, type OnayAyariTel } from './onay-kodu'

const tel = (o: Partial<OnayAyariTel> = {}): OnayAyariTel => ({
  source: 1,
  hasCode: true,
  otpChannel: 2,
  recipientMode: 'actor',
  recipientEmail: 'a@b.c',
  recipientChatId: '77',
  recipientPhone: '555',
  ops: { documentDelete: true, documentUpdate: false, documentVoid: true, cardDelete: false, vatRateChange: true, posLineVoid: false, posReceiptVoid: true },
  ...o,
})

describe('onay kodu ayarı', () => {
  it('telden okunur; kaynak 0–2 ile sınırlanır, kod asla dönmez', () => {
    const a = onayAyariOku(tel({ source: 9, otpChannel: 7 }))
    expect(a).toMatchObject({ kaynak: 2, kanal: 1, alici: 'isleyen', kodTanimli: true, sabitKod: '', belgeSilme: true, posFisIptali: true, kdvOrani: true })
  })

  it('girdi: bir yazma ayar alanlarının hepsini taşır', () => {
    const a: OnayAyari = { ...onayAyariOku(tel()), sabitKod: ' 1234 ' }
    expect(onayAyarGirdisi(a)).toEqual({
      source: 1,
      code: '1234',
      otpChannel: 2,
      recipientMode: 'actor',
      recipientEmail: 'a@b.c',
      recipientChatId: '77',
      recipientPhone: '555',
      ops: { documentDelete: true, documentUpdate: false, documentVoid: true, cardDelete: false, vatRateChange: true, posLineVoid: false, posReceiptVoid: true },
    })
  })

  it('sabit kod tanımsızsa en az 4 karakter ister; tanımlıysa boş bırakılabilir', () => {
    const yeni: OnayAyari = { ...bosOnayAyari(), kaynak: 1, sabitKod: '123' }
    expect(() => onayAyarGirdisi(yeni)).toThrow(AyarHatasi)
    expect(() => onayAyarGirdisi({ ...yeni, kodTanimli: true, sabitKod: '' })).not.toThrow()
  })

  it('tek kullanımlık kodda yönetici hedefi kanala göre zorunlu', () => {
    const otp: OnayAyari = { ...bosOnayAyari(), kaynak: 2, alici: 'yonetici', kanal: 2 }
    expect(() => onayAyarGirdisi(otp)).toThrow(AyarHatasi)
    expect(() => onayAyarGirdisi({ ...otp, yoneticiTelegram: '5' })).not.toThrow()
    expect(() => onayAyarGirdisi({ ...otp, alici: 'isleyen' })).not.toThrow()
  })

  it('görünürlük: kaynağa, kanala ve alıcıya göre', () => {
    const g = onayGorunurlugu({ ...bosOnayAyari(), kaynak: 2, alici: 'yonetici', kanal: 3 }, true)
    expect(g).toMatchObject({ kodGorunur: false, kanalGorunur: true, yoneticiHedefleriGorunur: true, isleyenNotuGorunur: false, telefonZorunlu: true, epostaZorunlu: false, kutularEtkin: true, kodYokUyarisi: false })
    const k = onayGorunurlugu({ ...bosOnayAyari(), kaynak: 0 }, true)
    expect(k.kutularEtkin).toBe(false)
    const sabit = bosOnayAyari()
    sabit.kaynak = 1
    expect(onayGorunurlugu(sabit, true).kodYokUyarisi).toBe(true)
    expect(onayGorunurlugu(sabit, false).kodYokUyarisi).toBe(false)
    expect(onayGorunurlugu({ ...sabit, kodTanimli: true }, true).kodYokUyarisi).toBe(false)
  })
})
