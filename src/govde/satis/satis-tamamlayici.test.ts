import { Code } from '@connectrpc/connect'
import { describe, expect, it } from 'vitest'
import { Para } from '@/govde/ortak/para'
import { AgHatasi } from '@/tel/api/istemci'
import { RpcHatasi } from '@/tel/api/connect'
import type { InvoiceInput } from '@/tel/rpc/ticari/v1/evrak/ortak_fatura_pb'
import { IADE_TURU } from './satis-faturasi'
import { SatisSepeti } from './satis-sepeti'
import {
  AsamaMetni,
  BELIRSIZ_SATIS,
  belirsizHataMi,
  CARISIZ_ALICI_ADI,
  CARISIZ_ODEME_HATASI,
  cariCoz,
  HESAPSIZ_ODEME,
  noktala,
  SALT_OKUNUR_SATIS_YOK,
  SatisTamamlayici,
  ULASILAMADI_KAYDEDILMEDI,
  type SatisKayitSunucusu,
} from './satis-tamamlayici'
import { IzlemeYontemi } from './seri'
import { fisAlicisiKur, odemeKur, OdemeYontemi, type KayitSonucu, type MusteriOzeti, type OdemeSatiri, type UrunOzeti } from './tipler'

const p = (v: string | number) => Para.oku(String(v))
const urun = (id: number, fiyat = '10', takip = 0): UrunOzeti => ({
  uid: 'u' + id,
  kod: 'K' + id,
  ad: 'Ürün ' + id,
  barkod: '869' + id,
  posFiyat: fiyat,
  kdvOrani: 20,
  kdvDepartmanUid: 'd1',
  birim: 'Adet',
  tartili: false,
  listeIskontosu: null,
  takipYontemi: takip,
})
const Ali: MusteriOzeti = { uid: 'm9', kod: 'M9', ad: 'Ali', telefon: '', eposta: '', bakiye: '0' }
const nakit = (tutar: string | number, hesap = 'k5'): OdemeSatiri[] => [odemeKur({ yontem: OdemeYontemi.Nakit, tutar: p(tutar), hesapUid: hesap })]

function sepet(adet = 2, fiyat = '10'): SatisSepeti {
  const s = new SatisSepeti()
  s.urunEkle(urun(1, fiyat), p(adet))
  return s
}

type Davranis = (tur: number, f: InvoiceInput) => unknown

/** Sahte kayıt sunucusu: her çağrıyı kaydeder; davranış hata fırlatabilir. */
class Sahte implements SatisKayitSunucusu {
  readonly dogrulanan: InvoiceInput[] = []
  readonly olusturulan: InvoiceInput[] = []
  readonly silinen: [string, string][] = []
  dogrulaDavranis: Davranis = () => undefined
  olusturDavranis: Davranis = () => undefined
  askiDavranis: () => unknown = () => undefined
  private readonly belgeler = new Map<string, KayitSonucu>()

  async dogrula(tur: number, f: InvoiceInput) {
    this.dogrulanan.push(f)
    this.dogrulaDavranis(tur, f)
  }
  async olustur(tur: number, f: InvoiceInput) {
    this.olusturulan.push(f)
    this.olusturDavranis(tur, f)
    const var_ = this.belgeler.get(f.clientUid)
    if (var_) return var_
    const k = { uid: f.clientUid, belgeNo: (tur === IADE_TURU ? 'I-' : 'S-') + (this.belgeler.size + 1) }
    this.belgeler.set(f.clientUid, k)
    return k
  }
  async askiSil(uid: string, belge: string) {
    this.askiDavranis()
    this.silinen.push([uid, belge])
  }
  get belgeSayisi() {
    return this.belgeler.size
  }
}

const kur = (sahte: Sahte, g: Partial<{ saltOkunur: boolean; kanal: string }> = {}) =>
  new SatisTamamlayici({ sunucu: sahte, saltOkunur: () => g.saltOkunur ?? false, kanalUid: () => g.kanal ?? 'pos-1', saat: () => new Date(Date.UTC(2026, 8, 15, 9)) })

