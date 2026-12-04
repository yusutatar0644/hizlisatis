// Tahsilat form ayarının DÜZENLEME kuralları (Hızlı Satış `TahsilatFormAyari.ListeyiDegistir /
// YildiziDegistir / Yaz`). Okuma ve kısa liste kuralı `../tahsilat/tahsilat-formu.ts`'tedir; burada yalnız
// iletişim kutusunun değiştirdiği kurallar vardır. Saf işlevlerdir (Y3): demeti taze okuyup yalnız bu
// bölümü değiştirmek çağıranın işidir (Y4/H4).
import { bolum, koy, type DemetKok } from '@/govde/ayar/demet'
import type { TahsilatFormAyari } from '../tahsilat/tahsilat-formu'

/** Mağaza demetindeki bölüm adı. */
export const TAHSILAT_FORMU_BOLUMU = 'TahsilatFormu'

/**
 * Hesabı kısa listeye alır ya da çıkarır. Yıldızlı hesap listeden çıkarsa yıldız DÜŞER: kapalı hesabı
 * ön seçili bırakmak, kasiyere seçemeyeceği bir hesabı göstermekti.
 */
export function listeyiDegistir(ayar: TahsilatFormAyari, nakit: boolean, uid: string): TahsilatFormAyari {
  const liste = nakit ? ayar.nakitHesaplar : ayar.bankaHesaplar
  const yeni = liste.includes(uid) ? liste.filter((u) => u !== uid) : [...liste, uid]
  const eskiYildiz = nakit ? ayar.varsayilanNakit : ayar.varsayilanBanka
  const yildiz = yeni.includes(eskiYildiz) ? eskiYildiz : ''
  return nakit ? { ...ayar, nakitHesaplar: yeni, varsayilanNakit: yildiz } : { ...ayar, bankaHesaplar: yeni, varsayilanBanka: yildiz }
}

/** Yıldızı koyar ya da kaldırır. Yıldızlamak hesabı LİSTEYE DE ALIR: iki adım istemek "yıldızladım, neden çıkmıyor" dedirtirdi. */
export function yildiziDegistir(ayar: TahsilatFormAyari, nakit: boolean, uid: string): TahsilatFormAyari {
  const liste = nakit ? ayar.nakitHesaplar : ayar.bankaHesaplar
  const yeni = liste.includes(uid) ? liste : [...liste, uid]
  const yildiz = (nakit ? ayar.varsayilanNakit : ayar.varsayilanBanka) === uid ? '' : uid
  return nakit ? { ...ayar, nakitHesaplar: yeni, varsayilanNakit: yildiz } : { ...ayar, bankaHesaplar: yeni, varsayilanBanka: yildiz }
}

/** Bölümü mağaza demetine işler — yalnız bu dört anahtar değişir, bölümdeki tanınmayan anahtar korunur. */
export function tahsilatFormAyariYaz(magazaKok: DemetKok, ayar: TahsilatFormAyari): void {
  const b = bolum(magazaKok, TAHSILAT_FORMU_BOLUMU)
  koy(b, 'NakitHesaplar', [...ayar.nakitHesaplar])
  koy(b, 'BankaHesaplar', [...ayar.bankaHesaplar])
  koy(b, 'VarsayilanNakit', ayar.varsayilanNakit)
  koy(b, 'VarsayilanBanka', ayar.varsayilanBanka)
}
