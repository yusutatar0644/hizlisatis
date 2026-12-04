// TARİH ARALIĞI SEÇİCİSİNİN KURALLARI — Hızlı Satış `Uygulama/Ortak/TarihAraligi.cs`
// (`TarihAraliklari`) karşılığı; web Ticari ve masaüstü Ticari ile aynı örnek kümesine çivilidir
// (`tarih-araligi.test.ts`). Saf işlevlerdir.
//
// Tarih `YYYY-MM-DD` metnidir. Gün aritmetiği UTC gün numarasıyla yapılır: yerel saat dilimi ve yaz
// saati geçişi günü kaydırmaz. Ay numarası 1–12'dir.

/** Gün: `YYYY-MM-DD`. */
export type Gun = string

/** Hazır aralıklar (web `RangePresetKey`, aynı sıra): pencerelerin açılış aralığını kurar. */
export type TarihOnAyari = 'bugun' | 'dun' | 'son7Gun' | 'son30Gun' | 'buHafta' | 'gecenHafta' | 'buAy' | 'gecenAy' | 'buYil'

/** Kapalı aralık (iki uç dahil). */
export interface TarihAraligiUclari {
  baslangic: Gun
  bitis: Gun
}

/** Seçimin geçici hâli: bitiş seçilene dek yalnız başlangıç doludur. */
export interface AralikSecimi {
  bas: Gun | null
  bit: Gun | null
}

export const BOS_SECIM: AralikSecimi = { bas: null, bit: null }

/**
 * Seçilebilir günlerin sınırı. `maxGun` aralığın en çok kaç gün (iki uç dahil) olabileceğidir;
 * `minTarih`/`maxTarih` takvimin dışına çıkılamayan uçlarıdır. Boş sınır = sınırsız.
 */
export interface AralikSiniri {
  maxGun?: number | null
  minTarih?: Gun | null
  maxTarih?: Gun | null
}

/** Bir takvim hücresinin görünüş durumu. `disari`: gösterilen ayın dışındaki gün; `arada`: uçlar arası. */
export interface GunDurumu {
  disari: boolean
  bas: boolean
  bit: boolean
  arada: boolean
  pasif: boolean
  bugun: boolean
}

/** Alt kutulardan birinde geçersiz metin varken Onayla'nın uyarısı (web ile aynı metin). */
export const BICIM_HATASI = 'Tarihi gg.aa.yyyy biçiminde yazın.'

/** Haftanın günleri — Pazartesi başlar. */
export const GUN_BASLIKLARI: readonly string[] = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']

/** Ay başlıklarının kısa adları. */
export const AYLAR_KISA: readonly string[] = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']

const GUN_MS = 86_400_000
const iki = (n: number) => String(n).padStart(2, '0')

function parcala(g: Gun): { y: number; a: number; d: number } {
  const [y, a, d] = g.split('-').map(Number) as [number, number, number]
  return { y, a, d }
}

/** 1970-01-01'den bu yana gün sayısı. */
export function gunNo(g: Gun): number {
  const { y, a, d } = parcala(g)
  return Math.round(Date.UTC(y, a - 1, d) / GUN_MS)
}

/** Gün numarasından gün. */
export function gunNodan(n: number): Gun {
  const t = new Date(n * GUN_MS)
  return `${String(t.getUTCFullYear()).padStart(4, '0')}-${iki(t.getUTCMonth() + 1)}-${iki(t.getUTCDate())}`
}

/** Yıl/ay(1–12)/gün → `YYYY-MM-DD` (taşma takvimce düzelir: 32 Ocak = 1 Şubat). */
export function gunKur(yil: number, ay: number, gun: number): Gun {
  return gunNodan(Math.round(Date.UTC(yil, ay - 1, gun) / GUN_MS))
}

export function gunEkle(g: Gun, n: number): Gun {
  return gunNodan(gunNo(g) + n)
}

/** Haftanın günü, Pazartesi = 0 … Pazar = 6. */
export function haftaGunu(g: Gun): number {
  // 1970-01-01 Perşembe'dir (Pazartesi = 0 düzeninde 3).
  return (((gunNo(g) + 3) % 7) + 7) % 7
}

export const yilOf = (g: Gun): number => parcala(g).y
export const ayOf = (g: Gun): number => parcala(g).a
export const gunOf = (g: Gun): number => parcala(g).d

/** Bilgisayarın yerel takvimine göre bugün. */
export function bugunYerel(simdi: Date = new Date()): Gun {
  return `${String(simdi.getFullYear()).padStart(4, '0')}-${iki(simdi.getMonth() + 1)}-${iki(simdi.getDate())}`
}

/** Ayın ilk günü. */
export function ayBasi(g: Gun): Gun {
  const { y, a } = parcala(g)
  return gunKur(y, a, 1)
}

/** n ay sonrasının İLK günü (ay sonu taşması yoktur). */
export function ayEkle(g: Gun, n: number): Gun {
  const { y, a } = parcala(g)
  return gunKur(y, a + n, 1)
}

