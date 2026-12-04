// @vitest-environment happy-dom
// Dizayn pencereleri: her pencere açılır, araç kutusundan öğe eklenir, kaydedilir; sunucu çağrıları
// tel modülünden sahtelenir (sorgu anahtarları gerçek).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ciz, tikla, yaz, type Cizim } from '@/kabuk/arka-ofis/ortak/test-araclari'
import { evrakDuzenJson } from '@/govde/dizayn/evrak-tasarimcisi'
import { fisYeniTasarim } from '@/govde/dizayn/fis-tasarim-json'
import { varsayilanEvrakTasarim } from '@/govde/evrak/tasarim'
import { fisSablonYaz } from '@/govde/fis/cizim/fis-sablon'
import type { TasarimKaydi } from '@/tel/api/dizayn/sablon'
import { t } from '@/metin'

const s = vi.hoisted(() => ({
  fisSablonlari: vi.fn(),
  fisSablonKaydet: vi.fn(),
  evrakSablonlari: vi.fn(),
  evrakSablonKaydet: vi.fn(),
  sor: vi.fn(),
}))

vi.mock('@/tel/api/dizayn/sablon', async (orijinal) => ({
  ...(await orijinal<typeof import('@/tel/api/dizayn/sablon')>()),
  fisSablonlari: s.fisSablonlari,
  fisSablonKaydet: s.fisSablonKaydet,
  fisSablonVarsayilanYap: vi.fn(),
  fisSablonSil: vi.fn(),
  evrakSablonlari: s.evrakSablonlari,
  evrakSablonKaydet: s.evrakSablonKaydet,
  evrakSablonVarsayilanYap: vi.fn(),
  evrakSablonSil: vi.fn(),
  merkezSablonlari: vi.fn().mockResolvedValue([]),
}))
vi.mock('@/bilesen', async (orijinal) => ({ ...(await orijinal<typeof import('@/bilesen')>()), sor: s.sor }))

import FisTasarimPenceresi from './fis/FisTasarimPenceresi'
import EvrakTasarimcisiPenceresi from './evrak/EvrakTasarimcisiPenceresi'
import MakbuzTasarimcisiPenceresi from './makbuz/MakbuzTasarimcisiPenceresi'
import { cihazMetni } from './evrak/RuloBelgeKipi'
import { FIS_VARSAYILANI } from '@/govde/yazdirma'

/** Metni tam olarak bu olan düğme ("Metin" ile "+ Metin" karışmasın). */
const tamDugme = (metin: string) => Array.from(document.querySelectorAll('button')).find((b) => (b.textContent ?? '').trim() === metin) ?? null
const girdi = (etiket: string) => document.querySelector<HTMLInputElement>(`input[aria-label="${etiket}"]`)
const secim = (etiket: string) => document.querySelector<HTMLSelectElement>(`select[aria-label="${etiket}"]`)

