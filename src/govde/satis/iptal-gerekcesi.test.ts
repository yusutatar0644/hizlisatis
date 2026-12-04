import { create } from '@bufbuild/protobuf'
import { timestampDate } from '@bufbuild/protobuf/wkt'
import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { ROL } from '@/govde/yetki/yetki'
import { yetenekPolitikasiCoz } from '@/govde/yetki/yetenek-politikasi'
import { PosVoidLineCreateResponseSchema } from '@/tel/rpc/ticari/v1/hizlisatis/iptal_pb'
import {
  azaltmaGirdisi,
  barkodaBenziyor,
  GEREKCE_YOK,
  gerekceCoz,
  gerekceMetni,
  hizliMi,
  iptalGerekceIstegi,
  iptalIziniYaz,
  iptalSebebiOku,
  iptalTelGirdisi,
  kalemAciklamasi,
  onSecim,
  satirSilmeAcik,
  satirSilmeGerekceZorunlu,
  silmeGirdisi,
  type IptalIzYazici,
  type IptalSebebi,
} from './iptal-gerekcesi'
import { jsonOku, jsonYaz } from './json-sayi'
import { satisFaturasiKur } from './satis-faturasi'
import { SatisSepeti } from './satis-sepeti'
import { sepetJsonOku, sepetJsonYaz } from './sepet-json'
import { odemeKur, OdemeYontemi, PosIptalTuru, seceneklerKur, type UrunOzeti } from './tipler'
import { webSepetDegeri, webSepetOku } from './web-sepet-json'

const p = (v: string | number) => Para.oku(String(v))
const pos = yetenekPolitikasiCoz(['ops.pos'])
const B = { programlar: pos.programlar, moduller: pos.moduller, saltOkunur: false }
const SEBEPLER: IptalSebebi[] = [
  { kod: 'wrongScan', etiket: 'Yanlış okuttum', notZorunlu: false },
  { kod: 'customerChanged', etiket: 'Müşteri vazgeçti', notZorunlu: false },
  { kod: 'priceDispute', etiket: 'Fiyat itirazı', notZorunlu: true },
  { kod: 'other', etiket: 'Diğer', notZorunlu: true },
]
const urun = (uid: string, id: number, ad: string, fiyat: string): UrunOzeti => ({
  uid,
  kod: 'K' + id,
  ad,
  barkod: '869' + id,
  posFiyat: fiyat,
  kdvOrani: 20,
  kdvDepartmanUid: 'd1',
  birim: 'Adet',
  tartili: false,
  listeIskontosu: null,
  takipYontemi: 0,
})

