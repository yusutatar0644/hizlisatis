// @vitest-environment happy-dom
// Kabuk ekranlarının açılış/gönderim testleri: giriş penceresi (tanım dosyasındaki adres), şifre değiştir,
// çekmece süzgeci ve üst bant komutları. Sunucu çağrıları tel modülünden sahtelenir; köprü
// (`window.hizlipos`) testte kurulur.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bekle, ciz, dugmeBul, metinBul, sahteOturum, tikla, yaz, type Cizim } from '@/kabuk/arka-ofis/ortak/test-araclari'
import { t } from '@/metin'
import type { SunucuDurumu } from '@/kopru-tipi'

const tel = vi.hoisted(() => ({
  girisYap: vi.fn(),
  sifreDegistir: vi.fn(),
  oturumGetir: vi.fn(),
}))
vi.mock('@/tel/api/oturum/oturum', async (asil) => ({ ...(await asil<object>()), ...tel }))

import { GirisPenceresi } from './giris/GirisPenceresi'
import SifreDegistirPenceresi from './hesap/SifreDegistirPenceresi'
import { Cekmece } from './ana/Cekmece'
import { UstBant } from './ana/UstBant'
import { acikOturum, oturumAsamasiSifirla } from './oturum/oturum-asamasi'
import { calistiriciSifirla, ortamAyarla } from './komut-calistirici'
import { useUstBantYuvasi } from './ana/ust-bant-yuvasi'

const depo = new Map<string, string>()
let origin: string | null
const sunucuYenile = vi.fn()
let sifreKaydiVar = false
const sifreKaydet = vi.fn(async (_kaydet: boolean) => {})
const tanimsiz: SunucuDurumu = { durum: 'tanimsiz', neden: 'Tanım dosyası (.env) bulunamadı.', dosya: null, aranan: ['/veri/.env'] }
const sunucuDurumu = (): SunucuDurumu =>
  origin ? { durum: 'dogrulandi', origin, firmaUid: 'firma-1', dosya: '/veri/.env' } : tanimsiz

function koprukur() {
  ;(window as unknown as { hizlipos: unknown }).hizlipos = {
    oturum: {
      bilgi: async () => ({ origin, firmaUid: origin ? 'firma-1' : null, acik: false }),
      sunucu: async () => sunucuDurumu(),
      sunucuYenile,
      kapat: vi.fn(async () => {}),
      guvenilirCihaziUnut: async () => {},
      sifreKaydi: async (k: string) => ({ kullanilabilir: true, kayitli: sifreKaydiVar && k === 'kasiyer' }),
      sifreKaydet,
    },
    depo: {
      ayarOku: async (a: string) => depo.get(a) ?? null,
      ayarYaz: async (a: string, d: string | null) => void (d == null ? depo.delete(a) : depo.set(a, d)),
      ayarlar: async () => ({}),
      durum: async () => ({ saglam: true, neden: '', yol: '' }),
    },
    sistem: { surum: async () => '1.0.0' },
    hata: { bildir: vi.fn(async () => {}) },
    olayDinle: () => () => {},
  }
}

let c: Cizim | null = null
beforeEach(() => {
  depo.clear()
  origin = 'https://demo.example.test'
  sunucuYenile.mockReset()
  sifreKaydet.mockClear()
  sifreKaydiVar = false
  tel.girisYap.mockReset()
  tel.sifreDegistir.mockReset()
  tel.oturumGetir.mockReset()
  oturumAsamasiSifirla()
  calistiriciSifirla()
  koprukur()
})
afterEach(() => {
  c?.kaldir()
  c = null
  calistiriciSifirla()
})

const girdi = (etiket: string) => document.querySelector<HTMLInputElement>(`input[aria-label="${etiket}"]`) ?? (metinBul(etiket, 'label')?.parentElement?.querySelector('input') as HTMLInputElement | null)

