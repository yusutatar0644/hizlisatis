// Ürün adı yazım biçimi — firma geneli `urunFormVarsayilan.adBicimi` ayarının kuralı (Hızlı Satış
// `AdBicimi`, Web Ticari `lib/urun-ad-bicimi.ts` ile aynı kural ve örnekler):
// 1. Satır sonu ve sekme her kipte tek boşluğa çevrilir; başka boşluk düzenlemesi yapılmaz.
// 2. `aynen`: başka dokunulmaz. 3. `buyuk`: tr-TR büyük harf.
// 4. `kelime`: her kelimenin ilk harfi büyük, kalanı küçük; rakamlı kelimeye dokunulmaz, birim
//    kısaltmaları küçük kalır; kelimeyi yalnız boşluk ayırır, baştaki noktalama atlanır.

export const AD_BICIMI_AYNEN = 'aynen'
export const AD_BICIMI_KELIME = 'kelime'
export const AD_BICIMI_BUYUK = 'buyuk'
export type AdBicimiKipi = typeof AD_BICIMI_AYNEN | typeof AD_BICIMI_KELIME | typeof AD_BICIMI_BUYUK

const BIRIMLER = new Set(['ml', 'cl', 'l', 'lt', 'gr', 'g', 'kg', 'mg', 'cm', 'mm', 'm', 'mt', 'adet', 'x'])

/** Demetteki değeri kipe indirir; yok ya da tanınmayan değer `kelime`dir. */
export function adBicimiKipi(deger: string | null | undefined): AdBicimiKipi {
  return deger === AD_BICIMI_AYNEN || deger === AD_BICIMI_KELIME || deger === AD_BICIMI_BUYUK ? deger : AD_BICIMI_KELIME
}

/** Satır sonu ve sekmeyi tek boşluğa çevirir. */
export function satirSonuTemizle(metin: string | null | undefined): string {
  if (!metin) return ''
  return metin.replace(/\r\n/g, ' ').replace(/[\r\n\t]/g, ' ')
}

function harfMi(c: string): boolean {
  return /\p{L}/u.test(c)
}

function kelimeBicimle(kelime: string): string {
  if (/\p{Nd}/u.test(kelime)) return kelime
  const kucuk = kelime.toLocaleLowerCase('tr-TR')
  if (BIRIMLER.has(kucuk)) return kucuk
  const harfler = Array.from(kucuk)
  const ilk = harfler.findIndex(harfMi)
  if (ilk < 0) return kucuk
  harfler[ilk] = harfler[ilk].toLocaleUpperCase('tr-TR')
  return harfler.join('')
}

/** Adı kipe göre biçimler. */
export function adBicimiUygula(metin: string | null | undefined, kip: string | null | undefined): string {
  const s = satirSonuTemizle(metin)
  switch (adBicimiKipi(kip)) {
    case AD_BICIMI_AYNEN:
      return s
    case AD_BICIMI_BUYUK:
      return s.toLocaleUpperCase('tr-TR')
    default:
      return s
        .split(' ')
        .map(k => (k.length ? kelimeBicimle(k) : k))
        .join(' ')
  }
}
