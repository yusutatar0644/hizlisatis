// Mesaj kutusu ve tost kuyruklarının saf deposu. Bileşenler `useSyncExternalStore` ile okur;
// buyurgan çağrılar (`sor`, `mesajGoster`, `tostGoster`) React ağacının dışından da yapılabilir.

export type Onem = 'bilgi' | 'basari' | 'uyari' | 'hata'

type Dinleyici = () => void

class Depo<T> {
  private ogeler: readonly T[] = []
  private readonly dinleyiciler = new Set<Dinleyici>()

  oku = (): readonly T[] => this.ogeler

  dinle = (d: Dinleyici): (() => void) => {
    this.dinleyiciler.add(d)
    return () => this.dinleyiciler.delete(d)
  }

  protected yaz(yeni: readonly T[]) {
    this.ogeler = yeni
    for (const d of this.dinleyiciler) d()
  }
}

// ─────────── Mesaj kutusu (TbMessageBox) ───────────

export type MesajDugmeleri = 'tamam' | 'tamamIptal' | 'evetHayir' | 'evetHayirIptal'
export type MesajSonucu = 'tamam' | 'iptal' | 'evet' | 'hayir'

export interface MesajIstegi {
  /** Verilmezse önem başlığı: Bilgi · Başarılı · Uyarı · Hata. */
  baslik?: string
  mesaj: string
  dugmeler?: MesajDugmeleri
  onem?: Onem
}

export interface AcikMesaj {
  kimlik: number
  baslik: string
  mesaj: string
  dugmeler: MesajDugmeleri
  onem: Onem
  bitir: (s: MesajSonucu) => void
}

const ONEM_BASLIGI: Record<Onem, string> = { bilgi: 'Bilgi', basari: 'Başarılı', uyari: 'Uyarı', hata: 'Hata' }

export function onemBasligi(o: Onem): string {
  return ONEM_BASLIGI[o]
}

/** Sonuçsuz kapanış (Esc, kapat düğmesi): Evet/Hayır'da Hayır, ötekilerde İptal. */
export function kapanisSonucu(d: MesajDugmeleri): MesajSonucu {
  return d === 'evetHayir' ? 'hayir' : 'iptal'
}

export class MesajDeposu extends Depo<AcikMesaj> {
  private sayac = 0

  ac(istek: MesajIstegi): Promise<MesajSonucu> {
    return new Promise(coz => {
      const kimlik = ++this.sayac
      const onem = istek.onem ?? 'bilgi'
      const m: AcikMesaj = {
        kimlik,
        baslik: istek.baslik ?? onemBasligi(onem),
        mesaj: istek.mesaj,
        dugmeler: istek.dugmeler ?? 'tamam',
        onem,
        bitir: s => {
          if (!this.oku().some(x => x.kimlik === kimlik)) return
          this.yaz(this.oku().filter(x => x.kimlik !== kimlik))
          coz(s)
        },
      }
      this.yaz([...this.oku(), m])
    })
  }
}

// ─────────── Tost (TbToast / TbToastHost) ───────────

export interface TostIstegi {
  mesaj: string
  baslik?: string
  onem?: Onem
  /** Milisaniye; verilmezse 4 sn, hata kapatılana kadar kalır. 0 = kapatılana kadar. */
  sure?: number
  /** Eylem düğmesi (ActionText + action). */
  eylem?: { metin: string; calistir: () => void }
  kapatilabilir?: boolean
}

export interface AcikTost {
  kimlik: number
  mesaj: string
  baslik?: string
  onem: Onem
  eylem?: { metin: string; calistir: () => void }
  kapatilabilir: boolean
}

export const TOST_VARSAYILAN_SURE = 4000
export const TOST_EN_COK = 5

export interface Zamanlayici {
  kur: (is: () => void, ms: number) => unknown
  bozdur: (k: unknown) => void
}

const gercekZamanlayici: Zamanlayici = {
  kur: (is, ms) => setTimeout(is, ms),
  bozdur: k => clearTimeout(k as ReturnType<typeof setTimeout>),
}

export class TostDeposu extends Depo<AcikTost> {
  private sayac = 0
  private readonly zamanlar = new Map<number, unknown>()
  private readonly zamanlayici: Zamanlayici
  private readonly enCok: number

  constructor(zamanlayici: Zamanlayici = gercekZamanlayici, enCok = TOST_EN_COK) {
    super()
    this.zamanlayici = zamanlayici
    this.enCok = enCok
  }

  goster(istek: TostIstegi): number {
    const onem = istek.onem ?? 'bilgi'
    const kimlik = ++this.sayac
    let liste = this.oku()
    while (liste.length >= Math.max(1, this.enCok)) {
      this.zamaniBoz(liste[0]!.kimlik)
      liste = liste.slice(1)
    }
    this.yaz([
      ...liste,
      { kimlik, mesaj: istek.mesaj, baslik: istek.baslik, onem, eylem: istek.eylem, kapatilabilir: istek.kapatilabilir ?? true },
    ])
    const sure = istek.sure ?? (onem === 'hata' ? 0 : TOST_VARSAYILAN_SURE)
    if (sure > 0) this.zamanlar.set(kimlik, this.zamanlayici.kur(() => this.kapat(kimlik), sure))
    return kimlik
  }

  kapat(kimlik: number) {
    this.zamaniBoz(kimlik)
    if (this.oku().some(t => t.kimlik === kimlik)) this.yaz(this.oku().filter(t => t.kimlik !== kimlik))
  }

  temizle() {
    for (const t of this.oku()) this.zamaniBoz(t.kimlik)
    this.yaz([])
  }

  private zamaniBoz(kimlik: number) {
    const z = this.zamanlar.get(kimlik)
    if (z !== undefined) this.zamanlayici.bozdur(z)
    this.zamanlar.delete(kimlik)
  }
}

/** Uygulamanın tek mesaj ve tost deposu. */
export const mesajDeposu = new MesajDeposu()
export const tostDeposu = new TostDeposu()

/** TbMessageBox.ShowAsync */
export function mesajGoster(istek: MesajIstegi): Promise<MesajSonucu> {
  return mesajDeposu.ac(istek)
}

/** TbMessageBox.ConfirmAsync: Evet/Hayır sorusu; Evet → true. */
export async function sor(baslik: string, mesaj: string, onem: Onem = 'bilgi'): Promise<boolean> {
  return (await mesajDeposu.ac({ baslik, mesaj, dugmeler: 'evetHayir', onem })) === 'evet'
}

/** TbToast.Show */
export function tostGoster(istek: TostIstegi | string): number {
  return tostDeposu.goster(typeof istek === 'string' ? { mesaj: istek } : istek)
}
