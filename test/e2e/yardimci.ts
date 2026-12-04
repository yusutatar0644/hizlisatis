import { createClient, type Transport } from '@connectrpc/connect'
import { _electron as electron, expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { Para } from '../../src/govde/ortak/para'
import type { HamRpcIstegi, HamRpcSonucu } from '../../src/kopru-tipi'
import { kopruTasiyicisi } from '../../src/tel/tasiyici'
import { PARA_KODU_TL } from '../../src/govde/satis/kur-tanimi'
import { FaturaServisi } from '../../src/tel/rpc/ticari/v1/evrak/fatura_pb'
import { BankaServisi } from '../../src/tel/rpc/ticari/v1/finans/banka_pb'
import type { Invoice } from '../../src/tel/rpc/ticari/v1/evrak/ortak_fatura_pb'
import { OturumServisi } from '../../src/tel/rpc/ticari/v1/kimlik/oturum_pb'
import { StokServisi } from '../../src/tel/rpc/ticari/v1/stok/stok_pb'
import { KatalogServisi } from '../../src/tel/rpc/ticari/v1/urun/katalog_pb'
import { ProductKind, type ProductListItem } from '../../src/tel/rpc/ticari/v1/urun/ortak_urun_pb'

export interface Acilis {
  uygulama: ElectronApplication
  pencere: Page
  veriDizini: string
}

export const DEMO_ADRES = process.env.HIZLIPOS_E2E_ADRES ?? 'https://demo.nho.test'

/**
 * Derlenmiş programı ayrı veri diziniyle açar. Veri dizinine tanım dosyası (`.env`) yazılır: varsayılan
 * yerel demo firmasının adresidir, `tanim: null` dosyasız açar (dizinde dosya varsa dokunulmaz).
 * Program tek örneklidir (ikinci açılış hemen kapanır); aynı makinede başka bir HizliPOS örneği
 * (ör. kare karşılaştırıcısı) açıksa açılış kısa aralıklarla yeniden denenir.
 */
export async function ac(ek: Record<string, string> = {}, veriDizini?: string, tanim: string | null = `sunucu=${DEMO_ADRES}\n`): Promise<Acilis> {
  const dizin = veriDizini ?? mkdtempSync(join(tmpdir(), 'hizlipos-e2e-'))
  const tanimYolu = join(dizin, '.env')
  if (tanim !== null && !existsSync(tanimYolu)) writeFileSync(tanimYolu, tanim)
  const baslat = () =>
    electron.launch({
      args: ['.'],
      env: { ...process.env, HIZLIPOS_VERI_DIZINI: dizin, ...ek } as Record<string, string>,
    })
  let uygulama: ElectronApplication | null = null
  for (let deneme = 0; uygulama === null; deneme++) {
    try {
      uygulama = await baslat()
    } catch (e) {
      const kilit = e instanceof Error && e.message.includes('has been closed')
      if (!kilit || deneme >= 40) throw e
      await new Promise((r) => setTimeout(r, 3_000))
    }
  }
  const pencere = await uygulama.firstWindow()
  await pencere.waitForLoadState('domcontentloaded')
  return { uygulama, pencere, veriDizini: dizin }
}

/**
 * Programı kapatır. Oturum açıkken pencerenin kapat düğmesi "Programdan çıkılsın mı?" diye sorar
 * (G56); test bu yüzden önce doğrudan kapatma köprüsünü çağırır, soru Playwright'ın kapanışını bekletmez.
 */
export async function kapat({ uygulama, pencere }: Pick<Acilis, 'uygulama' | 'pencere'>): Promise<void> {
  await pencere.evaluate(() => window.hizlipos.pencere.programiKapat()).catch(() => undefined)
  await uygulama.close()
}

// ─────────── yerel ortamın demo firması (make yerel) ───────────

export const tr = JSON.parse(readFileSync(resolve('src/metin/tr.json'), 'utf8')) as Record<string, string>
export const DEMO_KULLANICI = 'kasiyer'

/**
 * Kasiyer parolası: `HIZLIPOS_E2E_SIFRE` ortam değişkeni, yoksa Core'un demo tanımı; bulunamazsa null.
 * Parola test dosyalarında yazılı değildir ve hiçbir çıktıya yazılmaz.
 */
export function kasiyerParolasi(): string | null {
  if (process.env.HIZLIPOS_E2E_SIFRE) return process.env.HIZLIPOS_E2E_SIFRE
  const yol = resolve('..', 'ticaricore', 'core', 'demo_veri_tanim.go')
  if (!existsSync(yol)) return null
  const m = /Username:\s*"kasiyer",\s*Password:\s*"([^"]+)"/.exec(readFileSync(yol, 'utf8'))
  return m?.[1] ?? null
}

/** Denetimli React kutusuna değer yazar; değer argümanla gider, çağrı günlüğüne düşmez. */
export async function gizliYaz(pencere: Page, secici: string, deger: string): Promise<void> {
  await pencere.evaluate(
    ([s, d]) => {
      const e = document.querySelector<HTMLInputElement>(s!)
      if (!e) throw new Error('kutu yok')
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(e, d)
      e.dispatchEvent(new Event('input', { bubbles: true }))
    },
    [secici, deger],
  )
}

