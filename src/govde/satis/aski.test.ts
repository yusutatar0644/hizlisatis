import { create } from '@bufbuild/protobuf'
import { timestampFromDate } from '@bufbuild/protobuf/wkt'
import { Code } from '@connectrpc/connect'
import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { RpcHatasi } from '@/tel/api/connect'
import { InvoiceCalcLineSchema, InvoiceCalcTotalsSchema, InvoiceCalculationSchema, type InvoiceInput } from '@/tel/rpc/ticari/v1/evrak/ortak_fatura_pb'
import { DraftListItemSchema, type DraftInput, type DraftListItem } from '@/tel/rpc/ticari/v1/taslak/taslak_pb'
import {
  ASKI_BASKA_KASADA,
  ASKI_BEKLEYEN,
  ASKI_BULUNAMADI,
  ASKI_CAGRILMIS,
  ASKI_TUR_UYUSMAZ,
  askiDetayiOku,
  askidanAcilacakYontem,
  askidanTahsilatPlani,
  askiGirdisi,
  bulunamadiMi,
  faturaHesabiniUygula,
  SunucuAski,
  type AskiSunucusu,
} from './aski'
import { jsonOku, jsonYaz } from './json-sayi'
import { IndirimTip, OdemeYontemi, PosIptalTuru, satirKur, sepetKur, type Sepet } from './tipler'
import { webSepetDegeri, webSepetOku } from './web-sepet-json'

const p = (v: string | number) => Para.oku(String(v))

function sepet(): Sepet {
  return sepetKur({
    satirlar: [
      satirKur({ kimlik: 'k1', urunUid: 'u1', ad: 'Su', barkod: '869', fiyat: p('12.5'), miktar: p(2), kdvOrani: 20, indirimTip: IndirimTip.Yuzde, indirimDeger: p(10), lotNo: 'L7' }),
      satirKur({ kimlik: 'k2', ad: 'Muhtelif Ürün', fiyat: p(30), miktar: p(1), kdvOrani: 1, birim: 'Kg' }),
    ],
    posIptalleri: [{ ad: 'Çay', tur: PosIptalTuru.Silindi, miktar: p(1), tutar: p('9.9'), an: '2026-09-15T09:00:00.000Z', clientUid: '' }],
    kuponKod: 'YAZ',
    promosyon: { uid: 'p1', ad: 'Yaz', indirim: p('2.5') },
  })
}

/** Bellekte taslak servisi ve askı sayacı. */
class SahteTaslak implements AskiSunucusu {
  readonly kayitlar = new Map<string, DraftListItem>()
  private sayac = 6
  private sira = 0
  sayacHatasi: unknown = null
  iadeBeyani: InvoiceInput | null = null
  readonly silinen: [string, string][] = []

  private yaz(uid: string, g: DraftInput): DraftListItem {
    const onceki = this.kayitlar.get(uid)
    const b = create(DraftListItemSchema, {
      uid,
      transType: g.transType,
      status: g.status,
      docNum: g.docNum,
      title: g.title,
      partnerUid: g.partnerUid,
      partnerName: g.partnerName,
      issueDate: g.issueDate,
      taxIncTotalAmount: g.taxIncTotalAmount,
      data: g.data,
      revision: (onceki?.revision ?? 0n) + 1n,
      updatedAt: timestampFromDate(new Date(Date.UTC(2026, 8, 15, 10, 0, this.sira++))),
    })
    this.kayitlar.set(uid, b)
    return b
  }
  async taslakListele(durum: string) {
    return [...this.kayitlar.values()].filter((b) => b.status === durum)
  }
  async taslakGetir(uid: string) {
    return this.kayitlar.get(uid) ?? null
  }
  async taslakOlustur(g: DraftInput) {
    return this.yaz(crypto.randomUUID(), g)
  }
  async taslakGuncelle(uid: string, revizyon: bigint, g: DraftInput) {
    if (this.kayitlar.get(uid)?.revision !== revizyon) throw new Error('revizyon')
    return this.yaz(uid, g)
  }
  async taslakSil(uid: string, satisBelgeUid: string) {
    this.silinen.push([uid, satisBelgeUid])
    this.kayitlar.delete(uid)
  }
  async sayacUret() {
    if (this.sayacHatasi) throw this.sayacHatasi
    return String(++this.sayac)
  }
  async iadeHesapla(fatura: InvoiceInput) {
    this.iadeBeyani = fatura
    return create(InvoiceCalculationSchema, {
      curCode: fatura.curCode,
      totals: create(InvoiceCalcTotalsSchema, {
        taxExcTotalAmount: '100',
        discountAmount: '0.01',
        chargeAmount: '0',
        taxExcAmount: '99.99',
        taxAmount: '20',
        taxIncAmount: '119.99',
        payableAmount: '119.99',
      }),
      lines: fatura.lines.map(() =>
        create(InvoiceCalcLineSchema, { amount: '100', discountAmount: '0.01', chargeAmount: '0', taxExclAmount: '99.99', taxAmount: '20', taxInclAmount: '119.99', payableAmount: '119.99' }),
      ),
    })
  }
}

