// Satış ekranının sabit sekmeleri: Kasa 1, Kasa 2 ve İade açılışta vardır;
// sekme eklenmez, kapanmaz. Satış biten sekme boşalır, yerinde kalır. Askı ve
// kurtarma kayıtları boş sekmeye yüklenir; sonlandırması süren sepet değişmez.
import { Olay, SatisSepeti, type SatisSepetiSecenekleri } from './satis-sepeti'
import type { Sepet } from './tipler'

export const SonlandirmaTuru = { Tahsilat: 'tahsilat', MusteriyeSatis: 'musteriyeSatis', Askiya: 'askiya' } as const
export type SonlandirmaTuru = (typeof SonlandirmaTuru)[keyof typeof SonlandirmaTuru]

export const SonlandirmaAsamasi = {
  MusteriSecimi: 'musteriSecimi',
  Askiya: 'askiya',
  Odeme: 'odeme',
  Tamamlama: 'tamamlama',
  Hata: 'hata',
} as const
export type SonlandirmaAsamasi = (typeof SonlandirmaAsamasi)[keyof typeof SonlandirmaAsamasi]

/** Yeni sonlandırmayı engelleyen süren işlem. */
export interface SonlandirmaEngeli {
  readonly neden: 'suruyor'
  readonly sepet: SatisSepeti
}

/** Bir sepetin sonlandırma işlemi; bitene dek sepeti korur. */
export class SonlandirmaIslemi {
  private readonly kume: SepetKumesi
  readonly tur: SonlandirmaTuru
  readonly sepet: SatisSepeti
  private asamaDegeri: SonlandirmaAsamasi
  private mesajDegeri: string | undefined
  private bittiDegeri = false

  /** @internal Yalnız `SepetKumesi.baslat` kurar. */
  constructor(kume: SepetKumesi, tur: SonlandirmaTuru, sepet: SatisSepeti, asama: SonlandirmaAsamasi) {
    this.kume = kume
    this.tur = tur
    this.sepet = sepet
    this.asamaDegeri = asama
  }

  get asama(): SonlandirmaAsamasi {
    return this.asamaDegeri
  }
  get mesaj(): string | undefined {
    return this.mesajDegeri
  }
  get bitti(): boolean {
    return this.bittiDegeri
  }

  korur(sepet: SatisSepeti): boolean {
    return !this.bittiDegeri && this.sepet === sepet
  }

  asamaYaz(asama: SonlandirmaAsamasi, mesaj?: string): void {
    if (this.bittiDegeri) return
    if (this.asamaDegeri === asama && this.mesajDegeri === mesaj) return
    this.asamaDegeri = asama
    this.mesajDegeri = mesaj
    this.kume.islemDegistiBildir()
  }

  bitir(): void {
    if (this.bittiDegeri) return
    this.bittiDegeri = true
    this.kume.islemBitti(this)
  }
}

/** Sabit sekmelerin başlıkları; sıra ekrandaki sıradır. */
export const SEKME_BASLIKLARI = { Kasa1: 'Kasa 1', Kasa2: 'Kasa 2', Iade: 'İade' } as const

export class SepetKumesi {
  private readonly sepetlerDizi: readonly SatisSepeti[]
  private readonly secenekler: SatisSepetiSecenekleri
  private etkinSiraDegeri = 0
  private islemDegeri: SonlandirmaIslemi | null = null

  /** Etkin sepet değişti (eski, yeni). */
  readonly etkinDegisti = new Olay<[SatisSepeti, SatisSepeti]>()
  readonly degisti = new Olay()
  readonly kaliciKayitIstendi = new Olay()
  /** Sepet temizlendi: sepet, önceki liste UID'si ve adı. */
  readonly sepetTemizlendi = new Olay<[SatisSepeti, string | undefined, string | undefined]>()
  readonly sepetFiyatKilidiAcildi = new Olay<[SatisSepeti]>()
  readonly islemDegisti = new Olay()

  constructor(secenekler: SatisSepetiSecenekleri = {}) {
    this.secenekler = secenekler
    this.sepetlerDizi = [this.olustur(SEKME_BASLIKLARI.Kasa1), this.olustur(SEKME_BASLIKLARI.Kasa2), this.olustur(SEKME_BASLIKLARI.Iade, true)]
  }

