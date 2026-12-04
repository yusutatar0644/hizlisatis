// Hızlı tuşun İÇ DÜZENİ (TusYerlesimi): dört öğenin (resim · ad · ikinci satır · fiyat) görünürlüğü,
// tuştaki yeri, kenar boşluğu ve sırası.
//
// DÜZEN KATEGORİNİNDİR: bir kategorinin bütün tuşları tek düzeni çizer. YERLEŞİM YIĞIN DEĞİL,
// ÇİVİDİR: her öğe tuşun DOKUZ noktasından birine yapışır; aynı noktadaki öğeler kendi aralarında
// alt alta dizilir, ayrı noktadakiler birbirini itmez. JSON web ve Hızlı Satış ile ORTAKTIR
// (`quick_key_category.layout_json`): anahtar adları sözleşmedir (resim/ad/detay/fiyat,
// goster/konum/bosluk/sira, resimBoyu). Ayrıştırma HİÇ hata fırlatmaz: bozuk alan varsayılana düşer.
// DOM ve Electron bilmez (Y3).

export type TusKonumu = 'sol-ust' | 'ust' | 'sag-ust' | 'sol' | 'orta' | 'sag' | 'sol-alt' | 'alt' | 'sag-alt' | 'kapla' | 'zemin'

/** Dokuz çivi noktası, ekrandaki seçenek sırasıyla. */
export const TUS_NOKTALARI: readonly TusKonumu[] = ['sol-ust', 'ust', 'sag-ust', 'sol', 'orta', 'sag', 'sol-alt', 'alt', 'sag-alt']
/** Yalnız RESME açık kaplayan kipler. */
export const TUS_KAPLAYAN: readonly TusKonumu[] = ['kapla', 'zemin']
const TUM_KONUMLAR = new Set<string>([...TUS_NOKTALARI, ...TUS_KAPLAYAN])

export type TusOgesi = 'resim' | 'ad' | 'detay' | 'fiyat'
export const TUS_OGELERI: readonly TusOgesi[] = ['resim', 'ad', 'detay', 'fiyat']

export interface OgeYerlesimi {
  goster: boolean
  konum: TusKonumu
  /** 0–24. */
  bosluk: number
  /** 1–9. */
  sira: number
}

export interface TusYerlesimi {
  resim: OgeYerlesimi
  ad: OgeYerlesimi
  detay: OgeYerlesimi
  fiyat: OgeYerlesimi
  /** Resmin boyu: tuş yüksekliğinin yüzdesi (10–100). */
  resimBoyu: number
}

/** Sistem varsayılanı: resim üstte, ad/ikinci satır/fiyat altta. */
export const VARSAYILAN_TUS_YERLESIMI: TusYerlesimi = Object.freeze({
  resim: { goster: true, konum: 'ust', bosluk: 0, sira: 1 },
  ad: { goster: true, konum: 'alt', bosluk: 0, sira: 1 },
  detay: { goster: true, konum: 'alt', bosluk: 0, sira: 2 },
  fiyat: { goster: true, konum: 'alt', bosluk: 0, sira: 3 },
  // %55 ölçüldü ve çok çıktı: kare tuşta ad + ikinci satır + fiyat için gereken yerle çakışıyordu.
  resimBoyu: 45,
}) as TusYerlesimi

function nesneMi(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
}

function sayi(ham: unknown, varsayilan: number, en: number, boy: number): number {
  if (typeof ham !== 'number' || Number.isNaN(ham)) return varsayilan
  // C# Math.Round varsayılanı: yarım çifte (banker); JS Math.round yarım yukarı. Bu sınırda fark yalnız x.5'te.
  const r = Math.round(ham)
  const yuvarlak = Math.abs(ham % 1) === 0.5 ? (Math.floor(ham) % 2 === 0 ? Math.floor(ham) : Math.ceil(ham)) : r
  return Math.min(Math.max(yuvarlak, en), boy)
}

/**
 * ESKİ BİÇİM KÖPRÜSÜ — ilk sürüm yığın modeliydi (`hiza` + tuş geneli `dikey`). Kaydedilmiş
 * kategoriler bozulmasın diye ikisi dokuz noktaya çevrilir. Yazıdaki "kapla" bir kip değil
 * "tam genişlik + ortalı" demekti — yani o satırın ORTA noktası.
 */
