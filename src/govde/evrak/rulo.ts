import { SablonSurumHatasi } from '@/govde/ortak/sablon-surumu'
import {
  ruloBelgeOku,
  ruloOkumaGecerli,
  RuloBelgeHatasi,
  type RuloBelgeOkuma,
  type RuloBelgeSablonu,
  type RuloBelgeTuru,
} from '@/govde/fis/cizim/rulo-belge'
import type { EvrakTip } from '@/tel/api/evrak-sablon'
import { evrakDuzeniRuloMu, evrakTasarimCoz, varsayilanEvrakTasarim, type EvrakTasarim } from './tasarim'

/**
 * EVRAK ŞABLONUNUN İKİ BİÇİMİ — aynı belge türünün `report_template`
 * kaydı A4/A5 bant düzeni (lib/evrak/tasarim) ya da rulo fiş satır düzeni
 * (lib/yazici/cizim/rulo-belge, `sayfaTipi` rulo58/rulo80) olabilir. Ayrı
 * biçim alanı yoktur; ayrım `sayfaTipi`'nden yapılır. Yazdırma yüzeyleri
 * şablonu buradan çözer: A4 bugünkü HTML yoluna, rulo Fiş / Rulo yazıcısına
 * gider (lib/yazici/rulo-baski). A4 tasarımcısı rulo şablonunu salt okunur
 * tanır (evrakTasarimCoz → RuloSablonHatasi).
 */

/**
 * Rulo şablonu taşıyabilen evrak türleri. Kargo Fişi (`shipping_label`) ve
 * Cari Ekstresi (`partner_statement`) yalnız A4/A5 bant düzenidir: barkod
 * öğesi ve ekstre hareket tablosu rulo fiş satır modelinde (dört istemcinin
 * ortak sözleşmesi) yoktur; tasarımcı rulo sayfa tipini sunmaz, kayıtlı rulo
 * düzeni basılmaz.
 */
export type RuloEvrakTipi = Exclude<EvrakTip, 'shipping_label' | 'partner_statement'>

/** Tür rulo şablonu taşıyabilir mi. */
export function ruloDestekleniyorMu(tip: EvrakTip): tip is RuloEvrakTipi {
  return tip !== 'shipping_label' && tip !== 'partner_statement'
}

export const RULO_DESTEKSIZ_MESAJI = 'Bu belge türü rulo kâğıt şablonuyla basılmaz; A4/A5 şablonu kullanın.'

/** Rulo biçimi olmayan türde rulo düzeni: basılmaz, tasarımcıda salt okunur. */
export class RuloDesteklenmiyorHatasi extends SablonSurumHatasi {
  constructor() {
    super()
    this.message = RULO_DESTEKSIZ_MESAJI
    this.name = 'RuloDesteklenmiyorHatasi'
  }
}

/** Evrak tipinin rulo belge türü (içerik bandının kaynağını belirler). */
export const EVRAK_RULO_TURU: Record<RuloEvrakTipi, RuloBelgeTuru> = {
  invoice: 'Fatura',
  despatch: 'Irsaliye',
  order: 'Siparis',
  offer: 'Teklif',
  collection_receipt: 'TahsilatMakbuzu',
  payment_receipt: 'OdemeMakbuzu',
}

/** Kayıtlı düzen rulo şablonu mu (`sayfaTipi` rulo58/rulo80). Bozuk JSON rulo değildir. */
export function evrakSablonuRuloMu(design: string | null | undefined): boolean {
  if (!design) return false
  try {
    return evrakDuzeniRuloMu(JSON.parse(design))
  } catch {
    return false
  }
}

export type EvrakSablonCozumu = { tur: 'a4'; tasarim: EvrakTasarim } | { tur: 'rulo'; okuma: RuloBelgeOkuma }

/**
 * Yazdırmanın şablon çözümü: şablon yoksa türün A4 varsayılanı; rulo
 * düzeni rulo okumasıyla (geçersizse hatalarıyla) döner; A4 düzeni
 * evrakTasarimCoz'dan geçer (tanınmayan sürümde SablonSurumHatasi). Rulo
 * biçimi olmayan türde (Kargo Fişi) rulo düzeni RuloDesteklenmiyorHatasi verir.
 */
export function evrakSablonuCoz(tip: EvrakTip, design: string | null | undefined): EvrakSablonCozumu {
  if (design == null) return { tur: 'a4', tasarim: varsayilanEvrakTasarim(tip) }
  if (evrakSablonuRuloMu(design)) {
    if (!ruloDestekleniyorMu(tip)) throw new RuloDesteklenmiyorHatasi()
    return { tur: 'rulo', okuma: ruloBelgeOku(design) }
  }
  return { tur: 'a4', tasarim: evrakTasarimCoz(tip, design) }
}

/**
 * Basılacak rulo şablonu: geçerli değilse basılmaz — daha yeni sürümün
 * düzeni SablonSurumHatasi, bozuk/geçersiz düzen RuloBelgeHatasi (hatalar
 * konumuyla) yükselir.
 */
export function basilacakRuloSablonu(okuma: RuloBelgeOkuma): RuloBelgeSablonu {
  if (ruloOkumaGecerli(okuma)) return okuma.sablon
  if (okuma.yeniSurum) throw new SablonSurumHatasi()
  throw new RuloBelgeHatasi(okuma.hatalar)
}
