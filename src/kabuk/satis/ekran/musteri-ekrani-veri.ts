// MÜŞTERİ EKRANI VERİSİ — satış penceresinden ikinci pencereye köprüyle giden düz metin (JSON). Satış
// tarafı gövdenin durumunu (`MusteriEkraniDurumu`) tr-TR biçimiyle metne çevirir; müşteri ekranı yalnız
// çizer, para hesaplamaz (Y6). Okunamayan ya da eksik veri karşılama görünümüne düşer.
import { Para } from '@/govde/ortak/para'
// Müşteri ekranı penceresi de bu dosyayı yükler: satış gövdesinin tamamını çekmemek için doğrudan modüller.
import type { MusteriEkraniDurumu } from '@/govde/satis/musteri-ekrani'
import { miktarGoster, tlBicim } from '@/govde/satis/para-gosterimi'

export interface MusteriEkraniSatirMetni {
  readonly ad: string
  readonly miktar: string
  readonly tutar: string
}

export interface MusteriEkraniVerisi {
  readonly iade: boolean
  readonly karsilama: boolean
  readonly satirlar: readonly MusteriEkraniSatirMetni[]
  readonly toplam: string
  /** Biçimlenmiş indirim; indirim yoksa null. */
  readonly indirim: string | null
  /** Satış bitti mesajı; doluysa sepet yerine bu çizilir. */
  readonly mesaj: string | null
}

export const BOS_MUSTERI_EKRANI: MusteriEkraniVerisi = { iade: false, karsilama: true, satirlar: [], toplam: tlBicim(Para.SIFIR), indirim: null, mesaj: null }

/** "× 2" — birim Adet değilse yanında yazılır (Hızlı Satış MusteriEkraniPenceresi.Satir). */
function miktarMetni(miktar: Parameters<typeof miktarGoster>[0], birim: string): string {
  const b = birim.trim()
  return '× ' + miktarGoster(miktar) + (b.length > 0 && b.toLocaleLowerCase('tr-TR') !== 'adet' ? ' ' + b : '')
}

export function musteriEkraniVerisi(d: MusteriEkraniDurumu): MusteriEkraniVerisi {
  return {
    iade: d.iade,
    karsilama: d.mesaj === null && d.satirlar.length === 0,
    satirlar: d.satirlar.map((s) => ({ ad: s.ad, miktar: miktarMetni(s.miktar, s.birim), tutar: tlBicim(s.tutar) })),
    toplam: tlBicim(d.toplam),
    indirim: d.indirim.pozitifMi() ? tlBicim(d.indirim) : null,
    mesaj: d.mesaj,
  }
}

export function musteriEkraniYaz(d: MusteriEkraniDurumu): string {
  return JSON.stringify(musteriEkraniVerisi(d))
}

const metin = (x: unknown): string => (typeof x === 'string' ? x : '')

/** Köprüden gelen metni okur; bozuk veride karşılama. */
export function musteriEkraniOku(ham: string): MusteriEkraniVerisi {
  if (!ham) return BOS_MUSTERI_EKRANI
  let o: unknown
  try {
    o = JSON.parse(ham)
  } catch {
    return BOS_MUSTERI_EKRANI
  }
  if (typeof o !== 'object' || o === null) return BOS_MUSTERI_EKRANI
  const k = o as Record<string, unknown>
  const satirlar = Array.isArray(k.satirlar)
    ? k.satirlar
        .filter((s): s is Record<string, unknown> => typeof s === 'object' && s !== null)
        .map((s) => ({ ad: metin(s.ad), miktar: metin(s.miktar), tutar: metin(s.tutar) }))
    : []
  return {
    iade: k.iade === true,
    karsilama: k.karsilama === true || (satirlar.length === 0 && typeof k.mesaj !== 'string'),
    satirlar,
    toplam: metin(k.toplam) || BOS_MUSTERI_EKRANI.toplam,
    indirim: typeof k.indirim === 'string' && k.indirim.length > 0 ? k.indirim : null,
    mesaj: typeof k.mesaj === 'string' && k.mesaj.length > 0 ? k.mesaj : null,
  }
}
