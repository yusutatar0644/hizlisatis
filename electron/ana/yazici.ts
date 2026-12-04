// Yazıcı bağlantıları (docs/kilavuz/mimari.md §Yazdırma). Fiş ve rulo makbuzun baytlarını ekran
// (gövde) üretir; burası yalnız iletir:
//   ag:<host>:<port>        TCP ham port (çoğunda 9100)
//   windows:<yazıcı adı>    Windows biriktiricisine RAW iş (winspool eklentisi)
//   seri:<port>:<baud>      Bluetooth COM / seri yazıcı
// WindowsCizimi ve A4 evrak gizli pencerede çizilip sessizce basılır ya da
// PDF'e dönüştürülür. Doğrudan baskı durursa karar ekranındadır (üç seçenekli
// soru); burası kendiliğinden başka yola geçmez.
import { app, BrowserWindow, dialog, shell } from 'electron'
import { execFile } from 'node:child_process'
import { createRequire } from 'node:module'
import net from 'node:net'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bayt, girdisiz, kanal, KanalHatasi, metin } from './kanallar'
import { seriYaz } from './seri'

const TCP_SURE_MS = 8000

export function tcpGonder(host: string, port: number, veri: Uint8Array, sureMs = TCP_SURE_MS): Promise<void> {
  return new Promise((coz, reddet) => {
    const s = net.createConnection({ host, port })
    let bitti = false
    const son = (e?: Error) => {
      if (bitti) return
      bitti = true
      s.destroy()
      if (e) reddet(e)
      else coz()
    }
    s.setTimeout(sureMs, () => son(new Error('Yazıcı yanıt vermedi (' + host + ':' + port + ')')))
    s.on('error', (e) => son(new Error('Yazıcıya bağlanılamadı (' + host + ':' + port + '): ' + e.message)))
    s.on('connect', () => {
      s.end(Buffer.from(veri), () => son())
    })
  })
}

interface WinspoolEklentisi {
  hamYaz(yazici: string, belgeAdi: string, veri: Buffer): void
}

let eklenti: WinspoolEklentisi | null | undefined
function winspool(): WinspoolEklentisi | null {
  if (eklenti !== undefined) return eklenti
  eklenti = null
  if (process.platform !== 'win32') return null
  const yollar = [
    join(process.resourcesPath ?? '', 'winspool.node'),
    join(app.getAppPath(), 'build', 'Release', 'winspool.node'),
  ]
  const iste = createRequire(import.meta.url)
  for (const y of yollar) {
    try {
      eklenti = iste(y) as WinspoolEklentisi
      return eklenti
    } catch {
      /* sıradaki */
    }
  }
  return null
}

export function hedefCoz(hedef: string):
  | { tur: 'ag'; host: string; port: number }
  | { tur: 'windows'; ad: string }
  | { tur: 'seri'; yol: string; baud: number } {
  const [tur, ...kalan] = hedef.split(':')
  if (tur === 'ag') {
    const port = Number(kalan.pop())
    const host = kalan.join(':')
    if (!host || !Number.isInteger(port) || port < 1 || port > 65535) throw new KanalHatasi('ağ yazıcısı adresi geçersiz')
    return { tur, host, port }
  }
  if (tur === 'windows') {
    const ad = kalan.join(':')
    if (!ad) throw new KanalHatasi('yazıcı adı boş')
    return { tur, ad }
  }
  if (tur === 'seri') {
    const baud = Number(kalan.pop())
    const yol = kalan.join(':')
    if (!yol || !Number.isInteger(baud)) throw new KanalHatasi('seri yazıcı ayarı geçersiz')
    return { tur, yol, baud }
  }
  throw new KanalHatasi('yazıcı hedefi geçersiz')
}

export async function hamGonder(hedef: string, veri: Uint8Array): Promise<void> {
  const h = hedefCoz(hedef)
  if (h.tur === 'ag') return tcpGonder(h.host, h.port, veri)
  if (h.tur === 'seri') return seriYaz(h.yol, h.baud, veri)
  const w = winspool()
  if (w) {
    w.hamYaz(h.ad, 'HizliPOS', Buffer.from(veri))
    return
  }
  if (process.platform !== 'win32') throw new Error('Windows yazıcısına ham gönderim bu sistemde kullanılamıyor.')
  await powershellHamYaz(h.ad, veri)
}

/**
 * Eklenti derlenmemişse (kurulum dosyası Windows dışında üretildiyse) aynı RAW
 * işi Windows'un yerleşik PowerShell'i biriktiriciye (winspool.drv) gönderir.
 * Yazıcı adı ve dosya yolu kabuk üzerinden değil, parametre olarak geçer.
 */
