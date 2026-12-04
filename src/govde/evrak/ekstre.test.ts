// Cari Ekstresi (`partner_statement`) — Ekstre Tasarım'ın ortak sözleşmesi:
// tür ve alan kataloğu, varsayılan bantlı tasarım, ekstre verisinin
// eşlenmesi (devir satırı, (B)/(A)), eski HTML şablonlarının basım dışı
// kalması ve şablon çağrılarının rapor şablonu yüzeyine yönlendirilmesi.
// Web Ticari'nin aynı adlı testinin Mobil kopyası; Mobil tasarımcı taşımadığı
// için tasarımcının sayfa tipi listesi ve kayıt sürümü yardımcısı sınanmaz
// (kayıt biçimi `layout_version: 3` elle yazılır).

import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { EvrakSablonu } from '@/tel/api/evrak-sablon'
import type { EkstreVeri } from '@/govde/evrak/ekstre-render'
import { Para } from '@/govde/ortak/para'
import { DUZEN_SURUMU, DUZEN_SURUMU_ANAHTARI } from '@/govde/ortak/sablon-surumu'
import {
  basilabilirEkstreSablonlari,
  ekstreBasimTasarimi,
  ekstreVarsayilanSecimi,
  ekstreYerlesimVerisi,
  ornekEkstreVerisi,
  SISTEM_EKSTRE_SABLONU,
} from './ekstre'
import { ornekEvrakVerisi } from './ornek'
import { ruloDestekleniyorMu } from './rulo'
import {
  EKSTRE_ALANLARI,
  EKSTRE_KALEM_ALANLARI,
  EVRAK_TIPLERI,
  evrakAlanlari,
  evrakTasarimCoz,
  kalemAlanlari,
  tumEvrakElemanlari,
  varsayilanEvrakTasarim,
} from './tasarim'

const rapor = vi.hoisted(() => ({
  listRaporSablonlari: vi.fn(),
  createRaporSablon: vi.fn(),
  updateRaporSablon: vi.fn(),
  setDefaultRaporSablon: vi.fn(),
  deleteRaporSablon: vi.fn(),
}))
vi.mock('@/tel/api/rapor-sablon', () => ({ RAPOR_TIP_EKSTRE: 'partner-statement', ...rapor }))

const { createEvrakSablonu, ekstreSablonGorunumu, eskiHtmlSablonuMu, listEvrakSablonlari, setDefaultEvrakSablonu, updateEvrakSablonu } = await import('@/tel/api/evrak-sablon')

describe('Cari Ekstresi — tür ve alanlar', () => {
  it('tür "Cari Ekstresi", belge adı "CARİ HESAP EKSTRESİ"', () => {
    expect(EVRAK_TIPLERI.find((t) => t.tip === 'partner_statement')).toEqual({ tip: 'partner_statement', ad: 'Cari Ekstresi', belgeAdi: 'CARİ HESAP EKSTRESİ' })
  })

  it('belge alanları ekstrenin sözlüğüdür; evrak alanları katılmaz', () => {
    const anahtarlar = evrakAlanlari('partner_statement').map((a) => a.key)
    expect(anahtarlar).toEqual(EKSTRE_ALANLARI.map((a) => a.key))
    for (const k of ['hesapUnvan', 'hesapKod', 'hesapVkn', 'hesapVergiDairesi', 'hesapAdres', 'hesapTel', 'hesapEposta', 'baslangicTarihi', 'bitisTarihi', 'duzenlemeTarihi', 'devirBakiyesi', 'toplamBorc', 'toplamAlacak', 'bakiye', 'paraBirimi', 'sayfa', 'firmaAdi']) {
      expect(anahtarlar).toContain(k)
    }
    expect(anahtarlar).not.toContain('genelToplam')
    expect(anahtarlar).not.toContain('belgeNo')
  })

  it('hareket tablosu kolonları', () => {
    expect(kalemAlanlari('partner_statement')).toBe(EKSTRE_KALEM_ALANLARI)
    expect(EKSTRE_KALEM_ALANLARI.map((a) => a.key)).toEqual(['tarih', 'evrakNo', 'evrakTuru', 'aciklama', 'borc', 'alacak', 'bakiye'])
  })

  it('yalnız A4/A5; rulo biçimi yoktur', () => {
    expect(ruloDestekleniyorMu('partner_statement')).toBe(false)
  })
})

