// Seri port (terazi, müşteri göstergesi, seri çekmece, Bluetooth COM yazıcı).
// Ana süreç yalnız ham bayt yazar ve çerçeve okur; çerçevenin anlamı
// `src/govde/donanim/` altındadır. Aynı port aynı anda tek işe açılır (H3
// karşılığı): süreç içinde kuyruk, süreçler arasında işletim sisteminin
// özel açma kilidi.
import { SerialPort } from 'serialport'
import { bayt, girdisiz, kanal, metin, sayi } from './kanallar'

const kuyruklar = new Map<string, Promise<unknown>>()

/** Aynı porta yönelik işleri sıraya koyar. */
function sirala<T>(yol: string, is: () => Promise<T>): Promise<T> {
  const onceki = kuyruklar.get(yol) ?? Promise.resolve()
  const sonraki = onceki.catch(() => undefined).then(is)
  kuyruklar.set(yol, sonraki)
  return sonraki
}

function ac(yol: string, baud: number): Promise<SerialPort> {
  return new Promise((coz, reddet) => {
    const p = new SerialPort({ path: yol, baudRate: baud, autoOpen: false, lock: true })
    p.open((e) => (e ? reddet(new Error('Port açılamadı (' + yol + '): ' + e.message)) : coz(p)))
  })
}

function kapat(p: SerialPort): Promise<void> {
  return new Promise((coz) => (p.isOpen ? p.close(() => coz()) : coz()))
}

export function seriYaz(yol: string, baud: number, veri: Uint8Array): Promise<void> {
  return sirala(yol, async () => {
    const p = await ac(yol, baud)
    try {
      await new Promise<void>((coz, reddet) => {
        p.write(Buffer.from(veri), (e) => (e ? reddet(e) : p.drain((e2) => (e2 ? reddet(e2) : coz()))))
      })
    } finally {
      await kapat(p)
    }
  })
}

export function cerceveOku(yol: string, baud: number, sureMs = 1500): Promise<string> {
  return sirala(yol, async () => {
    const p = await ac(yol, baud)
    try {
      return await new Promise<string>((coz) => {
        let metin_ = ''
        const bitir = () => {
          clearTimeout(z)
          p.removeAllListeners('data')
          coz(metin_.trim())
        }
        const z = setTimeout(bitir, sureMs)
        p.on('data', (d: Buffer) => {
          metin_ += d.toString('latin1')
          if (metin_.length > 64 || metin_.includes('\n')) bitir()
        })
      })
    } finally {
      await kapat(p)
    }
  })
}

function baudDogrula(b: number): number {
  if (!Number.isInteger(b) || b < 300 || b > 921600) throw new Error('baud geçersiz')
  return b
}

export function seriKanallariniKur(gunluk: (d: 'bilgi' | 'uyari' | 'hata', k: string, m: string) => void): void {
  kanal('seri.listele', girdisiz, async () => {
    const portlar = await SerialPort.list()
    return portlar.map((p) => ({ yol: p.path, aciklama: [p.manufacturer, p.friendlyName].filter(Boolean).join(' ') }))
  })
  kanal(
    'seri.yaz',
    ([y, b, v]) => ({ yol: metin(y, 'port', 200), baud: baudDogrula(sayi(b, 'baud')), veri: bayt(v, 'veri', 1_000_000) }),
    async ({ yol, baud, veri }) => {
      try {
        await seriYaz(yol, baud, veri)
      } catch (e) {
        gunluk('uyari', 'seri', (e as Error).message)
        throw e
      }
    },
  )
  kanal(
    'seri.cerceveOku',
    ([y, b]) => ({ yol: metin(y, 'port', 200), baud: baudDogrula(sayi(b, 'baud')) }),
    ({ yol, baud }) => cerceveOku(yol, baud),
  )
}