function eskiHizadanKonum(hiza: unknown, dikey: unknown, resimMi: boolean): TusKonumu | null {
  if (typeof hiza !== 'string') return null
  if (hiza === 'zemin') return resimMi ? 'zemin' : null
  if (hiza === 'kapla' && resimMi) return 'kapla'
  const yatay = hiza === 'sol' ? 'sol' : hiza === 'sag' ? 'sag' : 'orta'
  const dik = dikey === 'ust' ? 'ust' : dikey === 'alt' ? 'alt' : 'orta'
  let ad: string
  if (yatay === 'orta' && dik === 'orta') ad = 'orta'
  else if (yatay === 'orta') ad = dik
  else if (dik === 'orta') ad = yatay
  else ad = `${yatay}-${dik}`
  return ad as TusKonumu
}

function ogeCoz(ham: unknown, varsayilan: OgeYerlesimi, resimMi: boolean, dikey: unknown): OgeYerlesimi {
  if (!nesneMi(ham)) return varsayilan
  let konum: TusKonumu =
    typeof ham.konum === 'string' && TUM_KONUMLAR.has(ham.konum) ? (ham.konum as TusKonumu) : (eskiHizadanKonum(ham.hiza, dikey, resimMi) ?? varsayilan.konum)
  // Kaplayan kipler yalnız resmin hakkı; yazıya yazılmışsa orta noktaya iner.
  if (!resimMi && (konum === 'kapla' || konum === 'zemin')) konum = 'orta'
  return {
    goster: typeof ham.goster === 'boolean' ? ham.goster : varsayilan.goster,
    konum,
    bosluk: sayi(ham.bosluk, varsayilan.bosluk, 0, 24),
    sira: sayi(ham.sira, varsayilan.sira, 1, 9),
  }
}

/** JSON metnini düzene çevirir; boş/bozuk/nesne olmayan metinde null. */
export function tusYerlesimiAyristir(ham: string | null | undefined): TusYerlesimi | null {
  const metin = (ham ?? '').trim()
  if (metin.length === 0) return null
  let kok: unknown
  try {
    kok = JSON.parse(metin)
  } catch {
    return null
  }
  // Dizi de reddedilir: sahte bir düzen üretmesin.
  if (!nesneMi(kok)) return null
  const v = VARSAYILAN_TUS_YERLESIMI
  return {
    resim: ogeCoz(kok.resim, v.resim, true, kok.dikey),
    ad: ogeCoz(kok.ad, v.ad, false, kok.dikey),
    detay: ogeCoz(kok.detay, v.detay, false, kok.dikey),
    fiyat: ogeCoz(kok.fiyat, v.fiyat, false, kok.dikey),
    resimBoyu: sayi(kok.resimBoyu, v.resimBoyu, 10, 100),
  }
}

/** Kategorinin düzeni; boş ya da bozuksa sistem varsayılanı. */
export function tusYerlesimiCoz(kategoriJson: string | null | undefined): TusYerlesimi {
  return tusYerlesimiAyristir(kategoriJson) ?? VARSAYILAN_TUS_YERLESIMI
}

/** Düzeni web'in okuduğu biçimde yazar (anahtar sırası sabit). */
export function tusYerlesimiYaz(y: TusYerlesimi): string {
  const oge = (o: OgeYerlesimi) => ({ goster: o.goster, konum: o.konum, bosluk: o.bosluk, sira: o.sira })
  return JSON.stringify({ resim: oge(y.resim), ad: oge(y.ad), detay: oge(y.detay), fiyat: oge(y.fiyat), resimBoyu: y.resimBoyu })
}

/** Sistem varsayılanının aynısı mı — öyleyse sunucuya BOŞ yazılır. */
export function tusYerlesimiVarsayilanMi(y: TusYerlesimi): boolean {
  return tusYerlesimiYaz(y) === tusYerlesimiYaz(VARSAYILAN_TUS_YERLESIMI)
}

