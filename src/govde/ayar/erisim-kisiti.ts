// Kullanıcı erişim kısıtı — kart düzenleyicisinin saf yardımcıları (G70 "Erişim kısıtı").
// Kural kartta, kapı sunucudadır: buradaki denetimler yalnız kullanıcıya kayıttan önce yol
// gösterir; sunucu aynı kuralları (biçim, gün başına dört aralık, çakışma, en çok 50 IP satırı)
// ayrıca uygular ve son sözü söyler. Hızlı Satış Programı'nın `ErisimKisiti` gün kutusu
// kurallarıyla aynıdır: her gün bir kutu, aralıklar virgülle, "SS:DD-SS:DD".
import { AyarHatasi } from './hata'

/** Haftalık izinli saat aralığı (görünüm modeli; tel `AccessWindow`). */
export interface ErisimAraligi {
  /** ISO gün numarası: 1 Pazartesi … 7 Pazar. */
  gun: number
  /** "SS:DD". */
  baslangic: string
  /** "SS:DD" ya da "24:00". Başlangıçtan küçük/eşitse ertesi gün kapanır. */
  bitis: string
}

/** Kartın erişim kısıtı: boş liste / boş takvim kısıtsızdır. */
export interface ErisimKisiti {
  ipListesi: string[]
  takvim: ErisimAraligi[]
}

export const GUNLUK_ARALIK_SINIRI = 4
export const IP_SATIR_SINIRI = 50

const GUN_ADLARI = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'] as const

/** ISO gün numarasının adı (1 Pazartesi … 7 Pazar). */
export function gunAdi(gun: number): string {
  return GUN_ADLARI[gun - 1] ?? String(gun)
}

// ─── IP ────────────────────────────────────────────────────────────────────

/** IPv4 adresinin dört sekizlisi; değilse null (baştaki sıfır kabul edilmez). */
function ipv4Coz(s: string): number[] | null {
  const p = s.split('.')
  if (p.length !== 4) return null
  const out: number[] = []
  for (const x of p) {
    if (!/^\d{1,3}$/.test(x) || (x.length > 1 && x.startsWith('0'))) return null
    const n = Number(x)
    if (n > 255) return null
    out.push(n)
  }
  return out
}

/** IPv6 adresinin sekiz 16 bitlik grubu; değilse null. Bölge (%eth0) atılır. */
export function ipv6Gruplari(ham: string): number[] | null {
  let s = ham.trim().toLowerCase()
  const yuzde = s.indexOf('%')
  if (yuzde >= 0) s = s.slice(0, yuzde)
  if (!s.includes(':')) return null
  // Sondaki gömülü IPv4 (::ffff:192.0.2.1) iki gruba açılır.
  let ek: number[] = []
  const sonIki = s.lastIndexOf(':')
  const kuyruk = s.slice(sonIki + 1)
  if (kuyruk.includes('.')) {
    const v4 = ipv4Coz(kuyruk)
    if (!v4) return null
    ek = [(v4[0] << 8) | v4[1], (v4[2] << 8) | v4[3]]
    const on = s.slice(0, sonIki + 1)
    s = on.endsWith('::') ? on : on.slice(0, -1)
  }
  const parcala = (t: string): number[] | null => {
    if (t === '') return []
    const out: number[] = []
    for (const g of t.split(':')) {
      if (!/^[0-9a-f]{1,4}$/.test(g)) return null
      out.push(Number.parseInt(g, 16))
    }
    return out
  }
  const ikili = s.split('::')
  if (ikili.length > 2) return null
  let gruplar: number[]
  const hedef = 8 - ek.length
  if (ikili.length === 2) {
    const sol = parcala(ikili[0])
    const sag = parcala(ikili[1])
    if (!sol || !sag || sol.length + sag.length >= hedef) return null
    gruplar = [...sol, ...new Array<number>(hedef - sol.length - sag.length).fill(0), ...sag]
  } else {
    const tek = parcala(s)
    if (!tek || tek.length !== hedef) return null
    gruplar = tek
  }
  return [...gruplar, ...ek]
}

