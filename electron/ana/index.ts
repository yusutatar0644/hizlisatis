// HizliPOS ana süreci: tek örnek, ana pencere, müşteri ekranı, yerel depo,
// Core bağlantısı ve köprü kanalları.
import { app, BrowserWindow, dialog, safeStorage, screen, shell } from 'electron'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { YerelDepo } from './depo'
import { adresDenetimiKur, ekranDizini, KOK_ADRES, PENCERE_TERCIHLERI, pencereKoru, protokolKur, semaKaydet } from './guvenlik'
import { HataBildirici, type HataRaporu } from './hata'
import {
  ayarAnahtari,
  bayt,
  basliklar,
  girdisiz,
  guvenilirKokleriAyarla,
  kanal,
  KanalHatasi,
  mantiksal,
  metin,
  metinYaDaBos,
} from './kanallar'
import { OturumYoneticisi, type SifreKasasi } from './oturum'
import { tanimDosyasiOku } from './tanim-dosyasi'
import { yaziciKanallariniKur } from './yazici'
import { seriKanallariniKur } from './seri'
import type { AnaOlay, SunucuDurumu } from '../../src/kopru-tipi'

app.setName('HizliPOS')
app.setAppUserModelId('hizlipos')
semaKaydet()

// Testler veri klasörünü ayırabilir. Tek örnek kilidi veri klasörüne bağlıdır: önce klasör
// ayarlanır, ayrı veri klasörlü ikinci örnek (paralel test) kilide takılmaz.
if (process.env.HIZLIPOS_VERI_DIZINI) app.setPath('userData', process.env.HIZLIPOS_VERI_DIZINI)

// Tek örnek: ikinci açılış var olan pencereyi öne getirir.
if (!app.requestSingleInstanceLock()) {
  app.quit()
}

const GELISTIRME = process.env.ELECTRON_RENDERER_URL ?? null
const gelistirmeOrigin = GELISTIRME ? new URL(GELISTIRME).origin : null
const KOPRU = join(dirname(fileURLToPath(import.meta.url)), '../kopru/index.cjs')

let anaPencere: BrowserWindow | null = null
let musteriPencere: BrowserWindow | null = null
/** Kapanış ekranda onaylandı (ya da kurulum kapatıyor): pencere kapanabilir. */
let kapanisOnaylandi = false

function olayGonder(olay: AnaOlay): void {
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('olay', olay)
}

function sayfaAdresi(sayfa: 'index' | 'musteri'): string {
  if (GELISTIRME) return `${GELISTIRME.replace(/\/$/, '')}/${sayfa}.html`
  return `${KOK_ADRES}/${sayfa}.html`
}

function anaPencereAc(): BrowserWindow {
  const w = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 640,
    title: 'HizliPOS',
    show: false,
    backgroundColor: '#F8FAFC',
    autoHideMenuBar: true,
    webPreferences: PENCERE_TERCIHLERI(KOPRU),
  })
  w.removeMenu()
  pencereKoru(w, gelistirmeOrigin)
  w.once('ready-to-show', () => w.show())
  // İşletim sisteminin kapat düğmesi: açık satış/kirli iş varsa ekran sorar (G56).
  w.on('close', (olay) => {
    if (kapanisOnaylandi) return
    olay.preventDefault()
    w.webContents.send('olay', { tur: 'kapanis-istegi' } satisfies AnaOlay)
  })
  w.on('closed', () => {
    anaPencere = null
    musteriPencere?.close()
  })
  void w.loadURL(sayfaAdresi('index'))
  return w
}

function musteriEkraniAc(): { acik: boolean; ikinciMonitor: boolean } {
  const ekranlar = screen.getAllDisplays()
  const birincil = screen.getPrimaryDisplay()
  const ikinci = ekranlar.find((e) => e.id !== birincil.id)
  if (musteriPencere && !musteriPencere.isDestroyed()) return { acik: true, ikinciMonitor: !!ikinci }
  const hedef = ikinci ?? birincil
  const w = new BrowserWindow({
    x: hedef.bounds.x,
    y: hedef.bounds.y,
    width: ikinci ? hedef.bounds.width : 800,
    height: ikinci ? hedef.bounds.height : 600,
    fullscreen: !!ikinci,
    frame: !ikinci,
    title: 'HizliPOS',
    backgroundColor: '#0F172A',
    autoHideMenuBar: true,
    focusable: !ikinci,
    webPreferences: PENCERE_TERCIHLERI(KOPRU),
  })
  w.removeMenu()
  pencereKoru(w, gelistirmeOrigin)
  w.on('closed', () => {
    musteriPencere = null
    olayGonder({ tur: 'musteri-ekrani-kapandi' })
  })
  void w.loadURL(sayfaAdresi('musteri'))
  musteriPencere = w
  return { acik: true, ikinciMonitor: !!ikinci }
}

app.on('second-instance', () => {
  if (anaPencere) {
    if (anaPencere.isMinimized()) anaPencere.restore()
    anaPencere.focus()
  }
})

