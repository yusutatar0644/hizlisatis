import { rpcIstemci } from './connect'
import { DovizBirimiServisi } from '../rpc/ticari/v1/tanim/doviz_birimi_pb'
import { DovizKuruServisi } from '../rpc/ticari/v1/tanim/doviz_kuru_pb'

/**
 * Döviz erişim katmanı — TAMAMEN Connect telinde (ticari.v1.tanim.*:
 * DovizListele/KurListele/TcmbKurlariCek okumaları + DovizSecimKaydet/KurKaydet
 * yazmaları). Parasal alanlar telde string; burada number'a çevrilir.
 */

/** Bir döviz birimi (katalog satırı + seçim). id = CurCode (1=TL, 2=USD, …). */
export interface DovizBirim {
  id: number
  code: string
  symbol: string
  name: string
  isSelected: boolean
}

/** Bir dövizin kayıtlı kuru (hep 1 birim başına). */
export interface DovizKurKaydi {
  uid: string
  curCode: number
  alis: number // purchaseRate
  satis: number // saleRate
  /** Telin kur metni — belgeye sayıya çevrilmeden damgalanır (G5). */
  alisMetni?: string
  satisMetni?: string
}

/** TCMB today.xml satırı (birim başına indirgenmiş). */
export interface TcmbKur {
  code: string
  alis: number // buying
  satis: number // selling
}

/** Döviz birimleri — Connect teli (tanim.DovizBirimiServisi/Listele). */
export async function listDovizBirimleri(): Promise<DovizBirim[]> {
  const yanit = await rpcIstemci(DovizBirimiServisi).listele({})
  return yanit.currencies.map((c) => ({
    id: c.curCode,
    code: c.code,
    symbol: c.symbol ?? '',
    name: c.name,
    isSelected: c.isSelected,
  }))
}

export async function saveDovizBirimleri(
  secimler: { id: number; isSelected: boolean }[],
): Promise<void> {
  await rpcIstemci(DovizBirimiServisi).secimGuncelle({
    selections: secimler.map((s) => ({ curCode: s.id, isSelected: s.isSelected })),
  })
}

/** Kur listesi — Connect teli (DovizKuruServisi/Listele). */
export async function listDovizKurlari(): Promise<DovizKurKaydi[]> {
  const yanit = await rpcIstemci(DovizKuruServisi).listele({})
  return yanit.rates.map((r) => ({
    uid: r.uid,
    curCode: r.curCode,
    alis: Number(r.purchaseRate),
    satis: Number(r.saleRate),
    alisMetni: r.purchaseRate,
    satisMetni: r.saleRate,
  }))
}

/** Bir kuru yazar — uid varsa Update, yoksa Create; kaydın uid'ini döner. */
export async function saveDovizKuru(
  curCode: number,
  alis: number,
  satis: number,
  uid?: string,
): Promise<string> {
  // Tek uç: uid boş = yeni kayıt, dolu = güncelleme (DovizKuruServisi/Guncelle).
  // Kurlar parasal string olarak taşınır (md. 4).
  const yanit = await rpcIstemci(DovizKuruServisi).guncelle({
    uid: uid ?? '',
    curCode,
    purchaseRate: String(alis),
    saleRate: String(satis),
  })
  if (!yanit.rate) throw new Error('Kur kaydedilemedi.')
  return yanit.rate.uid
}

/** Kayıtlı bir kuru siler (DovizKuruServisi/Sil). Geçmiş belgeler etkilenmez:
 *  belge kendi kurunu evrak kur tablosunda damgalı taşır (G3). */
export async function deleteDovizKuru(uid: string): Promise<void> {
  await rpcIstemci(DovizKuruServisi).sil({ uid })
}

/**
 * TCMB güncel kurları — Connect teli (DovizKuruServisi/TcmbAktar); backend
 * today.xml'i indirip birim başına normalize eder.
 *
 * DİKKAT: yüzeydeki diğer tanım okumalarının aksine bu uç YEREL DEĞİLDİR —
 * TCMB'ye çıkar, saniyeler sürebilir ve TCMB erişilemezse hata döner. Çağıran
 * bunu kullanıcıya gösterilebilir bir hata olarak ele almalıdır.
 */
export async function tcmbKurlariCek(): Promise<{ tarih: string; kurlar: TcmbKur[] }> {
  const yanit = await rpcIstemci(DovizKuruServisi).tcmbAktar({})
  return {
    // Tel takvim tarihi YYYY-MM-DD'dir; pencere GG.AA.YYYY gösterir.
    tarih: yanit.rateDate ? yanit.rateDate.split('-').reverse().join('.') : '',
    kurlar: yanit.items.map((i) => ({
      code: i.code,
      alis: Number(i.buying),
      satis: Number(i.selling),
    })),
  }
}

// ── Döviz kodu ↔ ad eşlemesi (backend constant.CurCodeAll aynası) ───────────
// Cari/belge kayıtları curCode (int) taşır; formlar kod adıyla ("USD") çalışır.
// Katalog sabittir (TCMB listesi) — seçilebilirlik currency tablosundan gelir.

export const DOVIZ_KATALOG: { id: number; code: string; minorUnits: number }[] = [
  { id: 1, code: 'TL' }, { id: 2, code: 'USD' }, { id: 3, code: 'EUR' },
  { id: 4, code: 'AUD' }, { id: 5, code: 'DKK' }, { id: 6, code: 'GBP' },
  { id: 7, code: 'CHF' }, { id: 8, code: 'SEK' }, { id: 9, code: 'CAD' },
  { id: 10, code: 'KWD' }, { id: 11, code: 'NOK' }, { id: 12, code: 'SAR' },
  { id: 13, code: 'JPY' }, { id: 14, code: 'RON' }, { id: 15, code: 'RUB' },
  { id: 16, code: 'CNY' }, { id: 17, code: 'PKR' }, { id: 18, code: 'QAR' },
  { id: 19, code: 'KRW' }, { id: 20, code: 'AZN' }, { id: 21, code: 'AED' },
  { id: 22, code: 'KZT' },
].map((para) => ({ ...para, minorUnits: para.id === 10 ? 3 : para.id === 13 || para.id === 19 ? 0 : 2 }))

/** curCode (int) → kod adı; bilinmeyen kod TL'ye düşmez, kendisi döner. */
export function dovizAdFromKod(curCode: number): string {
  return DOVIZ_KATALOG.find((d) => d.id === curCode)?.code ?? (curCode ? String(curCode) : 'TL')
}

/** kod adı → curCode (int); bilinmeyen ad TL (1) sayılır. */
export function dovizKodFromAd(code: string): number {
  return DOVIZ_KATALOG.find((d) => d.code === code)?.id ?? 1
}

/** Firma ayarlarında SEÇİLİ birimlerin kod adları (kart formlarındaki seçenekler).
 * Liste alınamazsa varsayılan üçlüye düşer — form boş kalmasın. */
export async function seciliDovizAdlari(): Promise<string[]> {
  try {
    const birimler = await listDovizBirimleri()
    const secili = birimler.filter((b) => b.isSelected).map((b) => b.code)
    return secili.length > 0 ? secili : ['TL', 'USD', 'EUR']
  } catch {
    return ['TL', 'USD', 'EUR']
  }
}
