// KDV %0 satırın istisna kodu paneli verisi. Kodlar sunucu kataloğundan gelir;
// yalnız yeni belgede kullanılabilen kod seçilebilir, otomatik vergi seçimi
// yapılmaz (G63/6). Çevrimiçi programda katalog her seferinde sunucudan okunur.
import type { VatExemptionCodeListResponse } from '@/tel/rpc/ticari/v1/tanim/kdv_istisna_kodu_pb'
import type { SatisSepeti } from './satis-sepeti'

export interface KdvIstisnaSecenegi {
  readonly kod: string
  readonly ad: string
}

export const KDV_ISTISNA_BASLIK = 'KDV %0 — istisna kodu'
export const KDV_ISTISNA_ACIKLAMA = 'Bu ürün KDV %0 ile satılıyor. Satışa uygun kodu seçin; kod faturaya kaydedilir.'
export const KDV_ISTISNA_SECIN = 'Bir kod seçin.'
export const KDV_ISTISNA_KATALOGU_YOK = 'KDV istisna kataloğu yok; sunucuya bağlanıp tekrar deneyin.'

/** Seçeneğin görünen metni: "kod — ad". */
export function kdvIstisnaMetni(s: KdvIstisnaSecenegi): string {
  return `${s.kod} — ${s.ad}`
}

/** Katalogdan yeni belgede kullanılabilen kodlar. */
export function kdvIstisnalariOku(y: VatExemptionCodeListResponse): KdvIstisnaSecenegi[] {
  return y.codes.filter((k) => k.newDocument).map((k) => ({ kod: k.code, ad: k.name }))
}

export interface EksikIstisna {
  readonly kimlik: string
  readonly ad: string
}

/** Tahsilattan önce istisna kodu sorulacak satırlar: KDV %0 ve kodu boş. */
export function eksikIstisnaSatirlari(sepet: SatisSepeti): EksikIstisna[] {
  return sepet.kalemler.filter((k) => k.kdvOrani === 0 && k.kdvIstisnaKodu.trim().length === 0).map((k) => ({ kimlik: k.kimlik, ad: k.ad }))
}

/** Kod seçicisi: satır adı ve katalog verilir; vazgeçilirse null döner. */
export type IstisnaSecici = (satirAdi: string, kodlar: readonly KdvIstisnaSecenegi[]) => Promise<string | null>

/**
 * Eksik istisna kodlarını sırayla sorar ve sepete yazar. Eksik yoksa katalog
 * okunmaz. Katalog boşsa hata; kasiyer vazgeçerse, satır silinmişse ya da
 * sepet kilitlendiyse false döner (satış sürmez).
 */
export async function kdvIstisnalariniSor(
  sepet: SatisSepeti,
  katalog: () => Promise<readonly KdvIstisnaSecenegi[]>,
  sec: IstisnaSecici,
  sepetGecerli: () => boolean = () => true,
): Promise<boolean> {
  const eksik = eksikIstisnaSatirlari(sepet)
  if (eksik.length === 0) return true
  const kodlar = await katalog()
  if (kodlar.length === 0) throw new Error(KDV_ISTISNA_KATALOGU_YOK)
  if (!sepetGecerli() || sepet.tahsilatKilitli || sepet.fiyatKilitli) return false
  for (const satir of eksik) {
    const kod = await sec(satir.ad, kodlar)
    if (kod === null) return false
    if (sepet.bul(satir.kimlik) === undefined) return false
    sepet.istisnaKodunuYaz(satir.kimlik, kod)
  }
  return true
}