export const POWERSHELL_HAM_YAZ = `param([string]$yazici, [string]$dosya)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class HizliPosHam {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public class BelgeBilgisi { public string pDocName; public string pOutputFile; public string pDataType; }
  [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)] public static extern bool OpenPrinterW(string ad, out IntPtr h, IntPtr d);
  [DllImport("winspool.drv", SetLastError = true)] public static extern bool ClosePrinter(IntPtr h);
  [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)] public static extern int StartDocPrinterW(IntPtr h, int duzey, [In] BelgeBilgisi b);
  [DllImport("winspool.drv", SetLastError = true)] public static extern bool EndDocPrinter(IntPtr h);
  [DllImport("winspool.drv", SetLastError = true)] public static extern bool StartPagePrinter(IntPtr h);
  [DllImport("winspool.drv", SetLastError = true)] public static extern bool EndPagePrinter(IntPtr h);
  [DllImport("winspool.drv", SetLastError = true)] public static extern bool WritePrinter(IntPtr h, byte[] v, int n, out int yazilan);
  public static bool Yaz(string ad, byte[] v) {
    IntPtr h;
    if (!OpenPrinterW(ad, out h, IntPtr.Zero)) return false;
    bool tamam = false;
    BelgeBilgisi b = new BelgeBilgisi(); b.pDocName = "HizliPOS"; b.pDataType = "RAW";
    if (StartDocPrinterW(h, 1, b) != 0) {
      if (StartPagePrinter(h)) { int y; tamam = WritePrinter(h, v, v.Length, out y) && y == v.Length; EndPagePrinter(h); }
      EndDocPrinter(h);
    }
    ClosePrinter(h);
    return tamam;
  }
}
"@
if (-not [HizliPosHam]::Yaz($yazici, [System.IO.File]::ReadAllBytes($dosya))) { exit 2 }
`

async function powershellHamYaz(yazici: string, veri: Uint8Array): Promise<void> {
  const dizin = await mkdtemp(join(tmpdir(), 'hizlipos-ham-'))
  try {
    const betik = join(dizin, 'ham.ps1')
    const dosya = join(dizin, 'is.bin')
    await writeFile(betik, '\ufeff' + POWERSHELL_HAM_YAZ, 'utf8')
    await writeFile(dosya, Buffer.from(veri))
    const ps = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
    await new Promise<void>((coz, reddet) => {
      execFile(
        ps,
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', betik, '-yazici', yazici, '-dosya', dosya],
        { windowsHide: true, timeout: 30_000 },
        (e) => (e ? reddet(new Error('Yazıcıya yazılamadı (' + yazici + ').')) : coz()),
      )
    })
  } finally {
    await rm(dizin, { recursive: true, force: true })
  }
}

interface SayfaSecenegi {
  /** 'A4' ya da mikron cinsinden rulo genişliği/yüksekliği. */
  sayfa?: 'A4' | { genislikMikron: number; yukseklikMikron: number }
  yatay?: boolean
  kenarsiz?: boolean
}

function secenekCoz(s: string): SayfaSecenegi {
  try {
    return JSON.parse(s) as SayfaSecenegi
  } catch {
    throw new KanalHatasi('yazdırma seçeneği geçersiz')
  }
}

/** HTML'i betiksiz gizli pencereye yükler. */
async function gizliPencere(html: string): Promise<BrowserWindow> {
  const w = new BrowserWindow({
    show: false,
    width: 900,
    height: 1200,
    webPreferences: { javascript: false, sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false },
  })
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  await w.loadURL('data:text/html;charset=utf-8;base64,' + Buffer.from(html, 'utf8').toString('base64'))
  return w
}

export async function htmlBas(yazici: string, html: string, secenek: SayfaSecenegi): Promise<void> {
  const w = await gizliPencere(html)
  try {
    await new Promise<void>((coz, reddet) => {
      const sayfa = secenek.sayfa === 'A4' || !secenek.sayfa ? 'A4' : { width: secenek.sayfa.genislikMikron, height: secenek.sayfa.yukseklikMikron }
      w.webContents.print(
        {
          silent: true,
          deviceName: yazici,
          printBackground: true,
          landscape: !!secenek.yatay,
          pageSize: sayfa,
          margins: secenek.kenarsiz ? { marginType: 'none' } : { marginType: 'default' },
        },
        (basarili, neden) => (basarili ? coz() : reddet(new Error('Yazdırılamadı: ' + (neden || 'bilinmeyen neden')))),
      )
    })
  } finally {
    w.destroy()
  }
}

