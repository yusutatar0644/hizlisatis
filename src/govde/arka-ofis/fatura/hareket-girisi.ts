// HAREKET GİRİŞ KUTULARI — Hızlı Satış `HareketGirisi` + `HareketGirisHesabi` (web `lib/hareket-giris.ts`).
// Okutulan ya da Ürün Ara'dan seçilen ürün satıra hemen inmez, burada bekler (`koy`): miktar 1, birim
// kartın (ya da okutulan koli barkodunun) birimi, fiyat çözücünün taban birim fiyatı — belgenin KDV
// düzeninde. Listeye Ekle (`ekle`) satırı kutulardaki miktar/birim/fiyatla ekler. F/T seçimi ekleme ve
// yeni üründen sonra KORUNUR. Satırın fiyatı TABAN birim fiyatıdır: tutar = miktar × çarpan × fiyat.
// Kullanıcı kutuya dokunmadıysa çözücünün fiyatı aynen kalır; bölme yalnız elle yazılan değerde, 4
// haneye sıfırdan uzağa yapılır (G5). Bölme tutarı kuruşa geri vermiyorsa sapma bildirilir (G7).
import { Para } from '@/govde/ortak/para'
import { paraCoz } from '@/govde/ortak/sayi'
import { birimBul, satirBirimSecenekleri, sayiKutuMetni, type BirimSecenegi, type EvrakSatiri } from './belge-tipleri'

/** F = seçili birimin fiyatı · T = miktar × birim fiyatı (iskonto öncesi) tutarı. */
export type GirisKipi = 'fiyat' | 'tutar'

/** Satır fiyatının hanesi — satır ızgarasının Fiyat kolonuyla aynı. */
export const SATIR_FIYAT_HANESI = 4

const BIR = Para.oku('1')

function carpanP(carpim: number): Para {
  return carpim === 0 ? BIR : Para.oku(String(carpim))
}

/** Seçili birimin fiyatı: taban fiyat × çarpan (yuvarlamasız). */
export function birimFiyati(taban: Para, carpim: number): Para {
  return taban.carp(carpanP(carpim))
}

/** Kutuda gösterilecek değer: F kipinde birim fiyatı, T kipinde miktar × birim fiyatı (kuruşa yuvarlı). */
export function kutuDegeri(kip: GirisKipi, taban: Para, miktar: Para, carpim: number): Para {
  const bf = birimFiyati(taban, carpim)
  return kip === 'tutar' ? bf.carp(miktar).yuvarla(2) : bf
}

export interface GirisFiyatSonucu {
  /** Satıra yazılacak TABAN birim fiyatı. */
  fiyat: Para
  /** Satırın oluşacak tutarı (kuruşa yuvarlı). */
  tutar: Para
  /** Kullanıcının istediği tutar (kuruşa yuvarlı). */
  hedefTutar: Para
  sapma: boolean
}

/** Kutudaki değerden satırın taban fiyatını çözer; `elle` false ise çözücünün fiyatı aynen kalır. */
export function girisFiyatiCoz(kip: GirisKipi, deger: Para, miktar: Para, carpim: number, taban: Para, elle: boolean): GirisFiyatSonucu {
  const c = carpanP(carpim)
  const tabanMiktar = miktar.carp(c)
  let fiyat: Para
  if (!elle) fiyat = taban
  else if (kip === 'tutar') fiyat = tabanMiktar.sifirMi() ? Para.SIFIR : deger.bolYuvarla(tabanMiktar, SATIR_FIYAT_HANESI)
  else fiyat = c.esit(BIR) ? deger : deger.bolYuvarla(c, SATIR_FIYAT_HANESI)
  const tutar = tabanMiktar.carp(fiyat).yuvarla(2)
  const hedef = !elle ? tutar : kip === 'tutar' ? deger.yuvarla(2) : deger.carp(miktar).yuvarla(2)
  return { fiyat, tutar, hedefTutar: hedef, sapma: !tutar.esit(hedef) }
}

/** F↔T geçişinde elle değer yeni kipin anlamına çevrilir: F→T değer × miktar, T→F değer ÷ miktar (4 hane). */
export function kipCevir(yeni: GirisKipi, deger: Para, miktar: Para): Para {
  if (yeni === 'tutar') return deger.carp(miktar).yuvarla(2)
  return miktar.sifirMi() ? Para.SIFIR : deger.bolYuvarla(miktar, SATIR_FIYAT_HANESI)
}

/** Kullanıcı metni → sayı ("83,33", "83.33", "1.234,56"); boş/bozuk metin 0. */
export function girisSayisi(metin: string | null | undefined): Para {
  return paraCoz(metin ?? '')
}

export interface HareketGirisSonucu {
  satir: EvrakSatiri | null
  hata?: string
  uyari?: string
}

/** Listeye Ekle'nin hedefi: satırı modele ekler. */
export interface SatirHedefi {
  satirEkle(satir: EvrakSatiri): void
}

function tlMetni(p: Para): string {
  const [tam, kesir = ''] = p.mutlak().yuvarla(2).metin().split('.')
  return `${p.negatifMi() ? '-' : ''}${tam.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${kesir.padEnd(2, '0')}`
}

