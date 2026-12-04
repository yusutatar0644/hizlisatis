// Arka ofis pencere testlerinin ortak araçları (happy-dom). Test dosyası başında
// `// @vitest-environment happy-dom` gerekir. Sunucu çağrıları testte `vi.mock` ile pencerenin
// tel modülünden sahtelenir; burada yalnız çizim, oturum bağlamı ve olay yardımcıları vardır.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { OturumBaglami, type OturumDurumu } from '@/kabuk/oturum/baglam'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/** Bütün yetkileri, modülleri ve yetenekleri açık sahte oturum (G55/G67/G69 görünürlüğü). */
export function sahteOturum(ozel: Partial<OturumDurumu> = {}): OturumDurumu {
  return {
    origin: 'https://deneme.example.test',
    firmaUid: 'firma-1',
    kullanici: {
      uid: 'kullanici-1',
      kullaniciAdi: 'admin',
      adSoyad: 'Deneme Yönetici',
      eposta: 'admin@example.test',
      epostaDogrulandi: true,
      rolTipi: 1,
      magazaUid: 'magaza-1',
      varsayilanKasaUid: 'kasa-1',
      izinler: null,
      gerekceIzinleri: null,
    },
    hak: { programlar: 0, moduller: [], yetenekler: [], firmaModulleri: [], saltOkunur: false, lisansBitisi: null, erisimBitisi: null },
    yetkili: () => true,
    gerekceGerekli: () => false,
    modulAcik: () => true,
    yetenekAcik: () => true,
    yonetici: true,
    sistemYoneticisi: true,
    tazele: async () => {},
    cikis: async () => {},
    ...ozel,
  }
}

export interface Cizim {
  kap: HTMLElement
  sorgu: QueryClient
  /** Bekleyen sözleri ve React güncellemelerini boşaltır. */
  bosalt: () => Promise<void>
  kaldir: () => void
}

/** Pencereyi QueryClient ve oturum bağlamıyla çizer. Diyaloglar `document.body`'ye taşındığı için aramalar `document` üzerinden yapılır. */
export async function ciz(oge: ReactElement, secenek: { oturum?: OturumDurumu; sorgu?: QueryClient } = {}): Promise<Cizim> {
  const kap = document.createElement('div')
  document.body.appendChild(kap)
  const sorgu = secenek.sorgu ?? new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } } })
  let kok: Root | null = null
  await act(async () => {
    kok = createRoot(kap)
    kok.render(
      <QueryClientProvider client={sorgu}>
        <OturumBaglami.Provider value={secenek.oturum ?? sahteOturum()}>{oge}</OturumBaglami.Provider>
      </QueryClientProvider>,
    )
  })
  const bosalt = async () => {
    for (let i = 0; i < 5; i++) await act(async () => new Promise(r => setTimeout(r, 0)))
  }
  await bosalt()
  return {
    kap,
    sorgu,
    bosalt,
    kaldir: () => {
      act(() => kok?.unmount())
      kap.remove()
      document.body.innerHTML = ''
    },
  }
}

/** Belgede metni içeren ilk öğe (yaprak düzeyine en yakın). */
export function metinBul(metin: string | RegExp, secici = '*'): HTMLElement | null {
  const uyar = (s: string) => (typeof metin === 'string' ? s.includes(metin) : metin.test(s))
  const adaylar = Array.from(document.querySelectorAll<HTMLElement>(secici)).filter(e => uyar(e.textContent ?? ''))
  return adaylar.find(e => !Array.from(e.children).some(c => uyar(c.textContent ?? ''))) ?? adaylar[adaylar.length - 1] ?? null
}

/** Metni taşıyan düğme. */
export function dugmeBul(metin: string | RegExp): HTMLButtonElement | null {
  return Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(b => {
    const s = (b.textContent ?? '') + ' ' + (b.getAttribute('aria-label') ?? '') + ' ' + (b.title ?? '')
    return typeof metin === 'string' ? s.includes(metin) : metin.test(s)
  }) ?? null
}

export async function tikla(e: Element | null, cift = false): Promise<void> {
  if (!e) throw new Error('tıklanacak öğe yok')
  await act(async () => {
    e.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    ;(e as HTMLElement).click()
    if (cift) e.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
  })
  await act(async () => new Promise(r => setTimeout(r, 0)))
}

/** React denetimli girdiye değer yazar (yerel ayarlayıcı + input olayı). */
export async function yaz(e: Element | null, deger: string): Promise<void> {
  if (!(e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement)) throw new Error('yazılacak girdi yok')
  const proto = e instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype
  const ayarla = Object.getOwnPropertyDescriptor(proto, 'value')!.set!
  await act(async () => {
    ayarla.call(e, deger)
    e.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await act(async () => new Promise(r => setTimeout(r, 0)))
}

export async function tus(e: Element | null, key: string, ek: KeyboardEventInit = {}): Promise<void> {
  if (!e) throw new Error('tuş gönderilecek öğe yok')
  await act(async () => {
    e.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...ek }))
  })
  await act(async () => new Promise(r => setTimeout(r, 0)))
}

/**
 * Koşul sağlanana kadar bekler (en çok `ms`). Tam koşuda happy-dom pencereleri yük altında tek başına
 * koşulan hâlinin birkaç katı sürer; arka ofis test dosyaları bu yüzden `describe` süresini 30 sn verir.
 */
export async function bekle(kosul: () => boolean, ms = 10_000): Promise<void> {
  const son = Date.now() + ms
  while (!kosul()) {
    if (Date.now() > son) throw new Error('beklenen durum gelmedi')
    await act(async () => new Promise(r => setTimeout(r, 10)))
  }
}
