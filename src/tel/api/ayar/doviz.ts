// Döviz birimleri ve kurları — ticari.v1.tanim.DovizBirimiServisi / DovizKuruServisi. Kurlar telde
// string taşınır (G5); burada metin olarak kalır, gövde `Para`ya çevirir. Seçili dövizler ve kurlar
// Core'da firma ayarıdır (G69: döviz modülüyle görünür).
import { rpcIstemci } from '../connect'
import { DovizBirimiServisi } from '../../rpc/ticari/v1/tanim/doviz_birimi_pb'
import { DovizKuruServisi } from '../../rpc/ticari/v1/tanim/doviz_kuru_pb'
import { dovizSatiriKur, dovizSecimleri, type DovizSatiri, type KurSatiri } from '@/govde/ayar/kur-kurali'

export const dovizQk = {
  kok: ['ayar', 'doviz'] as const,
  birimler: () => [...dovizQk.kok, 'birimler'] as const,
  kurlar: () => [...dovizQk.kok, 'kurlar'] as const,
}

/** Döviz birimi: katalog satırı + seçim. */
export interface DovizBirimiKaydi {
  kod: number
  kodAdi: string
  ad: string
  simge: string
  secili: boolean
}

export async function dovizBirimleriniOku(): Promise<DovizBirimiKaydi[]> {
  const y = await rpcIstemci(DovizBirimiServisi).listele({})
  return y.currencies.map((c) => ({ kod: c.curCode, kodAdi: c.code, ad: c.name, simge: c.symbol ?? '', secili: c.isSelected }))
}

export async function dovizSatirlariListele(): Promise<DovizSatiri[]> {
  return (await dovizBirimleriniOku()).map(dovizSatiriKur)
}

/** Bütün satırların seçimi gider (web ile aynı istek); taban para her hâlükârda seçili. */
export async function dovizSecimleriniKaydet(satirlar: readonly DovizSatiri[]): Promise<void> {
  await rpcIstemci(DovizBirimiServisi).secimGuncelle({ selections: dovizSecimleri(satirlar).map((s) => ({ curCode: s.kod, isSelected: s.secili })) })
}

/** Kayıtlı kur: tel metinleri. */
export interface KurKaydi {
  uid: string
  kod: number
  alis: string
  satis: string
}

export async function kurlariOku(): Promise<KurKaydi[]> {
  const y = await rpcIstemci(DovizKuruServisi).listele({})
  return y.rates.map((r) => ({ uid: r.uid, kod: r.curCode, alis: r.purchaseRate, satis: r.saleRate }))
}

/** Bir kuru yazar (uid boş = yeni); kaydın uid'ini döner. Kur her zaman kuraldan geçmiş pozitif değerdir. */
export async function kurKaydet(k: KurSatiri): Promise<string> {
  const y = await rpcIstemci(DovizKuruServisi).guncelle({ uid: k.uid, curCode: k.kod, purchaseRate: k.alis.metin(), saleRate: k.satis.metin() })
  if (!y.rate) throw new Error('Kur kaydedilemedi.')
  return y.rate.uid
}

/** Kayıtlı kuru siler; geçmiş belgeler kendi damgalı kurunu taşır (G3). */
export async function kurSil(uid: string): Promise<void> {
  await rpcIstemci(DovizKuruServisi).sil({ uid })
}

export interface TcmbSonucu {
  /** YYYY-MM-DD. */
  tarih: string
  kurlar: Array<{ code: string; buying: string; selling: string }>
}

/** TCMB'ye çıkar (yerel değildir); erişilemezse hata döner. */
export async function tcmbKurlariniCek(): Promise<TcmbSonucu> {
  const y = await rpcIstemci(DovizKuruServisi).tcmbAktar({})
  return { tarih: y.rateDate, kurlar: y.items.map((i) => ({ code: i.code, buying: i.buying, selling: i.selling })) }
}
