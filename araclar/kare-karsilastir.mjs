// Kare karşılaştırma aracı (plan §7.2): Hızlı Satış Programı'nın başsız kare testlerinin ürettiği ekran
// görüntüleriyle HizliPOS'un aynı ekranlarını piksel piksel karşılaştırır. Rapor ve kareler yalnız geçici
// dizine yazılır; depoya referans kare ya da rapor girmez (Hızlı Satış kareleri eski markayı çizer).
//
// Kullanım (depo kökünde; yerel Core çalışmalı, `make yerel`):
//   node araclar/kare-karsilastir.mjs [--cikti <dizin>] [--hs-atla] [--sadece ad1,ad2] [--hs-dizin <dizin>]
//   make kare
//
// Veri farkı: Hızlı Satış kareleri sahte sunucu verisiyle, HizliPOS kareleri yerel demo firmasıyla çizilir.
// Liste/içerik farkı olan ekranlarda fark veriden gelir; düzen farkı için rapordaki fark görüntülerine bakılır.
// Parola hiçbir çıktıya yazılmaz (e2e testleriyle aynı yöntem).
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ESIK_ORAN, bolge, karsilastir, kirmiziMi, pngCoz, pngKodla, yuzde } from './kare-islev.mjs'

const KOK = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const VARSAYILAN_CIKTI = '/private/tmp/claude-501/s/137423604837/scratchpad/kare'
const HS_TESTLERI = resolve(KOK, '..', 'nhohesap', 'hizlisatis', 'Tests')
const DEMO_ADRES = process.env.HIZLIPOS_E2E_ADRES ?? 'https://demo.nho.test'

/**
 * Karşılaştırılan ekranlar (Y10 kapsamı içi). `hs`: Hızlı Satış kare adı. `yol`: [çekmece grubu, öğe] ya da
 * 'ana' (satış penceresi). Maskeler: marka/logo alanı, saat ve tarih. Negatif konum sağ/alt kenardandır.
 */
export const EKRANLAR = [
  { ad: 'ana-pencere', hs: 'ana-pencere', yol: 'ana', maskeler: [{ x: 0, y: 0, en: 260, boy: 56 }, { x: -260, y: 0, en: 260, boy: 56 }] },
  { ad: 'urunler', hs: 'urunler', yol: ['islemler', 'urunler'] },
  { ad: 'musteriler', hs: 'musteriler', yol: ['islemler', 'musteriler'] },
  { ad: 'kategoriler', hs: 'kategoriler', yol: ['islemler', 'kategoriler'] },
  { ad: 'fiyat-listeleri', hs: 'fiyat-listeleri', yol: ['islemler', 'fiyatListeleri'] },
  { ad: 'stok-giris-cikis', hs: 'stok-giris-cikis', yol: ['islemler', 'stokGirisCikis'] },
  { ad: 'kasalar', hs: 'kasalar', yol: ['islemler', 'kasalar'] },
  // Hızlı Satış test karesi 1440×860'a büyütülmüştür (CariHesapSayfalariTesti: new HesaplarDialog(...) { Width = 1440, Height = 860 });
  // gerçek pencere 1240×720'dir. Ölçüler uyuşmadığından oran bilgi amaçlıdır, kırmızı sayılmaz.
  { ad: 'bankalar', hs: 'banka-listesi', yol: ['islemler', 'bankalar'], testOlcusu: true },
  { ad: 'gunluk-kasa-raporu', hs: 'rapor-gunluk-kasa', yol: ['raporlar', 'gunlukKasaRaporu'] },
  { ad: 'genel-ayarlar', hs: 'genel-ayarlar', yol: ['ayarlar', 'genelAyarlar'] },
  { ad: 'magaza-duzenle', hs: 'magaza-duzenle', yol: ['ayarlar', 'magazaDuzenle'] },
  { ad: 'yerel-ayarlar', hs: 'ayar-yerel', yol: ['ayarlar', 'yerelAyarlar'] },
  { ad: 'kdv-departmanlari', hs: 'kdv-departmanlari', yol: ['ayarlar', 'kdvDepartmanlari'] },
  { ad: 'doviz-birimleri', hs: 'doviz-birimleri', yol: ['ayarlar', 'dovizBirimleri'] },
  { ad: 'doviz-kurlari', hs: 'doviz-kurlari', yol: ['ayarlar', 'dovizKurlari'] },
  { ad: 'hizli-tus', hs: 'ayar-hizli-tus', yol: ['ayarlar', 'hizliTusListesi'] },
  { ad: 'yazici-ayarlari', hs: 'yazici-ayarlari', yol: ['ayarlar', 'yaziciAyarlari'] },
  { ad: 'terazi-ayarlari', hs: 'terazi-ayarlari', yol: ['ayarlar', 'teraziAyarlari'] },
]

function arguman(ad, deger = false) {
  const i = process.argv.indexOf(ad)
  if (i < 0) return deger ? null : false
  return deger ? process.argv[i + 1] : true
}