async function sec(e: HTMLSelectElement | null, deger: string, c: Cizim) {
  if (!e) throw new Error('seçim yok')
  const { act } = await import('react')
  await act(async () => {
    e.value = deger
    e.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await c.bosalt()
}

let cizim: Cizim | null = null
beforeEach(() => {
  for (const f of Object.values(s)) f.mockReset()
  s.sor.mockResolvedValue(true)
})
afterEach(() => {
  cizim?.kaldir()
  cizim = null
})

describe('FisTasarimPenceresi', () => {
  it('açılır, satır eklenir, kaydedilir', async () => {
    const kayit: TasarimKaydi = { uid: 'f1', ad: 'Satış fişi', varsayilan: true, tasarim: fisSablonYaz(fisYeniTasarim('satis')) }
    s.fisSablonlari.mockResolvedValue([kayit])
    s.fisSablonKaydet.mockResolvedValue('f1')
    cizim = await ciz(<FisTasarimPenceresi kapat={() => {}} secenek="satis" />)
    expect(s.fisSablonlari).toHaveBeenCalledWith('pos_receipt')
    const once = document.querySelectorAll('[data-fis-satiri]').length
    await tikla(tamDugme(t('FisTasarim.Arac.Metin')))
    expect(document.querySelectorAll('[data-fis-satiri]').length).toBe(once + 1)
    await tikla(tamDugme(t('FisTasarim.Kaydet')))
    await cizim.bosalt()
    expect(s.fisSablonKaydet).toHaveBeenCalledTimes(1)
    const [aile, uid, ad, varsayilan, tasarim] = s.fisSablonKaydet.mock.calls[0]!
    expect([aile, uid, ad, varsayilan]).toEqual(['pos_receipt', 'f1', 'Satış fişi', true])
    expect(tasarim).not.toBe(kayit.tasarim)
  })

  it('askı fişi kendi ailesini okur ve varsayılan tasarımla açılır', async () => {
    s.fisSablonlari.mockResolvedValue([])
    cizim = await ciz(<FisTasarimPenceresi kapat={() => {}} secenek="aski" />)
    expect(s.fisSablonlari).toHaveBeenCalledWith('pos_suspended_receipt')
  })
})

describe('EvrakTasarimcisiPenceresi', () => {
  it('açılır, tuvale öğe eklenir, kaydedilir', async () => {
    const kayit: TasarimKaydi = { uid: 'e1', ad: 'Fatura A', varsayilan: true, tasarim: evrakDuzenJson(varsayilanEvrakTasarim('invoice')) }
    s.evrakSablonlari.mockResolvedValue([kayit])
    s.evrakSablonKaydet.mockResolvedValue(kayit)
    cizim = await ciz(<EvrakTasarimcisiPenceresi kapat={() => {}} secenek={{ tur: 'evrak' }} />)
    expect(s.evrakSablonlari).toHaveBeenCalledWith('invoice')
    const once = varsayilanEvrakTasarim('invoice').bantlar.baslik.elemanlar.length
    await tikla(tamDugme(t('EvrakTasarim.Arac.metin')))
    expect(document.querySelector('[data-bant="baslik"] [data-secili-eleman]')).not.toBeNull()
    await tikla(tamDugme(t('EvrakTasarim.Kaydet')))
    await cizim.bosalt()
    expect(s.evrakSablonKaydet).toHaveBeenCalledTimes(1)
    const [tip, uid, ad, varsayilan, tasarim] = s.evrakSablonKaydet.mock.calls[0]!
    expect([tip, uid, ad, varsayilan]).toEqual(['invoice', 'e1', 'Fatura A', true])
    expect(JSON.parse(tasarim as string).bantlar.baslik.elemanlar).toHaveLength(once + 1)
  })

  it('tuvalde sürükleme öğeyi taşır; Esc seçimi bırakır, pencereyi kapatmaz', async () => {
    s.evrakSablonlari.mockResolvedValue([])
    const kapat = vi.fn()
    cizim = await ciz(<EvrakTasarimcisiPenceresi kapat={kapat} secenek={{ tur: 'evrak' }} />)
    await tikla(tamDugme(t('EvrakTasarim.Arac.metin')))
    const yuzey = document.querySelector<HTMLElement>('[data-bant="baslik"]')!
    const olcek = (96 / 25.4) * 1.2
    const { act } = await import('react')
    const olay = (tur: string, x: number, y: number) =>
      act(async () => {
        yuzey.dispatchEvent(new PointerEvent(tur, { bubbles: true, cancelable: true, button: 0, pointerId: 1, clientX: x, clientY: y }))
      })
    const x0 = 17 * olcek
    const y0 = 4.5 * olcek
    await olay('pointerdown', x0, y0)
    await olay('pointermove', x0 + 10 * olcek, y0)
    await olay('pointerup', x0 + 10 * olcek, y0)
    expect(document.querySelector<HTMLInputElement>('input[data-alan="eleman.X"]')?.value).toBe('12')
    await act(async () => {
      document.querySelector('[data-evrak-tasarimcisi]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    })
    await cizim.bosalt()
    expect(document.querySelector('[data-secili-eleman]')).toBeNull()
    expect(kapat).not.toHaveBeenCalled()
  })

  it('Sayfa Boyutu Rulo 80 mm onayla rulo düzenine geçer ve rulo düzeni kaydedilir', async () => {
    s.evrakSablonlari.mockResolvedValue([])
    s.evrakSablonKaydet.mockImplementation(async (_t: string, _u: string | null, ad: string, v: boolean, tasarim: string) => ({ uid: 'r1', ad, varsayilan: v, tasarim }))
    cizim = await ciz(<EvrakTasarimcisiPenceresi kapat={() => {}} secenek={{ tur: 'evrak' }} />)
    await sec(secim(t('EvrakTasarim.Oz.SayfaBoyutu')), 'rulo80', cizim)
    expect(s.sor).toHaveBeenCalledTimes(1)
    expect(document.querySelector('[data-rulo-kipi]')).not.toBeNull()
    await tikla(tamDugme(t('EvrakTasarim.Kaydet')))
    await cizim.bosalt()
    const [, uid, ad, varsayilan, tasarim] = s.evrakSablonKaydet.mock.calls[0]!
    expect([uid, ad, varsayilan]).toEqual([null, t('EvrakTasarim.YeniSablonAdi'), true])
    expect(JSON.parse(tasarim as string).sayfaTipi).toBe('rulo80')
  })

  it('ekstre: eski HTML şablon salt okunur açılır, yeni tasarım olarak başlatılıp kaydedilir', async () => {
    const eski: TasarimKaydi = { uid: 'x1', ad: 'Eski ekstre', varsayilan: true, tasarim: '', eskiHtml: '<p>{{firmaAdi}}</p>' }
    s.evrakSablonlari.mockResolvedValue([eski])
    s.evrakSablonKaydet.mockImplementation(async (_t: string, _u: string | null, ad: string, v: boolean, tasarim: string) => ({ uid: 'x2', ad, varsayilan: v, tasarim }))
    cizim = await ciz(<EvrakTasarimcisiPenceresi kapat={() => {}} secenek={{ tur: 'ekstre' }} />)
    expect(s.evrakSablonlari).toHaveBeenCalledWith('partner_statement')
    expect(tamDugme(t('EvrakTasarim.Kaydet'))?.disabled).toBe(true)
    await tikla(tamDugme(t('EkstreTasarim.YeniTasarimOlarakBaslat')))
    expect(girdi(t('EvrakTasarim.SablonAdi'))?.value).toBe('Eski ekstre')
    await tikla(tamDugme(t('EvrakTasarim.Kaydet')))
    await cizim.bosalt()
    // Eski HTML şablonlar sayılmaz: türün ilk bantlı şablonu varsayılan olur.
    const [tip, uid, ad, varsayilan] = s.evrakSablonKaydet.mock.calls[0]!
    expect([tip, uid, ad, varsayilan]).toEqual(['partner_statement', null, 'Eski ekstre', true])
  })
})

describe('MakbuzTasarimcisiPenceresi', () => {
  it('tahsilat makbuzu: açılır, öğe eklenir, adla kaydedilir', async () => {
    s.evrakSablonlari.mockResolvedValue([])
    s.evrakSablonKaydet.mockImplementation(async (_t: string, _u: string | null, ad: string, v: boolean, tasarim: string) => ({ uid: 'm1', ad, varsayilan: v, tasarim }))
    cizim = await ciz(<MakbuzTasarimcisiPenceresi kapat={() => {}} secenek="tahsilat" />)
    expect(s.evrakSablonlari).toHaveBeenCalledWith('collection_receipt')
    expect(secim('Fatura')).toBeNull()
    await tikla(tamDugme(t('EvrakTasarim.Arac.kutu')))
    await yaz(girdi(t('EvrakTasarim.SablonAdi')), 'Makbuz A')
    await tikla(tamDugme(t('EvrakTasarim.Kaydet')))
    await cizim.bosalt()
    const [tip, uid, ad, varsayilan, tasarim] = s.evrakSablonKaydet.mock.calls[0]!
    expect([tip, uid, ad, varsayilan]).toEqual(['collection_receipt', null, 'Makbuz A', true])
    expect(JSON.parse(tasarim as string).bantlar.baslik.elemanlar.some((e: { tur: string }) => e.tur === 'kutu')).toBe(true)
  })

  it('ödeme makbuzu kendi türünü okur; ad boşsa kaydetmez', async () => {
    s.evrakSablonlari.mockResolvedValue([])
    cizim = await ciz(<MakbuzTasarimcisiPenceresi kapat={() => {}} secenek="odeme" />)
    expect(s.evrakSablonlari).toHaveBeenCalledWith('payment_receipt')
    await yaz(girdi(t('EvrakTasarim.SablonAdi')), '  ')
    await tikla(tamDugme(t('EvrakTasarim.Kaydet')))
    expect(s.evrakSablonKaydet).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain(t('EvrakTasarim.AdGerekli'))
  })
})

describe('rulo kipinin yazıcı metni', () => {
  it('tanımsız, genişliği bilinen ve otomatik genişlikli yazıcı', () => {
    expect(cihazMetni(false, null)).toBe(t('RuloTasarim.Yazici.Tanimsiz'))
    const ag = { ...FIS_VARSAYILANI, baglanti: 'Ag' as const, adres: '192.168.1.50', port: 9100, dil: 'EscPosGrafik' as const, dpi: 203 }
    const metin = cihazMetni(true, { ...ag, genislikNokta: 576 })
    expect(metin).toContain('tcp://192.168.1.50:9100')
    expect(metin).toContain('203 dpi')
    expect(metin).toContain('72 mm')
    expect(cihazMetni(true, { ...ag, genislikNokta: 0 })).toBe(t('EtiketTasarim.Yazici.BuCihazOtomatik', 'tcp://192.168.1.50:9100', 'ESC/POS grafik', 203))
  })
})