describe('Cari Ekstresi — varsayılan tasarım', () => {
  const t = varsayilanEvrakTasarim('partner_statement')

  it('A4, 12 mm kenar; öğe ve kolon anahtarları ekstre sözlüğündendir', () => {
    expect(t.evrak).toBe('partner_statement')
    expect(t.sayfaTipi).toBe('A4')
    expect([t.kenarUstMm, t.kenarAltMm, t.kenarSolMm, t.kenarSagMm]).toEqual([12, 12, 12, 12])
    const alanlar = new Set(EKSTRE_ALANLARI.map((a) => a.key))
    for (const e of tumEvrakElemanlari(t)) if (e.tur === 'alan') expect(alanlar.has(e.alan), e.alan).toBe(true)
    const kalem = new Set(EKSTRE_KALEM_ALANLARI.map((a) => a.key))
    for (const k of t.tablo.kolonlar) expect(kalem.has(k.alan), k.alan).toBe(true)
    expect(t.tablo.kolonlar.reduce((a, k) => a + k.genislikMm, 0)).toBeLessThanOrEqual(186)
  })

  it('kaydedilen düzen aynı tasarım olarak geri okunur', () => {
    const geri = evrakTasarimCoz('partner_statement', JSON.stringify({ ...t, [DUZEN_SURUMU_ANAHTARI]: DUZEN_SURUMU }))
    expect(geri).toEqual(t)
  })

  it('tasarımcı önizlemesi örnek ekstreyle beslenir', () => {
    const o = ornekEvrakVerisi('partner_statement')
    expect(o.alanlar.belgeAdi).toBe('CARİ HESAP EKSTRESİ')
    expect(o.kalemler[0].evrakTuru).toBe('Devir')
    expect(o.kalemler).toHaveLength(4)
  })
})

describe('Cari Ekstresi — veri eşlemesi', () => {
  const veri: EkstreVeri = {
    ...ornekEkstreVerisi(),
    firmaAdi: 'Örnek Firma',
  }

  it('ilk satır devirdir; bakiye (B)/(A) işaretlidir', () => {
    const y = ekstreYerlesimVerisi(veri, '2026-07-24')
    expect(y.kalemler[0]).toEqual({ tarih: '01.07.2026', evrakNo: '—', evrakTuru: 'Devir', aciklama: 'Devir (önceki dönem)', borc: '—', alacak: '—', bakiye: '1.250,00 TL (B)' })
    expect(y.kalemler[1]).toMatchObject({ tarih: '05.07.2026', evrakNo: 'FT-2026-0004', evrakTuru: 'Satış Faturası', borc: '1.800,00 TL', alacak: '—', bakiye: '3.050,00 TL (B)' })
    expect(y.kalemler[2]).toMatchObject({ borc: '—', alacak: '2.000,00 TL' })
    const alacakli = ekstreYerlesimVerisi({ ...veri, kapanis: Para.oku('-75.5') }, '2026-07-24')
    expect(alacakli.alanlar.bakiye).toBe('75,50 TL (A)')
  })

  it('hesap, dönem ve toplam alanları', () => {
    const a = ekstreYerlesimVerisi(veri, '2026-07-24').alanlar
    expect(a).toMatchObject({
      firmaAdi: 'Örnek Firma',
      hesapUnvan: 'Yıldız Market Ltd. Şti.',
      hesapKod: 'MUS-001',
      hesapUnvanKod: 'Yıldız Market Ltd. Şti. (MUS-001)',
      hesapVkn: '1234567890',
      hesapVergiDairesi: 'Kadıköy',
      baslangicTarihi: '01.07.2026',
      bitisTarihi: '24.07.2026',
      donem: '01.07.2026 – 24.07.2026',
      duzenlemeTarihi: '24.07.2026',
      devirBakiyesi: '1.250,00 TL (B)',
      toplamBorc: '2.400,00 TL',
      toplamAlacak: '2.000,00 TL',
      bakiye: '1.650,00 TL (B)',
      paraBirimi: 'TL',
    })
    expect(a.yerelKapamaBaslik).toBeUndefined()
  })

  it('devir sıfırsa devir satırı yoktur', () => {
    const y = ekstreYerlesimVerisi({ ...veri, devir: Para.SIFIR }, '2026-07-24')
    expect(y.kalemler).toHaveLength(3)
    expect(y.kalemler[0].evrakTuru).toBe('Satış Faturası')
  })

  it('TL dışı ekstre yerel kapama bilgisini taşır', () => {
    const y = ekstreYerlesimVerisi(
      { ...veri, curCode: 2, currencyCode: 'USD', localMatch: { entries: [], localDifference: Para.oku('-1.25'), openLocalDebit: Para.oku('100'), openLocalCredit: Para.oku('40'), openLocalBalance: Para.oku('60') } },
      '2026-07-24',
    )
    expect(y.alanlar.yerelKapamaFark).toBe('Seçili dönemdeki kapamaların kayıtlı TL farkı: -1,25 TL')
    expect(y.alanlar.paraBirimi).toBe('USD')
  })
})

