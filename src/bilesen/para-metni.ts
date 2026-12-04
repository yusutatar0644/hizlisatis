// Para ve sayı kutusunun metin kuralları — Hızlı Satış'ın BilesenSeti MoneyParsing.cs ve
// TbMoneyBox.Format karşılığı. Para `number` ile hesaplanmaz (Y6, G5): değer biçimsiz ondalık
// METİN olarak taşınır ("1234.5", "-12.50"); yuvarlama da metin üzerinde, sıfırdan uzağa yapılır.
//
// Ayırıcı kuralı kültürden değil yazılıştan okunur:
//  - Tek tür ayırıcı, bir kez: ONDALIK işaretidir. "12.50" = "12,5" = 12.5.
//  - İki tür: SONUNCU ondalık, öteki binlik işaretidir. "1.234,56" ve "1,234.56" = 1234.56.
//  - Aynı ayırıcı birden çok kez: BİNLİK işaretidir. "1.234.567" = 1234567.
//  - Binlik işaretinden sonraki her grup tam üç hanedir; "1.23.4" para değildir (tahmin edilmez).
//  - "₺", "TL", "TRY", "%" ve her tür boşluk atılır; sondaki eksi muhasebe yazımıdır ("12,50-").

const EKLER = ['₺', 'TRY', 'TL', '%']