describe('iptal gerekçesi', () => {
  it('listeden kod, serbest metin, "diğer" not zorunluluğu ve ön seçim', () => {
    expect(gerekceCoz('wrongScan', '', SEBEPLER, true, false)).toEqual({ gerekce: { sebepKodu: 'wrongScan', not: '' }, hata: null })
    expect(gerekceCoz('priceDispute', ' ', SEBEPLER, true, false).gerekce).toBeNull()
    expect(gerekceCoz('other', '', SEBEPLER, false, false).gerekce).toBeNull()
    expect(gerekceCoz('other', ' etiket yanlış ', SEBEPLER, false, false).gerekce).toEqual({ sebepKodu: 'other', not: 'etiket yanlış' })
    const barkod = gerekceCoz(null, '8690000000010', SEBEPLER, false, false)
    expect(barkod.gerekce).toBeNull()
    expect(barkod.hata).toContain('barkoda benziyor')
    expect(gerekceCoz(null, '1234', SEBEPLER, false, false).gerekce).not.toBeNull()
    expect(gerekceCoz(null, 'müşteri parası yetmedi', SEBEPLER, true, false).gerekce).toEqual({ sebepKodu: 'other', not: 'müşteri parası yetmedi' })
    expect(gerekceCoz(null, 'MÜŞTERİ VAZGEÇTİ ', SEBEPLER, true, false).gerekce).toEqual({ sebepKodu: 'customerChanged', not: '' })
    expect(gerekceCoz(null, 'fiyat itirazı', SEBEPLER, true, false).gerekce).toEqual({ sebepKodu: 'other', not: 'fiyat itirazı' })
    expect(gerekceCoz(null, 'x', [], true, false).gerekce).toEqual({ sebepKodu: 'other', not: 'x' })
    expect(gerekceCoz(null, '', SEBEPLER, true, false).hata).toBe('Silme gerekçesi seçin ya da yazın.')
    expect(gerekceCoz('wrongScan', '', SEBEPLER, false, true).hata).not.toBeNull()
    expect(gerekceCoz(null, '', SEBEPLER, false, true).hata).toBe('Gerekçe yazın.')
    expect(gerekceCoz(null, '', SEBEPLER, false, false).gerekce).toBe(GEREKCE_YOK)
    expect(gerekceMetni({ sebepKodu: 'wrongScan', not: '' }, SEBEPLER)).toBe('Yanlış okuttum')
    expect(gerekceMetni({ sebepKodu: 'bilinmeyen', not: 'kod' }, SEBEPLER)).toBe('kod')
    expect(gerekceMetni({ sebepKodu: 'bilinmeyen', not: '' }, SEBEPLER)).toBe('bilinmeyen')
  })

  it('10 sn kuralı ve barkod benzerliği', () => {
    const simdi = new Date(Date.UTC(2026, 8, 17, 10))
    expect(hizliMi(new Date(simdi.getTime() - 9000), simdi)).toBe(true)
    expect(hizliMi(new Date(simdi.getTime() - 11000), simdi)).toBe(false)
    expect(hizliMi(new Date(simdi.getTime() + 1000), simdi)).toBe(false)
    expect(hizliMi(null, simdi)).toBe(false)
    expect(onSecim(SEBEPLER, true)).toBe('wrongScan')
    expect(onSecim(SEBEPLER, false)).toBeNull()
    expect(onSecim([], true)).toBeNull()
    expect(iptalGerekceIstegi('Su × 2', SEBEPLER, true, true)).toEqual({ aciklama: 'Su × 2', sebepler: SEBEPLER, sebepZorunlu: true, hizli: true, onSecim: 'wrongScan' })
    expect([barkodaBenziyor('1234567'), barkodaBenziyor('12345678'), barkodaBenziyor('12345678901234'), barkodaBenziyor('123456789012345'), barkodaBenziyor('1234567a')]).toEqual([
      false,
      true,
      true,
      false,
      false,
    ])
    expect(iptalSebebiOku({ code: 'c', label: 'L', noteRequired: true })).toEqual({ kod: 'c', etiket: 'L', notZorunlu: true })
    expect(kalemAciklamasi('Domates', p('1.5'))).toBe('Domates × 1,5')
  })

  it('yetki: yönetici rolleri her koda sahip, personel kartına göre; gerekçe ayrı listedir', () => {
    expect(satirSilmeAcik({ roleType: ROL.Admin }, B)).toBe(true)
    expect(satirSilmeAcik({ roleType: ROL.MagazaYoneticisi }, B)).toBe(true)
    expect(satirSilmeAcik({ roleType: ROL.Personel }, B)).toBe(false)
    expect(satirSilmeAcik({ roleType: ROL.Personel, permissions: '["product.read"]' }, B)).toBe(false)
    expect(satirSilmeAcik({ roleType: ROL.Personel, permissions: '["product.read","pos.delete"]' }, B)).toBe(true)
    expect(satirSilmeAcik(null, B)).toBe(false)
    expect(satirSilmeAcik({ roleType: ROL.Admin }, { ...B, saltOkunur: true })).toBe(false)
    expect(satirSilmeAcik({ roleType: ROL.Admin }, { programlar: 0, moduller: [], saltOkunur: false })).toBe(false)
    expect(satirSilmeGerekceZorunlu({ roleType: ROL.Personel, permissions: '["pos.delete"]' })).toBe(false)
    expect(satirSilmeGerekceZorunlu({ roleType: ROL.Personel, permissions: '["pos.delete"]', reasonPermissions: '["pos.delete"]' })).toBe(true)
    expect(satirSilmeGerekceZorunlu(null)).toBe(false)
  })
})