/** Programın köprüsünden geçen taşıyıcı: istek ana sürece gider, belirteç ve adres orada kalır (Y2). */
export function pencereTasiyicisi(pencere: Page): Transport {
  return kopruTasiyicisi(async (istek: HamRpcIstegi): Promise<HamRpcSonucu> => {
    const s = await pencere.evaluate(
      async (i) => {
        const r = await window.hizlipos.rpc.ilet({ ...i, govde: new Uint8Array(i.govde) })
        return r.tur === 'yanit' ? { ...r, govde: Array.from(r.govde) } : r
      },
      { ...istek, govde: Array.from(istek.govde) },
    )
    return s.tur === 'yanit' ? { ...s, govde: new Uint8Array(s.govde) } : s
  }, false)
}

/**
 * Tanım dosyasındaki adres doğrulanınca kasiyer olarak girer; satış ekranında barkod kutusu
 * görünene dek bekler. Parola yoksa ya da yerel sunucuya ulaşılamıyorsa test gerekçesiyle atlanır.
 * Dönen taşıyıcı sunucu sorgularını programın köprüsünden yapar.
 */
export async function girisYap(acilis: Acilis): Promise<Transport> {
  const { pencere } = acilis
  const parola = kasiyerParolasi()
  test.skip(!parola, 'Kasiyer parolası yok: HIZLIPOS_E2E_SIFRE verilmedi ve Core demo tanımı bulunamadı.')

  // Açılışta adres firma kimliği işlemiyle doğrulanır: ya giriş formu ya da sorun kartı gelir.
  await pencere.waitForFunction(
    () => !!document.querySelector('form input[type="password"]') || !!document.querySelector('[data-sunucu-sorunu]'),
    undefined,
    { timeout: 30_000 },
  )
  const sorun = pencere.locator('[data-sunucu-sorunu]')
  if (await sorun.count()) {
    const neden = (await sorun.innerText()).replace(/\s+/g, ' ').trim()
    test.skip(true, `Yerel sunucuya ulaşılamadı (${DEMO_ADRES}; make yerel çalışıyor mu?): ${neden}`)
  }

  await pencere.locator('form input[autocomplete="username"]').fill(DEMO_KULLANICI)
  await gizliYaz(pencere, 'form input[type="password"]', parola!)
  await pencere.getByRole('button', { name: tr['Giris.Dugme'] }).click()
  await expect(pencere.locator('[data-ana-pencere]')).toBeVisible({ timeout: 30_000 })
  await expect(pencere.locator('[data-barkod-kutusu]')).toBeVisible({ timeout: 30_000 })
  await expect(pencere.locator('[data-sepet-bos]')).toBeVisible()
  return pencereTasiyicisi(pencere)
}

/** Oturumun açık firma modülleri (G69): sunucunun güncel bağlamından. */
export async function acikModuller(tasiyici: Transport): Promise<readonly string[]> {
  const y = await createClient(OturumServisi, tasiyici).getir({})
  return y.context?.companyModules ?? []
}

/**
 * Satış ekranında okutulup satılabilecek ilk ürün; katalog sayfa sayfa gezilir. Barkod sabit
 * yazılmaz: mağazanın POS kataloğundan fiyatı çözülmüş, tartısız, takipsiz, barkodlu basit ürün
 * seçilir. Eksi stoğa izin veren kart stoktan bağımsız satılır; yoksa stoğu en az `enAzStok` olan
 * ilk kart (önceki koşuların satışı son adedi tüketmiş olabilir).
 */
export async function satilabilirUrun(tasiyici: Transport, enAzStok = '1'): Promise<ProductListItem | null> {
  const katalog = createClient(KatalogServisi, tasiyici)
  const stok = createClient(StokServisi, tasiyici)
  const esik = Para.oku(enAzStok)
  let belirtec = ''
  for (let sayfa = 0; sayfa < 10; sayfa++) {
    const y = await katalog.listele({ pageToken: belirtec, pageSize: 200, channelUid: '', kinds: [ProductKind.SIMPLE] })
    const uygun = y.items.filter(
      (u) => u.status && !!u.barcode && !!u.posPrice && Para.oku(u.posPrice).pozitifMi() && !u.isScale && !u.trackMethod,
    )
    const eksiyeIzinli = uygun.find((u) => u.isGoNegative === 1)
    if (eksiyeIzinli) return eksiyeIzinli
    for (const u of uygun.slice(0, 60)) {
      const b = await stok.listele({ productUid: u.uid, includeZero: false })
      if (b.balances.some((x) => Para.oku(x.quantity).buyukEsit(esik))) return u
    }
    if (!y.nextPageToken) return null
    belirtec = y.nextPageToken
  }
  return null
}

/** Satılabilir ürünü bulur; yoksa test gerekçesiyle atlanır. */
export async function urunGerekli(tasiyici: Transport, enAzStok = '1'): Promise<ProductListItem> {
  const urun = await satilabilirUrun(tasiyici, enAzStok)
  test.skip(!urun, 'Demo firmasında okutulabilir (barkodlu, fiyatlı, tartısız, takipsiz, stoğu olan) basit ürün yok.')
  return urun!
}