function temizle(metin: string): string {
  let s = metin
  for (const ek of EKLER) s = s.split(new RegExp(ek.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')).join('')
  return s.replace(/[\s   ]/g, '').trim()
}

function binlikGruplariDuzgun(tamKisim: string, isaret: string): boolean {
  const gruplar = tamKisim.replace(/^[+-]+/, '').split(isaret)
  if (gruplar.length < 2 || gruplar[0]!.length === 0 || gruplar[0]!.length > 3) return false
  return gruplar.slice(1).every(g => /^\d{3}$/.test(g))
}

function say(c: string, h: string): number {
  let n = 0
  for (const x of c) if (x === h) n++
  return n
}

/** "+0012.50" → "12.50"; "-.5" → "-0.5"; sıfır değer işaretsizdir (negatif sıfır yok). */
function kanonik(duz: string): string | null {
  const m = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(duz)
  if (!m) return null
  const [, isaret, tam = '', kesir = ''] = m
  if (tam.length === 0 && kesir.length === 0) return null
  const t = tam.replace(/^0+(?=\d)/, '') || '0'
  const govde = kesir.length > 0 ? `${t}.${kesir}` : t
  const sifir = /^[0.]*$/.test(govde)
  return isaret === '-' && !sifir ? `-${govde}` : govde
}

/**
 * Kullanıcının yazdığı tutarı biçimsiz ondalık metne çevirir; boş ya da okunamayan metinde null.
 * Boş ile sıfırı ayırmak çağıranın işidir (G32).
 */
export function paraCoz(metin: string | null | undefined): string | null {
  if (metin == null || metin.trim().length === 0) return null
  let ham = temizle(metin)
  if (ham.length === 0) return null
  if (ham.length > 1 && ham.endsWith('-') && ham[0] !== '-' && ham[0] !== '+') ham = '-' + ham.slice(0, -1)
  const noktalar = say(ham, '.')
  const virguller = say(ham, ',')
  let duz: string
  if (noktalar === 0 && virguller === 0) {
    duz = ham
  } else if (noktalar > 0 && virguller > 0) {
    const ondalik = ham.lastIndexOf('.') > ham.lastIndexOf(',') ? '.' : ','
    const binlik = ondalik === '.' ? ',' : '.'
    if (say(ham, ondalik) !== 1 || ham.indexOf(ondalik) < ham.lastIndexOf(binlik)) return null
    if (!binlikGruplariDuzgun(ham.slice(0, ham.indexOf(ondalik)), binlik)) return null
    duz = ham.split(binlik).join('').replace(ondalik, '.')
  } else {
    const isaret = noktalar > 0 ? '.' : ','
    const adet = noktalar > 0 ? noktalar : virguller
    if (adet === 1) {
      duz = ham.replace(isaret, '.')
    } else {
      if (!binlikGruplariDuzgun(ham, isaret)) return null
      duz = ham.split(isaret).join('')
    }
  }
  return kanonik(duz)
}

/**
 * Biçimsiz ondalık metni `hane` basamağa yuvarlar (yarım birimde sıfırdan uzağa, G5).
 * Sonuç her zaman tam `hane` kesir basamağı taşır ("12.5", 2 → "12.50").
 */
export function ondalikYuvarla(deger: string, hane: number): string {
  const k = kanonik(deger)
  if (k == null) throw new Error(`ondalık metin beklendi: '${deger}'`)
  const eksi = k.startsWith('-')
  const [tam, kesir = ''] = (eksi ? k.slice(1) : k).split('.') as [string, string?]
  const doldurulmus = (kesir + '0'.repeat(hane + 1)).slice(0, hane + 1)
  let basamaklar = (tam + doldurulmus.slice(0, hane)).split('').map(Number)
  if (Number(doldurulmus[hane]) >= 5) {
    let i = basamaklar.length - 1
    while (i >= 0) {
      if (basamaklar[i]! < 9) {
        basamaklar[i]!++
        break
      }
      basamaklar[i] = 0
      i--
    }
    if (i < 0) basamaklar = [1, ...basamaklar]
  }
  const metin = basamaklar.join('')
  const yeniTam = (hane > 0 ? metin.slice(0, metin.length - hane) : metin).replace(/^0+(?=\d)/, '') || '0'
  const yeniKesir = hane > 0 ? metin.slice(metin.length - hane) : ''
  const govde = hane > 0 ? `${yeniTam}.${yeniKesir}` : yeniTam
  return eksi && !/^[0.]*$/.test(govde) ? `-${govde}` : govde
}

export interface BicimSecenekleri {
  /** Kesir basamağı (TbMoneyBox.Decimals); varsayılan 2. */
  hane?: number
  /**
   * Miktar kutusu (TbMoneyBox.TrimTrailingZeros): gereksiz sıfırlar atılır ("10", "1,5") ve binlik
   * ayırıcı YAZILMAZ — tek ayırıcılı "1.000" geri okununca 1 olurdu.
   */
  sifirlariAt?: boolean
}

/**
 * Biçimsiz ondalık metni ekranda tr-TR biçiminde yazar: "1234.5" → "1.234,50". Yuvarlama
 * `ondalikYuvarla` ile yapılır; boş/geçersiz değerde boş metin döner.
 */
export function paraBicimle(deger: string | null | undefined, secenek: BicimSecenekleri = {}): string {
  if (deger == null || deger === '') return ''
  if (kanonik(deger) == null) return ''
  const hane = secenek.hane ?? 2
  const y = ondalikYuvarla(deger, hane)
  const eksi = y.startsWith('-')
  let [tam, kesir = ''] = (eksi ? y.slice(1) : y).split('.') as [string, string?]
  if (secenek.sifirlariAt) {
    kesir = kesir.replace(/0+$/, '')
  } else {
    tam = tam.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  }
  const govde = kesir.length > 0 ? `${tam},${kesir}` : tam
  return eksi ? `-${govde}` : govde
}

/** TbMoneyBox.NumbersOnly: yalnız rakam, virgül ve nokta kalır (yapıştırma ve yazım süzgeci). */
export function yalnizSayi(metin: string | null | undefined): string {
  return (metin ?? '').replace(/[^0-9.,]/g, '')
}

export interface ParaKutusuSonucu {
  /** Biçimsiz ondalık değer; boş ya da okunamayan metinde null. */
  deger: string | null
  /** Okunamayan metin: kutu kırmızı kenarlanır, metin düzeltilsin diye olduğu gibi kalır. */
  hata: boolean
  /** Kutuda kalacak metin. */
  metin: string
}

/**
 * Para kutusunun çözümü (TbMoneyBox.Resolve): boş → değer yok; okunan tutar `hane` basamağa
 * yuvarlanıp yeniden biçimlenir; okunamayan metin ne sıfıra ne eski değere düşer — değer yoktur,
 * metin kalır ve hata işaretlenir.
 */
export function paraKutusuCoz(metin: string, secenek: BicimSecenekleri = {}): ParaKutusuSonucu {
  const ham = metin.trim()
  if (ham.length === 0) return { deger: null, hata: false, metin: '' }
  const d = paraCoz(ham)
  if (d == null) return { deger: null, hata: true, metin }
  const yuvarlanmis = ondalikYuvarla(d, secenek.hane ?? 2)
  return { deger: yuvarlanmis, hata: false, metin: paraBicimle(yuvarlanmis, secenek) }
}