/** Hazır aralık — `bugun` dışarıdan verilir (test ve gece yarısı). */
export function onAyar(anahtar: TarihOnAyari, bugun: Gun): TarihAraligiUclari {
  const hg = haftaGunu(bugun)
  const a = (baslangic: Gun, bitis: Gun): TarihAraligiUclari => ({ baslangic, bitis })
  switch (anahtar) {
    case 'bugun':
      return a(bugun, bugun)
    case 'dun':
      return a(gunEkle(bugun, -1), gunEkle(bugun, -1))
    case 'son7Gun':
      return a(gunEkle(bugun, -7), bugun)
    case 'son30Gun':
      return a(gunEkle(bugun, -30), bugun)
    case 'buHafta':
      return a(gunEkle(bugun, -hg), gunEkle(bugun, -hg + 6))
    case 'gecenHafta':
      return a(gunEkle(bugun, -hg - 7), gunEkle(bugun, -hg - 1))
    case 'buAy':
      return a(ayBasi(bugun), gunEkle(ayEkle(bugun, 1), -1))
    case 'gecenAy':
      return a(ayEkle(bugun, -1), gunEkle(ayBasi(bugun), -1))
    case 'buYil':
      return a(gunKur(yilOf(bugun), 1, 1), gunKur(yilOf(bugun), 12, 31))
  }
}

/** Ayın takvim ızgarası: her zaman 42 gün (6×7), PAZARTESİ başlar, ardışık. */
export function ayIzgarasi(ay: Gun): Gun[] {
  const ilk = ayBasi(ay)
  const bas = gunNo(ilk) - haftaGunu(ilk)
  return Array.from({ length: 42 }, (_, i) => gunNodan(bas + i))
}

/** gg.AA.yyyy; boşsa boş metin. */
export function bicim(g: Gun | null | undefined): string {
  if (!g) return ''
  const { y, a, d } = parcala(g)
  return `${iki(d)}.${iki(a)}.${String(y).padStart(4, '0')}`
}

/** "Eyl 2026" */
export function ayBasligi(ay: Gun): string {
  const { y, a } = parcala(ay)
  return `${AYLAR_KISA[a - 1]} ${y}`
}

/** "01.01.2026 – 31.12.2026" */
export function aralikMetni(bas: Gun, bit: Gun): string {
  return `${bicim(bas)} – ${bicim(bit)}`
}

/** İki gün arasındaki takvim günü farkı. */
export function gunFarki(bas: Gun, bit: Gun): number {
  return gunNo(bit) - gunNo(bas)
}

function sinirIcinde(g: Gun, s: AralikSiniri): boolean {
  const n = gunNo(g)
  if (s.minTarih && n < gunNo(s.minTarih)) return false
  if (s.maxTarih && n > gunNo(s.maxTarih)) return false
  return true
}

/**
 * Gün tıklanabilir mi. Takvim sınırı dışındaki gün pasiftir. Başlangıç seçilmiş, bitiş beklenirken
 * başlangıçtan sonra en çok `maxGun` günlük aralığı aşan gün de pasiftir; başlangıçtan önceki gün
 * tıklanabilir (başlangıcı taşır).
 */
export function gunSecilebilir(g: Gun, secim: AralikSecimi, s: AralikSiniri = {}): boolean {
  if (!sinirIcinde(g, s)) return false
  const enCok = s.maxGun ?? 0
  if (enCok > 0 && secim.bas && secim.bit === null && gunFarki(secim.bas, g) >= enCok) return false
  return true
}

/**
 * Güne tıklanınca yeni seçim: seçim boş ya da tamamsa gün yeni başlangıçtır; yalnız başlangıç varken
 * öncesine tıklanırsa başlangıç taşınır, sonrasına (aynı gün dahil) tıklanırsa bitiş olur. Pasif güne
 * tıklama seçimi değiştirmez.
 */
export function gunTikla(secim: AralikSecimi, g: Gun, s: AralikSiniri = {}): AralikSecimi {
  if (!gunSecilebilir(g, secim, s)) return secim
  if (!secim.bas || secim.bit !== null) return { bas: g, bit: null }
  if (gunNo(g) < gunNo(secim.bas)) return { bas: g, bit: null }
  return { bas: secim.bas, bit: g }
}

/** Bir hücrenin görünüş durumu — `ay` ızgarası gösterilen ayın herhangi bir günü. */
export function gunDurumunuBul(g: Gun, ay: Gun, secim: AralikSecimi, s: AralikSiniri, bugun: Gun): GunDurumu {
  const disari = ayOf(g) !== ayOf(ay) || yilOf(g) !== yilOf(ay)
  const bas = !disari && g === secim.bas
  const bit = !disari && g === secim.bit
  const n = gunNo(g)
  const arada = !disari && !!secim.bas && !!secim.bit && n > gunNo(secim.bas) && n < gunNo(secim.bit)
  return { disari, bas, bit, arada, pasif: !gunSecilebilir(g, secim, s), bugun: g === bugun }
}