export async function pdfUret(html: string, secenek: SayfaSecenegi): Promise<Uint8Array> {
  const w = await gizliPencere(html)
  try {
    const sayfa =
      secenek.sayfa === 'A4' || !secenek.sayfa
        ? ('A4' as const)
        : { width: secenek.sayfa.genislikMikron / 25400, height: secenek.sayfa.yukseklikMikron / 25400 }
    const pdf = await w.webContents.printToPDF({
      printBackground: true,
      landscape: !!secenek.yatay,
      pageSize: sayfa,
      margins: secenek.kenarsiz ? { top: 0, bottom: 0, left: 0, right: 0 } : undefined,
    })
    return new Uint8Array(pdf)
  } finally {
    w.destroy()
  }
}

export function yaziciKanallariniKur(gunluk: (d: 'bilgi' | 'uyari' | 'hata', k: string, m: string) => void): void {
  kanal('yazici.listele', girdisiz, async (_g, olay) => {
    const liste = await olay.sender.getPrintersAsync()
    return liste.map((p) => ({ ad: p.name, varsayilan: (p as unknown as { isDefault?: boolean }).isDefault === true }))
  })
  kanal(
    'yazici.hamGonder',
    ([h, v]) => ({ hedef: metin(h, 'hedef', 500), veri: bayt(v, 'veri', 16 * 1024 * 1024) }),
    async ({ hedef, veri }) => {
      try {
        await hamGonder(hedef, veri)
      } catch (e) {
        gunluk('uyari', 'yazici', (e as Error).message)
        throw e
      }
    },
  )
  kanal(
    'yazici.htmlBas',
    ([y, h, s]) => ({ yazici: metin(y, 'yazıcı', 500), html: metin(h, 'html', 20_000_000), secenek: secenekCoz(metin(s, 'seçenek', 2000)) }),
    async ({ yazici, html, secenek }) => {
      try {
        await htmlBas(yazici, html, secenek)
      } catch (e) {
        gunluk('uyari', 'yazici', (e as Error).message)
        throw e
      }
    },
  )
  kanal(
    'yazici.pdfUret',
    ([h, s]) => ({ html: metin(h, 'html', 20_000_000), secenek: secenekCoz(metin(s, 'seçenek', 2000)) }),
    ({ html, secenek }) => pdfUret(html, secenek),
  )
  // PDF'i geçici dizine yazar ve sistemin varsayılan görüntüleyicisiyle açar (e-Belge "PDF aç").
  kanal(
    'yazici.pdfAc',
    ([a, v]) => ({ ad: metin(a, 'ad', 200), veri: bayt(v, 'pdf', 64 * 1024 * 1024) }),
    async ({ ad, veri }) => {
      const dizin = await mkdtemp(join(tmpdir(), 'hizlipos-pdf-'))
      const yol = join(dizin, (ad.replace(/[\\/:*?"<>|]/g, '_') || 'belge').replace(/\.pdf$/i, '') + '.pdf')
      await writeFile(yol, veri)
      const hata = await shell.openPath(yol)
      if (hata) throw new KanalHatasi('PDF açılamadı: ' + hata)
    },
  )
  // Genel dosya kaydetme (CSV, Excel, XML): kullanıcı yeri seçer.
  kanal(
    'dosya.kaydet',
    ([a, v, u]) => {
      const uzanti = metin(u, 'uzantı', 10)
      if (!/^[a-z0-9]{1,10}$/i.test(uzanti)) throw new KanalHatasi('uzantı geçersiz')
      return { ad: metin(a, 'ad', 200), veri: bayt(v, 'dosya', 64 * 1024 * 1024), uzanti }
    },
    async ({ ad, veri, uzanti }, olay) => {
      const w = BrowserWindow.fromWebContents(olay.sender)
      const secenek = { defaultPath: ad.replace(/[\\/:*?"<>|]/g, '_'), filters: [{ name: uzanti.toUpperCase(), extensions: [uzanti] }] }
      const secim = await (w ? dialog.showSaveDialog(w, secenek) : dialog.showSaveDialog(secenek))
      if (secim.canceled || !secim.filePath) return false
      await writeFile(secim.filePath, veri)
      return true
    },
  )
  kanal(
    'yazici.pdfKaydet',
    ([a, v]) => ({ ad: metin(a, 'ad', 200), veri: bayt(v, 'pdf', 64 * 1024 * 1024) }),
    async ({ ad, veri }, olay) => {
      const w = BrowserWindow.fromWebContents(olay.sender)
      const secim = await (w
        ? dialog.showSaveDialog(w, { defaultPath: ad.replace(/[\\/:*?"<>|]/g, '_'), filters: [{ name: 'PDF', extensions: ['pdf'] }] })
        : dialog.showSaveDialog({ defaultPath: ad, filters: [{ name: 'PDF', extensions: ['pdf'] }] }))
      if (secim.canceled || !secim.filePath) return false
      await writeFile(secim.filePath, veri)
      return true
    },
  )
}