describe('giriş penceresi', () => {
  it('açılır; boş gönderim sunucuya gitmez, uyarı verir', async () => {
    c = await ciz(<GirisPenceresi />)
    expect(metinBul(t('Giris.HosGeldiniz'))).not.toBeNull()
    expect(metinBul('demo.example.test')).not.toBeNull()
    await tikla(dugmeBul(t('Giris.Dugme')))
    expect(metinBul(t('Giris.Alanlar'))).not.toBeNull()
    expect(tel.girisYap).not.toHaveBeenCalled()
  })

  it('başarılı girişte oturum açılır ve kullanıcı adı hatırlanır', async () => {
    tel.girisYap.mockResolvedValue({ oturumAcik: true, sifreDegismeli: false, ikinciAdim: null, epostaAdimi: 'yok', maskeliEposta: '' })
    c = await ciz(<GirisPenceresi />)
    const kutular = document.querySelectorAll<HTMLInputElement>('form input')
    const ad = Array.from(kutular).find((k) => k.autocomplete === 'username')!
    const sifre = Array.from(kutular).find((k) => k.type === 'password')!
    await yaz(ad, 'kasiyer')
    await yaz(sifre, 'gizli-deger')
    await tikla(dugmeBul(t('Giris.Dugme')))
    await bekle(() => acikOturum() !== null)
    expect(tel.girisYap).toHaveBeenCalledWith('kasiyer', 'gizli-deger')
    expect(acikOturum()).toEqual({ origin: 'https://demo.example.test', firmaUid: 'firma-1' })
    expect(depo.get('SonKullanici')).toBe('kasiyer')
  })

  it('kayıtlı şifre varken şifre boş gider ve kayıt korunur; kutu açılış hâlinde işaretlidir', async () => {
    sifreKaydiVar = true
    depo.set('SonKullanici', 'kasiyer')
    tel.girisYap.mockResolvedValue({ oturumAcik: true, sifreDegismeli: false, ikinciAdim: null, epostaAdimi: 'yok', maskeliEposta: '' })
    c = await ciz(<GirisPenceresi />)
    await bekle(() => document.querySelector('[data-kayitli-sifre]') !== null)
    expect(document.querySelector<HTMLInputElement>('[data-sifre-kaydet]')!.checked).toBe(true)
    // Kutu noktalarla dolu görünür; gerçek şifre ekrana inmez.
    const sifreKutusu = document.querySelector<HTMLInputElement>('form input[type="password"]')!
    expect(sifreKutusu.value.length).toBeGreaterThan(0)
    expect(sifreKutusu.hasAttribute('data-kayitli-maske')).toBe(true)
    await tikla(dugmeBul(t('Giris.Dugme')))
    await bekle(() => acikOturum() !== null)
    expect(sifreKaydet).toHaveBeenCalledWith(true)
    expect(tel.girisYap).toHaveBeenCalledWith('kasiyer', '')
  })

  it('kutu kapalıyken giriş kaydın silinmesini ister; yönetici hesabında kutu kapalıdır', async () => {
    tel.girisYap.mockResolvedValue({ oturumAcik: true, sifreDegismeli: false, ikinciAdim: null, epostaAdimi: 'yok', maskeliEposta: '' })
    c = await ciz(<GirisPenceresi />)
    const kutular = document.querySelectorAll<HTMLInputElement>('form input')
    const ad = Array.from(kutular).find((k) => k.autocomplete === 'username')!
    const sifre = Array.from(kutular).find((k) => k.type === 'password')!
    await yaz(ad, 'Admin')
    await bekle(() => document.querySelector<HTMLInputElement>('[data-sifre-kaydet]')!.disabled)
    await yaz(ad, 'kasiyer')
    await bekle(() => !document.querySelector<HTMLInputElement>('[data-sifre-kaydet]')!.disabled)
    await yaz(sifre, 'gizli-deger')
    await tikla(dugmeBul(t('Giris.Dugme')))
    await bekle(() => acikOturum() !== null)
    expect(sifreKaydet).toHaveBeenCalledWith(false)
    expect(tel.girisYap).toHaveBeenCalledWith('kasiyer', 'gizli-deger')
  })

  it('adres tanımsızsa giriş formu yoktur; nedeni ve aranan yerler görünür', async () => {
    origin = null
    c = await ciz(<GirisPenceresi />)
    await bekle(() => metinBul(t('Giris.Sunucu.Tanimsiz')) !== null)
    expect(document.querySelector('form input[type="password"]')).toBeNull()
    expect(metinBul('/veri/.env')).not.toBeNull()
  })

  it('Yeniden dene tanım dosyasını yeniden okutur; doğrulanınca form açılır', async () => {
    origin = null
    sunucuYenile.mockResolvedValue({ durum: 'dogrulandi', origin: 'https://demo.example.test', firmaUid: 'firma-1', dosya: '/veri/.env' })
    c = await ciz(<GirisPenceresi />)
    await bekle(() => metinBul(t('Giris.Sunucu.YenidenDene')) !== null)
    await tikla(dugmeBul(t('Giris.Sunucu.YenidenDene')))
    await bekle(() => document.querySelector('form input[type="password"]') !== null)
    expect(sunucuYenile).toHaveBeenCalledTimes(1)
    expect(metinBul('demo.example.test')).not.toBeNull()
  })
})