app.on('window-all-closed', () => app.quit())

void app.whenReady().then(() => {
  const depo = new YerelDepo(join(app.getPath('userData'), 'hizlipos.db'))
  const gunluk = (duzey: 'bilgi' | 'uyari' | 'hata', konu: string, m: string) => {
    try {
      depo.gunlukYaz(duzey, konu, m)
    } catch {
      /* günlük yazılamazsa akış bozulmaz */
    }
  }
  // Kayıtlı şifre işletim sisteminin anahtar deposuyla şifrelenir (Y1).
  const sifreKasasi: SifreKasasi = {
    kullanilabilir: () => safeStorage.isEncryptionAvailable(),
    sifrele: (d) => safeStorage.encryptString(d).toString('base64'),
    coz: (s) => safeStorage.decryptString(Buffer.from(s, 'base64')),
  }
  const oturum = new OturumYoneticisi(depo, gunluk, olayGonder, undefined, sifreKasasi)
  const hatalar = new HataBildirici(depo, oturum, app.getVersion())

  protokolKur(ekranDizini())
  adresDenetimiKur({
    origin: () => oturum.kayitliOrigin(),
    gelistirmeOrigin,
    reddedildi: (adres) => gunluk('uyari', 'adres-denetimi', 'reddedildi: ' + adres.slice(0, 300)),
  })
  guvenilirKokleriAyarla([KOK_ADRES + '/', ...(gelistirmeOrigin ? [gelistirmeOrigin + '/'] : [])])

  // Ana sürecin kendi beklenmedik hataları da bildirilir.
  process.on('uncaughtException', (e) => {
    gunluk('hata', 'ana', e.stack ?? String(e))
    void hatalar.bildir({ tur: e.name, mesaj: e.message, yer: 'ana', yigin: e.stack ?? '' })
  })
  process.on('unhandledRejection', (e) => {
    const h = e instanceof Error ? e : new Error(String(e))
    gunluk('hata', 'ana', h.stack ?? String(h))
    void hatalar.bildir({ tur: h.name, mesaj: h.message, yer: 'ana', yigin: h.stack ?? '' })
  })
  setInterval(() => void hatalar.bekleyenleriGonder(), 5 * 60_000).unref()

  // ── kanallar ──
  kanal(
    'rpc.ilet',
    ([i]) => {
      const o = i as Record<string, unknown>
      if (!o || typeof o !== 'object') throw new KanalHatasi('istek geçersiz')
      return {
        yol: metin(o.yol, 'yol', 300),
        basliklar: basliklar(o.basliklar),
        govde: bayt(o.govde, 'gövde'),
        anonim: mantiksal(o.anonim, 'anonim'),
      }
    },
    async (istek) => {
      const s = await oturum.ilet(istek)
      if (s.tur === 'yanit' && istek.yol === '/ticari.v1.kimlik.OturumServisi/Baslat') void hatalar.bekleyenleriGonder()
      return s
    },
  )
  // Firma adresi tanım dosyasındadır (Y2): açılışta bir kez okunur, doğrulanır; doğrulanan
  // adres ya da firma UID'si kayıtlıdan farklıysa açık oturum kapanır (G44).
  const tanimYollari = () => [
    join(app.getPath('userData'), '.env'),
    join(dirname(process.execPath), '.env'),
    // Geliştirmede depo kökü; ayrı veri klasörüyle açılan testte yalnız o klasör geçerlidir.
    ...(app.isPackaged || process.env.HIZLIPOS_VERI_DIZINI ? [] : [join(app.getAppPath(), '.env')]),
  ]
  const sunucuBagla = async (): Promise<SunucuDurumu> => {
    const t = tanimDosyasiOku(tanimYollari())
    for (const u of t.uyarilar) gunluk('uyari', 'tanim', `${t.dosya}: ${u}`)
    const adres = t.tanimlar.sunucu?.trim()
    if (!t.dosya || !adres) {
      const neden = t.dosya ? 'Tanım dosyasında "sunucu" yazılı değil.' : 'Tanım dosyası (.env) bulunamadı.'
      gunluk('uyari', 'tanim', neden)
      return { durum: 'tanimsiz', neden, dosya: t.dosya, aranan: t.aranan }
    }
    const s = await oturum.adresAyarla(adres)
    if (s.durum === 'dogrulandi') return { durum: 'dogrulandi', origin: s.origin, firmaUid: s.firmaUid, dosya: t.dosya }
    gunluk('uyari', 'tanim', `sunucu doğrulanamadı (${s.durum}): ${s.neden}`)
    return { durum: s.durum, neden: s.neden, dosya: t.dosya }
  }
  let sunucuDurumu: Promise<SunucuDurumu> | null = null
  kanal('oturum.sunucu', girdisiz, () => (sunucuDurumu ??= sunucuBagla()))
  kanal('oturum.sunucuYenile', girdisiz, () => (sunucuDurumu = sunucuBagla()))
  kanal('oturum.bilgi', girdisiz, () => oturum.bilgi())
  kanal('oturum.kapat', girdisiz, () => oturum.kapat())
  kanal('oturum.guvenilirCihaziUnut', girdisiz, () => oturum.guvenilirCihaziUnut())
  kanal('oturum.sifreKaydi', ([k]) => metin(k, 'kullanıcı', 200), (k) => oturum.sifreKaydiDurumu(k))
  kanal('oturum.sifreKaydet', ([a]) => mantiksal(a, 'kaydet'), (a) => oturum.sifreKaydiIstegi(a))

  kanal('depo.durum', girdisiz, () => depo.durum)
  kanal('depo.ayarOku', ([a]) => ayarAnahtari(a), (a) => depo.ayarOku(a))
  kanal(
    'depo.ayarYaz',
    ([a, d]) => ({ a: ayarAnahtari(a), d: metinYaDaBos(d, 'değer') }),
    ({ a, d }) => depo.ayarYaz(a, d),
  )
  kanal(
    'depo.ayarlar',
    ([o]) => metin(o, 'önek', 100),
    (onek) => Object.fromEntries(Object.entries(depo.ayarlarOnekle(onek)).filter(([k]) => !k.startsWith('firma.') && !k.startsWith('guvenilirCihaz.') && !k.startsWith('_'))),
  )
  kanal(
    'depo.sepetYaz',
    ([s, g]) => ({ s: metin(s, 'sekme', 100), g: metinYaDaBos(g, 'sepet', 4_000_000) }),
    ({ s, g }) => depo.sepetYaz(s, g),
  )
  kanal('depo.sepetler', girdisiz, () => depo.sepetler())

  kanal(
    'hata.bildir',
    ([r]) => {
      const o = r as Record<string, unknown>
      if (!o || typeof o !== 'object') throw new KanalHatasi('rapor geçersiz')
      return {
        tur: metin(o.tur, 'tür', 500),
        mesaj: metin(o.mesaj, 'mesaj', 8000),
        yer: metin(o.yer, 'yer', 500),
        yigin: metin(o.yigin, 'yığın', 32000),
      } satisfies HataRaporu
    },
    (r) => {
      gunluk('hata', 'ekran', r.tur + ': ' + r.mesaj)
      return hatalar.bildir(r)
    },
  )
  kanal(
    'gunluk.yaz',
    ([d, k, m]) => {
      const duzey = metin(d, 'düzey', 10)
      if (duzey !== 'bilgi' && duzey !== 'uyari' && duzey !== 'hata') throw new KanalHatasi('düzey geçersiz')
      return { duzey, konu: metin(k, 'konu', 100), m: metin(m, 'metin', 8000) } as const
    },
    ({ duzey, konu, m }) => gunluk(duzey, konu, m),
  )

  kanal('pencere.tamEkran', ([a]) => mantiksal(a, 'açık'), (a) => anaPencere?.setFullScreen(a))
  kanal('pencere.programiKapat', girdisiz, () => {
    kapanisOnaylandi = true
    olayGonder({ tur: 'program-kapaniyor' })
    app.quit()
  })
  kanal('pencere.kucult', girdisiz, () => anaPencere?.minimize())
  // Windows ekran klavyesi (osk.exe): uiAccess bildirimi taşıdığından kabuk açıcısıyla açılır;
  // açıksa var olan pencere öne gelir. Program 64 bittir, System32 yönlendirmesi yoktur.
  kanal('pencere.ekranKlavyesiAc', girdisiz, async () => {
    if (process.platform !== 'win32') throw new KanalHatasi('Ekran klavyesi yalnız Windows\'ta açılır.')
    const osk = join(process.env.SystemRoot ?? process.env.windir ?? 'C:\\Windows', 'System32', 'osk.exe')
    const hata = await shell.openPath(osk)
    if (hata) throw new KanalHatasi(hata)
  })
  kanal('pencere.musteriEkraniAc', girdisiz, () => musteriEkraniAc())
  kanal('pencere.musteriEkraniKapat', girdisiz, () => musteriPencere?.close())
  kanal(
    'pencere.musteriEkraniGonder',
    ([v]) => metin(v, 'veri', 2_000_000),
    (v) => {
      if (musteriPencere && !musteriPencere.isDestroyed()) musteriPencere.webContents.send('musteri-veri', v)
    },
  )

  kanal('sistem.surum', girdisiz, () => app.getVersion())
  kanal('sistem.platform', girdisiz, () => process.platform)

  yaziciKanallariniKur(gunluk)
  seriKanallariniKur(gunluk)

  if (!depo.durum.saglam) {
    dialog.showErrorBox('HizliPOS', depo.durum.neden + '\n\nDosya: ' + depo.durum.yol + '\n\nSatış başlatılamaz. Dosya silinmedi.')
  }
  anaPencere = anaPencereAc()
  app.on('before-quit', () => depo.kapat())
})
