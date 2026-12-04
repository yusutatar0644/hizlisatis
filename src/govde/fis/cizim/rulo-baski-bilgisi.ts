import type { RuloBelgeVerisi, RuloHesapDurumu } from './rulo-belge'

/**
 * BELGE BASKI BİLGİSİ — EvrakServisi/OdemeServisi.BaskiBilgisiGetir
 * yanıtının taşıyıcıdan bağımsız hâli ve rulo belge verisine uygulanması
 * (etiket kılavuzu "Belge baskı bilgisi (sunucu)" ve "Uyarlayıcı biçim
 * kuralları"; referans kasa Uygulama/Fis/RuloBaskiBilgisi.cs). Sunucu
 * tutarları dövizin küçük birim hanesinde ondalık metin verir ("-1234.50");
 * burada YALNIZ biçimlenir (G5): TR yazımı ("-1.234,50"), bakiyede yön eki
 * ("(B)" borç, "(A)" alacak), ödeme tipi kodunun etiketi. Yok alan boş
 * metindir; sıfıra çevrilmez (G32). Dört istemci aynı kuralı uygular.
 */

/** Ödeme dökümünün sunucu kalemi: yöntem kodu, ondalık tutar, para kodu. */
export interface SunucuBaskiOdemesi {
  yontem: string
  tutar: string
  paraKodu: number
}

/** Sunucunun baskı bilgisi (tel tipinden bağımsız; tutarlar sunucunun ondalık metni, yok = undefined). */
export interface SunucuBaskiBilgisi {
  satisciAdi: string
  /** Ödeme tipi kodu (cash, card, transfer, cash_on_delivery, check, other, open_account, mixed) ya da boş. */
  odemeTipi: string
  odemeler: SunucuBaskiOdemesi[]
  kalanTutar?: string
  toplamMiktar: string
  /** Bakiyelerin ve kalanın para kodu (carinin dövizi); yoksa 0. */
  bakiyeParaKodu: number
  oncekiBakiye?: string
  belgeEtkisi?: string
  belgeSonrasiBakiye?: string
  cariBakiye?: string
  paylasimBaglantisi: string
}

const ONDALIK = /^-?\d+(\.\d+)?$/

/** Ödeme tipi / yöntem kodunun etiketi; tanınmayan ya da boş kod boş. */
export function odemeTipiEtiketi(kod: string | null | undefined): string {
  switch (kod) {
    case 'cash':
      return 'Nakit'
    case 'card':
      return 'Kredi Kartı'
    case 'transfer':
      return 'Havale/EFT'
    case 'cash_on_delivery':
      return 'Kapıda Ödeme'
    case 'check':
      return 'Çek/Senet'
    case 'other':
      return 'Diğer'
    case 'open_account':
      return 'Açık Hesap'
    case 'mixed':
      return 'Karma'
    default:
      return ''
  }
}

/** Ondalık metin sıfır mı (biçim dışı değer sıfır sayılmaz). */
export function ondalikSifirMi(ondalik: string | null | undefined): boolean {
  const d = (ondalik ?? '').trim()
  return ONDALIK.test(d) && /^[0.]*$/.test(d.replace(/^-+/, ''))
}

/**
 * Sunucunun ondalık metninin TR yazımı: tam kısım üçlü gruplarla "." ayrılır,
 * ondalık ayırıcı ",", hane sayısı aynen korunur ("-1234.50" → "-1.234,50").
 * Eksi sıfır "0,00" olur. Biçim dışı ya da boş değer boştur.
 */
export function baskiParaMetni(ondalik: string | null | undefined): string {
  let d = (ondalik ?? '').trim()
  if (!ONDALIK.test(d)) return ''
  const eksi = d.startsWith('-')
  if (eksi) d = d.slice(1)
  const nokta = d.indexOf('.')
  const tam = nokta < 0 ? d : d.slice(0, nokta)
  const kesir = nokta < 0 ? '' : d.slice(nokta + 1)
  let sonuc = ''
  for (let i = 0; i < tam.length; i++) {
    if (i > 0 && (tam.length - i) % 3 === 0) sonuc += '.'
    sonuc += tam[i]
  }
  if (kesir.length > 0) sonuc += ',' + kesir
  return eksi && !ondalikSifirMi(d) ? '-' + sonuc : sonuc
}