function kasiyerParolasi() {
  if (process.env.HIZLIPOS_E2E_SIFRE) return process.env.HIZLIPOS_E2E_SIFRE
  const yol = resolve(KOK, '..', 'ticaricore', 'core', 'demo_veri_tanim.go')
  if (!existsSync(yol)) return null
  const m = /Username:\s*"kasiyer",\s*Password:\s*"([^"]+)"/.exec(readFileSync(yol, 'utf8'))
  return m?.[1] ?? null
}

function hsKareleriniUret(dizin) {
  rmSync(dizin, { recursive: true, force: true })
  mkdirSync(dizin, { recursive: true })
  console.log('Hızlı Satış kareleri üretiliyor (dotnet test)...')
  const s = spawnSync('dotnet', ['test', HS_TESTLERI, '--nologo'], {
    env: { ...process.env, HIZLISATIS_KARE_DIZINI: dizin },
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  })
  writeFileSync(join(dirname(dizin), 'dotnet.log'), (s.stdout ?? '') + (s.stderr ?? ''))
  if (s.status !== 0) console.warn('dotnet test hata verdi (kareler yine de kullanılır); günlük: dotnet.log')
}

async function hizliposKareleri(ekranlar, hsDizin, hpDizin) {
  const { _electron: electron } = await import('@playwright/test')
  const tr = JSON.parse(readFileSync(join(KOK, 'src/metin/tr.json'), 'utf8'))
  const parola = kasiyerParolasi()
  if (!parola) throw new Error('Kasiyer parolası yok (HIZLIPOS_E2E_SIFRE ya da Core demo tanımı).')
  const veri = join(dirname(hpDizin), 'veri')
  rmSync(veri, { recursive: true, force: true })
  mkdirSync(veri, { recursive: true })
  // Firma adresi programın tanım dosyasından okunur (Y2).
  writeFileSync(join(veri, '.env'), `sunucu=${DEMO_ADRES}\n`)
  // Program tek örnek kilidini veri dizininden önce alır; başka bir koşu (örn. e2e) açıksa kapanır. Sıra beklenir.
  let uygulama
  for (let deneme = 1; ; deneme++) {
    try {
      uygulama = await electron.launch({ args: ['.'], cwd: KOK, env: { ...process.env, HIZLIPOS_VERI_DIZINI: veri } })
      break
    } catch (h) {
      if (deneme >= 20) throw h
      console.log(`Program açılamadı (başka örnek açık olabilir), ${deneme}/20 yeniden denenecek...`)
      await new Promise((r) => setTimeout(r, 15_000))
    }
  }
  const sayfa = await uygulama.firstWindow()
  const boyutla = (en, boy) =>
    uygulama.evaluate(({ BrowserWindow }, [e, b]) => {
      const p = BrowserWindow.getAllWindows()[0]
      p.setFullScreen(false)
      p.setMinimumSize(100, 100)
      p.setContentSize(e, b)
    }, [en, boy])
  const sonuc = new Map()
  try {
    await sayfa.waitForLoadState('domcontentloaded')
    await boyutla(1920, 1080)
    await sayfa.locator('form input[type="password"]').waitFor({ timeout: 30_000 })
    await sayfa.locator('form input[autocomplete="username"]').fill('kasiyer')
    await sayfa.evaluate(
      ([s, d]) => {
        const e = document.querySelector(s)
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, d)
        e.dispatchEvent(new Event('input', { bubbles: true }))
      },
      ['form input[type="password"]', parola],
    )
    await sayfa.getByRole('button', { name: tr['Giris.Dugme'] }).click()
    await sayfa.locator('[data-barkod-kutusu]').waitFor({ timeout: 45_000 })

    for (const e of ekranlar) {
      const hsYol = join(hsDizin, e.hs + '.png')
      if (!existsSync(hsYol)) continue
      const hs = pngCoz(readFileSync(hsYol))
      const hedef = join(hpDizin, e.ad + '.png')
      try {
        if (e.yol === 'ana') {
          await boyutla(hs.en, hs.boy)
          await sayfa.waitForTimeout(600)
          await sayfa.screenshot({ path: hedef, scale: 'css' })
          await boyutla(1920, 1080)
        } else {
          await boyutla(1920, 1080)
          await sayfa.getByRole('button', { name: tr['Bant.Menu'] }).first().click()
          await sayfa.locator('[data-cekmece="acik"]').waitFor({ timeout: 5000 })
          await sayfa.locator(`[data-cekmece-grup="${e.yol[0]}"]`).click()
          const oge = sayfa.locator(`[data-cekmece-oge="${e.yol[1]}"]`)
          if (!(await oge.count())) {
            sonuc.set(e.ad, { hata: 'HizliPOS çekmecesinde öğe yok (yetki/modül)' })
            await sayfa.keyboard.press('Escape')
            continue
          }
          await oge.click()
          const pencere = sayfa.locator('[role="dialog"]').last()
          await pencere.waitFor({ timeout: 15_000 })
          await sayfa.waitForTimeout(1200)
          // Hızlı Satış karesi pencerenin istemci alanıdır (başlık çubuğu sistemindir): pencere çerçevesindeki
          // 32 px başlık şeridi ve 1 px kenarlık kesilir.
          const serit = await pencere.evaluate((el) => (el.firstElementChild?.getBoundingClientRect().height === 32 ? 32 : 0))
          const ham = pngCoz(await pencere.screenshot({ scale: 'css' }))
          writeFileSync(hedef, pngKodla(serit ? bolge(ham, 1, serit + 1, ham.en - 2, ham.boy - serit - 2) : ham))
          await sayfa.keyboard.press('Escape')
          await sayfa.waitForTimeout(300)
        }
        sonuc.set(e.ad, { yol: hedef })
      } catch (h) {
        sonuc.set(e.ad, { hata: String(h.message ?? h).split('\n')[0] })
        await sayfa.keyboard.press('Escape').catch(() => undefined)
        await sayfa.keyboard.press('Escape').catch(() => undefined)
      }
    }
  } finally {
    await sayfa.evaluate(() => window.hizlipos.pencere.programiKapat()).catch(() => undefined)
    await uygulama.close().catch(() => undefined)
  }
  return sonuc
}

