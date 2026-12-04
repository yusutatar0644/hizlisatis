/**
 * Erişim süresi uyarısı (G70 "Erişim kısıtı", plan K1/K12) — Web Ticari ve
 * Mobil POS'taki dosyanın kopyasıdır (platformsuz; yalnız zamanlayıcı).
 *
 * Sunucu giriş ve Ben yanıtında `access_ends_at` verir: erişimin GERÇEKTEN
 * kapanacağı ilk an (bitişik aralıklar birleşik). Değer bilgidir; kapı her
 * istekte sunucudadır. İstemci bitişten 10 dakika önce kalıcı bant gösterir.
 *
 * Tazeleme (K12): uyarı anı gelince Ben yeniden sorulur — yönetici kuralı
 * oturum sürerken değiştirdiyse yeni bitiş gelir ve zamanlayıcı yeniden
 * kurulur. Bitiş anı geçince de Ben sorulur: sunucu oturumu kapattıysa
 * `ACCESS_TIME_DENIED` gelir ve kabuk giriş ekranına döner (kullanıcı bir
 * sonraki tıklamasını beklemez). Her oturum yenilemesi token'ı değiştirdiği
 * için kabuğun bağlam izleyicisi Ben'i zaten yeniden sorar.
 */

/** Bandın bitişten ne kadar önce görüneceği. */
export const ERISIM_UYARI_ESIGI_MS = 10 * 60_000

/** Firmanın saati (kural İstanbul saatiyle değerlendirilir; G70). */
const FIRMA_SAAT_DILIMI = 'Europe/Istanbul'

/** Bitiş anını firmanın saatiyle "SS:DD" yazar. */
export function erisimSaatiMetni(an: Date): string {
  const parcalar = new Intl.DateTimeFormat('tr-TR', {
    timeZone: FIRMA_SAAT_DILIMI,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(an)
  const sa = parcalar.find((p) => p.type === 'hour')?.value ?? '00'
  const dk = parcalar.find((p) => p.type === 'minute')?.value ?? '00'
  return `${sa.padStart(2, '0')}:${dk.padStart(2, '0')}`
}

// Sayının okunuşundaki son sözcüğe göre bulunma eki ("18:00'de", "17:30'da",
// "13:00'te"). Dakika sıfırsa saat, değilse dakika okunur.
const BIRLER = ['', 'de', 'de', 'te', 'te', 'te', 'da', 'de', 'de', 'da'] // bir iki üç dört beş altı yedi sekiz dokuz
const ONLAR = ['da', 'da', 'de', 'da', 'ta', 'de'] // sıfır on yirmi otuz kırk elli

/** "SS:DD" saatinin bulunma ekli yazımı: 18:00'de, 17:30'da, 13:00'te. */
export function saatBulunmaEkli(saat: string): string {
  const [sa, dk] = saat.split(':').map((p) => Number.parseInt(p, 10))
  const sayi = Number.isFinite(dk) && dk !== 0 ? dk : Number.isFinite(sa) ? sa : 0
  const ek = sayi % 10 !== 0 ? BIRLER[sayi % 10] : ONLAR[Math.floor(sayi / 10)] ?? 'da'
  return `${saat}'${ek}`
}

/** Bandın metni. */
export function erisimBandiMetni(bitis: Date): string {
  return `Erişim süreniz ${saatBulunmaEkli(erisimSaatiMetni(bitis))} bitiyor — açık işinizi kaydedin`
}

/** Bant şu an görünür mü: bitişe eşik ya da daha az kaldıysa (geçtiyse de). */
export function erisimUyarisiGorunur(bitis: Date | null, simdi: Date): boolean {
  if (!bitis) return false
  return bitis.getTime() - simdi.getTime() <= ERISIM_UYARI_ESIGI_MS
}

export interface ErisimUyarisiSecenekleri {
  /** Bandın görünürlüğü değişince çağrılır. */
  onGorunur: (gorunur: boolean) => void
  /** Ben'i yeniden sorar (uyarı anında ve bitiş geçince). */
  tazele: () => void
  /** Test için saat. */
  simdi?: () => number
}

// setTimeout 2^31-1 ms'den uzun bekleyemez; uzun bekleme parça parça kurulur.
const AZAMI_BEKLEME_MS = 2 ** 31 - 1

/**
 * Uyarıyı bitişe göre planlar; temizleyici döner (effect'ten return edilir).
 * Bitiş değişince çağıran yeniden kurar. Bitiş yoksa bant kapalıdır.
 */
export function erisimUyarisiniPlanla(bitis: Date | null, secenek: ErisimUyarisiSecenekleri): () => void {
  const simdi = secenek.simdi ?? Date.now
  if (!bitis) {
    secenek.onGorunur(false)
    return () => {}
  }
  const bitisMs = bitis.getTime()
  const uyariAni = bitisMs - ERISIM_UYARI_ESIGI_MS
  let durdu = false
  let zaman: ReturnType<typeof setTimeout> | undefined

  // Hedef ana kadar bekler (uzun bekleme parça parça), sonra işi yapar.
  const bekle = (hedef: number, is: () => void) => {
    if (durdu) return
    const kalan = hedef - simdi()
    if (kalan > 0) {
      zaman = setTimeout(() => bekle(hedef, is), Math.min(kalan, AZAMI_BEKLEME_MS))
      return
    }
    is()
  }
  // Bitiş geçince bir kez Ben sorulur: sunucu oturumu kapattıysa kabuk giriş
  // ekranına döner. 1 sn pay sunucu saatinin aynı ana yetişmesi içindir.
  const bitisiBekle = () => bekle(bitisMs + 1000, secenek.tazele)

  if (uyariAni > simdi()) {
    secenek.onGorunur(false)
    // Uyarı anında Ben tazelenir: kural değiştiyse yeni bitiş zamanlayıcıyı
    // yeniden kurar (bant kapanır), değişmediyse bant açık kalır.
    bekle(uyariAni, () => {
      secenek.tazele()
      secenek.onGorunur(true)
      bitisiBekle()
    })
  } else {
    secenek.onGorunur(true)
    bitisiBekle()
  }

  return () => {
    durdu = true
    if (zaman !== undefined) clearTimeout(zaman)
  }
}