describe('Cari Ekstresi — eski HTML şablonlar basılmaz', () => {
  const tasarim = { ...varsayilanEvrakTasarim('partner_statement'), sayfaTipi: 'A5' as const }
  const yeni: EvrakSablonu = { uid: 'y1', name: 'A5 ekstre', isDefault: false, design: JSON.stringify({ ...tasarim, [DUZEN_SURUMU_ANAHTARI]: DUZEN_SURUMU }), updatedAt: '' }
  const eski: EvrakSablonu = { uid: 'e1', name: 'Eski', isDefault: true, design: '', updatedAt: '', eskiHtml: '<p>{CariAd}</p>' }

  it('rapor şablonu görünümü: tasarımsız HTML satırı eski şablondur', () => {
    expect(ekstreSablonGorunumu({ uid: 'e1', name: 'Eski', reportType: 'partner-statement', isDefault: true, html: '<p>x</p>', design: '', updatedAt: '' })).toMatchObject({ eskiHtml: '<p>x</p>', design: '' })
    const g = ekstreSablonGorunumu({ uid: 'y1', name: 'Yeni', reportType: 'partner-statement', isDefault: false, html: '', design: '{"a":1}', updatedAt: '' })
    expect(g.eskiHtml).toBeUndefined()
    expect(eskiHtmlSablonuMu(g)).toBe(false)
    expect(eskiHtmlSablonuMu(eski)).toBe(true)
  })

  it('basım listesi eski şablonu dışarıda bırakır; HTML varsayılanında sistem şablonu seçilir', () => {
    expect(basilabilirEkstreSablonlari([eski, yeni])).toEqual([yeni])
    expect(ekstreVarsayilanSecimi([eski, yeni])).toBe(SISTEM_EKSTRE_SABLONU)
    expect(ekstreVarsayilanSecimi([eski, { ...yeni, isDefault: true }])).toBe('y1')
  })

  it('eski şablon seçimi varsayılan tasarımı, bantlı seçim kendi tasarımını basar', () => {
    expect(ekstreBasimTasarimi([eski, yeni], 'e1').sayfaTipi).toBe('A4')
    expect(ekstreBasimTasarimi([eski, yeni], SISTEM_EKSTRE_SABLONU).sayfaTipi).toBe('A4')
    expect(ekstreBasimTasarimi([eski, yeni], 'y1').sayfaTipi).toBe('A5')
  })
})

describe('Cari Ekstresi — şablon çağrıları rapor şablonu yüzeyine gider', () => {
  beforeEach(() => vi.clearAllMocks())

  it('liste, kayıt, güncelleme ve varsayılan', async () => {
    rapor.listRaporSablonlari.mockResolvedValue([
      { uid: 'e1', name: 'Eski', reportType: 'partner-statement', isDefault: true, html: '<p>x</p>', design: '', updatedAt: '' },
    ])
    const liste = await listEvrakSablonlari('partner_statement')
    expect(rapor.listRaporSablonlari).toHaveBeenCalledWith('partner-statement')
    expect(liste[0].eskiHtml).toBe('<p>x</p>')

    const kayit = { uid: 'y1', name: 'Yeni', reportType: 'partner-statement', isDefault: false, html: '', design: '{"a":1}', updatedAt: '' }
    rapor.createRaporSablon.mockResolvedValue(kayit)
    rapor.updateRaporSablon.mockResolvedValue(kayit)
    const input = { name: 'Yeni', isDefault: false, design: '{"a":1}' }
    await createEvrakSablonu('partner_statement', input)
    expect(rapor.createRaporSablon).toHaveBeenCalledWith({ ...input, reportType: 'partner-statement', html: '' })
    await updateEvrakSablonu('partner_statement', 'y1', input)
    expect(rapor.updateRaporSablon).toHaveBeenCalledWith('y1', { ...input, reportType: 'partner-statement', html: '' })
    await setDefaultEvrakSablonu('partner_statement', 'y1')
    expect(rapor.setDefaultRaporSablon).toHaveBeenCalledWith('y1')
  })
})
