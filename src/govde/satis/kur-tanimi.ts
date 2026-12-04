// Firmanın Döviz Kurları tanımı ve muhtelif üründe dövizli beyan (G3, G59/10).
// Kasa tanımı açılışta okur ve eşitlemede yeniler; kur değişince açık sepet
// bütünüyle yeniden fiyatlanır (sepet-fiyatlama.ts).
import { Para } from '@/govde/ortak/para'
import { DOVIZ_KATALOG } from '@/tel/api/doviz'
import { tlMi, type SepetSatiri } from './tipler'

/** Döviz Kurları tanımının bir satırı (tel metinleri). */
export interface DovizOzeti {
  /** Kod adı ("USD"). */
  readonly kod: string
  /** Para kodu (1 = TL). */
  readonly kurKodu: number
  readonly alis: string
  readonly satis: string
  readonly secili: boolean
}

export const PARA_KODU_TL = 1

/** Kod adından para kodu; bilinmeyen ad TL (1). */
export function paraKoduAdtan(kod: string): number {
  return DOVIZ_KATALOG.find((d) => d.code === kod.toUpperCase())?.id ?? PARA_KODU_TL
}

/** Para kodundan küçük birim hanesi (KWD 3, JPY/KRW 0, diğerleri 2). */
export function kucukBirimHanesi(paraKodu: number): number {
  return DOVIZ_KATALOG.find((d) => d.id === paraKodu)?.minorUnits ?? 2
}

function kurOku(ham: string | undefined): Para {
  const m = (ham ?? '').trim()
  if (!m) return Para.SIFIR
  try {
    const k = Para.oku(m)
    return k.pozitifMi() ? k : Para.SIFIR
  } catch {
    return Para.SIFIR
  }
}

/** Kur > 0 ise kendisi, değilse 1. */
export function etkinKur(kur: Para): Para {
  return kur.pozitifMi() ? kur : Para.oku('1')
}

/** Döviz tutarının TL karşılığı, 2 haneye. */
export function tlKarsiligi(dovizTutari: Para, kur: Para): Para {
  return dovizTutari.carp(etkinKur(kur)).yuvarla(2)
}

/** Telde kur metni (kanonik; sıfır/eksi kur 1). */
export function kurMetni(kur: Para): string {
  return etkinKur(kur).metin()
}

export class KurTanimi {
  private readonly koda = new Map<string, { kurKodu: number; alis: Para; satis: Para }>()
  private readonly imza = new Map<string, string>([['TL', '1']])

  static readonly Bos = new KurTanimi([])

  constructor(dovizler: readonly DovizOzeti[]) {
    for (const d of dovizler) {
      const kod = (d.kod ?? '').trim().toUpperCase()
      if (kod.length === 0 || d.kurKodu === PARA_KODU_TL || tlMi(kod)) continue
      const satis = kurOku(d.satis)
      this.koda.set(kod, { kurKodu: d.kurKodu, alis: kurOku(d.alis), satis })
      const tanimli = (d.alis ?? '').trim().length > 0 || (d.satis ?? '').trim().length > 0
      if (satis.pozitifMi()) this.imza.set(kod, d.satis.trim())
      else if (tanimli || d.secili) this.imza.set(kod, '1')
    }
  }

  satisKuru(kod: string | null | undefined): Para {
    return this.kur(kod, false)
  }

  alisKuru(kod: string | null | undefined): Para {
    return this.kur(kod, true)
  }

  /** Tanımın kuru; TL ve tanımsız döviz 1 (G3: tanımın yokluğu hata değildir). */
  kur(kod: string | null | undefined, alis: boolean): Para {
    if (!kod?.trim() || tlMi(kod.trim())) return Para.oku('1')
    const k = this.koda.get(kod.trim().toUpperCase())
    if (!k) return Para.oku('1')
    return etkinKur(alis ? k.alis : k.satis)
  }

  /** Tanımdaki kur; tanımsız ya da sıfırsa null (TL 1). */
  tanimKuru(kod: string | null | undefined, alis: boolean): Para | null {
    if (!kod?.trim() || tlMi(kod.trim())) return Para.oku('1')
    const k = this.koda.get(kod.trim().toUpperCase())
    if (!k) return null
    const kur = alis ? k.alis : k.satis
    return kur.pozitifMi() ? kur : null
  }

  kurKodu(kod: string | null | undefined): number {
    if (!kod?.trim() || tlMi(kod.trim())) return PARA_KODU_TL
    const k = this.koda.get(kod.trim().toUpperCase())
    return k && k.kurKodu > 0 ? k.kurKodu : paraKoduAdtan(kod.trim())
  }

  /** Satış kurlarının imzası ("EUR=1;TL=1;USD=41.6200"); sepet bu imzayla fiyatlanır. */
  satisImzasi(): string {
    return [...this.imza.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => `${k}=${v}`)
      .join(';')
  }

  static satisKurlariDegisti(once: KurTanimi, sonra: KurTanimi): boolean {
    return once.satisImzasi() !== sonra.satisImzasi()
  }
}

/**
 * Muhtelif satıra dövizli beyan yazar: fiyat beyan dövizinde girilmiştir; satır
 * TL fiyatla belgeye gider, döviz fiyatı ve kur beyanda kalır (G59/10).
 * TL ya da boş döviz beyanı kaldırır.
 */
export function muhtelifDovizUygula(satir: SepetSatiri, doviz: string | null | undefined, kurlar: KurTanimi): SepetSatiri {
  if (satir.urunUid.length > 0) throw new Error('Dövizli beyan yalnız muhtelif üründedir.')
  if (!doviz?.trim() || tlMi(doviz.trim())) {
    return { ...satir, dovizKodu: undefined, dovizParaKodu: undefined, dovizFiyati: undefined, kur: undefined }
  }
  const kod = doviz.trim().toUpperCase()
  const kur = kurlar.satisKuru(kod)
  return { ...satir, dovizKodu: kod, dovizParaKodu: kurlar.kurKodu(kod), dovizFiyati: satir.fiyat, kur, fiyat: tlKarsiligi(satir.fiyat, kur) }
}
