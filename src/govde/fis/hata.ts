/**
 * Doğrudan yazdırma hata sınıfları — kullanıcıya Türkçe açık mesaj. Yazdırma
 * hatası satış/kaydı ETKİLEMEZ: çağıran hatayı gösterir, belge kayıtlı kalır.
 * Mesaj metni sınıftan türer; çağıran metni koklamaz (G35 aynası).
 */
export type YaziciHataKodu =
  | 'destekYok'
  | 'secilmedi'
  | 'baglantiYok'
  | 'kopma'
  | 'surucuTutuyor'
  | 'servisYok'
  | 'cizim'
  | 'genislik'
  | 'uzunluk'
  | 'kagitYok'
  | 'kapakAcik'
  | 'duraklatildi'
  | 'sikisma'
  | 'bilinmeyen'

export const YAZICI_HATA_MESAJLARI: Record<YaziciHataKodu, string> = {
  destekYok: 'Bu tarayıcı yazıcıya doğrudan bağlanamıyor (Bluetooth/USB desteği yok). Sistem yazıcısını kullanın.',
  secilmedi: 'Yazıcı seçilmedi.',
  baglantiYok: 'Yazıcıya bağlanılamadı. Yazıcının açık, yakında ve başka bir cihaza bağlı olmadığını kontrol edin.',
  // Bayt gitmeye başladıktan sonraki her hata: yazıcı bir kısmını basmış
  // olabilir; otomatik tekrar ya da sistem yazdırması çift çıktı üretir.
  kopma: 'Baskı yarım kalmış olabilir; yazıcıyı kontrol edip gerekirse yeniden basın.',
  surucuTutuyor: 'Yazıcıyı bilgisayardaki sürücü tutuyor; tarayıcı USB ile bağlanamıyor. Sistem yazıcısını kullanın.',
  servisYok: 'Seçilen cihazda tanınan bir yazıcı servisi bulunamadı. Doğru cihazı seçtiğinizi kontrol edin.',
  cizim: 'Baskı görüntüsü hazırlanamadı.',
  // Mesajın ölçülü hâli genislikEngelMesaji'ndadır; bu genel karşılığıdır.
  genislik: 'Şablon yazıcının basım genişliğine sığmıyor. Şablonu ya da yazıcı ayarını düzeltin.',
  // Rulo belgenin azami uzunluğu ya da desteklenmeyen dpi; ölçülü hâli cizim/fis.ts ruloBelgeEngeli'ndedir.
  uzunluk: 'Belge rulo için çok uzun. A4 şablonla basın.',
  // Durum sorgusu (etiket kılavuzu "Durum sorgusu sözleşmesi"): iş gönderilmez.
  kagitYok: 'Yazıcıda kâğıt yok.',
  kapakAcik: 'Yazıcının kapağı açık.',
  duraklatildi: 'Yazıcı duraklatılmış.',
  sikisma: 'Yazıcıda kâğıt sıkışmış.',
  bilinmeyen: 'Yazdırma başarısız oldu.',
}

export class YaziciHatasi extends Error {
  readonly kod: YaziciHataKodu
  /** `mesaj` sınıfın ölçülü ayrıntısıdır (genişlik engeli iki değeri söyler). */
  constructor(kod: YaziciHataKodu, neden?: unknown, mesaj?: string) {
    super(mesaj ?? YAZICI_HATA_MESAJLARI[kod])
    this.name = 'YaziciHatasi'
    this.kod = kod
    if (neden !== undefined) (this as { cause?: unknown }).cause = neden
  }
}

/**
 * Tarayıcı istisnasını sınıfa çevirir. Web Bluetooth/WebUSB DOMException
 * adları: NotFoundError (seçici kapatıldı / cihaz yok), SecurityError
 * (izin/güvenli bağlam), NetworkError (bağlantı), NotAllowedError (izin),
 * InvalidStateError. `varsayilan` bağlama göre seçilir.
 */
export function yaziciHatasinaCevir(e: unknown, varsayilan: YaziciHataKodu = 'bilinmeyen'): YaziciHatasi {
  if (e instanceof YaziciHatasi) return e
  const ad = e && typeof e === 'object' && 'name' in e ? String((e as { name: unknown }).name) : ''
  switch (ad) {
    case 'NotFoundError':
    case 'AbortError':
      return new YaziciHatasi(varsayilan === 'kopma' ? 'kopma' : 'secilmedi', e)
    case 'SecurityError':
    case 'NotAllowedError':
      return new YaziciHatasi('destekYok', e)
    case 'NetworkError':
      return new YaziciHatasi(varsayilan === 'kopma' ? 'kopma' : 'baglantiYok', e)
    default:
      return new YaziciHatasi(varsayilan, e)
  }
}

/** Kullanıcıya gösterilecek mesaj (sınıflanmamış hata genel mesajdır, ayrıntı sızmaz). */
export function yaziciHataMesaji(e: unknown): string {
  return e instanceof YaziciHatasi ? e.message : YAZICI_HATA_MESAJLARI.bilinmeyen
}

const mmBicimi = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 })

/** mm değerinin kullanıcıya gösterilen biçimi ("72", "52,5"). */
export function mmGoster(mm: number): string {
  return mmBicimi.format(mm)
}

/**
 * Genişlik engeli: şablon (fişte rulonun basılabilir eni) yazıcının
 * basabileceğinden geniş. Ölçekleme ve kırpma yapılmaz; mesaj iki değeri de söyler.
 */
export function genislikEngelMesaji(sablonMm: number, yaziciMm: number): string {
  return `Şablon ${mmGoster(sablonMm)} mm, yazıcı en çok ${mmGoster(yaziciMm)} mm basar. Şablonu ya da yazıcı ayarını düzeltin.`
}

/** Yazıcıya henüz bayt gitmeden düşülen bağlantı hataları (seçilmedi, bulunamadı, bağlanılamadı). */
const BAGLANTI_HATALARI: ReadonlySet<YaziciHataKodu> = new Set(['destekYok', 'secilmedi', 'baglantiYok', 'surucuTutuyor', 'servisYok'])
/** Gönderimden önce görüntü hazırlığında düşülen hatalar. */
const HAZIRLIK_HATALARI: ReadonlySet<YaziciHataKodu> = new Set(['cizim', 'genislik', 'uzunluk'])

/**
 * Hatadan sonra kullanıcıya sunulan seçenekler (etiket kılavuzu "İstemcide
 * doğrudan yazdırma"). Yazıcıya bayt gitmediyse sistem yazdırması güvenlidir
 * ama KENDİLİĞİNDEN açılmaz; kullanıcı seçer:
 *
 *   bağlantı hatası        → "Yeniden dene" + "Sistem yazıcısıyla yazdır"
 *   çizim / genişlik / uzunluk engeli → yalnız "Sistem yazıcısıyla yazdır"
 *   durum engeli (kâğıt yok, kapak açık, duraklatılmış, sıkışma) → yalnız mesaj
 *   kopma (gönderim başladıktan sonra) ve sınıflanmamış hata → yalnız mesaj:
 *     tekrar ya da sistem yazdırması çift çıktı üretebilir
 */
export function hataEylemleri(kod: YaziciHataKodu): { yenidenDene: boolean; sistemSecenegi: boolean } {
  if (BAGLANTI_HATALARI.has(kod)) return { yenidenDene: true, sistemSecenegi: true }
  if (HAZIRLIK_HATALARI.has(kod)) return { yenidenDene: false, sistemSecenegi: true }
  return { yenidenDene: false, sistemSecenegi: false }
}
