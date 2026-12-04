// @vitest-environment happy-dom
// Satış ekranı: açılış, barkod → satır, tahsilat panelinin açılıp kapanması ve kayıt (sahte sunucuyla).
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { TostKatmani, MesajKutusuKatmani, tostDeposu } from '@/bilesen'
import { BOS_FIYAT_LISTESI_SECENEKLERI } from '@/govde/satis/fiyat-teklifi'
import { Para } from '@/govde/ortak/para'
import { VARSAYILAN_BARKOD_AYARLARI, type HesapOzeti, type UrunOzeti } from '@/govde/satis'
import type { InvoiceInput } from '@/tel/rpc/ticari/v1/evrak/ortak_fatura_pb'
import { calistiriciSifirla, komutCalistir } from '@/kabuk/komut-calistirici'
import { OturumBaglami } from '@/kabuk/oturum/baglam'
import { bekle, sahteOturum, tusaBas, yaz } from './diyalog/test-araclari'
import SatisEkrani from './SatisEkrani'
import type { SatisOrtami } from './satis-denetcisi'
import { BOS_TAHSILAT_FORM_AYARI } from './tahsilat/tahsilat-formu'
import { BOS_KURLAR, satisQk } from './tel/satis-tel'

const URUN: UrunOzeti = {
  uid: 'u1',
  kod: 'K1',
  ad: 'Deneme Ürün',
  barkod: '8690000000001',
  posFiyat: '12.50',
  kdvOrani: 20,
  kdvDepartmanUid: 'd1',
  birim: 'Adet',
  tartili: false,
  listeIskontosu: null,
  takipYontemi: 0,
}
const KASA: HesapOzeti = { uid: 'h1', kod: 'KASA', ad: 'Merkez Kasa', tip: 1, aktif: true, paraKodu: 1 }

interface Kayit {
  tur: number
  fatura: InvoiceInput
}

function sahteOrtam(kayitlar: Kayit[], depo: Map<string, string>): SatisOrtami {
  return {
    urunSorgulari: {
      barkodla: async (b) => (b === URUN.barkod ? { urun: URUN, carpan: Para.oku('1') } : null),
      kodla: async () => null,
    },
    fiyatSorgusu: () => Promise.reject(new Error('fiyat sorulmamalı')),
    kayitSunucusu: {
      dogrula: async () => undefined,
      olustur: async (tur, fatura) => {
        kayitlar.push({ tur, fatura })
        return { uid: 'f-1', belgeNo: 'M1-POS-2026-1' }
      },
      askiSil: async () => undefined,
    },
    iptalIzYazici: () => Promise.reject(new Error('iz yazılmamalı')),
    kampanyaCoz: () => Promise.reject(new Error('kampanya sorulmamalı')),
    kdvIstisnaKatalogu: async () => [],
    iptalSebepleri: async () => [],
    askilar: () => {
      throw new Error('askı yok')
    },
    musteriKodlaBul: async () => null,
    satilabilirSeriler: async () => [],
    depo: {
      sepetYaz: (sekme, govde) => {
        if (govde === null) depo.delete(sekme)
        else depo.set(sekme, govde)
      },
      sepetler: () => [...depo.entries()].map(([sekme, govde]) => ({ sekme, govde })),
    },
  }
}

let kap: HTMLDivElement
let kok: Root
let kayitlar: Kayit[]

async function ac(): Promise<void> {
  kayitlar = []
  const istemci = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity, staleTime: Infinity } } })
  istemci.setQueryData(satisQk.hesaplar(), [KASA])
  istemci.setQueryData(satisQk.kurlar(), BOS_KURLAR)
  istemci.setQueryData(satisQk.ayarlar(), { barkod: VARSAYILAN_BARKOD_AYARLARI, tahsilatFormu: BOS_TAHSILAT_FORM_AYARI })
  istemci.setQueryData(satisQk.fiyatListeleri(), BOS_FIYAT_LISTESI_SECENEKLERI)
  istemci.setQueryData(satisQk.hizliTus(), { paletler: [], varsayilanPaletUid: '', kategoriler: [], tuslar: [] })
  istemci.setQueryData(satisQk.personeller(), [])
  kap = document.createElement('div')
  document.body.append(kap)
  kok = createRoot(kap)
  const ortam = sahteOrtam(kayitlar, new Map())
  await act(async () => {
    kok.render(
      <QueryClientProvider client={istemci}>
        <OturumBaglami.Provider value={sahteOturum()}>
          <SatisEkrani ortam={ortam} />
          <TostKatmani />
          <MesajKutusuKatmani />
        </OturumBaglami.Provider>
      </QueryClientProvider>,
    )
  })
  await bekle(6)
}