/** Verilen noktaya çivilenmiş GÖRÜNÜR öğeler, çizim sırasıyla. */
export function noktadakiler(y: TusYerlesimi, konum: TusKonumu): TusOgesi[] {
  return TUS_OGELERI.filter((o) => y[o].goster && y[o].konum === konum).sort((a, b) => y[a].sira - y[b].sira || TUS_OGELERI.indexOf(a) - TUS_OGELERI.indexOf(b))
}

function bant(k: TusKonumu): 'ust' | 'alt' | 'orta' {
  return k === 'ust' || k === 'sol-ust' || k === 'sag-ust' ? 'ust' : k === 'alt' || k === 'sol-alt' || k === 'sag-alt' ? 'alt' : 'orta'
}

/**
 * Çizilen öğelerin hepsi TEK bir dikey banda düşüyorsa (üst ya da alt) o blok tuşun ORTASINA alınır:
 * çivi olmayan öğe için de yer ayırır, resimsiz tuşta yazı dibe yapışırdı. Yalnız dikey eksene
 * dokunur. Kaplayan resimde işlemez.
 */
export function dikeyOrtalanir(y: TusYerlesimi, resimVar: boolean, detayVar: boolean, fiyatVar: boolean): boolean {
  const resimCizildi = y.resim.goster && resimVar
  if (resimCizildi && (y.resim.konum === 'kapla' || y.resim.konum === 'zemin')) return false
  const bantlar = new Set<string>()
  if (resimCizildi) bantlar.add(bant(y.resim.konum))
  if (y.ad.goster) bantlar.add(bant(y.ad.konum))
  if (y.detay.goster && detayVar) bantlar.add(bant(y.detay.konum))
  if (y.fiyat.goster && fiyatVar) bantlar.add(bant(y.fiyat.konum))
  return bantlar.size === 1 && !bantlar.has('orta')
}

// ── Düzen penceresinin düz nesnesi (resim seçenekleri YOK, Y10) ──

/** Pencerenin düzenlediği düz nesne: ad · ikinci satır · fiyat. Resim bölümü HizliPOS'ta yoktur. */
export interface TusDuzeniNesnesi {
  adGoster: boolean
  adKonum: TusKonumu
  adBosluk: number
  adSira: number
  detayGoster: boolean
  detayKonum: TusKonumu
  detayBosluk: number
  detaySira: number
  fiyatGoster: boolean
  fiyatKonum: TusKonumu
  fiyatBosluk: number
  fiyatSira: number
}

export function tusDuzeniKur(y: TusYerlesimi): TusDuzeniNesnesi {
  return {
    adGoster: y.ad.goster,
    adKonum: y.ad.konum,
    adBosluk: y.ad.bosluk,
    adSira: y.ad.sira,
    detayGoster: y.detay.goster,
    detayKonum: y.detay.konum,
    detayBosluk: y.detay.bosluk,
    detaySira: y.detay.sira,
    fiyatGoster: y.fiyat.goster,
    fiyatKonum: y.fiyat.konum,
    fiyatBosluk: y.fiyat.bosluk,
    fiyatSira: y.fiyat.sira,
  }
}

/**
 * Nesneyi düzene kapatır. Denetim YOK: her alan ayrıştırıcının kıstırmasından geçer (tek yerde
 * kıstırmak, iki yerde iki farklı sınırdan iyidir). Resim öğesi ve resim boyu `mevcut` düzenden
 * AYNEN taşınır: bu pencere onlara dokunmaz, başka programın kurduğu resim düzeni korunur.
 */
export function tusDuzeniYerlesimi(n: TusDuzeniNesnesi, mevcut: TusYerlesimi): TusYerlesimi {
  const tam = (v: number) => Math.round(v)
  const json = JSON.stringify({
    resim: mevcut.resim,
    ad: { goster: n.adGoster, konum: n.adKonum, bosluk: tam(n.adBosluk), sira: tam(n.adSira) },
    detay: { goster: n.detayGoster, konum: n.detayKonum, bosluk: tam(n.detayBosluk), sira: tam(n.detaySira) },
    fiyat: { goster: n.fiyatGoster, konum: n.fiyatKonum, bosluk: tam(n.fiyatBosluk), sira: tam(n.fiyatSira) },
    resimBoyu: mevcut.resimBoyu,
  })
  return tusYerlesimiAyristir(json) ?? VARSAYILAN_TUS_YERLESIMI
}