/** Kutuların durumu (Avalonia'sız; kabuk yalnız çizer). */
export class HareketGirisi {
  bekleyen: EvrakSatiri | null = null
  kip: GirisKipi = 'fiyat'
  miktarMetni = ''
  birim = ''
  carpim = 1
  /** Elle yazılan fiyat/tutar metni; null = çözücüden türeyen değer gösterilir. */
  elleMetin: string | null = null
  private dinleyiciler = new Set<() => void>()

  /** Durum kutuların dışında değişti (yeni ürün, birim, kip, ekleme). */
  abone(f: () => void): () => void {
    this.dinleyiciler.add(f)
    return () => this.dinleyiciler.delete(f)
  }

  private degisti(): void {
    for (const f of this.dinleyiciler) f()
  }

  /** Ürünü kutulara koyar: miktar 1, satırın birimi/çarpanı, elle değer silinir; F/T korunur. */
  koy(satir: EvrakSatiri): void {
    this.bekleyen = satir
    this.miktarMetni = '1'
    this.birim = satir.birim
    this.carpim = satir.carpim === 0 ? 1 : satir.carpim
    this.elleMetin = null
    this.degisti()
  }

  /** Kutular boşalır; F/T korunur. */
  bosalt(): void {
    this.bekleyen = null
    this.miktarMetni = ''
    this.birim = ''
    this.carpim = 1
    this.elleMetin = null
    this.degisti()
  }

  /** Miktar kutusu yazıldı (T kipinde türeyen tutar miktarla değişir). */
  miktarYaz(metin: string): void {
    this.miktarMetni = metin
    this.degisti()
  }

  /** Fiyat kutusu yazıldı: türeyen metnin aynısı dokunulmamış sayılır. */
  degerYaz(metin: string): void {
    if (this.elleMetin === null && metin === this.degerMetni) return
    this.elleMetin = metin
    this.degisti()
  }

  get miktar(): Para {
    return girisSayisi(this.miktarMetni)
  }

  get tabanFiyat(): Para {
    return this.bekleyen?.fiyat ?? Para.SIFIR
  }

  /** Fiyat kutusunun metni: elle yazılan, yoksa seçili birimden türeyen değer. */
  get degerMetni(): string {
    if (this.elleMetin !== null) return this.elleMetin
    if (!this.bekleyen) return ''
    return sayiKutuMetni(kutuDegeri(this.kip, this.tabanFiyat, this.miktar, this.carpim))
  }

  get birimSecenekleri(): BirimSecenegi[] {
    return this.bekleyen ? satirBirimSecenekleri(this.bekleyen) : []
  }

  /** Birim seçildi: F kipinde fiyat yeni birime göre yeniden türer, T kipinde yazılan tutar korunur. */
  birimSec(birim: string): void {
    if (!this.bekleyen) return
    const sec = birimBul(this.birimSecenekleri, birim)
    this.birim = sec?.birim ?? birim
    this.carpim = sec && sec.carpan > 0 ? sec.carpan : 1
    if (this.kip === 'fiyat') this.elleMetin = null
    this.degisti()
  }

  /** F↔T: elle değer yeni kipin anlamına çevrilir; dokunulmamış değer yeni kipte yeniden türer. */
  kipDegistir(): void {
    const yeni: GirisKipi = this.kip === 'fiyat' ? 'tutar' : 'fiyat'
    if (this.elleMetin !== null) this.elleMetin = sayiKutuMetni(kipCevir(yeni, girisSayisi(this.elleMetin), this.miktar))
    this.kip = yeni
    this.degisti()
  }

  /**
   * Listeye Ekle: miktar sıfırdan büyük olmalı; fiyat kutudaki değerden çözülür, satır hedefe eklenir ve
   * kutular boşalır. Bölme kuruşa geri vermezse uyarı döner (satır yine eklenir — tutar değiştirilmeden, G7).
   */
  ekle(hedef: SatirHedefi): HareketGirisSonucu {
    const satir = this.bekleyen
    if (!satir) return { satir: null }
    const miktar = this.miktar
    if (!miktar.pozitifMi()) return { satir: null, hata: 'Miktar sıfırdan büyük olmalı.' }
    const s = girisFiyatiCoz(this.kip, girisSayisi(this.degerMetni), miktar, this.carpim, this.tabanFiyat, this.elleMetin !== null)
    if (s.fiyat.negatifMi()) return { satir: null, hata: 'Fiyat negatif olamaz.' }
    const uyari = s.sapma
      ? `Fiyat ${SATIR_FIYAT_HANESI} haneye yuvarlandı: satır tutarı ${tlMetni(s.hedefTutar)} yerine ${tlMetni(s.tutar)} oldu.`
      : undefined
    if (this.elleMetin !== null) satir.otoFiyat = null
    satir.miktar = miktar.sayi()
    satir.birim = this.birim
    satir.carpim = this.carpim
    satir.fiyat = s.fiyat
    this.bosalt()
    hedef.satirEkle(satir)
    return { satir, uyari }
  }
}
