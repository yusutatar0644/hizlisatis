/**
 * E-posta doğrulama ve iki adımlı girişin gövdesi (G70, G35). Ekran dalı
 * sabit neden kodundan kurulur; sunucu mesajının metni koklanmaz. Kod, adres
 * ve bilet hiçbir mesaja yazılmaz (G68).
 */

/** E-posta ve giriş kodu ailesinin neden kodları (Core sabitleri). */
export const EPOSTA_NEDEN = {
  GirisiGerekli: 'EMAIL_ENTRY_REQUIRED',
  DogrulamasiGerekli: 'EMAIL_VERIFICATION_REQUIRED',
  KodYanlis: 'EMAIL_CODE_INVALID',
  KodGecersiz: 'EMAIL_CODE_EXPIRED',
  Gonderilemedi: 'EMAIL_DELIVERY_FAILED',
  DogrulamaKapali: 'EMAIL_VERIFICATION_DISABLED',
  GirisBiletiGecersiz: 'LOGIN_CHALLENGE_INVALID',
  GirisKoduKullanilamaz: 'LOGIN_CODE_UNAVAILABLE',
  HizSiniri: 'RATE_LIMITED',
} as const

/** Oturum kapısı nedeni mi — e-posta penceresi yeniden açılır. */
export function epostaKapisiMi(neden: string | null | undefined): boolean {
  return neden === EPOSTA_NEDEN.GirisiGerekli || neden === EPOSTA_NEDEN.DogrulamasiGerekli
}

/** Neden kodunun kullanıcı cümlesi; bu ailenin kodu değilse null (sunucu mesajı kalır). */
export function epostaNedenMesaji(neden: string | null | undefined): string | null {
  switch (neden) {
    case EPOSTA_NEDEN.GirisiGerekli:
      return 'Devam etmek için e-posta adresinizi girip doğrulayın.'
    case EPOSTA_NEDEN.DogrulamasiGerekli:
      return 'Devam etmek için e-posta adresinizi doğrulayın.'
    case EPOSTA_NEDEN.KodYanlis:
      return 'Kod yanlış. Kontrol edip yeniden girin.'
    case EPOSTA_NEDEN.KodGecersiz:
      return 'Kodun süresi doldu ya da deneme hakkı bitti. Yeni kod isteyin.'
    case EPOSTA_NEDEN.Gonderilemedi:
      return 'Kod e-postayla gönderilemedi. Biraz sonra yeniden deneyin.'
    case EPOSTA_NEDEN.DogrulamaKapali:
      return 'Bu firmada e-posta doğrulaması kapalı.'
    case EPOSTA_NEDEN.GirisBiletiGecersiz:
      return 'Giriş doğrulamasının süresi doldu. Kullanıcı adı ve şifrenizle yeniden giriş yapın.'
    case EPOSTA_NEDEN.GirisKoduKullanilamaz:
      return 'Hesabınızda e-posta adresi olmadığı için giriş kodu gönderilemiyor. Sistem yöneticinize başvurun.'
    default:
      return null
  }
}

/**
 * Girişte ve oturumda gösterilecek e-posta adımı (tel karşılığı UserEmailStep):
 * `giris` kartta adres yok (ertelenmez), `dogrulama` doğrulama zorunlu,
 * `onerilen` doğrulanmamış sistem yöneticisine öneri ("Sonra" ile geçilir).
 */
export type EpostaAdimi = 'yok' | 'giris' | 'dogrulama' | 'onerilen'

/** UserEmailStep sayısı → adım; bilinmeyen değer adım değildir. */
export function epostaAdimiCoz(deger: number | null | undefined): EpostaAdimi {
  switch (deger) {
    case 1:
      return 'giris'
    case 2:
      return 'dogrulama'
    case 3:
      return 'onerilen'
    default:
      return 'yok'
  }
}

/** Sunucu kapısı kilitliyor mu (ertelenemez adım). */
export function epostaBorclu(adim: EpostaAdimi): boolean {
  return adim === 'giris' || adim === 'dogrulama'
}

/** Doğrulama kodunun uzunluğu. */
export const KOD_UZUNLUGU = 6

/** Kod kutusunun yerel denetimi: boşluklar atılır; tam altı rakam değilse null. Karar sunucudadır. */
export function kodTemizle(girdi: string | null | undefined): string | null {
  const k = (girdi ?? '').replace(/\s+/g, '')
  return k.length === KOD_UZUNLUGU && /^[0-9]+$/.test(k) ? k : null
}

/** Saniyeyi yukarı yuvarlanmış dakikaya çevirir (en az 1). */
export function dakikaYuvarla(saniye: number): number {
  return Math.max(1, Math.floor((Math.max(0, saniye) + 59) / 60))
}

/**
 * Yeniden gönderim geri sayımı. Kalan süre saatten hesaplanır; zamanlayıcı
 * yalnız ekranı tazeler, tik kaçsa da süre doğru kalır.
 */
export class GeriSayim {
  private bitis = 0

  baslat(saniye: number, simdi: number): void {
    this.bitis = simdi + Math.max(0, saniye) * 1000
  }

  kalan(simdi: number): number {
    return this.bitis <= simdi ? 0 : Math.ceil((this.bitis - simdi) / 1000)
  }

  bitti(simdi: number): boolean {
    return this.kalan(simdi) === 0
  }
}

/** Gönderilen kodun ipucu ve süreleri. */
export interface KodGonderimi {
  maskeliEposta: string
  yenidenGonderSn: number
  sureSn: number
}

/**
 * "Girişte kod" adımı: parola doğrulandı, oturum açılmadı. Bilet oturum ya da
 * token değildir, saklanmaz; yalnız kod doğrulamasına ve yeniden gönderime yarar.
 */
export interface IkinciAdim {
  bilet: string
  maskeliEposta: string
  kodSuresiSn: number
  yenidenGonderSn: number
  cihazHatirlanabilir: boolean
}

/** Yeniden gönderimin yeni süreleri; bilet aynı kalır. */
export function ikinciAdimiYenile(adim: IkinciAdim, g: KodGonderimi): IkinciAdim {
  return {
    ...adim,
    maskeliEposta: g.maskeliEposta.length > 0 ? g.maskeliEposta : adim.maskeliEposta,
    kodSuresiSn: g.sureSn,
    yenidenGonderSn: g.yenidenGonderSn,
  }
}

/** Kutudaki adres karttakiyle aynıysa boş gider (karttaki adres); değişiklik kipinde her zaman kutudaki. */
export function gidenEposta(kutudaki: string, kartta: string, degisiklik: boolean): string {
  const a = kutudaki.trim()
  if (degisiklik) return a
  return a.toLocaleLowerCase('tr-TR') === kartta.trim().toLocaleLowerCase('tr-TR') && kartta.trim().length > 0 ? '' : a
}

/** Adresin kabaca biçimi (yerel denetim; karar sunucudadır). */
export function epostaBicimiGecerli(adres: string): boolean {
  const a = adres.trim()
  return a.length > 0 && a.includes('@')
}