/** Seçim tamam ve sınırlar içinde mi (Onayla'nın kapısı). Metin kullanıcıya gösterilir; null = geçerli. */
export function aralikHatasi(secim: AralikSecimi, s: AralikSiniri = {}): string | null {
  if (!secim.bas || !secim.bit) return 'Başlangıç ve bitiş tarihini seçin.'
  if (gunNo(secim.bit) < gunNo(secim.bas)) return 'Bitiş tarihi başlangıçtan önce olamaz.'
  if (!sinirIcinde(secim.bas, s) || !sinirIcinde(secim.bit, s)) return 'Seçilen tarih izin verilen aralığın dışında.'
  const enCok = s.maxGun ?? 0
  if (enCok > 0 && gunFarki(secim.bas, secim.bit) + 1 > enCok) return `En çok ${enCok} günlük aralık seçilebilir.`
  return null
}

/**
 * Ay Seç kipinde ayın aralığı (`ay` 1–12): ayın ilk ve son günü, takvim sınırına kırpılır (ör. içinde
 * bulunulan ay en çok bugüne kadar). Ayın tamamı sınır dışındaysa null.
 */
export function ayAraligi(yil: number, ay: number, s: AralikSiniri = {}): AralikSecimi | null {
  let bas = gunKur(yil, ay, 1)
  let bit = gunEkle(gunKur(yil, ay + 1, 1), -1)
  if (s.minTarih && gunNo(s.minTarih) > gunNo(bas)) bas = s.minTarih
  if (s.maxTarih && gunNo(s.maxTarih) < gunNo(bit)) bit = s.maxTarih
  if (gunNo(bit) < gunNo(bas)) return null
  return { bas, bit }
}

/** Ay Seç kipinde ay seçilebilir mi (en az bir günü sınır içinde). */
export function aySecilebilir(yil: number, ay: number, s: AralikSiniri = {}): boolean {
  return ayAraligi(yil, ay, s) !== null
}

/** Seçim tam bir ayı mı kapsıyor (Ay Seç kipinde o ay seçili görünür); ay 1–12. */
export function seciliAy(secim: AralikSecimi, s: AralikSiniri = {}): { yil: number; ay: number } | null {
  if (!secim.bas || !secim.bit) return null
  const a = ayAraligi(yilOf(secim.bas), ayOf(secim.bas), s)
  if (!a || a.bas !== secim.bas || a.bit !== secim.bit) return null
  return { yil: yilOf(secim.bas), ay: ayOf(secim.bas) }
}

/**
 * Açılışta gösterilen iki ay: sol başlangıcın (yoksa bugünün) ayı; sağ, bitiş daha sonraki bir aydaysa
 * bitişin ayı, değilse soldan bir sonraki ay.
 */
export function acilisAylari(secim: AralikSecimi, bugun: Gun): { sol: Gun; sag: Gun } {
  const sol = ayBasi(secim.bas ?? bugun)
  if (secim.bit && gunNo(ayBasi(secim.bit)) > gunNo(sol)) return { sol, sag: ayBasi(secim.bit) }
  return { sol, sag: ayEkle(sol, 1) }
}

/**
 * Alt kutulara yazılan tarihin yorumu: boş = seçim yok (geçerli, null); geçerli tarih (geçerli, gün);
 * geçersiz metin — kutu hatalı gösterilir, seçim değişmez.
 */
export function elleTarih(metin: string | null | undefined): { gecerli: boolean; tarih: Gun | null } {
  if (!metin || metin.trim().length === 0) return { gecerli: true, tarih: null }
  const t = tarihCoz(metin)
  return { gecerli: t !== null, tarih: t }
}

/**
 * Esnek ayrıştırma — gg.aa.yyyy, g.a.yyyy, gg/aa/yyyy, yyyy-aa-gg. Takvimde olmayan gün (31.02.2026)
 * geçersizdir; geçersizse null.
 */
export function tarihCoz(metin: string | null | undefined): Gun | null {
  const ham = (metin ?? '').trim()
  if (ham.length === 0) return null
  const m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(ham)
  if (m) return kur(Number(m[3]), Number(m[2]), Number(m[1]))
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(ham)
  return iso ? kur(Number(iso[1]), Number(iso[2]), Number(iso[3])) : null
}

function kur(y: number, a: number, g: number): Gun | null {
  if (a < 1 || a > 12 || y < 1 || g < 1) return null
  const ayinGunu = new Date(Date.UTC(y, a, 0)).getUTCDate()
  if (g > ayinGunu) return null
  return `${String(y).padStart(4, '0')}-${iki(a)}-${iki(g)}`
}

/** Başlangıçtan `maxGun` günlük aralığın son günü (bilgi metinleri için). */
export function aralikSonu(bas: Gun, maxGun: number): Gun {
  return gunEkle(bas, maxGun - 1)
}