/** Sekiz grubu RFC 5952 kısa biçimiyle yazar. */
function ipv6Yaz(g: number[]): string {
  let enBas = -1
  let enUzun = 0
  for (let i = 0; i < 8; ) {
    if (g[i] !== 0) {
      i++
      continue
    }
    let j = i
    while (j < 8 && g[j] === 0) j++
    if (j - i > enUzun) {
      enBas = i
      enUzun = j - i
    }
    i = j
  }
  const hex = (a: number[]) => a.map((x) => x.toString(16)).join(':')
  if (enUzun < 2) return hex(g)
  return `${hex(g.slice(0, enBas))}::${hex(g.slice(enBas + enUzun))}`
}

/** Satır tek bir IPv6 adresi mi (blok değil, gömülü IPv4 değil)? */
export function tekIpv6Mi(satir: string): boolean {
  const s = satir.trim()
  if (!s || s.includes('/') || s.includes('.')) return false
  return ipv6Gruplari(s) !== null
}

/** IPv6 adresinin /64 bloğu (2001:db8:1:2:a:b:c:d → 2001:db8:1:2::/64); değilse null. */
export function ipv6Blok64(adres: string): string | null {
  if (!tekIpv6Mi(adres)) return null
  const g = ipv6Gruplari(adres)
  if (!g) return null
  return `${ipv6Yaz([...g.slice(0, 4), 0, 0, 0, 0])}/64`
}

/**
 * "Şu anki adresimi ekle" satırı: IPv4'te tek adres; IPv6'da o ağın /64 bloğu (gizlilik adresi
 * birkaç saatte bir değişir). Adres boş ya da çözülemiyorsa null.
 */
export function suAnkiAdresSatiri(istekIp: string | null | undefined): string | null {
  const ip = (istekIp ?? '').trim()
  if (!ip) return null
  if (ipv4Coz(ip)) return ip
  const grup = ipv6Gruplari(ip)
  if (!grup) return null
  // IPv4'e eşlenmiş IPv6 (::ffff:a.b.c.d) tek IPv4 adresidir.
  if (grup.slice(0, 5).every((x) => x === 0) && grup[5] === 0xffff) {
    return `${grup[6] >> 8}.${grup[6] & 255}.${grup[7] >> 8}.${grup[7] & 255}`
  }
  return ipv6Blok64(ip)
}

/** Kutu metnini satırlara böler (satır sonu, virgül ya da noktalı virgül); boşlar atılır, tekrar teklenir. */
export function ipSatirlari(metin: string | null | undefined): string[] {
  const out: string[] = []
  for (const ham of (metin ?? '').split(/[\n\r,;]/)) {
    const s = ham.trim()
    if (s && !out.some((o) => o.toLowerCase() === s.toLowerCase())) out.push(s)
  }
  return out
}

/** Satır geçerli tek adres ya da blok mu (sunucunun `netip.ParseAddr/ParsePrefix` sınırı). */
export function ipGecerli(satir: string): boolean {
  const s = (satir ?? '').trim()
  const bolu = s.indexOf('/')
  const adres = bolu < 0 ? s : s.slice(0, bolu)
  if (adres.includes('%')) return false
  const v4 = ipv4Coz(adres) !== null
  const v6 = !v4 && ipv6Gruplari(adres) !== null
  if (!v4 && !v6) return false
  if (bolu < 0) return true
  const on = s.slice(bolu + 1)
  return /^\d{1,3}$/.test(on) && Number(on) <= (v6 ? 128 : 32)
}

/** Kartın IP listesini yerelde sınar; geçerliyse null, değilse kullanıcı cümlesi. Bağlayıcı denetim sunucudadır. */
export function ipListesiHatasi(liste: readonly string[]): string | null {
  const bozuk = liste.find((s) => !ipGecerli(s))
  if (bozuk !== undefined) return `Geçersiz IP adresi ya da bloğu: ${bozuk}`
  return liste.length > IP_SATIR_SINIRI ? `IP listesi en çok ${IP_SATIR_SINIRI} satır olabilir.` : null
}