describe('iptal izi', () => {
  it('sepet izi anahtar taşır; ekleme anı damgalanır; fatura ve askı JSON’u anahtarı götürür', () => {
    let an = new Date(Date.UTC(2026, 8, 17, 12))
    const s = new SatisSepeti({ saat: () => an })
    const su = s.urunEkle(urun('a', 1, 'Su', '7.50'), p(3))
    expect(su.sonEklemeAni).toEqual(an)
    an = new Date(an.getTime() + 30000)
    s.urunEkle(urun('a', 1, 'Su', '7.50'))
    expect(su.sonEklemeAni).toEqual(an)
    const ekmek = s.urunEkle(urun('b', 2, 'Ekmek', '12.00'))
    s.miktarYaz(su.kimlik, p(2), 'uid-azalt')
    s.kalemSil(ekmek.kimlik, 'uid-sil')
    s.miktarYaz(su.kimlik, p(1))
    expect(s.posIptalleri.map((i) => i.clientUid)).toEqual(['uid-azalt', 'uid-sil', ''])
    expect([s.posIptalleri[0].tur, s.posIptalleri[0].miktar.metin(), s.posIptalleri[0].tutar.metin()]).toEqual([PosIptalTuru.Azaltildi, '2', '15'])
    const f = satisFaturasiKur(s.goruntu(), [odemeKur({ yontem: OdemeYontemi.Nakit, tutar: p('7.5'), hesapUid: 'h1' })], seceneklerKur({ musteriUid: 'm77' }), 'satis-1')
    expect(f.posVoids.map((v) => v.clientUid)).toEqual(['uid-azalt', 'uid-sil', ''])
    const json = jsonOku(jsonYaz(webSepetDegeri(s.goruntu(), null))) as Record<string, unknown>
    const iptaller = json.posIptalleri as Record<string, unknown>[]
    expect(iptaller[0].clientUid).toBe('uid-azalt')
    expect('clientUid' in iptaller[2]).toBe(false)
    expect(webSepetOku(json)!.posIptalleri.map((i) => i.clientUid)).toEqual(['uid-azalt', 'uid-sil', ''])
    expect(sepetJsonOku(sepetJsonYaz(s.goruntu()))!.posIptalleri[1].clientUid).toBe('uid-sil')
    const y = new SatisSepeti({ saat: () => an })
    y.yukle(s.goruntu())
    expect(y.kalemler[0].sonEklemeAni).toBeNull()
  })

  it('tel girdisi metin miktar ve tutar, sebep ve anahtar taşır', () => {
    const an = new Date('2026-09-17T12:00:00+03:00')
    const s = new SatisSepeti()
    const k = s.urunEkle(urun('a', 1, 'Domates', '64.90'), p('1.5'))
    const g = { sebepKodu: 'wrongScan', not: '' }
    const silme = iptalTelGirdisi(silmeGirdisi(k.satir(), g, an))
    expect([silme.kind, silme.quantity, silme.amount, silme.reasonCode, silme.productUid, silme.productName]).toEqual(['removed', '1.5', '97.35', 'wrongScan', 'a', 'Domates'])
    expect(timestampDate(silme.occurredAt as never).toISOString()).toBe(an.toISOString())
    expect(silme.clientUid).toMatch(/^[0-9a-f-]{36}$/)
    const azaltma = azaltmaGirdisi(k.satir(), p('0.5'), { sebepKodu: 'other', not: 'fazla tarttım' }, an)
    expect([azaltma.tur, azaltma.miktar.metin(), azaltma.tutar.metin(), azaltma.sebepNotu]).toEqual([PosIptalTuru.Azaltildi, '1', '64.9', 'fazla tarttım'])
    expect(iptalTelGirdisi(azaltma).kind).toBe('reduced')
    expect(azaltmaGirdisi(k.satir(), Para.SIFIR, g, an).tur).toBe(PosIptalTuru.Silindi)
    expect(() => azaltmaGirdisi(k.satir(), p(2), g, an)).toThrow(RangeError)
    expect(() => azaltmaGirdisi(k.satir(), p('1.5'), g, an)).toThrow(RangeError)
  })

  it('iz anında yazılır; yanıtta olmayan anahtar ve ağ hatası başarısızlıktır', async () => {
    const an = new Date()
    const satir = { urunUid: 'a', ad: 'Su', fiyat: p(5), miktar: p(2) }
    const g1 = silmeGirdisi(satir, GEREKCE_YOK, an)
    const g2 = azaltmaGirdisi(satir, p(1), GEREKCE_YOK, an)
    const istekler: unknown[] = []
    const tam: IptalIzYazici = async (istek) => {
      istekler.push(istek)
      return create(PosVoidLineCreateResponseSchema, {
        results: (istek.items ?? []).map((i, n) => ({ clientUid: i.clientUid, uid: 'v' + n, duplicate: n === 1 })),
        notified: true,
      })
    }
    const r = await iptalIziniYaz(tam, [g1, g2])
    expect(r).toEqual({
      tamam: true,
      sonuc: {
        sonuclar: [
          { clientUid: g1.clientUid, uid: 'v0', yinelenen: false },
          { clientUid: g2.clientUid, uid: 'v1', yinelenen: true },
        ],
        bildirildi: true,
      },
    })
    expect(istekler).toHaveLength(1)
    const eksik: IptalIzYazici = async () => create(PosVoidLineCreateResponseSchema, { results: [{ clientUid: g1.clientUid, uid: 'v0' }] })
    expect((await iptalIziniYaz(eksik, [g1, g2])).tamam).toBe(false)
    const hata = new Error('ağ')
    expect(await iptalIziniYaz(() => Promise.reject(hata), [g1])).toEqual({ tamam: false, hata })
    expect(await iptalIziniYaz(() => Promise.reject(hata), [])).toEqual({ tamam: true, sonuc: { sonuclar: [], bildirildi: false } })
  })
})
