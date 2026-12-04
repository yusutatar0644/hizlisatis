// Diyalog testlerinin ortak araçları (@testing-library yok): `react-dom/client` + `act`.
// Diyalog katmanı `document.body`ya taşındığı için sorgular `document` üzerindendir.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, type ComponentType, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { OturumBaglami, type OturumDurumu } from '@/kabuk/oturum/baglam'
import type { SatisDiyalogOzellikleri } from './diyalog-ac'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

export async function bekle(tur = 20): Promise<void> {
  for (let i = 0; i < tur; i++)
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })
}

/** Testin sahte oturumu; yalnız gereken alanlar ezilir. */
export function sahteOturum(ezilen: Partial<OturumDurumu> = {}): OturumDurumu {
  return {
    origin: 'https://deneme.example',
    firmaUid: 'f1',
    kullanici: {
      uid: 'k1',
      kullaniciAdi: 'kasiyer',
      adSoyad: 'Kasiyer',
      eposta: '',
      epostaDogrulandi: true,
      rolTipi: 3,
      magazaUid: 'm1',
      varsayilanKasaUid: 'h1',
      izinler: null,
      gerekceIzinleri: null,
    },
    hak: { programlar: 0, moduller: [], yetenekler: [], firmaModulleri: [], saltOkunur: false, lisansBitisi: null, erisimBitisi: null },
    yetkili: () => true,
    gerekceGerekli: () => false,
    modulAcik: () => false,
    yetenekAcik: () => true,
    yonetici: false,
    sistemYoneticisi: false,
    tazele: async () => undefined,
    cikis: async () => undefined,
    ...ezilen,
  }
}

export interface AcikDiyalog<R> {
  kok: Root
  /** Bitir çağrıldı mı. */
  bitti(): boolean
  /** Bitir'in sonucu (vazgeç null). */
  sonuc(): R | null | undefined
  kapat(): Promise<void>
}

/** Diyaloğu açar; oturum ve sorgu sağlayıcısı sarılıdır. */
export async function diyalogAcTest<S, R>(
  Bilesen: ComponentType<SatisDiyalogOzellikleri<S, R>>,
  secenek: S,
  oturum: OturumDurumu = sahteOturum(),
): Promise<AcikDiyalog<R>> {
  const kap = document.createElement('div')
  document.body.append(kap)
  const kok = createRoot(kap)
  let bitti = false
  let sonuc: R | null | undefined
  const bitir = (s: R | null) => {
    if (bitti) return
    bitti = true
    sonuc = s
  }
  const istemci = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  const sar = (icerik: ReactNode) => (
    <QueryClientProvider client={istemci}>
      <OturumBaglami.Provider value={oturum}>{icerik}</OturumBaglami.Provider>
    </QueryClientProvider>
  )
  await act(async () => {
    kok.render(sar(<Bilesen secenek={secenek} bitir={bitir} />))
  })
  await bekle(4)
  return {
    kok,
    bitti: () => bitti,
    sonuc: () => sonuc,
    kapat: async () => {
      await act(async () => kok.unmount())
      kap.remove()
    },
  }
}

export function tusaBas(hedef: Element | null, key: string, ek: KeyboardEventInit = {}): void {
  act(() => {
    ;(hedef ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...ek }))
  })
}

/** Panelin kendisi (Esc/Enter oradan akar). */
export const panel = (): HTMLElement => document.querySelector<HTMLElement>('[role="dialog"]')!

export const dugme = (metin: string): HTMLButtonElement =>
  [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === metin) as HTMLButtonElement

export function dugmeTikla(metin: string): void {
  const d = dugme(metin)
  if (!d) throw new Error(`Düğme yok: ${metin}`)
  act(() => d.click())
}

/** Denetimli kutuya değer yazar (React'ın izlediği `value` yazıcısıyla). */
export function yaz(kutu: HTMLInputElement | HTMLTextAreaElement, deger: string): void {
  const proto = kutu instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  const yazici = Object.getOwnPropertyDescriptor(proto, 'value')!.set!
  act(() => {
    yazici.call(kutu, deger)
    kutu.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

export const girdi = (secici = 'input'): HTMLInputElement => document.querySelector<HTMLInputElement>(`[role="dialog"] ${secici}`)!

/** Öğeye tıklar (durum güncellemeleri `act` içinde işlenir). */
export function tikla(oge: Element | null | undefined): void {
  if (!oge) throw new Error('Tıklanacak öğe yok')
  act(() => (oge as HTMLElement).click())
}

/** Sanal ızgara ölçü ister; happy-dom yerleşim hesaplamaz. Testin başında bir kez çağrılır. */
export function olcuTaklidi(): void {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 600 })
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 900 })
  HTMLElement.prototype.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: 900, bottom: 600, width: 900, height: 600, toJSON: () => ({}) })
}

/** Izgaranın başlık dışı satırları. */
export const izgaraSatirlari = (): HTMLElement[] =>
  [...document.querySelectorAll<HTMLElement>('[role="grid"] [role="row"]')].filter((r) => !r.querySelector('[role="columnheader"]'))

/** Metni içeren ızgara satırını seçer (fare basışı). */
export function satirSec(metin: string): void {
  const satir = izgaraSatirlari().find((r) => r.textContent?.includes(metin))
  if (!satir) throw new Error(`Izgara satırı yok: ${metin}`)
  act(() => {
    satir.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
  })
}
