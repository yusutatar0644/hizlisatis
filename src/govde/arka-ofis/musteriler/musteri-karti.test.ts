import { create } from '@bufbuild/protobuf'
import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { PartnerSchema } from '@/tel/rpc/ticari/v1/cari/ortak_cari_pb'
import { DuzeltmeHatasi } from '../hareket-duzeltme/girdi-hatasi'
import { cariHareketTelGirdisi, cariHareketYontemi, cariHareketServisi } from './cari-hareket'
import {
  BOLGELER,
  CEP_TEL_NOTU,
  DIGER_NOTU,
  FATURA_ADRESI,
  SEVK_ADRESI,
  TELEFON_NOTU,
  adresListesi,
  bosPanel,
  demetMetni,
  etiketGirdileri,
  etiketMetni,
  etiketSec,
  kartBoyutlari,
  boyutZorunlu,
  musteriKartiCoz,
  musteriKartiGirdisi,
  riskMetni,
  telefonuOku,
  varsayilanYap,
  yeniAdres,
  yeniMusteriKarti,
  type EtiketBoyutu,
} from './musteri-karti'

const partner = () =>
  create(PartnerSchema, {
    uid: 'c1',
    code: 'M001',
    name: 'Ayşe Tekstil',
    curCode: 1,
    status: true,
    revision: 4n,
    gsm: '05550000000',
    phones: [
      { rowKey: 11n, phone: '0212 111', note: TELEFON_NOTU },
      { rowKey: 12n, phone: '0532 222', note: CEP_TEL_NOTU },
      { rowKey: 13n, phone: '0216 333', note: 'Muhasebe' },
    ],
    addresses: [
      { rowKey: 21n, addressType: FATURA_ADRESI, isDefault: true, address: 'Bağdat Cd. 1', city: 'İSTANBUL', country: 'Türkiye' },
      { rowKey: 22n, addressType: SEVK_ADRESI, isDefault: false, title: 'Depo', address: 'Depo Sk. 5', city: 'KOCAELİ' },
    ],
    dataJson: JSON.stringify({ web_site: 'www.ornek.test', siniflandirma: 'B Sınıfı', risk_limiti: '2500.5', baska: 7 }),
    priceListUid: 'fl1',
    paymentTermUid: '',
    responsiblePersonnelUid: '',
    tags: [{ slot: 1, valueUid: 'e1', name: 'Kuzey', code: 'K', isActive: true }],
    hasMovements: true,
  })

describe('yeni kart', () => {
  it('varsayılanlarla başlar', () => {
    const k = yeniMusteriKarti()
    expect(k.uid).toBe('')
    expect(k.bolge).toBe(BOLGELER[0])
    expect(k.dovizKodu).toBe(1)
    expect(k.riskLimiti).toBe('0')
    expect(k.faturaPaneli.ulke).toBe('Türkiye')
    expect(k.aktif).toBe(true)
  })

  it('ünvansız kart girdiye çevrilmez', () => {
    expect(() => musteriKartiGirdisi(yeniMusteriKarti())).toThrow(DuzeltmeHatasi)
  })

  it('yeni kartın girdisi: telefonlar notlarıyla, boş alanlar yok, panel adresi varsayılan satır olur', () => {
    const k = {
      ...yeniMusteriKarti(),
      unvan: '  Yeni Cari ',
      telefon: '0212',
      cepTelefonu: '0532',
      ekstraTelefonlar: [{ rowKey: 0n, numara: '0216', not: '' }],
      email: '',
      faturaPaneli: { ...bosPanel('Türkiye'), adres: 'Cadde 1', sehir: 'ANKARA' },
    }
    const g = musteriKartiGirdisi(k)
    expect(g.name).toBe('Yeni Cari')
    expect(g.email).toBeUndefined()
    expect(g.gsm).toBeUndefined()
    expect(g.phones.map(t => [t.phone, t.note])).toEqual([
      ['0212', TELEFON_NOTU],
      ['0532', CEP_TEL_NOTU],
      ['0216', DIGER_NOTU],
    ])
    expect(g.addresses).toHaveLength(1)
    expect(g.addresses[0]).toMatchObject({ addressType: FATURA_ADRESI, isDefault: true, address: 'Cadde 1', city: 'ANKARA' })
    expect(JSON.parse(g.data)).toMatchObject({ siniflandirma: 'A Sınıfı', risk_limiti: '0' })
  })
})