describe('askı sepet biçimi', () => {
  it('gidiş dönüşte kayıpsızdır; ürün UID’si "kod" alanında da yazılır', () => {
    const k = jsonOku(jsonYaz(webSepetDegeri(sepet(), 'a1'))) as Record<string, unknown>
    expect(k.askiUid).toBe('a1')
    const items = k.items as Record<string, unknown>[]
    expect(items[0].kod).toBe('u1')
    expect((k.posIptalleri as Record<string, unknown>[])[0].tur).toBe('silindi')
    const geri = webSepetOku(k)!
    const ozet = (s: Sepet) => s.satirlar.map((x) => [x.kimlik, x.urunUid, x.ad, x.fiyat.metin(), x.miktar.metin(), x.kdvOrani, x.birim, x.indirimTip, x.indirimDeger.metin(), x.lotNo])
    expect(ozet(geri)).toEqual(ozet(sepet()))
    expect([geri.posIptalleri[0].tur, geri.posIptalleri[0].tutar.metin()]).toEqual([PosIptalTuru.Silindi, '9.9'])
    expect([geri.kuponKod, geri.promosyon?.ad]).toEqual(['YAZ', 'Yaz'])
  })

  it('mobilin yazdığı kayıt: kimliksiz satır, ondalık fiyat, uid yerine kod, bilinmeyen alan', () => {
    const mobil = webSepetOku(
      jsonOku(
        '{"id":3,"baslik":"Sepet 1","isIade":false,"items":[{"urunId":9,"kod":"u9","ad":"Peynir","fiyat":129.9,"miktar":0.35,"kdvOrani":1,"birim":"Kg","indirimTip":0,"indirimDeger":0,"indirimKaynak":0,"personelUid":"p","seriNolar":[]}],"indirimTip":2,"indirimDeger":5}',
      ),
    )!
    expect(mobil.satirlar).toHaveLength(1)
    const s = mobil.satirlar[0]
    expect([s.urunUid, s.fiyat.metin(), s.miktar.metin(), s.personelUid]).toEqual(['u9', '129.9', '0.35', 'p'])
    expect(s.kimlik.length).toBeGreaterThan(0)
    expect([mobil.indirimTip, mobil.indirimDeger.metin()]).toEqual([IndirimTip.Tutar, '5'])
  })
})

describe('askı girdisi', () => {
  it('normal askı hesap damgasını ve normalize satırları taşır', () => {
    const g = askiGirdisi({ sepet: sepet(), uid: crypto.randomUUID(), no: '7', baslik: 'Taslak', musteri: { uid: 'm78', unvan: 'Ali' }, telefon: '', ad: '', niyet: [], durum: ASKI_BEKLEYEN, an: new Date() })
    expect(g.calculation?.calcVersion).toBe(1)
    expect(g.docAmount).toBe(g.calculation?.docAmount)
    expect(g.lines.length).toBe(g.calculation?.lines.length)
    g.lines.forEach((l, i) => {
      expect(l.productUid).toBe(g.calculation!.lines[i].productUid)
      expect(l.price).toBe(g.calculation!.lines[i].price)
      expect(l.amount).toBe(g.calculation!.lines[i].amount)
    })
    expect([g.transType, g.partnerUid, g.partnerName, g.docNum, g.title]).toEqual([1021, 'm78', 'Ali', '7', 'Taslak'])
  })

  it('beyan edilemeyen KDV sıfır satırda hesap eklenmez, tutar sepetten gelir', () => {
    const s = sepetKur({ satirlar: [satirKur({ ad: 'X', fiyat: p(10), miktar: p(2), kdvOrani: 0 })] })
    const g = askiGirdisi({ sepet: s, uid: '', no: '', baslik: 'B', musteri: null, telefon: '', ad: '', niyet: [], durum: ASKI_BEKLEYEN, an: new Date() })
    expect(g.calculation).toBeUndefined()
    expect([g.taxIncTotalAmount, g.lines[0].amount, g.lines[0].quantity, g.lines[0].vatRate]).toEqual(['20', '20', '2', 0])
    const veri = jsonOku(g.data) as Record<string, unknown>
    expect(veri.musteri).toBeNull()
  })

  it('sunucu iade hesabı uyuşmazsa hata', () => {
    const g = askiGirdisi({ sepet: { ...sepet(), iade: true }, uid: '', no: '', baslik: 'B', musteri: null, telefon: '', ad: '', niyet: [], durum: ASKI_BEKLEYEN, an: new Date() })
    expect(() => faturaHesabiniUygula(g.calculation!, create(InvoiceCalculationSchema, { curCode: g.calculation!.curCode }))).toThrow()
    const eksi = create(InvoiceCalculationSchema, {
      curCode: g.calculation!.curCode,
      totals: create(InvoiceCalcTotalsSchema, { taxExcTotalAmount: '-1' }),
      lines: g.calculation!.lines.map(() => create(InvoiceCalcLineSchema, {})),
    })
    expect(() => faturaHesabiniUygula(g.calculation!, eksi)).toThrow(/negatif/)
  })
})

