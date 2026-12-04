// @vitest-environment happy-dom
// Günlük Kasa Raporu penceresi — Hızlı Satış `RaporlarTesti` pencere örnekleri: açılışta rapor bir kez
// kendi kasiyeriyle yüklenir; liste reddinde kendi adıyla sürer; gün ve kasiyer değişimi yeniden yükler;
// kart farkı POS girildikçe yazılır; fiş, PDF ve arşiv kaydı ekrandaki anlık hâli taşır. Bugün 29.11.2026.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Code } from '@connectrpc/connect'
import { RpcHatasi } from '@/tel/api/connect'
import { ornekSatis } from '@/tel/api/arka-ofis/raporlar/test-ornegi'
import { ciz, dugmeBul, sahteOturum, tikla, yaz, type Cizim } from '@/kabuk/arka-ofis/ortak/test-araclari'
import GunlukKasaRaporuPenceresi from './GunlukKasaRaporuPenceresi'

const tel = vi.hoisted(() => ({
  satisOzetiGetir: vi.fn(),
  aktifKullanicilariGetir: vi.fn(),
  kasaRaporuKaydet: vi.fn(),
}))
vi.mock('@/tel/api/arka-ofis/raporlar/gunluk-kasa', async kaynak => ({ ...(await kaynak<object>()), ...tel }))

const baski = vi.hoisted(() => ({ fisCiktisiBas: vi.fn(), pdfKaydet: vi.fn() }))
vi.mock('@/govde/yazdirma', async kaynak => ({ ...(await kaynak<object>()), yazdirma: () => baski }))

vi.mock('@/govde/arka-ofis/raporlar/gunluk-kasa', async kaynak => ({
  ...(await kaynak<object>()),
  ciktiKaynagiGetir: async () => ({ magaza: { ad: 'Merkez Mağaza', adres: '' }, genislikMm: 80 }),
}))

const pdfUret = vi.fn(async () => new Uint8Array([37, 80, 68, 70]))

let cizim: Cizim | null = null
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 29, 12, 0))
  tel.satisOzetiGetir.mockReset().mockResolvedValue(ornekSatis())
  tel.aktifKullanicilariGetir.mockReset().mockResolvedValue([{ uid: 'u9', ad: 'ali' }])
  tel.kasaRaporuKaydet.mockReset().mockResolvedValue('k1')
  baski.fisCiktisiBas.mockReset().mockResolvedValue({ son: { tur: 'tamam', mesaj: '', yaziciAdi: 'Fiş', ayrinti: '' }, sistemeGecildi: false, sistemBasarili: false, eslemeYok: false })
  baski.pdfKaydet.mockReset().mockResolvedValue(true)
  pdfUret.mockClear()
  ;(window as unknown as { hizlipos: unknown }).hizlipos = { yazici: { pdfUret } }
})
afterEach(() => {
  cizim?.kaldir()
  cizim = null
  vi.useRealTimers()
})

const ac = async (rolTipi = 1) => {
  const o = sahteOturum()
  cizim = await ciz(<GunlukKasaRaporuPenceresi kapat={() => {}} secenek={undefined} />, { oturum: { ...o, kullanici: { ...o.kullanici!, rolTipi } } })
  await cizim.bosalt()
}
const kutu = (anahtar: string) => document.querySelector(`[data-kutu="${anahtar}"] [data-deger]`)?.textContent
const altBaslik = () => document.body.textContent ?? ''
const kasiyerKutusu = () => document.querySelector<HTMLButtonElement>('[data-kasiyer] [role="combobox"]')!
const bant = () => document.querySelector('[data-gunluk-kasa]')?.firstElementChild?.textContent ?? ''
const tikTik = async (e: Element | null) => {
  await tikla(e)
  await cizim!.bosalt()
}