describe('sunucu kartı', () => {
  it('çözülür: telefonlar, paneller, demet ve etiketler', () => {
    const k = musteriKartiCoz(partner())
    expect(k.telefon).toBe('0212 111')
    expect(k.cepTelefonu).toBe('0532 222')
    expect(k.ekstraTelefonlar).toEqual([{ rowKey: 13n, numara: '0216 333', not: 'Muhasebe' }])
    expect(k.faturaPaneli).toMatchObject({ adres: 'Bağdat Cd. 1', sehir: 'İSTANBUL' })
    // Varsayılan sevk satırı yok: panel kart kolonlarından, ülke Türkiye.
    expect(k.sevkPaneli).toMatchObject({ adres: '', ulke: 'Türkiye' })
    expect(k.webAdresi).toBe('www.ornek.test')
    expect(k.siniflandirma).toBe('B Sınıfı')
    expect(k.riskLimiti).toBe('2500.5')
    expect(k.fiyatListesiUid).toBe('fl1')
    expect(k.odemeKosuluUid).toBeNull()
    expect(k.hareketVar).toBe(true)
    expect(k.etiketler.okunan).toHaveLength(1)
  })

  it('geri yazılırken satır kimlikleri ve bilinmeyen demet anahtarları korunur', () => {
    const k = musteriKartiCoz(partner())
    const g = musteriKartiGirdisi({ ...k, webAdresi: 'www.yeni.test' })
    expect(g.phones.map(t => t.rowKey)).toEqual([11n, 12n, 13n])
    expect(g.addresses.map(a => a.rowKey)).toEqual([21n, 22n])
    expect(g.priceListUid).toBe('fl1')
    const veri = JSON.parse(g.data)
    expect(veri.baska).toBe(7)
    expect(veri.web_site).toBe('www.yeni.test')
    // Etiketlere dokunulmadı: girdiye yazılmaz (sunucu korur).
    expect(g.tags).toHaveLength(0)
  })

  it('"— Yok —" seçilen bağ boş uid olarak gider (bağ kaldırılır)', () => {
    const k = musteriKartiCoz(partner())
    expect(musteriKartiGirdisi({ ...k, fiyatListesiUid: '' }).priceListUid).toBe('')
  })

  it('dokunulan etiket gider; boşaltılan boş değerle', () => {
    const k = musteriKartiCoz(partner())
    let e = etiketSec(k.etiketler, 1, null)
    e = etiketSec(e, 2, { slot: 2, degerUid: 'e9', ad: 'Toptan', kod: '', etkin: false })
    expect(etiketGirdileri(e)).toEqual(expect.arrayContaining([{ slot: 1, valueUid: '' }, { slot: 2, valueUid: 'e9' }]))
    expect(etiketMetni({ ad: 'Toptan', kod: 'T', etkin: false })).toBe('Toptan (T) — pasif')
  })
})