describe('satışın tamamlanması (G59/1–2, Y1)', () => {
  it('başarılı satış: önce doğrulama, sonra kayıt; sepet boşalır; aşamalar sırayla', async () => {
    const sahte = new Sahte()
    const t = kur(sahte)
    const asamalar: string[] = []
    t.asamaDegisti = (m) => asamalar.push(m)
    t.posOturumUid = 'v1'
    const s = sepet()
    const r = await t.tamamla(s, nakit(20), 'uid-1')
    expect(r).toEqual({ basarili: true, belgeNo: 'S-1', belgeUid: 'uid-1', mesaj: null, belirsiz: false })
    expect(asamalar).toEqual([AsamaMetni.Dogrulama, AsamaMetni.Kayit])
    expect(sahte.dogrulanan.map((f) => f.clientUid)).toEqual(['uid-1'])
    expect(sahte.olusturulan[0]).toEqual(sahte.dogrulanan[0])
    const g = sahte.olusturulan[0]
    expect([g.partnerUid, g.partnerName, g.salesChannelUid, g.posSessionUid]).toEqual(['', CARISIZ_ALICI_ADI, 'pos-1', 'v1'])
    expect(s.bos).toBe(true)
    expect(s.tahsilatKilitli).toBe(false)
  })

  it('clientUid boşsa hata; boş sepet ve salt okunur bağlamda satış başlamaz', async () => {
    const sahte = new Sahte()
    await expect(kur(sahte).tamamla(sepet(), nakit(20), ' ')).rejects.toThrow()
    expect((await kur(sahte).tamamla(new SatisSepeti(), nakit(20), 'u')).mesaj).toBe('Sepet boş.')
    expect((await kur(sahte, { saltOkunur: true }).tamamla(sepet(), nakit(20), 'u')).mesaj).toBe(SALT_OKUNUR_SATIS_YOK)
    expect(sahte.dogrulanan).toHaveLength(0)
  })

  it('carisiz satış peşindir; hesapsız ödeme durur; müşterili sepette eksik ödeme serbesttir', async () => {
    const sahte = new Sahte()
    expect((await kur(sahte).tamamla(sepet(), nakit(1), 'u1')).mesaj).toBe(CARISIZ_ODEME_HATASI)
    const s = sepet()
    s.musteri = Ali
    expect((await kur(sahte).tamamla(s, nakit(20, ''), 'u2')).mesaj).toBe(HESAPSIZ_ODEME)
    expect(sahte.dogrulanan).toHaveLength(0)
    expect((await kur(sahte).tamamla(s, nakit(5), 'u3')).basarili).toBe(true)
    const g = sahte.olusturulan.at(-1)!
    expect([g.partnerUid, g.payments.map((x) => x.amount)]).toEqual(['m9', ['5']])
    const s2 = sepet()
    s2.musteri = Ali
    expect((await kur(sahte).tamamla(s2, [], 'u4')).basarili).toBe(true)
    expect(sahte.olusturulan.at(-1)!.payments).toHaveLength(0)
  })

  it('para üstü belgeden düşülmüş gider; veresiye satırı ödeme değildir', async () => {
    const sahte = new Sahte()
    expect((await kur(sahte).tamamla(sepet(), nakit(50), 'u1')).basarili).toBe(true)
    expect(sahte.olusturulan[0].payments.map((x) => x.amount)).toEqual(['20'])
    const s = sepet()
    s.musteri = Ali
    await kur(sahte).tamamla(s, [odemeKur({ yontem: OdemeYontemi.Veresiye, tutar: p(20), hesapUid: '' })], 'u2')
    expect(sahte.olusturulan.at(-1)!.payments).toHaveLength(0)
  })

  it('seri takipli serisiz satır kaydedilmez', async () => {
    const sahte = new Sahte()
    const s = new SatisSepeti()
    s.urunEkle(urun(7, '1000', IzlemeYontemi.Seri))
    const r = await kur(sahte).tamamla(s, nakit(1000), 'u')
    expect(r.basarili).toBe(false)
    expect(r.mesaj).toContain('seri numarası zorunludur')
    expect(sahte.dogrulanan).toHaveLength(0)
  })

  it('doğrulama reddi: belge gitmez, sepet kilitlenmez; ağ hatası "kaydedilmedi"', async () => {
    const sahte = new Sahte()
    sahte.dogrulaDavranis = () => {
      throw new RpcHatasi(Code.FailedPrecondition, 'stok yetersiz')
    }
    const s = sepet()
    const r = await kur(sahte).tamamla(s, nakit(20), 'u1')
    expect([r.basarili, r.mesaj, r.belirsiz]).toEqual([false, 'stok yetersiz.', false])
    expect(sahte.olusturulan).toHaveLength(0)
    expect(s.tahsilatKilitli).toBe(false)
    sahte.dogrulaDavranis = () => {
      throw new AgHatasi('ağ')
    }
    expect((await kur(sahte).tamamla(s, nakit(20), 'u2')).mesaj).toBe(ULASILAMADI_KAYDEDILMEDI)
    expect(s.tahsilatKilitli).toBe(false)
  })

  it('kaynaklı iadede doğrulama ağ hatası ayrı söylenir', async () => {
    const sahte = new Sahte()
    sahte.dogrulaDavranis = () => {
      throw new RpcHatasi(Code.Unavailable, 'yok')
    }
    const s = new SatisSepeti()
    s.iade = true
    s.kalemEkle({ ...s.urunEkle(urun(1)).satir(), kimlik: crypto.randomUUID(), kaynakSatirUid: 'k1' })
    expect((await kur(sahte).tamamla(s, nakit(20), 'u')).mesaj).toBe('Kaynağa bağlı iade sunucuda doğrulanamadı.')
  })

  it('belirsiz sonuç: sepet kilitli kalır, yeniden deneme aynı anahtar ve ödemelerle gider, ikinci fatura kesilmez', async () => {
    const sahte = new Sahte()
    let kes = true
    sahte.olusturDavranis = () => {
      if (kes) throw new AgHatasi('ağ')
    }
    const s = sepet()
    const r = await kur(sahte).tamamla(s, nakit(50), 'uid-A')
    expect([r.basarili, r.belirsiz, r.mesaj]).toEqual([false, true, BELIRSIZ_SATIS])
    expect(s.tahsilatKilitli).toBe(true)
    expect(() => s.urunEkle(urun(2))).toThrow()
    kes = false
    const r2 = await kur(sahte).tamamla(s, nakit(999), 'uid-B')
    expect(r2.basarili).toBe(true)
    expect(sahte.olusturulan.map((f) => f.clientUid)).toEqual(['uid-A', 'uid-A'])
    expect(sahte.olusturulan[1]).toEqual(sahte.olusturulan[0])
    expect(sahte.dogrulanan).toHaveLength(1)
    expect(sahte.belgeSayisi).toBe(1)
    expect(s.bos).toBe(true)
  })

  it('kayıt reddi damgayı kaldırır: sepet düzeltilebilir', async () => {
    const sahte = new Sahte()
    sahte.olusturDavranis = () => {
      throw new RpcHatasi(Code.FailedPrecondition, 'kapalı dönem')
    }
    const s = sepet()
    const r = await kur(sahte).tamamla(s, nakit(20), 'u')
    expect([r.basarili, r.belirsiz, r.mesaj]).toEqual([false, false, 'Satış kaydedilemedi: kapalı dönem.'])
    expect(s.tahsilatKilitli).toBe(false)
    expect(s.bos).toBe(false)
  })

  it('askıdan gelen satış askıyı satış belgesiyle siler; silinemezse satış geçerli, uyarı döner', async () => {
    const sahte = new Sahte()
    const s = sepet()
    s.askiUid = 'a1'
    expect((await kur(sahte).tamamla(s, nakit(20), 'uid-20')).basarili).toBe(true)
    expect(sahte.silinen).toEqual([['a1', 'uid-20']])
    expect(s.askiUid).toBeUndefined()
    const s2 = sepet()
    s2.askiUid = 'a2'
    sahte.askiDavranis = () => {
      throw new Error('ağ yok')
    }
    const r = await kur(sahte).tamamla(s2, nakit(20), 'uid-21')
    expect(r.basarili).toBe(true)
    expect(r.mesaj).toBe('Satış kaydedildi ama askı kaydı silinemedi: ağ yok. Askı listesinden silin.')
  })

  it('fiş bilgileri (alıcı, açıklama, personel) belgeye gider', async () => {
    const sahte = new Sahte()
    const t = kur(sahte)
    t.alici = fisAlicisiKur({ ad: 'Ayşe', vergiNo: '1234567890' })
    t.aciklama = 'not'
    t.personelUid = 'p7'
    const asamalar: string[] = []
    t.asamaDegisti = (m) => asamalar.push(m)
    const r = await t.tamamla(sepet(), nakit(20), 'f-1')
    expect(r.basarili).toBe(true)
    expect(asamalar.at(-1)).toBe(AsamaMetni.Kayit)
    const g = sahte.olusturulan[0]
    expect([g.partnerName, g.taxNumber, g.docNote, g.personnelUid]).toEqual(['Ayşe', '1234567890', 'not', 'p7'])
  })

  it('iade türü IadeFaturasi servisine gider', async () => {
    const sahte = new Sahte()
    const turler: number[] = []
    sahte.olusturDavranis = (tur) => void turler.push(tur)
    const s = sepet()
    s.iade = true
    expect((await kur(sahte).tamamla(s, nakit(20), 'i-1')).belgeNo).toBe('I-1')
    expect(turler).toEqual([IADE_TURU])
  })
})

describe('yardımcılar', () => {
  it('noktalama, cari çözümü ve belirsiz hata', () => {
    expect([noktala(''), noktala('a'), noktala('a.'), noktala('a?')]).toEqual(['', 'a.', 'a.', 'a?'])
    expect(cariCoz(null)).toEqual({ uid: '', ad: CARISIZ_ALICI_ADI })
    expect(cariCoz(Ali)).toEqual({ uid: 'm9', ad: 'Ali' })
    expect(belirsizHataMi(new AgHatasi('x'))).toBe(true)
    for (const k of [Code.DeadlineExceeded, Code.Unknown, Code.Canceled, Code.Unavailable]) expect(belirsizHataMi(new RpcHatasi(k, 'x'))).toBe(true)
    for (const k of [Code.PermissionDenied, Code.Unauthenticated, Code.FailedPrecondition, Code.InvalidArgument]) expect(belirsizHataMi(new RpcHatasi(k, 'x'))).toBe(false)
    expect(belirsizHataMi(new Error('x'))).toBe(false)
  })
})