describe('şifre değiştir', () => {
  it('uyuşmayan şifre sunucuya gitmez; doğru girdi gider ve sonucu bildirir', async () => {
    const sonuc = vi.fn()
    tel.sifreDegistir.mockResolvedValue(undefined)
    c = await ciz(<SifreDegistirPenceresi kapat={() => {}} secenek={{ sonuc }} />)
    await yaz(girdi(t('Sifre.Eski')), 'eski-deger')
    await yaz(girdi(t('Sifre.Yeni')), 'yeni-deger-1')
    await yaz(girdi(t('Sifre.Tekrar')), 'yeni-deger-2')
    await tikla(dugmeBul(t('Sifre.Degistir')))
    expect(metinBul('uyuşmuyor')).not.toBeNull()
    expect(tel.sifreDegistir).not.toHaveBeenCalled()
    await yaz(girdi(t('Sifre.Eski')), 'eski-deger')
    await yaz(girdi(t('Sifre.Tekrar')), 'yeni-deger-1')
    await tikla(dugmeBul(t('Sifre.Degistir')))
    await bekle(() => sonuc.mock.calls.length > 0)
    expect(tel.sifreDegistir).toHaveBeenCalledWith('eski-deger', 'yeni-deger-1')
    expect(sonuc).toHaveBeenCalledWith(true)
  })
})

describe('çekmece', () => {
  const ac = async (rolTipi: number) => {
    const o = sahteOturum()
    const oturum = sahteOturum({ kullanici: { ...o.kullanici, rolTipi, kullaniciAdi: 'kasiyer', adSoyad: '' }, yonetici: rolTipi !== 3, sistemYoneticisi: rolTipi === 1 })
    ortamAyarla({ gorunurluk: () => ({ rol: rolTipi, dovizAcik: true, promosyonAcik: true }), gorunumDegistir: () => {}, musteriEkraniAc: () => {}, cikis: () => {}, programiKapat: () => {} })
    c = await ciz(<Cekmece acik kapat={() => {}} surum="1.0.0" gorunum="sistem" gorunumSec={() => {}} />, { oturum })
  }

  it('kasiyerde yönetici öğeleri görünmez; rolü Kasiyer yazar', async () => {
    await ac(3)
    expect(metinBul(t('Cekmece.Kasiyer'))).not.toBeNull()
    await tikla(document.querySelector('[data-cekmece-grup="ayarlar"]'))
    expect(document.querySelector('[data-cekmece-oge="tanimlar"]')).toBeNull()
    expect(document.querySelector('[data-cekmece-oge="teraziBarkodu"]')).toBeNull()
  })

  it('sistem yöneticisinde yönetim öğeleri görünür; kullanıcı menüsü açılır', async () => {
    await ac(1)
    await tikla(document.querySelector('[data-cekmece-grup="ayarlar"]'))
    expect(document.querySelector('[data-cekmece-oge="tanimlar"]')).not.toBeNull()
    await tikla(document.querySelector('[data-kullanici-dugmesi]'))
    expect(document.querySelector('[data-kullanici-menusu]')).not.toBeNull()
    expect(document.querySelectorAll('[data-gorunum]')).toHaveLength(3)
  })
})

describe('üst bant', () => {
  it('barkod yuvasını kaydeder; kullanıcı menüsü komut çalıştırıcıdan geçer, kapatma menüsü iki öğe taşır', async () => {
    const cikis = vi.fn()
    ortamAyarla({ gorunurluk: () => ({ rol: 3, dovizAcik: false, promosyonAcik: false }), gorunumDegistir: () => {}, musteriEkraniAc: () => {}, cikis, programiKapat: () => {} })
    let yuva: HTMLElement | null = null
    function YuvaGozcusu() {
      yuva = useUstBantYuvasi()
      return null
    }
    const o = sahteOturum()
    const oturum = sahteOturum({ kullanici: { ...o.kullanici, adSoyad: 'Ayşe Kaya' } })
    c = await ciz(
      <>
        <UstBant surum="1.0.0" hamburger={() => {}} />
        <YuvaGozcusu />
      </>,
      { oturum },
    )
    await bekle(() => yuva !== null)
    expect(yuva).toBe(document.querySelector('[data-ust-bant-yuvasi]'))
    expect(document.querySelector('[data-sepet-sekmesi]')).toBeNull()
    expect(metinBul('Ayşe Kaya')).not.toBeNull()
    await tikla(document.querySelector('[data-bant-menusu="kullanici"]'))
    expect(dugmeBul(t('Cmd.SifreDegistir'))).not.toBeNull()
    await tikla(dugmeBul(t('Bant.OturumuKapat')))
    await bekle(() => cikis.mock.calls.length > 0)
    await tikla(document.querySelector('[data-bant-menusu="kapat"]'))
    expect(dugmeBul(t('Bant.AsagiIndir'))).not.toBeNull()
    expect(dugmeBul(t('Bant.ProgramiKapat'))).not.toBeNull()
  })
})