/** Barkodu okutur; sepet `satirSayisi` satıra çıkar, kutu boşalır. */
export async function urunOkut(pencere: Page, urun: ProductListItem, satirSayisi = 1): Promise<void> {
  const barkod = pencere.locator('[data-barkod-kutusu]')
  await barkod.fill(urun.barcode!)
  await barkod.press('Enter')
  await expect(pencere.locator('[data-sepet-satiri]')).toHaveCount(satirSayisi, { timeout: 15_000 })
  await expect(barkod).toHaveValue('')
}

/**
 * Kalıp metnin ({0} yer tutuculu) tostunu bekler ve {0}'ın değerini döner (belge no, askı no).
 * `haric`: aynı testte önceki işlemin hâlâ görünen tostundaki değerler.
 */
export async function tostDegeri(pencere: Page, anahtar: string, haric: readonly string[] = [], zaman = 30_000): Promise<string> {
  const kalip = tr[anahtar]!
  const [on, son] = kalip.split('{0}') as [string, string | undefined]
  let tost = pencere.locator('[role="status"], [role="alert"]').filter({ hasText: on })
  for (const h of haric) tost = tost.filter({ hasNotText: h })
  tost = tost.last()
  await expect(tost).toBeVisible({ timeout: zaman })
  const metin = (await tost.innerText()).replace(/\s+/g, ' ').trim()
  const kuyruk = metin.slice(metin.indexOf(on.trim()) + on.trim().length)
  // Değerin bitişi: kalıbın kalan metni ya da sonuç ayracı (" · ek ileti").
  const bitis = son && son.trim() ? kuyruk.indexOf(son.trim()) : -1
  const deger = (bitis >= 0 ? kuyruk.slice(0, bitis) : kuyruk.split(' · ')[0]!).trim()
  expect(deger, `${anahtar} tostunda değer yok: ${metin}`).not.toBe('')
  return deger
}

/** Belge numarasıyla faturayı sunucudan okur. */
export async function faturaOku(tasiyici: Transport, belgeNo: string): Promise<Invoice> {
  const f = (await createClient(FaturaServisi, tasiyici).belgeNoIleBul({ docNum: belgeNo })).invoice
  expect(f?.header?.docNum, `${belgeNo} numaralı fatura sunucuda yok`).toBe(belgeNo)
  return f!
}

/** Satış ekranından tahsilatı açar, paneli bekler ve Tamamla'ya basmadan döner. */
export async function tahsilatAc(pencere: Page, eylem: 'nakit' | 'kart'): Promise<void> {
  await pencere.locator(`[data-eylem="${eylem}"]`).click()
  await expect(pencere.locator('[data-tahsilat-toplam]')).toBeVisible({ timeout: 15_000 })
}

/** Tamamla'ya basar; panel kapanır, kayıt tostunun belge numarası döner. */
export async function tamamla(pencere: Page, anahtar = 'Satis.Kaydedildi', haric: readonly string[] = []): Promise<string> {
  await pencere.locator('[data-tahsilat-tamamla]').click()
  const no = await tostDegeri(pencere, anahtar, haric)
  await expect(pencere.locator('[data-tahsilat-paneli]')).toHaveCount(0)
  return no
}

/** Nakit tek satırlık satış: ürün okutulur, Nakit ile tahsil edilir; belge no döner. */
export async function nakitSatis(pencere: Page, urun: ProductListItem): Promise<string> {
  await urunOkut(pencere, urun)
  await tahsilatAc(pencere, 'nakit')
  const no = await tamamla(pencere)
  await expect(pencere.locator('[data-sepet-satiri]')).toHaveCount(0)
  return no
}

/** Kasiyerin görebildiği ilk etkin TL banka hesabının adı; yoksa test gerekçesiyle atlanır. */
export async function tlBankaAdi(tasiyici: Transport): Promise<string> {
  const y = await createClient(BankaServisi, tasiyici).listele({})
  const banka = y.accounts.find((a) => a.status && (a.curCode <= 0 || a.curCode === PARA_KODU_TL))
  test.skip(!banka, 'Demo firmasında TL banka hesabı yok.')
  return banka!.name
}

/**
 * Ödeme satırının hesabını seçer: `ad` verilirse o hesabı, verilmezse ilkini. Kart/havalede banka
 * bilerek boş gelir (Hızlı Satış: hangi POS cihazının kullanıldığı kasiyerin kararıdır); kasiyer seçer.
 */
export async function hesapSec(pencere: Page, satir: Locator, ad?: string): Promise<void> {
  const secim = satir.getByRole('combobox').first()
  await secim.click()
  const liste = pencere.getByRole('listbox')
  const secenekler = liste.getByRole('option')
  const hedef = ad ? secenekler.filter({ hasText: ad }).first() : secenekler.first()
  await expect(hedef).toBeVisible({ timeout: 5_000 })
  await hedef.click()
  await expect(liste).toHaveCount(0)
  if (ad) await expect(secim).toHaveText(ad)
}