const barkodKutusu = () => document.querySelector<HTMLInputElement>('[data-barkod-kutusu]')!
const satirlar = () => [...document.querySelectorAll('[data-sepet-satiri]')]
const tostlar = () => tostDeposu.oku().map((x) => x.mesaj)

async function okut(barkod: string): Promise<void> {
  yaz(barkodKutusu(), barkod)
  tusaBas(barkodKutusu(), 'Enter')
  await bekle(8)
}

beforeEach(async () => {
  calistiriciSifirla()
  await ac()
})

afterEach(async () => {
  await act(async () => kok.unmount())
  kap.remove()
  calistiriciSifirla()
  for (const x of tostDeposu.oku()) tostDeposu.kapat(x.kimlik)
})

describe('satış ekranı', () => {
  it('açılışta boş sepet, barkod kutusu ve eylem şeridi çizilir', () => {
    expect(document.querySelector('[data-satis-alani]')).not.toBeNull()
    expect(document.querySelector('[data-sepet-bos]')).not.toBeNull()
    expect(barkodKutusu()).not.toBeNull()
    expect(document.querySelector('[data-eylem="nakit"]')).not.toBeNull()
    expect(document.querySelector('[data-eylem="satisa-bagla"]')).toBeNull()
  })

  it('sağ yarıda sabit üç sekme ve üç ödeme düğmesi vardır; seçili satırın işlemleri görünür', async () => {
    expect([...document.querySelectorAll('[data-sepet-sekmesi]')].map((e) => e.getAttribute('data-sepet-sekmesi'))).toEqual(['Kasa 1', 'Kasa 2', 'İade'])
    expect([...document.querySelectorAll('[data-eylem-seridi] [data-eylem]')].map((e) => e.getAttribute('data-eylem'))).toEqual(['nakit', 'kart', 'musteri'])
    expect(document.querySelector('[data-satir-islemleri]')).toBeNull()
    await okut(URUN.barkod)
    expect(document.querySelector('[data-sepet-satiri]')?.getAttribute('data-secili')).toBe('true')
    expect([...document.querySelectorAll('[data-satir-islem]')].map((e) => e.getAttribute('data-satir-islem'))).toEqual(['miktar', 'indirim', 'personel', 'sil'])
  })

  it('okutulan barkod sepete satır olarak girer ve toplam güncellenir', async () => {
    await okut(URUN.barkod)
    expect(satirlar()).toHaveLength(1)
    expect(document.querySelector('[data-satir-ad]')?.textContent).toBe('Deneme Ürün')
    expect(document.querySelector('[data-satis-toplam]')?.textContent).toContain('12,50')
    expect(barkodKutusu().value).toBe('')
    await okut(URUN.barkod)
    expect(satirlar()).toHaveLength(1)
    expect(document.querySelector('[data-satir-miktar]')?.textContent).toContain('2')
  })

  it('bulunamayan barkod satır eklemez ve Kayıt Bulunamadı penceresini açar', async () => {
    await okut('8690000099999')
    expect(satirlar()).toHaveLength(0)
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('8690000099999')
    tusaBas(document.querySelector('[role="dialog"]'), 'Escape')
    await bekle(4)
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('tahsilat paneli Nakit ile açılır, Esc ile kapanır; sepet aynen kalır', async () => {
    await okut(URUN.barkod)
    act(() => document.querySelector<HTMLButtonElement>('[data-eylem="nakit"]')!.click())
    await bekle(8)
    expect(document.querySelector('[data-tahsilat-toplam]')?.textContent).toContain('12,50')
    tusaBas(document.querySelector('[role="dialog"]'), 'Escape')
    await bekle(8)
    expect(document.querySelector('[data-tahsilat-toplam]')).toBeNull()
    expect(satirlar()).toHaveLength(1)
  })

  it('F5 komutu tahsilatı açar; Tamamla satışı tek anahtarla kaydeder ve sepeti boşaltır', async () => {
    await okut(URUN.barkod)
    await act(async () => {
      void komutCalistir('satis.nakit')
    })
    await bekle(8)
    act(() => document.querySelector<HTMLButtonElement>('[data-tahsilat-tamamla]')!.click())
    await bekle(12)
    expect(kayitlar).toHaveLength(1)
    expect(kayitlar[0].fatura.clientUid).toMatch(/\S+/)
    expect(satirlar()).toHaveLength(0)
    expect(tostlar().some((m) => m.includes('M1-POS-2026-1'))).toBe(true)
  })
})