describe('sunucu askısı', () => {
  it('iade askısı kaynak bağını korur, sunucu hesabını yazar ve listelenir; satış sepeti eklenemez', async () => {
    const sahte = new SahteTaslak()
    const askilar = new SunucuAski(sahte)
    const kaynak = crypto.randomUUID()
    const s = sepetKur({
      iade: true,
      satirlar: [satirKur({ kimlik: crypto.randomUUID(), urunUid: 'u1', ad: 'İade', fiyat: p(120), miktar: p(1), kdvOrani: 20, kaynakSatirUid: kaynak, kaynakCariUid: 'm78' })],
    })
    const { uid } = await askilar.askiyaAl(s, null, '', { uid: 'm78', unvan: 'Ali' }, '', '', new Date())
    expect(sahte.iadeBeyani?.lines.map((l) => l.srcInvoiceLineUid)).toEqual([kaynak])
    expect(sahte.kayitlar.get(uid)?.taxIncTotalAmount).toBe('119.99')
    expect(sahte.kayitlar.get(uid)?.transType).toBe(1117)
    expect((await askilar.listele()).map((a) => a.uid)).toEqual([uid])
    const geri = (await askilar.getir(uid))!
    expect(geri.sepet.iade).toBe(true)
    expect([geri.sepet.satirlar[0].kaynakSatirUid, geri.sepet.satirlar[0].kaynakCariUid]).toEqual([kaynak, 'm78'])
    await expect(askilar.ekle(uid, sepet())).rejects.toThrow(ASKI_TUR_UYUSMAZ)
  })

  it('numara alır, çağrılınca kilitlenir, bırakılır; açık kayda eklenmez; çağrılan sepet aynı kayda yazılır', async () => {
    const sahte = new SahteTaslak()
    const askilar = new SunucuAski(sahte)
    const { uid, no } = await askilar.askiyaAl(sepet(), null, '', { uid: 'm78', unvan: 'Ali Veli' }, '555', '', new Date())
    expect(no).toBe('7')
    const kayit = sahte.kayitlar.get(uid)!
    expect([kayit.status, kayit.title, kayit.partnerUid, kayit.transType]).toEqual([ASKI_BEKLEYEN, 'Ali Veli', 'm78', 1021])
    expect(p(kayit.taxIncTotalAmount).metin()).toBe('52.5')
    const liste = await askilar.listele()
    expect(liste.map((a) => [a.no, a.acikMi])).toEqual([['7', false]])
    expect((await askilar.noIleBul(' 7 '))?.uid).toBe(uid)
    expect(await askilar.noIleBul('')).toBeNull()
    const detay = (await askilar.cagir(uid))!
    expect([detay.telefon, detay.musteri?.uid, detay.sepet.satirlar.length]).toEqual(['555', 'm78', 2])
    expect(sahte.kayitlar.get(uid)?.status).toBe(ASKI_CAGRILMIS)
    expect((await askilar.listele())[0].acikMi).toBe(true)
    await expect(askilar.ekle(uid, sepet())).rejects.toThrow(ASKI_BASKA_KASADA)
    await askilar.geriBirak(uid)
    expect(sahte.kayitlar.get(uid)?.status).toBe(ASKI_BEKLEYEN)
    expect(await askilar.ekle(uid, sepet())).toBe('7')
    expect((await askilar.getir(uid))!.sepet.satirlar).toHaveLength(4)
    const ikinci = await askilar.askiyaAl(sepet(), uid, 'tekrar', null, '', 'Ayşe', new Date())
    expect(ikinci).toEqual({ uid, no: '7' })
    expect(sahte.kayitlar.size).toBe(1)
    expect(sahte.kayitlar.get(uid)?.title).toBe('tekrar')
    await askilar.sil(uid, 'f-9')
    expect(sahte.silinen).toEqual([[uid, 'f-9']])
    expect(await askilar.getir(uid)).toBeNull()
    await expect(askilar.ekle(uid, sepet())).rejects.toThrow(ASKI_BULUNAMADI)
    expect(await askilar.cagir(uid)).toBeNull()
  })

  it('başlık sırası: başlık, müşteri, ad, "Askı no", "Askı SS:dd"; sayaç sunucu reddinde numarasız kalır', async () => {
    const sahte = new SahteTaslak()
    const askilar = new SunucuAski(sahte)
    const an = new Date(2026, 8, 15, 9, 5)
    const baslik = async (b: string, m: { uid: string; unvan: string } | null, ad: string) => {
      const { uid } = await askilar.askiyaAl(sepet(), null, b, m, '', ad, an)
      return sahte.kayitlar.get(uid)!.title
    }
    expect(await baslik(' Masa 4 ', { uid: 'm', unvan: 'Ali' }, 'Ayşe')).toBe('Masa 4')
    expect(await baslik('', { uid: 'm', unvan: 'Ali' }, 'Ayşe')).toBe('Ali')
    expect(await baslik('', null, ' Ayşe ')).toBe('Ayşe')
    expect(await baslik('', null, '')).toMatch(/^Askı \d+$/)
    sahte.sayacHatasi = new RpcHatasi(Code.PermissionDenied, 'sayaç yok')
    expect(await baslik('', null, '')).toBe('Askı 09:05')
    sahte.sayacHatasi = new Error('ağ')
    await expect(askilar.askiyaAl(sepet(), null, '', null, '', '', an)).rejects.toThrow('ağ')
  })

  it('liste yeniden eskiye sıralanır', async () => {
    const sahte = new SahteTaslak()
    const askilar = new SunucuAski(sahte)
    const a = await askilar.askiyaAl(sepet(), null, 'A', null, '', '', new Date())
    const b = await askilar.askiyaAl(sepet(), null, 'B', null, '', '', new Date())
    expect((await askilar.listele()).map((x) => x.uid)).toEqual([b.uid, a.uid])
  })

  it('geri bırakma hatası yutulur', async () => {
    const sahte = new SahteTaslak()
    sahte.taslakGetir = () => Promise.reject(new Error('ağ'))
    await expect(new SunucuAski(sahte).geriBirak('x')).resolves.toBeUndefined()
  })
})

