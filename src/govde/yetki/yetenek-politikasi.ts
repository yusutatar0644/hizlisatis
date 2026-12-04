import {
  MODUL_KULLANICI,
  MODUL_MAGAZA,
  MODUL_WEB_YONETIM,
  MODUL_YAPAY_ZEKA,
  PROGRAM_API,
  PROGRAM_ERP,
  PROGRAM_POS,
} from './mod'

/**
 * Tenant yetenek politikası (G55) — giriş (`LoginResponse`) ve Ben
 * (`CurrentUserResponse`) yanıtlarındaki `capabilities`/`readOnly`
 * alanlarından istemcinin görünüm bağlamını kurar.
 *
 * `capabilities` tenant hak kararında ŞU AN açık yetenek kodlarıdır. Boş
 * liste "hiçbir yetenek açık" demektir; bilinmeyen kod yeni görünüm açmaz.
 * Menü süzgeci (./mod) bit/modül diliyle yazıldığı için bitler ve
 * modüller bu listeden TEK kuralla türetilir; marka JSON'u, paket adı veya
 * istemci türü karar kaynağı değildir (Ticari T6, Mobil M12). Türetilen değerler yalnız
 * görünümdür; bağlayıcı hak her işlemde sunucuda denetlenir.
 */

/** Core hak kataloğunun yetenek kodları (ticaricore/provisioning/hak/hak.go). */
export const YETENEK = {
  Satis: 'ops.sales',
  Pos: 'ops.pos',
  Finans: 'ops.finance',
  Stok: 'ops.inventory',
  Katalog: 'ops.catalog',
  Cari: 'ops.partners',
  Rapor: 'ops.reports',
  /** e-Belge ekran/işlem yeteneği; Ticari programı işareti DEĞİLDİR (bkz. Erp). */
  EBelge: 'ops.einvoice',
  /** Hesapta Ticari programı (arka ofis) var (sözleşme sürüm 4). */
  Erp: 'ops.erp',
  Asistan: 'ops.assistant',
  Yonetim: 'ops.admin',
  MCP: 'mcp.access',
  KanalOlustur: 'channels.create',
  AnahtarOlustur: 'api_keys.create',
  AnahtarErisim: 'api_keys.access',
  CihazErisim: 'devices.access',
  /** Kurulu kasanın ÖKC'siz (bilgi fişiyle) satış izni; web yüzeyi kullanmaz, katalog aynası için listelenir. */
  PosOkcsiz: 'pos.fiscal_optional',
  /**
   * Paket yetenekleri (sözleşme sürüm 4, K15): yalnız YENİ veriyi açar.
   * Kapalıyken var olan lotlu / varyantlı / set kart ve depo okunur ve
   * kullanılır. Mobilde yeni kart / depo açma yüzeyi yoktur; kodlar katalog
   * aynası ve firma modülü bağı (./firma-modulu) için listelenir.
   */
  /** Seri / lot / parti takipli yeni kart (firma modülü `tracking`). */
  Lot: 'ops.lots',
  /** Yeni varyant ailesi (firma modülü `variants`). */
  Varyant: 'ops.variants',
  /** Yeni set ürün (firma modülü `bundles`). */
  Set: 'ops.bundles',
  /** Mağazaya bağlı yeni ek depo. */
  DepoOlustur: 'depots.create',
} as const

/** Yetenek açık mı — sunucunun bildirdiği açık kod listesine göre; eksik kod kapalıdır. */
export function yetenekAcik(yetenekler: readonly string[], kod: string): boolean {
  return yetenekler.includes(kod)
}

export interface YetenekPolitikasi {
  /** Yetenekten türeyen görünüm bitleri (./mod PROGRAM_*). */
  programlar: number
  /** Yetenekten türeyen görünüm modülleri (./mod MODUL_*). */
  moduller: string[]
  /** Sunucunun bildirdiği ham açık yetenek kodları (tekilleştirilmiş). */
  yetenekler: string[]
  /** Ticari vade doldu: yetkili insan sınırlı okur, yazma kapalıdır (G55). */
  saltOkunur: boolean
}

/** Tel listesini süzer: yalnız boş olmayan, makul uzunlukta metin kodlar. */
function yetenekleriAyikla(veri: readonly unknown[] | undefined): string[] {
  if (!Array.isArray(veri)) return []
  const out = new Set<string>()
  for (const k of veri) if (typeof k === 'string' && k.length > 0 && k.length <= 64) out.add(k)
  return [...out]
}

/**
 * Türetim kuralı:
 *   PROGRAM_ERP ⇐ ops.erp · PROGRAM_POS ⇐ ops.pos ·
 *   PROGRAM_API ⇐ channels.create ∨ api_keys.create (dış erişim eki)
 *   YAPAYZEKA_MCP ⇐ mcp.access · WEB_YONETIM, MAGAZA, KULLANICI ⇐ ops.admin
 */
export function yetenekPolitikasiCoz(capabilities: readonly unknown[] | undefined, readOnly?: boolean): YetenekPolitikasi {
  const yetenekler = yetenekleriAyikla(capabilities)
  const acik = (kod: string) => yetenekler.includes(kod)
  let programlar = 0
  if (acik(YETENEK.Erp)) programlar |= PROGRAM_ERP
  if (acik(YETENEK.Pos)) programlar |= PROGRAM_POS
  if (acik(YETENEK.KanalOlustur) || acik(YETENEK.AnahtarOlustur)) programlar |= PROGRAM_API
  const moduller: string[] = []
  if (acik(YETENEK.MCP)) moduller.push(MODUL_YAPAY_ZEKA)
  if (acik(YETENEK.Yonetim)) moduller.push(MODUL_WEB_YONETIM, MODUL_MAGAZA, MODUL_KULLANICI)
  return { programlar, moduller, yetenekler, saltOkunur: readOnly === true }
}
