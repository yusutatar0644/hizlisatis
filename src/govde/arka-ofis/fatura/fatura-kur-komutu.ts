// Kayıtlı faturanın kur komutu (Hızlı Satış `FaturaKurKomutu`, Web Ticari `fatura-kur-komutu`): revizyon
// kilitli ayrı komut. Kur sayıya çevrilmez; kullanıcının ondalık metni tele aynen gider (G5). Yazım tek
// seferdir; başarıdan sonra güncel fatura yeniden okunur, okuma hatası yazımı tekrarlatmaz.
import { sayiMetniniCoz } from '@/govde/ortak/sayi'
import type { InvoiceWire } from '@/tel/api/fatura'

export interface GenelKurDuzenlemesi {
  paraKodu: number
  kur: string
  oncekiKur: string
}

export interface SatirKurDuzenlemesi {
  lineUid: string
  ad: string
  paraKodu: number
  kur: string
  oncekiKur: string
  /** Kaynak bağlı / eski hesap sürümlü satırın kuru bu komutla değişmez. */
  kilitli: boolean
}

export interface FaturaKurTaslagi {
  fatura: InvoiceWire
  genel: GenelKurDuzenlemesi[]
  satirlar: SatirKurDuzenlemesi[]
}

export interface FaturaKurGirdisi {
  transType: number
  uid: string
  beklenenEvrakRevizyonu: bigint
  kurlar: { paraKodu: number; kur: string }[]
  satirKurlari: { lineUid: string; exchRate: string }[]
  gerekce: string
}

/** Komutun sunucu kapısı (testte sahtelenir). */
export interface FaturaKurApi {
  kurDegistir(g: FaturaKurGirdisi): Promise<{ success: boolean; message: string }>
  getInvoice(a: { uid: string }): Promise<{ item?: InvoiceWire }>
}

/** Kuru doğrular ve kanonik ondalık metne çevirir (sondaki sıfırlar atılır). */
export function kurMetniniDogrula(metin: string, paraKodu: number): string {
  let s: string
  try {
    s = sayiMetniniCoz(metin)
  } catch {
    throw new Error('Kur pozitif ve en fazla sekiz ondalık haneli olmalıdır.')
  }
  if (!/^\d+(?:\.\d{1,8})?$/.test(s)) throw new Error('Kur pozitif ve en fazla sekiz ondalık haneli olmalıdır.')
  const [tam = '', kesir = ''] = s.split('.')
  const t = tam.replace(/^0+(?=\d)/, '')
  const k = kesir.replace(/0+$/, '')
  s = t + (k ? '.' + k : '')
  if (t.length > 20 || !/[1-9]/.test(s)) throw new Error('Kur pozitif ve geçerli büyüklükte olmalıdır.')
  if (paraKodu === 1 && s !== '1') throw new Error('TL kuru 1 olmalıdır.')
  return s
}

/** Okunan faturadan düzenleme taslağı. */
export function faturaKurTaslagi(fatura: InvoiceWire): FaturaKurTaslagi {
  const oku = (s: string | undefined, para: number) => {
    if (!s) throw new Error('Kayıtlı kur tam olarak okunamadı. Faturayı yeniden açın.')
    return kurMetniniDogrula(s, para)
  }
  return {
    fatura,
    genel: fatura.exchRates.map(k => {
      const kur = oku(k.exchRateText, k.curCode)
      return { paraKodu: k.curCode, kur, oncekiKur: kur }
    }),
    satirlar: fatura.lines.map((l, i) => {
      const kur = oku(l.exchRateText, l.curCode)
      return {
        lineUid: l.uid,
        ad: `${i + 1}. ${l.productName || 'Satır'}`,
        paraKodu: l.curCode,
        kur,
        oncekiKur: kur,
        kilitli: (fatura.calcVersion ?? 0) < 1 || !!(l.kaynakli || l.orderLineUid || l.despatchLineUid || l.srcInvoiceLineUid),
      }
    }),
  }
}

/** Komut girdisi: yalnız değişen kurlar gider; değişiklik yoksa hata. */
export function faturaKurGirdisi(t: FaturaKurTaslagi, gerekce: string): FaturaKurGirdisi {
  const neden = gerekce.trim()
  if (!neden || [...neden].length > 500) throw new Error('Kur değişikliği gerekçesi 1–500 karakter olmalıdır.')
  const revizyon = t.fatura.documentRevision ?? 0n
  if (revizyon <= 0n) throw new Error('Fatura revizyonu okunamadı. Faturayı yeniden açın.')
  const genel = new Map(t.genel.map(k => [k.paraKodu, kurMetniniDogrula(k.kur, k.paraKodu)]))
  const kurlar = t.genel
    .filter(k => genel.get(k.paraKodu) !== k.oncekiKur)
    .map(k => ({ paraKodu: k.paraKodu, kur: genel.get(k.paraKodu)! }))
  const satirKurlari: { lineUid: string; exchRate: string }[] = []
  for (const l of t.satirlar) {
    if (l.kilitli) continue
    const kur = kurMetniniDogrula(l.kur, l.paraKodu)
    if (kur === l.oncekiKur) continue
    satirKurlari.push({ lineUid: l.lineUid, exchRate: kur })
  }
  if (!kurlar.length && !satirKurlari.length) throw new Error('Kur değişikliği yok.')
  return { transType: t.fatura.transType, uid: t.fatura.uid, beklenenEvrakRevizyonu: revizyon, kurlar, satirKurlari, gerekce: neden }
}

/** Tek yazım; başarıdan sonra tam kayıt okunur. Okuma hatası yazımı tekrarlatmaz. */
export async function faturaKurunuUygula(
  t: FaturaKurTaslagi,
  gerekce: string,
  yazildi: () => void,
  api: FaturaKurApi,
): Promise<InvoiceWire> {
  const sonuc = await api.kurDegistir(faturaKurGirdisi(t, gerekce))
  if (!sonuc.success) throw new Error(sonuc.message || 'Fatura kuru değiştirilemedi.')
  yazildi()
  try {
    const okuma = await api.getInvoice({ uid: t.fatura.uid })
    if (!okuma.item) throw new Error('Fatura bulunamadı.')
    if (okuma.item.uid !== t.fatura.uid || (okuma.item.documentRevision ?? 0n) <= (t.fatura.documentRevision ?? 0n))
      throw new Error('Güncel fatura revizyonu okunamadı.')
    return okuma.item
  } catch {
    throw new Error('Kurlar değiştirildi; güncel fatura okunamadı. Faturayı yeniden açın.')
  }
}