function htmlRapor(satirlar, dizin) {
  const kirmizi = satirlar.filter((s) => s.kirmizi).length
  const govde = satirlar
    .map((s) => {
      const renk = s.hata ? '#888' : s.kirmizi ? '#c62828' : '#2e7d32'
      const resimler = s.hata
        ? `<em>${s.hata}</em>`
        : ['hs', 'hp', 'fark'].map((k) => `<figure><figcaption>${{ hs: 'Hızlı Satış', hp: 'HizliPOS', fark: 'Fark' }[k]}</figcaption><img src="${k}/${s.ad}.png"></figure>`).join('')
      return `<section><h2 style="color:${renk}">${s.ad} — ${s.hata ? 'üretilemedi' : yuzde(s.oran)}${s.boyutFarki ? ` · boyut ${s.boyutFarki.a.join('×')} / ${s.boyutFarki.b.join('×')}` : ''}${s.testOlcusu ? ' · test düzeneği ölçüsü, kırmızı sayılmaz' : ''}</h2><div class="sira">${resimler}</div></section>`
    })
    .join('\n')
  writeFileSync(
    join(dizin, 'rapor.html'),
    `<!doctype html><meta charset="utf-8"><title>Kare raporu</title><style>body{font:14px sans-serif;margin:16px}.sira{display:flex;gap:8px;align-items:flex-start;overflow:auto}img{max-width:640px;border:1px solid #ccc}figcaption{font-size:12px}</style><h1>Kare karşılaştırması — eşik ${yuzde(ESIK_ORAN)}, kırmızı: ${kirmizi}/${satirlar.length}</h1>${govde}`,
  )
}

async function main() {
  const cikti = resolve(arguman('--cikti', true) ?? VARSAYILAN_CIKTI)
  const hsDizin = resolve(arguman('--hs-dizin', true) ?? join(cikti, 'hs'))
  const hpDizin = join(cikti, 'hp')
  const farkDizin = join(cikti, 'fark')
  mkdirSync(cikti, { recursive: true })
  if (!arguman('--hs-atla')) hsKareleriniUret(hsDizin)
  for (const d of [hpDizin, farkDizin]) {
    rmSync(d, { recursive: true, force: true })
    mkdirSync(d, { recursive: true })
  }
  const sadece = arguman('--sadece', true)?.split(',')
  const ekranlar = EKRANLAR.filter((e) => !sadece || sadece.includes(e.ad))
  const hp = await hizliposKareleri(ekranlar, hsDizin, hpDizin)
  const satirlar = []
  for (const e of ekranlar) {
    const r = hp.get(e.ad)
    if (!r) continue
    if (r.hata) {
      satirlar.push({ ad: e.ad, hata: r.hata })
      continue
    }
    const hs = pngCoz(readFileSync(join(hsDizin, e.hs + '.png')))
    const hpG = pngCoz(readFileSync(r.yol))
    const s = karsilastir(hs, hpG, { maskeler: e.maskeler ?? [] })
    writeFileSync(join(farkDizin, e.ad + '.png'), pngKodla(s.fark))
    satirlar.push({ ad: e.ad, oran: s.oran, boyutFarki: s.boyutFarki, testOlcusu: !!e.testOlcusu, kirmizi: !e.testOlcusu && kirmiziMi(s.oran) })
  }
  htmlRapor(satirlar, cikti)
  writeFileSync(join(cikti, 'ozet.json'), JSON.stringify(satirlar, null, 1))
  for (const s of satirlar) {
    console.log(`${s.hata ? '--' : s.testOlcusu ? 'bilgi  ' : s.kirmizi ? 'KIRMIZI' : 'ok     '} ${s.ad.padEnd(22)} ${s.hata ?? yuzde(s.oran)}${s.boyutFarki ? ` boyut ${s.boyutFarki.a.join('x')}/${s.boyutFarki.b.join('x')}` : ''}`)
  }
  console.log('Rapor:', join(cikti, 'rapor.html'))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((h) => {
    console.error(h)
    process.exit(1)
  })
}