/** Elle yazılmış tek IPv6 adreslerini ağlarının /64 bloğuna çevirir (tekrarlar teklenir). */
export function ipv6BloklarinaCevir(satirlar: readonly string[]): string[] {
  const out: string[] = []
  for (const s of satirlar) {
    const y = ipv6Blok64(s) ?? s
    if (!out.some((o) => o.toLowerCase() === y.toLowerCase())) out.push(y)
  }
  return out
}

/** Adres listesinde "Şu anki adresimi ekle": satır yoksa sona eklenir. */
export function adresimiEkle(metin: string, istekIp: string): string {
  const satir = suAnkiAdresSatiri(istekIp)
  if (!satir) return metin
  const liste = ipSatirlari(metin)
  if (!liste.some((s) => s.toLowerCase() === satir.toLowerCase())) liste.push(satir)
  return liste.join('\n')
}

// ─── Haftalık takvim ───────────────────────────────────────────────────────

/** "SS:DD"yi gün içi dakikaya çevirir; `bitis` ise "24:00" kabul edilir. Geçersizse null. */
export function saatDakika(ham: string | null | undefined, bitis: boolean): number | null {
  const s = (ham ?? '').trim()
  if (s === '24:00' && bitis) return 24 * 60
  const m = /^(\d{2}):(\d{2})$/.exec(s)
  if (!m) return null
  const sa = Number(m[1])
  const dk = Number(m[2])
  if (sa > 23 || dk > 59) return null
  return sa * 60 + dk
}

/** Kartın sıralı takvimi (gün, başlangıç, bitiş) — karşılaştırma ve görünüm için. */
export function takvimiSirala(takvim: readonly ErisimAraligi[]): ErisimAraligi[] {
  return takvim
    .map((a) => ({ gun: a.gun, baslangic: a.baslangic.trim(), bitis: a.bitis.trim() }))
    .sort((x, y) => x.gun - y.gun || cmp(x.baslangic, y.baslangic) || cmp(x.bitis, y.bitis))
}

const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** Bir günün aralıklarının kutu metni: "08:30-18:00, 20:00-24:00" (başlangıç sırasıyla). */
export function gunMetni(takvim: readonly ErisimAraligi[], gun: number): string {
  return takvimiSirala(takvim.filter((a) => a.gun === gun))
    .map((a) => `${a.baslangic}-${a.bitis}`)
    .join(', ')
}

/**
 * Gün kutusunu aralıklara çözer: aralıklar virgül ya da noktalı virgülle, başlangıç ve bitiş
 * tire ile ayrılır ("08:30-18:00, 22:00-06:00"). Boş kutu o gün aralık yok demektir.
 * Biçim hatası `AyarHatasi` fırlatır.
 */
export function gunMetniniCoz(gun: number, metin: string | null | undefined): ErisimAraligi[] {
  const out: ErisimAraligi[] = []
  for (const ham of (metin ?? '').split(/[,;]/)) {
    const parca = ham.trim()
    if (!parca) continue
    const uc = parca.split(/[-–—]/).map((x) => x.trim())
    if (uc.length !== 2 || saatDakika(uc[0], false) === null || saatDakika(uc[1], true) === null) {
      throw new AyarHatasi(`${gunAdi(gun)}: "${parca}" aralığı SS:DD-SS:DD biçiminde olmalıdır (örn. 08:30-18:00).`)
    }
    out.push({ gun, baslangic: uc[0], bitis: uc[1] })
  }
  return out
}

/** Yedi gün kutusundan takvim kurar (saat kuralı açıkken en az bir aralık zorunludur). */
export function takvimiKutulardanKur(gunKutulari: readonly string[]): ErisimAraligi[] {
  const liste = gunKutulari.flatMap((m, i) => gunMetniniCoz(i + 1, m))
  if (liste.length === 0) {
    throw new AyarHatasi('Haftalık izinli saatlerde en az bir aralık girin; saat kısıtını kaldırmak için işareti kaldırın.')
  }
  return liste
}