describe('GunlukKasaRaporuPenceresi', { timeout: 30_000 }, () => {
  it('yönetici: rapor bugünün ve kendi kasiyerinin; kutular dolar; kasiyer kutusu açık', async () => {
    await ac()
    expect(tel.satisOzetiGetir).toHaveBeenCalledTimes(1)
    expect(tel.satisOzetiGetir).toHaveBeenCalledWith('2026-11-29', 'kullanici-1')
    expect(tel.aktifKullanicilariGetir).toHaveBeenCalledTimes(1)
    expect(kutu('Tahsilat.Nakit')).toBe('₺ 900,00')
    expect(kutu('GunlukKasa.KrediKarti')).toBe('₺ 400,00')
    expect(kutu('Rapor.Askida')).toBe('₺ 4.912,45')
    expect(altBaslik()).toContain('29.11.2026 · Deneme Yönetici')
    expect(kasiyerKutusu().textContent).toContain('Deneme Yönetici')
    expect(kasiyerKutusu().disabled).toBe(false)
    expect(document.querySelector('[data-fark]')?.textContent).toBe('—')
    // Üç sekme; hesap detayının alt toplamı (ızgara satırları sanal çizilir, happy-dom'da ölçü yoktur).
    expect(document.body.textContent).toContain('İşlem türü dökümü')
    expect(document.querySelector('[data-toplamlar]')?.textContent).toContain('1.300,00')
  })

  it('liste reddinde ve yönetici olmayan kullanıcıda yalnız kendisi; rapor yine yüklenir', async () => {
    tel.aktifKullanicilariGetir.mockRejectedValue(new RpcHatasi(Code.PermissionDenied, 'Bu işlem yönetici yetkisi ister.'))
    await ac()
    expect(tel.satisOzetiGetir).toHaveBeenCalledWith('2026-11-29', 'kullanici-1')
    expect(kasiyerKutusu().disabled).toBe(true)
    expect(bant()).not.toContain('yönetici yetkisi')
    cizim!.kaldir()

    tel.aktifKullanicilariGetir.mockClear()
    tel.satisOzetiGetir.mockClear()
    await ac(3)
    expect(tel.aktifKullanicilariGetir).not.toHaveBeenCalled()
    expect(tel.satisOzetiGetir).toHaveBeenCalledTimes(1)
    expect(kasiyerKutusu().disabled).toBe(true)
  })

  it('gün kaydırma ve kasiyer seçimi raporu yeniden yükler', async () => {
    await ac()
    await tikTik(document.querySelector('[data-gun-onceki]'))
    expect(tel.satisOzetiGetir).toHaveBeenLastCalledWith('2026-11-28', 'kullanici-1')
    expect(altBaslik()).toContain('28.11.2026')
    await tikTik(document.querySelector('[data-gun-sonraki]'))
    await tikTik(document.querySelector('[data-gun-sonraki]'))
    expect(tel.satisOzetiGetir).toHaveBeenLastCalledWith('2026-11-30', 'kullanici-1')
    await tikTik(document.querySelector('[data-bugun]'))
    expect(altBaslik()).toContain('29.11.2026')
    await tikTik(document.querySelector('[data-dun]'))
    expect(altBaslik()).toContain('28.11.2026')

    await tikTik(document.querySelector('[data-bugun]'))
    kasiyerKutusu().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    await cizim!.bosalt()
    const ali = Array.from(document.querySelectorAll('[role="option"]')).find(o => o.textContent === 'ali')!
    ali.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    await cizim!.bosalt()
    expect(tel.satisOzetiGetir).toHaveBeenLastCalledWith('2026-11-29', 'u9')
    expect(altBaslik()).toContain('29.11.2026 · ali')
  })

  it('kart farkı POS girildikçe yazılır; okunamayan POS boş farktır', async () => {
    await ac()
    const pos = document.querySelector<HTMLInputElement>('[data-pos-gun-sonu]')!
    await yaz(pos, '410,50')
    expect(document.querySelector('[data-fark]')?.textContent).toBe('₺ 10,50')
    await yaz(pos, '400')
    expect(document.querySelector('[data-fark]')?.textContent).toBe('₺ 0,00')
    await yaz(pos, 'abc')
    expect(document.querySelector('[data-fark]')?.textContent).toBe('—')
  })

  it('Fiş Yazdır anlık hâli satış fişi kâğıdına basar', async () => {
    await ac()
    await yaz(document.querySelector('[data-pos-gun-sonu]'), '410,50')
    await tikTik(dugmeBul('Fiş Yazdır'))
    expect(baski.fisCiktisiBas).toHaveBeenCalledTimes(1)
    const [satirlar, mm] = baski.fisCiktisiBas.mock.calls[0]! as [Array<{ metin: string }>, number]
    expect(mm).toBe(80)
    const metin = satirlar.map(s => s.metin)
    expect(metin).toContain('GÜNLÜK KASA RAPORU')
    expect(metin.some(m => m.startsWith('Fark') && m.endsWith('+10,50 TL'))).toBe(true)
    expect(metin.some(m => m.startsWith('Kasiyer') && m.endsWith('Deneme Yönetici'))).toBe(true)
    expect(bant()).toContain('Fiş yazıcıya gönderildi.')
  })

  it('PDF Kaydet önerilen adla kaydeder', async () => {
    await ac()
    await tikTik(dugmeBul('PDF Kaydet'))
    expect(baski.pdfKaydet).toHaveBeenCalledWith('gunluk-kasa-raporu-20261129-DenemeYönetici.pdf', expect.stringContaining('Merkez Mağaza'))
    expect(bant()).toContain('PDF kaydedildi')
  })

  it('Kaydet ekrandaki hâli PDF kopyasıyla arşive yazar; okunamayan POS uyarır ve yazmaz', async () => {
    await ac()
    await yaz(document.querySelector('[data-pos-gun-sonu]'), 'abc')
    await tikTik(document.querySelector('[data-kaydet]'))
    expect(tel.kasaRaporuKaydet).not.toHaveBeenCalled()
    expect(bant()).toContain('POS gün sonu tutarı okunamadı')

    await yaz(document.querySelector('[data-pos-gun-sonu]'), '1.250,50')
    await yaz(document.querySelector('[data-aciklama]'), 'iki gün sonu')
    await tikTik(document.querySelector('[data-kaydet]'))
    expect(pdfUret).toHaveBeenCalledTimes(1)
    expect(tel.kasaRaporuKaydet).toHaveBeenCalledTimes(1)
    const k = tel.kasaRaporuKaydet.mock.calls[0]![0] as { kullaniciUid: string; gun: string; not: string; posGunSonu: string; veri: string; pdf: Uint8Array }
    expect([k.kullaniciUid, k.gun, k.not, k.posGunSonu]).toEqual(['kullanici-1', '2026-11-29', 'iki gün sonu', '1250.5'])
    expect(JSON.parse(k.veri).nakit).toBe(900)
    expect(Array.from(k.pdf)).toEqual([37, 80, 68, 70])
    expect(bant()).toContain('Rapor arşive kaydedildi.')
  })
})
