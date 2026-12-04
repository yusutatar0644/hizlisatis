// Satış ekranının açılış fiyat listesi: satış fiyatı, son seçilen ya da sabit
// liste. Cihaz ayarıdır; seçilen liste kullanıcıya açık değilse uygulanmaz.
import type { FiyatListesiSecenekleri } from './fiyat-teklifi'

export const FiyatListesiBaslangicKipi = { SatisFiyati: 'satisFiyati', SonSecilen: 'son', SabitListe: 'sabit' } as const
export type FiyatListesiBaslangicKipi = (typeof FiyatListesiBaslangicKipi)[keyof typeof FiyatListesiBaslangicKipi]

export const FIYAT_LISTESI_BASLANGICI_ANAHTARI = 'satis.fiyatListesiBaslangici'

export interface FiyatListesiBaslangici {
  readonly kip: FiyatListesiBaslangicKipi
  readonly sabitListeUid: string
  readonly sabitListeAdi: string
}

export const VARSAYILAN_FIYAT_LISTESI_BASLANGICI: FiyatListesiBaslangici = { kip: FiyatListesiBaslangicKipi.SatisFiyati, sabitListeUid: '', sabitListeAdi: '' }

function ac(ham: string | null | undefined): Record<string, unknown> {
  if (!ham?.trim()) return {}
  try {
    const v: unknown = JSON.parse(ham)
    return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

const metin = (o: Record<string, unknown>, ad: string): string => (typeof o[ad] === 'string' ? (o[ad] as string) : '')

export function fiyatListesiBaslangiciOku(ham: string | null | undefined): FiyatListesiBaslangici {
  const o = ac(ham)
  const k = metin(o, 'kip')
  const kip = k === 'son' ? FiyatListesiBaslangicKipi.SonSecilen : k === 'sabit' ? FiyatListesiBaslangicKipi.SabitListe : FiyatListesiBaslangicKipi.SatisFiyati
  const uid = metin(o, 'listeUid').trim()
  if (kip === FiyatListesiBaslangicKipi.SabitListe && uid.length === 0) return VARSAYILAN_FIYAT_LISTESI_BASLANGICI
  const sabit = kip === FiyatListesiBaslangicKipi.SabitListe
  return { kip, sabitListeUid: sabit ? uid : '', sabitListeAdi: sabit ? metin(o, 'listeAdi') : '' }
}

export function fiyatListesiBaslangiciYaz(b: FiyatListesiBaslangici): string {
  return JSON.stringify(b.kip === FiyatListesiBaslangicKipi.SabitListe ? { kip: b.kip, listeUid: b.sabitListeUid, listeAdi: b.sabitListeAdi } : { kip: b.kip })
}

export interface FiyatListesiBaslangicSonucu {
  readonly uid: string | null
  readonly ad: string | null
  /** Seçilemeyen listenin adı (uyarı için); uygulandıysa null. */
  readonly uygulanamayanAd: string | null
}

export const SATIS_FIYATI_BASLANGICI: FiyatListesiBaslangicSonucu = { uid: null, ad: null, uygulanamayanAd: null }

export function fiyatListesiBaslangiciCoz(
  b: FiyatListesiBaslangici,
  oncekiUid: string | null | undefined,
  oncekiAd: string | null | undefined,
  secenekler: FiyatListesiSecenekleri,
): FiyatListesiBaslangicSonucu {
  const [uid, ad] =
    b.kip === FiyatListesiBaslangicKipi.SonSecilen
      ? [oncekiUid ?? '', oncekiAd ?? '']
      : b.kip === FiyatListesiBaslangicKipi.SabitListe
        ? [b.sabitListeUid, b.sabitListeAdi]
        : ['', '']
  if (uid.length === 0) return SATIS_FIYATI_BASLANGICI
  const liste = secenekler.secebilirMi ? secenekler.listeler.find((l) => l.uid === uid) : undefined
  return liste ? { uid: liste.uid, ad: liste.ad, uygulanamayanAd: null } : { uid: null, ad: null, uygulanamayanAd: ad.length > 0 ? ad : uid }
}