const GUN_SN = 24 * 60
const HAFTA_DK = 7 * GUN_SN

/**
 * Takvimi sunucunun kurallarıyla yerelde sınar (gün 1–7, SS:DD, "24:00" yalnız bitiş, gün başına
 * en çok dört aralık, hafta ekseninde çakışma yok; bitişik aralık serbesttir). Geçerliyse null,
 * değilse kullanıcı cümlesi. Bağlayıcı denetim sunucudadır.
 */
export function takvimHatasi(takvim: readonly ErisimAraligi[]): string | null {
  for (const a of takvim) {
    if (a.gun < 1 || a.gun > 7) return 'Gün 1 (Pazartesi) ile 7 (Pazar) arasında olmalıdır.'
    if (saatDakika(a.baslangic, false) === null) return `Saat SS:DD biçiminde olmalıdır: "${a.baslangic}".`
    if (saatDakika(a.bitis, true) === null) return `Saat SS:DD biçiminde olmalıdır: "${a.bitis}".`
  }
  const sayac = new Map<number, number>()
  for (const a of takvim) sayac.set(a.gun, (sayac.get(a.gun) ?? 0) + 1)
  if ([...sayac.values()].some((n) => n > GUNLUK_ARALIK_SINIRI)) return `Bir güne en çok ${GUNLUK_ARALIK_SINIRI} aralık yazılabilir.`
  const parcalar: [number, number][] = []
  for (const a of takvim) {
    const bas = saatDakika(a.baslangic, false) as number
    const bit = saatDakika(a.bitis, true) as number
    const b = (a.gun - 1) * GUN_SN + bas
    let e = (a.gun - 1) * GUN_SN + bit
    if (bit <= bas) e += GUN_SN
    if (e > HAFTA_DK) parcalar.push([b, HAFTA_DK], [0, e - HAFTA_DK])
    else parcalar.push([b, e])
  }
  parcalar.sort((x, y) => x[0] - y[0])
  for (let i = 1; i < parcalar.length; i++) {
    if (parcalar[i][0] < parcalar[i - 1][1]) return 'İzinli saat aralıkları çakışıyor.'
  }
  return null
}

function takvimAnahtari(t: readonly ErisimAraligi[]): string {
  return takvimiSirala(t)
    .map((a) => `${a.gun}|${a.baslangic}|${a.bitis}`)
    .join(',')
}

function ipAnahtari(l: readonly string[]): string {
  return ipSatirlari(l.join('\n'))
    .map((s) => s.toLowerCase())
    .sort()
    .join(',')
}

/**
 * Kaydedilecek erişim kısıtı alanları (PATCH): yalnız sistem yöneticisi ve yalnız DEĞİŞEN kısım
 * gönderilir; değişmeyen kısım gönderilmezse sunucu kayıttakini korur. Boş liste/takvim kısıtı
 * kaldırır. Yeni kartta yalnız dolu kısım gider.
 */
export function erisimKisitiGirdisi(
  sistemYoneticisi: boolean,
  onceki: ErisimKisiti | null,
  secim: ErisimKisiti,
): { erisimIpListesi?: string[]; erisimTakvimi?: ErisimAraligi[] } {
  if (!sistemYoneticisi) return {}
  const ip = ipSatirlari(secim.ipListesi.join('\n'))
  const eskiIp = onceki?.ipListesi ?? []
  const eskiTakvim = onceki?.takvim ?? []
  return {
    ...(ipAnahtari(ip) !== ipAnahtari(eskiIp) ? { erisimIpListesi: ip } : {}),
    ...(takvimAnahtari(secim.takvim) !== takvimAnahtari(eskiTakvim) ? { erisimTakvimi: takvimiSirala(secim.takvim) } : {}),
  }
}