describe('askı verisi ve tahsilat planı', () => {
  it('mobil tahsilat planı ve müşteri taslak verisinden çözülür; sıfır plan satırı düşer', () => {
    const b = create(DraftListItemSchema, {
      uid: 'x',
      docNum: '12',
      title: 'Masa 4',
      status: ASKI_BEKLEYEN,
      data: '{"cart":{"items":[{"id":"i1","uid":"u5","ad":"Kahve","fiyat":80,"miktar":2,"kdvOrani":10}]},"musteri":{"id":"c9","unvan":"Veli"},"telefon":"532","ad":"","odemeNiyeti":[{"tur":"nakit","tutar":60},{"tur":"kart","tutar":100},{"tur":"havale","tutar":0}],"kayitZamani":"2026-09-15T10:00:00Z"}',
    })
    const d = askiDetayiOku(b)!
    expect([d.no, d.baslik, d.musteri?.uid, d.telefon, d.acikMi]).toEqual(['12', 'Masa 4', 'c9', '532', false])
    expect(d.odemeNiyeti.map((n) => [n.tur, n.tutar.metin()])).toEqual([
      ['nakit', '60'],
      ['kart', '100'],
    ])
    expect(askiDetayiOku(create(DraftListItemSchema, { data: '{bozuk' }))).toBeNull()
    expect(askiDetayiOku(create(DraftListItemSchema, { data: '{"musteri":null}' }))).toBeNull()
    expect(askiDetayiOku(create(DraftListItemSchema, { data: '' }))).toBeNull()
    expect(askiDetayiOku(create(DraftListItemSchema, { data: '{"cart":{},"musteri":{"id":42}}' }))?.musteri?.uid).toBe('42')
  })

  it('askıdan açılacak ödeme yöntemi ve plan', () => {
    const plan = [{ tur: 'kart', tutar: p(100) }]
    expect(askidanAcilacakYontem(OdemeYontemi.Nakit, plan, true)).toBe(OdemeYontemi.Nakit)
    expect(askidanAcilacakYontem(null, plan, true)).toBe(OdemeYontemi.Kart)
    expect(askidanAcilacakYontem(null, [{ tur: 'nakit', tutar: p(1) }], true)).toBe(OdemeYontemi.Nakit)
    expect(askidanAcilacakYontem(null, plan, false)).toBeNull()
    expect(askidanAcilacakYontem(null, [], true)).toBeNull()
    expect(askidanTahsilatPlani(null, plan)).toBe(plan)
    expect(askidanTahsilatPlani(OdemeYontemi.Kart, plan)).toEqual([])
  })

  it('bulunamadı hatası', () => {
    expect(bulunamadiMi(new RpcHatasi(Code.NotFound, 'yok'))).toBe(true)
    expect(bulunamadiMi(new RpcHatasi(Code.Internal, 'x'))).toBe(false)
    expect(bulunamadiMi(new Error('x'))).toBe(false)
  })
})