  get sepetler(): readonly SatisSepeti[] {
    return this.sepetlerDizi
  }
  get etkinSira(): number {
    return this.etkinSiraDegeri
  }
  get etkin(): SatisSepeti {
    return this.sepetlerDizi[this.etkinSiraDegeri]
  }
  get islem(): SonlandirmaIslemi | null {
    return this.islemDegeri
  }

  /** Süren sonlandırma varken yenisi başlamaz. */
  engel(): SonlandirmaEngeli | null {
    return this.islemDegeri ? { neden: 'suruyor', sepet: this.islemDegeri.sepet } : null
  }

  /** Sonlandırmayı başlatır. Engel varsa ya da sepet kümede değilse null. */
  baslat(sepet: SatisSepeti, tur: SonlandirmaTuru, asama: SonlandirmaAsamasi): SonlandirmaIslemi | null {
    if (!this.sepetlerDizi.includes(sepet) || this.engel() !== null) return null
    this.islemDegeri = new SonlandirmaIslemi(this, tur, sepet, asama)
    this.islemDegistiBildir()
    return this.islemDegeri
  }

  korunuyor(sepet: SatisSepeti): boolean {
    return this.islemDegeri?.korur(sepet) === true
  }

  /** @internal */
  islemDegistiBildir(): void {
    this.islemDegisti.yay()
    this.degisti.yay()
  }

  /** @internal */
  islemBitti(islem: SonlandirmaIslemi): void {
    if (this.islemDegeri !== islem) return
    this.islemDegeri = null
    this.islemDegistiBildir()
  }

  private olustur(baslik: string, iade = false): SatisSepeti {
    const s = new SatisSepeti(this.secenekler)
    s.baslik = baslik
    if (iade) s.iade = true
    s.degisti.dinle(() => this.degisti.yay())
    s.kaliciKayitIstendi.dinle(() => this.kaliciKayitIstendi.yay())
    s.temizlendi.dinle((liste, ad) => this.sepetTemizlendi.yay(s, liste, ad))
    s.fiyatKilidiAcildi.dinle(() => this.sepetFiyatKilidiAcildi.yay(s))
    return s
  }

  sec(sira: number): void {
    if (sira < 0 || sira >= this.sepetlerDizi.length || sira === this.etkinSiraDegeri) return
    const eski = this.etkin
    this.etkinSiraDegeri = sira
    this.etkinDegisti.yay(eski, this.etkin)
    this.degisti.yay()
  }

  /** İade sekmesine geçer. */
  iadeSepeti(): SatisSepeti {
    this.sec(this.sepetlerDizi.findIndex((s) => s.iade))
    return this.etkin
  }

  /** Askıdan çağrılan için sekme: etkin boş satış sekmesi, yoksa ilk boş satış sekmesi; hepsi doluysa null. */
  askiIcinSepet(): SatisSepeti | null {
    const etkin = this.etkin
    const hedef = !etkin.iade && etkin.bos && !this.korunuyor(etkin) ? etkin : this.sepetlerDizi.find((s) => !s.iade && s.bos && !this.korunuyor(s))
    if (!hedef) return null
    this.sec(this.sepetlerDizi.indexOf(hedef))
    return hedef
  }

  /**
   * Kurtarma kayıtlarını aynı adlı sekmeye, yoksa aynı türün (satış/iade) ilk boş
   * sekmesine yükler. Sığmayan kayıtlar döner; çağıran onları ayrıca kapatır.
   */
  kurtar(sepetler: readonly Sepet[]): Sepet[] {
    const eski = this.etkin
    const dolan = new Set<SatisSepeti>()
    const uygun = (s: SatisSepeti, kayit: Sepet) => !dolan.has(s) && s.bos && s.iade === (kayit.iade === true)
    const sigmayan: Sepet[] = []
    for (const kayit of sepetler) {
      const hedef = this.sepetlerDizi.find((s) => s.baslik === kayit.baslik && uygun(s, kayit)) ?? this.sepetlerDizi.find((s) => uygun(s, kayit))
      if (!hedef) {
        sigmayan.push(kayit)
        continue
      }
      hedef.yukle({ ...kayit, baslik: hedef.baslik })
      dolan.add(hedef)
    }
    this.etkinSiraDegeri = 0
    if (eski !== this.etkin) this.etkinDegisti.yay(eski, this.etkin)
    this.degisti.yay()
    return sigmayan
  }
}