describe('adresler', () => {
  it('boşalan panel, ünvansız varsayılan satırı düşürür', () => {
    const k = musteriKartiCoz(partner())
    const liste = adresListesi(k.adresler, bosPanel(''), k.sevkPaneli)
    expect(liste.some(a => a.tur === FATURA_ADRESI)).toBe(false)
  })

  it('★ satırı türünün varsayılanı yapar ve paneli doldurur', () => {
    const k = musteriKartiCoz(partner())
    const depo = k.adresler.find(a => a.baslik === 'Depo')!
    const y = varsayilanYap(k, depo.anahtar)
    expect(y.adresler.find(a => a.anahtar === depo.anahtar)?.varsayilan).toBe(true)
    expect(y.sevkPaneli).toMatchObject({ adres: 'Depo Sk. 5', sehir: 'KOCAELİ' })
    expect(y.faturaPaneli).toEqual(k.faturaPaneli)
  })

  it('yeni ek adres sevk adresidir, ülke Türkiye', () => {
    expect(yeniAdres()).toMatchObject({ tur: SEVK_ADRESI, ulke: 'Türkiye', varsayilan: false })
  })
})

describe('yardımcılar', () => {
  it('risk metni ve demet', () => {
    expect(riskMetni('12,5')).toBe('0')
    expect(riskMetni('12.5')).toBe('12.5')
    expect(riskMetni(undefined)).toBe('0')
    expect(demetMetni('{bozuk', 'x')).toBe('')
  })

  it('liste telefonu: Telefon, yoksa Cep Tel, yoksa gsm', () => {
    const p = partner()
    expect(telefonuOku(p.phones, p.gsm)).toBe('0212 111')
    expect(telefonuOku(p.phones.slice(1), p.gsm)).toBe('0532 222')
    expect(telefonuOku([], '0555')).toBe('0555')
  })

  it('kart boyutları cari kartına açılmış etkin boyutlardır', () => {
    const b = (slot: number, ek: Partial<EtiketBoyutu> = {}): EtiketBoyutu => ({ uid: `b${slot}`, slot, ad: '', etkin: true, uygulananTurler: ['partner'], zorunluTurler: [], ...ek })
    const liste = kartBoyutlari([b(3), b(1, { zorunluTurler: ['partner'] }), b(2, { etkin: false }), b(4, { uygulananTurler: ['invoice'] })])
    expect(liste.map(x => x.slot)).toEqual([1, 3])
    expect(boyutZorunlu(liste[0])).toBe(true)
  })
})

describe('cari hareket girdisi', () => {
  const g = { musteriUid: 'c1', evrakTuru: 1047, hesapUid: 'k1', tutar: Para.oku('10.005'), aciklama: '', tarih: null }

  it('doğrular ve kurar', () => {
    const tel = cariHareketTelGirdisi(g, '2026-12-04')
    expect(tel).toMatchObject({ issueDate: '2026-12-04', partnerUid: 'c1', payAccountUid: 'k1', amount: '10.01', curCode: 1, exchRate: 1 })
  })

  it('dekontta hesap yok sayılır', () => {
    expect(cariHareketTelGirdisi({ ...g, evrakTuru: 1053, hesapUid: '' }, '2026-12-04').payAccountUid).toBe('')
    expect(cariHareketServisi(1053)).toBe('alacakDekontu')
  })

  it('eksik girdiyi reddeder', () => {
    expect(() => cariHareketTelGirdisi({ ...g, evrakTuru: 1019 }, 'x')).toThrow(DuzeltmeHatasi)
    expect(() => cariHareketTelGirdisi({ ...g, musteriUid: '' }, 'x')).toThrow(DuzeltmeHatasi)
    expect(() => cariHareketTelGirdisi({ ...g, hesapUid: '' }, 'x')).toThrow(DuzeltmeHatasi)
    expect(() => cariHareketTelGirdisi({ ...g, tutar: null }, 'x')).toThrow(DuzeltmeHatasi)
    expect(() => cariHareketTelGirdisi({ ...g, tutar: Para.oku('0') }, 'x')).toThrow(DuzeltmeHatasi)
  })

  it('yöntem türden çıkar', () => {
    expect(cariHareketYontemi(1048)).not.toBe(cariHareketYontemi(1047))
    expect(cariHareketYontemi(1054)).toBe(cariHareketYontemi(1053))
  })
})