/**
 * Bakiye metni: mutlak değerin TR yazımı ve yönü — pozitif "(B)" (cari
 * borçlu), negatif "(A)" (cari alacaklı), sıfır eksiz ("0,00"). Yok ya da
 * biçim dışı değer boştur.
 */
export function bakiyeMetni(ondalik: string | null | undefined): string {
  const d = (ondalik ?? '').trim()
  if (!ONDALIK.test(d)) return ''
  if (ondalikSifirMi(d)) return baskiParaMetni(d.replace(/^-+/, ''))
  return d.startsWith('-') ? baskiParaMetni(d.slice(1)) + ' (A)' : baskiParaMetni(d) + ' (B)'
}

/** Toplam miktarın TR yazımı ("3.75" → "3,75"; grup ayırıcısı yok); biçim dışı boş. */
export function miktarMetni(ondalik: string | null | undefined): string {
  const d = (ondalik ?? '').trim()
  return ONDALIK.test(d) ? d.replace('.', ',') : ''
}

/** Boş hesap durumu (cari bakiye gelmediyse ya da bakiye izni yoksa). */
export function bosHesapDurumu(): RuloHesapDurumu {
  return { paraBirimi: '', oncekiBakiye: '', belgeEtkisi: '', belgeSonrasiBakiye: '', cariBakiye: '' }
}

/**
 * Baskı bilgisini rulo verisine uygular: ödeme tipi, satışçı, toplam miktar,
 * kalan ("400,00 TL"; yok ya da sıfırsa boş), paylaşım bağlantısı, ödeme
 * dökümü ve hesap durumu (cari bakiye yoksa hesap durumu tümüyle boş kalır).
 * `paraAdi` para kodunun adıdır (1 → "TL"). Bilgi yoksa (eski sunucu, ağ)
 * veri aynen döner — baskı durmaz, ilgili satırlar `bosIseGizle` ile düşer.
 */
export function baskiBilgisiniUygula(veri: RuloBelgeVerisi, b: SunucuBaskiBilgisi | null | undefined, paraAdi: (kod: number) => string): RuloBelgeVerisi {
  if (!b) return veri
  const km = b.kalanTutar !== undefined && !ondalikSifirMi(b.kalanTutar) ? baskiParaMetni(b.kalanTutar) : ''
  const kalan = km ? `${km} ${paraAdi(b.bakiyeParaKodu)}`.trim() : ''
  const hesap: RuloHesapDurumu =
    b.cariBakiye === undefined
      ? bosHesapDurumu()
      : {
          paraBirimi: paraAdi(b.bakiyeParaKodu),
          oncekiBakiye: bakiyeMetni(b.oncekiBakiye),
          belgeEtkisi: bakiyeMetni(b.belgeEtkisi),
          belgeSonrasiBakiye: bakiyeMetni(b.belgeSonrasiBakiye),
          cariBakiye: bakiyeMetni(b.cariBakiye),
        }
  return {
    ...veri,
    belge: {
      ...veri.belge,
      odemeTipi: odemeTipiEtiketi(b.odemeTipi),
      satisci: b.satisciAdi ?? '',
      toplamMiktar: miktarMetni(b.toplamMiktar),
      kalanTutar: kalan,
      paylasimBaglantisi: (b.paylasimBaglantisi ?? '').trim(),
    },
    hesap,
    odemeDokumu: b.odemeler.map((o) => ({ ad: odemeTipiEtiketi(o.yontem), tutar: baskiParaMetni(o.tutar), doviz: paraAdi(o.paraKodu) })),
  }
}
