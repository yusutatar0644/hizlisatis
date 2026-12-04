// Köprü kanalları (Y2): kapalı liste. Her kanalın girdisi burada doğrulanır;
// ekran yalnız bu kanallarla ana sürece ulaşır. Yeni kanal hem buraya hem
// `src/kopru-tipi.ts`'e hem de köprüye (`electron/kopru/index.ts`) eklenir.
import { ipcMain, type IpcMainInvokeEvent } from 'electron'

export type Dogrulayici<T> = (girdi: unknown[]) => T

export class KanalHatasi extends Error {}

const kayitli = new Set<string>()

/** Kanal kaydeder. Doğrulayıcı geçersiz girdide KanalHatasi fırlatır. */
export function kanal<T>(ad: string, dogrula: Dogrulayici<T>, isle: (girdi: T, olay: IpcMainInvokeEvent) => unknown): void {
  if (kayitli.has(ad)) throw new Error('kanal iki kez kaydedildi: ' + ad)
  kayitli.add(ad)
  ipcMain.handle(ad, async (olay, ...girdi) => {
    if (!guvenilirGonderen(olay)) throw new KanalHatasi('izinsiz gönderen')
    return isle(dogrula(girdi), olay)
  })
}

export function kayitliKanallar(): string[] {
  return [...kayitli].sort()
}

let guvenilirKokler: string[] = []
/** Yalnız kendi sayfalarımızdan gelen çağrı kabul edilir. */
export function guvenilirKokleriAyarla(kokler: string[]): void {
  guvenilirKokler = kokler
}

function guvenilirGonderen(olay: IpcMainInvokeEvent): boolean {
  const adres = olay.senderFrame?.url ?? ''
  return guvenilirKokler.some((k) => adres.startsWith(k))
}

// ── doğrulayıcı yapı taşları ──

export const girdisiz: Dogrulayici<void> = () => undefined

export function metin(i: unknown, ad: string, enCok = 4096): string {
  if (typeof i !== 'string' || i.length > enCok) throw new KanalHatasi(`${ad}: metin bekleniyordu`)
  return i
}

export function metinYaDaBos(i: unknown, ad: string, enCok = 1_000_000): string | null {
  if (i === null) return null
  return metin(i, ad, enCok)
}

export function sayi(i: unknown, ad: string): number {
  if (typeof i !== 'number' || !Number.isFinite(i)) throw new KanalHatasi(`${ad}: sayı bekleniyordu`)
  return i
}

export function mantiksal(i: unknown, ad: string): boolean {
  if (typeof i !== 'boolean') throw new KanalHatasi(`${ad}: mantıksal değer bekleniyordu`)
  return i
}

export function bayt(i: unknown, ad: string, enCok = 64 * 1024 * 1024): Uint8Array {
  if (!(i instanceof Uint8Array) || i.length > enCok) throw new KanalHatasi(`${ad}: bayt dizisi bekleniyordu`)
  return i
}

export function basliklar(i: unknown): Array<[string, string]> {
  if (!Array.isArray(i) || i.length > 64) throw new KanalHatasi('başlıklar geçersiz')
  return i.map((c) => {
    if (!Array.isArray(c) || c.length !== 2) throw new KanalHatasi('başlık geçersiz')
    return [metin(c[0], 'başlık adı', 256), metin(c[1], 'başlık değeri', 8192)] as [string, string]
  })
}

/** Yerel ayar anahtarı: harf, rakam, nokta, tire, alt çizgi. */
export function ayarAnahtari(i: unknown): string {
  const a = metin(i, 'anahtar', 200)
  if (!/^[A-Za-z0-9._-]+$/.test(a)) throw new KanalHatasi('anahtar geçersiz')
  // Ana sürecin kendi kayıtları ekrandan yazılamaz ve okunamaz.
  if (a.startsWith('firma.') || a.startsWith('guvenilirCihaz.') || a.startsWith('_')) throw new KanalHatasi('anahtar korunuyor')
  return a
}
