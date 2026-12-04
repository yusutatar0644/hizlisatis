import { YETKI_MOD_TABANI } from './yetki-secenekleri'
/**
 * Görünüm bitleri ve modül görünümü.
 *
 * ÇALIŞMA MODU YOKTUR: menü ve yardım görünümü bit maskesi (Ticari · Hızlı
 * Satış · API) ile modül listesinden süzülür. Bitler ve
 * modüller tenant hak kararının açık yeteneklerinden TEK kuralla türer
 * (./yetenek-politikasi): ERP ⇐ ops.erp, POS ⇐ ops.pos,
 * API (dış erişim eki) ⇐ channels.create ∨ api_keys.create;
 * Yapay Zekâ ⇐ mcp.access, Web Yönetim/Mağaza/Kullanıcı ⇐ ops.admin.
 * API biti ERP verisi ya da ekranı açmaz; yalnız entegratör kapısını açar
 * (NhoAdmin'de dış erişim paketin ekidir, ayrı ürün değildir).
 * Paket adı, program biti beyanı veya marka JSON'u karar kaynağı değildir (Ticari T6, Mobil M12).
 *
 * Bu süzgeç yalnız görünümü belirler. Bağlayıcı işlem hakkı TicariCore'un
 * güncel tenant hak kararı ve kullanıcı/anahtar yetki denetiminden gelir (G55).
 */

/** Yetenekten türeyen görünüm bitleri. */
export const PROGRAM_ERP = 1
export const PROGRAM_POS = 2
export const PROGRAM_API = 4
export const PROGRAM_HEPSI = PROGRAM_ERP | PROGRAM_POS | PROGRAM_API

/** Yetenekten türeyen görünüm modülü kodları. */
export const MODUL_YAPAY_ZEKA = 'YAPAYZEKA_MCP'
export const MODUL_WEB_YONETIM = 'WEB_YONETIM'
export const MODUL_MAGAZA = 'MAGAZA'
export const MODUL_KULLANICI = 'KULLANICI'

export interface ModTanimi {
  /** Kümenin kısa adı — altın dosyayla aynı: "erp", "erp+pos", "pos+api". */
  ad: string
  bitler: number
  /** Bu kümede TABANDA geçerli yetki kodları (modül sahipli kodlar hariç). */
  yetkiler: readonly string[]
  /**
   * Servisi açık olsa da bu KÜMENİN kapattığı yöntemler (`Servis/Metot`, M39).
   * Servisi zaten kapalı olan yöntem burada da yazılıdır — test, sunucunun
   * altın dosyasına karşı yalnız açık servislerdekileri karşılaştırır.
   */
  kapaliYontemler: readonly string[]
  /** Bu kümede TABANDA açık Connect servisleri (sunucudaki mod.Tanim.Servisler aynası, M16). */
  acikServisler: readonly string[]
  /** Bu kümede SATILABİLİR modül kodları (tavanın istemci yüzü). */
  moduller: readonly string[]
}

export interface ModulTanimi {
  ad: string
  /** Modülle bütünüyle açılan servisler. */
  servisler: readonly string[]
  /** Modülle açılan yöntemler (`Servis/Metot`). */
  yontemler: readonly string[]
  /** Modülle geçerli olan yetki kodları. */
  yetkiler: readonly string[]
}

// ── servis kümeleri: her servis, kaynağı olan servisin sınıfındadır (Core mod-bekcileri kılavuzu). urun.KatalogServisi urun.UrunServisi'nin okuma uçlarından,
//    dosyadanaktar.<Aile>AktarimServisi cari.<Aile>Servisi/Aktar'dan, dosyadanaktar.UrunResmiAktarimServisi dosyadanaktar.UrunAktarimServisi'nden ayrıldı. ──
// Drive iki servisi ops.catalog yeteneğindedir (yetki/islem_yetenekleri.go, G66).
// finans.KapidaOdeme(Iade)Servisi/Getir Core'da finans.OdemeServisi/Getir'e geçer (yetki/gecis_tablosu.go): onun sınıfındadır.
const SRV_ALTYAPI = ['asistan.AsistanAyariServisi', 'asistan.AsistanServisi', 'asistan.SohbetServisi', 'disservisler.ApiAnahtariServisi', 'disservisler.BaglantiServisi', 'disservisler.McpAnahtariServisi', 'disservisler.SmsServisi', 'disservisler.WebhookServisi', 'drive.DosyaServisi', 'drive.KlasorServisi', 'drive.PaylasimServisi', 'drive.YuklemeServisi', 'finans.BankaServisi', 'finans.KasaServisi', 'kimlik.DogrulamaServisi', 'kimlik.FirmaServisi', 'kimlik.OturumServisi', 'kimlik.ParolaServisi', 'kimlik.ProfilServisi', 'satiskanallari.KoleksiyonServisi', 'satispolitikalari.OdemeKosuluServisi', 'satispolitikalari.PromosyonServisi', 'sistem.DenetimKaydiServisi', 'sistem.HataKaydiServisi', 'sistem.IsServisi', 'sistem.MedyaServisi', 'sistem.OturumAcmaKaydiServisi', 'sistem.SaglikServisi', 'tanim.DovizBirimiServisi', 'tanim.DovizKuruServisi', 'tanim.KdvDepartmaniServisi', 'tanim.SayacServisi', 'tanim.SerbestListeServisi', 'tasarim.SablonServisi', 'urun.EtiketBaskiServisi', 'urun.KategoriServisi', 'yonetim.AbonelikServisi', 'yonetim.GenelAyarServisi', 'yonetim.KullaniciServisi', 'yonetim.MagazaServisi', 'yonetim.ModulServisi', 'yonetim.YetkiServisi']
const SRV_SATILAN_ORTAK = [...SRV_ALTYAPI, 'cari.CariServisi', 'cari.MusteriServisi', 'disservisler.EBelgeHesabiServisi', 'disservisler.EBelgeSeriServisi', 'disservisler.EpostaServisi', 'disservisler.TelegramServisi', 'dosyadanaktar.MusteriAktarimServisi', 'dosyadanaktar.UrunAktarimServisi', 'dosyadanaktar.UrunResmiAktarimServisi', 'ebelge.GelenBelgeServisi', 'ebelge.GidenBelgeServisi', 'ebelge.GidenIrsaliyeServisi', 'ebelge.GidenMustahsilServisi', 'evrak.AlinanTeklifServisi', 'evrak.AlisFaturasiServisi', 'evrak.AlisIadeFaturasiServisi', 'evrak.AlisIadeIrsaliyesiServisi', 'evrak.AlisIadeMakbuzuServisi', 'evrak.AlisIrsaliyesiServisi', 'evrak.AlisMakbuzuServisi', 'evrak.FaturaServisi', 'evrak.FiyatFarkiAlisFaturasiServisi', 'evrak.FiyatFarkiAlisIadeFaturasiServisi', 'evrak.FiyatFarkiSatisFaturasiServisi', 'evrak.FiyatFarkiSatisIadeFaturasiServisi', 'evrak.HizmetFaturasiServisi', 'evrak.HizmetIadeFaturasiServisi', 'evrak.HizmetIadeMakbuzuServisi', 'evrak.HizmetMakbuzuServisi', 'evrak.IrsaliyeServisi', 'evrak.MakbuzServisi', 'evrak.MasrafFaturasiServisi', 'evrak.MasrafIadeFaturasiServisi', 'evrak.MasrafIadeMakbuzuServisi', 'evrak.MasrafMakbuzuServisi', 'evrak.MustahsilMakbuzuServisi', 'evrak.ProformaAlisFaturasiServisi', 'evrak.ProformaSatisFaturasiServisi', 'evrak.SatisFaturasiServisi', 'evrak.SatisIadeFaturasiServisi', 'evrak.SatisIadeIrsaliyesiServisi', 'evrak.SatisIadeMakbuzuServisi', 'evrak.SatisIrsaliyesiServisi', 'evrak.SatisMakbuzuServisi', 'evrak.SiparisServisi', 'evrak.TeklifServisi', 'evrak.VerilenSiparisServisi', 'evrak.VerilenTeklifServisi', 'finans.DekontServisi', 'finans.KapidaOdemeIadeServisi', 'finans.KapidaOdemeServisi', 'finans.OdemeServisi', 'finans.PazaryeriHakedisServisi', 'finans.TahsilatServisi', 'finans.VirmanServisi', 'hizlisatis.IadeFaturasiServisi', 'hizlisatis.IadeMakbuzuServisi', 'hizlisatis.SatisFaturasiServisi', 'hizlisatis.SatisMakbuzuServisi', 'muhasebe.CariKapamaServisi', 'muhasebe.DonemKilidiServisi', 'rapor.BakiyeRaporuServisi', 'rapor.FinansRaporuServisi', 'rapor.GunlukKasaRaporuServisi', 'rapor.HareketRaporuServisi', 'rapor.HizmetRaporuServisi', 'rapor.KarlilikRaporuServisi', 'rapor.MasrafRaporuServisi', 'rapor.OzetRaporuServisi', 'rapor.StokRaporuServisi', 'satiskanallari.IlanServisi', 'satiskanallari.KanalServisi', 'satispolitikalari.FiyatCozucuServisi', 'satispolitikalari.FiyatGecmisiServisi', 'satispolitikalari.FiyatListesiServisi', 'satispolitikalari.ListeFiyatiServisi', 'satispolitikalari.TemelFiyatServisi', 'sistem.AkisServisi', 'sistem.DemoServisi', 'sistem.IliskiServisi', 'stok.CikisFisiServisi', 'stok.DonusumFisiServisi', 'stok.GirisFisiServisi', 'stok.LotPartiServisi', 'stok.SarfFisiServisi', 'stok.SayimServisi', 'stok.SeriServisi', 'stok.StokMutabakatiServisi', 'stok.StokServisi', 'stok.TransferFisiServisi', 'stok.UretimFisiServisi', 'tanim.BelgeEtiketiServisi', 'tanim.EtiketDegeriServisi', 'tanim.KdvIstisnaKoduServisi', 'tanim.VergiServisi', 'taslak.TaslakServisi', 'urun.BarkodServisi', 'urun.BirimServisi', 'urun.GorselServisi', 'urun.HizmetServisi', 'urun.KatalogServisi', 'urun.MasrafServisi', 'urun.SetServisi', 'urun.SipariseUretimServisi', 'urun.UrunServisi', 'urun.VaryantServisi', 'yonetim.OnayKoduServisi']
const SRV_TICARI_GOVDE = [...SRV_SATILAN_ORTAK, 'cari.PersonelServisi', 'cari.TedarikciServisi', 'dosyadanaktar.PersonelAktarimServisi', 'dosyadanaktar.TedarikciAktarimServisi', 'ebelge.PortalServisi', 'evrak.AlinanSiparisServisi', 'evrak.BelgeServisi', 'finans.CekSenetBordroServisi', 'finans.CekSenetServisi', 'stok.ElTerminaliServisi']
const SRV_POS = ['hizlisatis.FiyatListesiServisi', 'hizlisatis.HizliTusKategoriServisi', 'hizlisatis.HizliTusServisi', 'hizlisatis.IptalServisi', 'hizlisatis.MutabakatServisi', 'hizlisatis.PaletServisi', 'hizlisatis.VardiyaServisi']

// ── kümenin kapattığı işleyişler: özellik → RPC (ticaricore/mod/mod.go ile birebir) ──
const OZ_VARYANT = ['urun.VaryantServisi/EksenGuncelle', 'urun.VaryantServisi/Uret', 'urun.VaryantServisi/Olustur', 'urun.VaryantServisi/Guncelle', 'urun.VaryantServisi/Sil']
const OZ_SET_MTO = ['urun.SetServisi/Olustur', 'urun.SetServisi/Guncelle', 'urun.SetServisi/Sil', 'urun.SipariseUretimServisi/Olustur', 'urun.SipariseUretimServisi/Guncelle', 'urun.SipariseUretimServisi/Sil', 'urun.SetServisi/BilesenGuncelle', 'stok.UretimFisiServisi/Olustur', 'stok.UretimFisiServisi/Guncelle', 'stok.UretimFisiServisi/Sil']
const OZ_HIZMET_MASRAF = ['urun.HizmetServisi/Olustur', 'urun.HizmetServisi/Guncelle', 'urun.HizmetServisi/Sil', 'urun.MasrafServisi/Olustur', 'urun.MasrafServisi/Guncelle', 'urun.MasrafServisi/Sil']
const OZ_LOT = ['stok.SeriServisi/TopluOlustur', 'stok.SeriServisi/Guncelle', 'stok.LotPartiServisi/Guncelle', 'stok.LotPartiServisi/TaahhutYenile']
const OZ_COK_MAGAZA = ['yonetim.MagazaServisi/Olustur', 'stok.TransferFisiServisi/Olustur', 'stok.TransferFisiServisi/Sil']
const OZ_BELGE_ZINCIRI = ['evrak.VerilenSiparisServisi/Olustur', 'evrak.AlinanSiparisServisi/Olustur', 'evrak.VerilenSiparisServisi/Guncelle', 'evrak.AlinanSiparisServisi/Guncelle', 'evrak.VerilenSiparisServisi/Sil', 'evrak.AlinanSiparisServisi/Sil', 'evrak.VerilenSiparisServisi/Onayla', 'evrak.AlinanSiparisServisi/Onayla', 'evrak.VerilenSiparisServisi/Iptal', 'evrak.AlinanSiparisServisi/Iptal', 'evrak.VerilenSiparisServisi/Kapat', 'evrak.AlinanSiparisServisi/Kapat', 'evrak.VerilenSiparisServisi/SatirIptal', 'evrak.AlinanSiparisServisi/SatirIptal', 'evrak.AlinanSiparisServisi/Ustlen', 'evrak.AlinanSiparisServisi/SatirFiyatOnayla', 'evrak.VerilenSiparisServisi/BaslikGuncelle', 'evrak.AlinanSiparisServisi/BaslikGuncelle', 'evrak.AlinanSiparisServisi/SevkDurumuGuncelle', 'evrak.AlinanSiparisServisi/FaturaKes', 'evrak.AlinanSiparisServisi/IrsaliyeKes', 'evrak.SatisIrsaliyesiServisi/FaturaKes', 'evrak.AlisIrsaliyesiServisi/FaturaKes', 'evrak.VerilenTeklifServisi/Olustur', 'evrak.AlinanTeklifServisi/Olustur', 'evrak.VerilenTeklifServisi/Guncelle', 'evrak.AlinanTeklifServisi/Guncelle', 'evrak.VerilenTeklifServisi/Sil', 'evrak.AlinanTeklifServisi/Sil', 'evrak.AlisIrsaliyesiServisi/Olustur', 'evrak.AlisIadeIrsaliyesiServisi/Olustur', 'evrak.SatisIrsaliyesiServisi/Olustur', 'evrak.SatisIadeIrsaliyesiServisi/Olustur', 'evrak.AlisIrsaliyesiServisi/Guncelle', 'evrak.AlisIadeIrsaliyesiServisi/Guncelle', 'evrak.SatisIrsaliyesiServisi/Guncelle', 'evrak.SatisIadeIrsaliyesiServisi/Guncelle', 'evrak.AlisIrsaliyesiServisi/Sil', 'evrak.AlisIadeIrsaliyesiServisi/Sil', 'evrak.SatisIrsaliyesiServisi/Sil', 'evrak.SatisIadeIrsaliyesiServisi/Sil']
const OZ_E_IRSALIYE = ['ebelge.GidenIrsaliyeServisi/Gonder']
const OZ_DIS_KAPI = ['disservisler.ApiAnahtariServisi/Listele', 'disservisler.ApiAnahtariServisi/Olustur', 'disservisler.ApiAnahtariServisi/YetkiGuncelle', 'disservisler.ApiAnahtariServisi/Yenile', 'disservisler.ApiAnahtariServisi/Kopyala', 'disservisler.ApiAnahtariServisi/KullanimGetir', 'disservisler.ApiAnahtariServisi/Iptal', 'disservisler.ApiAnahtariServisi/UygulamaErisimiOlustur', 'disservisler.BaglantiServisi/Listele', 'disservisler.BaglantiServisi/Olustur', 'disservisler.BaglantiServisi/Guncelle', 'disservisler.BaglantiServisi/Kapat', 'disservisler.BaglantiServisi/DurumGetir', 'disservisler.BaglantiServisi/GelenSiparisListele', 'disservisler.WebhookServisi/Listele', 'disservisler.WebhookServisi/Olustur', 'disservisler.WebhookServisi/Guncelle', 'disservisler.WebhookServisi/Sil', 'disservisler.WebhookServisi/SirYenile', 'disservisler.WebhookServisi/Test', 'disservisler.WebhookServisi/TeslimatListele', 'disservisler.WebhookServisi/TeslimatYenidenGonder', 'disservisler.WebhookServisi/OlayKatalogListele']
// Muhasebe ekranları (ledger.*) yalnız HS'de yöntem düzeyinde kapanır; aynı servisteki cari ve kasa/banka ekstresi her kümede açık (M43).
const OZ_MUHASEBE = [ 'muhasebe.DonemKilidiServisi/Listele', 'muhasebe.DonemKilidiServisi/Kapat', 'muhasebe.DonemKilidiServisi/Ac']
// Fiyat listesi kartı ve satırları her kümede açıktır (M56) — ayrı bir özellik taşımaz.

// ── modüllerin açtığı işleyişler (M50/M51) ──
const OZ_KANAL = ['satiskanallari.KanalServisi/Olustur', 'satiskanallari.KanalServisi/Guncelle', 'satiskanallari.KanalServisi/Sil', 'satiskanallari.IlanServisi/Olustur', 'satiskanallari.IlanServisi/Somutlastir', 'satiskanallari.IlanServisi/Guncelle', 'satiskanallari.IlanServisi/Sifirla', 'satiskanallari.IlanServisi/Kopyala', 'satiskanallari.IlanServisi/KanalaKopyala', 'satiskanallari.IlanServisi/YayinDegistir', 'satiskanallari.IlanServisi/Sil']
const OZ_KANAL_PROMOSYON = ['satispolitikalari.PromosyonServisi/Olustur', 'satispolitikalari.PromosyonServisi/Guncelle', 'satispolitikalari.PromosyonServisi/Sil', 'satiskanallari.KoleksiyonServisi/Olustur', 'satiskanallari.KoleksiyonServisi/Guncelle', 'satiskanallari.KoleksiyonServisi/Sil', 'satiskanallari.KoleksiyonServisi/Sirala', 'satiskanallari.KoleksiyonServisi/Hesapla', 'satispolitikalari.FiyatCozucuServisi/KanalOnbellegiListele', 'satispolitikalari.FiyatCozucuServisi/OnbellekYenile']
const OZ_MCP = ['disservisler.McpAnahtariServisi/Listele', 'disservisler.McpAnahtariServisi/Olustur', 'disservisler.McpAnahtariServisi/Iptal']

/** ERP verisi olmayan kümenin (yalnız Hızlı Satış) tek ürün/tek yaprak sınırı; entegratör kapısı ayrıdır. */
const POS_YALNIZ_KAPALI = [...OZ_VARYANT, ...OZ_SET_MTO, ...OZ_HIZMET_MASRAF, ...OZ_LOT, ...OZ_COK_MAGAZA, ...OZ_BELGE_ZINCIRI, ...OZ_E_IRSALIYE, ...OZ_MUHASEBE]
/** API biti olmayan kümenin kapattıkları: API bir üründür. */
const APISIZ_KAPALI = [...OZ_DIS_KAPI]

const YETKI_ORTAK = ['account.write', 'catalog.write', 'draft.write', 'drive.delete', 'drive.read', 'drive.share', 'drive.write', 'einvoice.read', 'einvoice.send', 'file.write', 'import.write', 'invoice.delete', 'invoice.read', 'invoice.write', 'partner.balance', 'partner.delete', 'partner.read', 'partner.write', 'payment.delete', 'payment.read', 'payment.transfer', 'payment.write', 'product.cost', 'product.delete', 'product.price', 'product.read', 'product.write', 'report.read', 'report.save', 'stock.count', 'stock.delete', 'stock.read', 'stock.write']
// channel.* tabandadır: kanal okumaları ve kanal tanımı (Web Yönetim) bu koddadır; Web Yönetim'in kapısı yöntem/servis düzeyindedir. Fiyat listesi kartı product.price ister (M56).
const YETKI_TICARI = [...YETKI_ORTAK, 'einvoice.answer', 'einvoice.cancel', 'einvoice.portal.read', 'einvoice.portal.write', 'change.read', 'channel.read', 'channel.write', 'check.read', 'check.void', 'check.write', 'despatch.delete', 'despatch.read', 'despatch.write', 'integration.catalog.read', 'integration.catalog.sync', 'integration.dealer.payment', 'integration.dealer.read', 'ledger.read', 'ledger.write', 'offer.delete', 'offer.read', 'offer.write', 'order.delete', 'order.read', 'order.write', 'webhook.write']
const YETKI_POS = ['pos.delete', 'pos.price_list.select', 'pos.session', 'pos.setup', 'pos.void']

const MODUL_SAYACLAR = [MODUL_KULLANICI, MODUL_MAGAZA]
const MODUL_ANAHTARLAR = [MODUL_YAPAY_ZEKA, MODUL_WEB_YONETIM]

const tekil = (l: readonly string[]) => [...new Set(l)]

/** Kümenin kısa adı — sunucudaki mod.Ad aynası. */
export function kumeAdi(bits: number): string {
  if (bits < 0) return 'bilinmiyor'
  if ((bits & PROGRAM_HEPSI) === 0) return 'program yok'
  const p: string[] = []
  if (bits & PROGRAM_ERP) p.push('erp')
  if (bits & PROGRAM_POS) p.push('pos')
  if (bits & PROGRAM_API) p.push('api')
  return p.join('+')
}

/** Kümenin okunur adı: "Ticari + Hızlı Satış". */
export function kumeEtiketi(bits: number): string {
  const p: string[] = []
  if (bits & PROGRAM_ERP) p.push('Ticari')
  if (bits & PROGRAM_POS) p.push('Hızlı Satış')
  if (bits & PROGRAM_API) p.push('API')
  return p.join(' + ') || 'program yok'
}

const kumeler = new Map<number, ModTanimi>()

/**
 * Bitlerden kapı bileşimi (Core işlem → yetenek tablosunun görünüm aynası):
 *   ERP biti               → ticari gövde + ticari yetkiler
 *   POS biti               → satılan ortak + kasa + POS yetkileri
 *   ERP biti yok           → tek ürün/tek yaprak kapalı
 *   API biti               → entegratör kapısı açık; ERP verisi ya da ekranı açmaz
 *   ERP ya da API biti     → Web Yönetim ve Yapay Zekâ modülleri satılabilir
 */
export function kume(bits: number): ModTanimi {
  const hazir = kumeler.get(bits)
  if (hazir) return hazir
  let t: ModTanimi
  if ((bits & PROGRAM_HEPSI) === 0) {
    t = { ad: 'program yok', bitler: bits, yetkiler: [], kapaliYontemler: [], acikServisler: [], moduller: [] }
  } else {
    const erp = (bits & PROGRAM_ERP) !== 0
    const pos = (bits & PROGRAM_POS) !== 0
    const api = (bits & PROGRAM_API) !== 0
    const servisler = [...SRV_ALTYAPI]
    const yetkiler: string[] = []
    if (erp) {
      servisler.push(...SRV_TICARI_GOVDE)
      yetkiler.push(...YETKI_TICARI)
    }
    if (pos) {
      servisler.push(...SRV_SATILAN_ORTAK, ...SRV_POS)
      yetkiler.push(...YETKI_ORTAK, ...YETKI_POS)
    }
    const kapali: string[] = []
    if (pos && !erp) kapali.push(...POS_YALNIZ_KAPALI)
    // Core bu ucu iç işlem PosServisi/SatilabilirSeriListele (ops.pos) üzerinden kapılar: POS'suz kümede reddedilir.
    if (!pos) kapali.push('stok.SeriServisi/SatilabilirListele')
    if (!api) kapali.push(...APISIZ_KAPALI)
    for (const [kod, taban] of Object.entries(YETKI_MOD_TABANI)) if (yetkiler.includes(taban)) yetkiler.push(kod)
    t = {
      ad: kumeAdi(bits),
      bitler: bits,
      yetkiler: tekil(yetkiler),
      kapaliYontemler: tekil(kapali),
      acikServisler: tekil(servisler),
      moduller: erp || api ? [...MODUL_SAYACLAR, ...MODUL_ANAHTARLAR] : [...MODUL_SAYACLAR],
    }
  }
  kumeler.set(bits, t)
  return t
}

/** Altın dosyanın satırları — sunucudaki mod.TabloBitleri ile aynı sıra. */
export const TABLO_BITLERI: readonly number[] = [PROGRAM_ERP, PROGRAM_POS, PROGRAM_API, PROGRAM_ERP | PROGRAM_POS, PROGRAM_ERP | PROGRAM_API, PROGRAM_POS | PROGRAM_API, PROGRAM_HEPSI]

/** Modüllerin açtıkları — sunucudaki mod.Moduller aynası. Sayaçlı modüller işleyiş açmaz. */
export const MODULLER: Record<string, ModulTanimi> = {
  [MODUL_YAPAY_ZEKA]: { ad: 'Yapay Zekâ', servisler: [], yontemler: OZ_MCP, yetkiler: ['ai.use'] },
  [MODUL_WEB_YONETIM]: { ad: 'Web Yönetim', servisler: ['cari.PazaryeriServisi', 'cari.BayiServisi', 'dosyadanaktar.PazaryeriAktarimServisi', 'dosyadanaktar.BayiAktarimServisi'], yontemler: [...OZ_KANAL, ...OZ_KANAL_PROMOSYON], yetkiler: [] },
  [MODUL_MAGAZA]: { ad: 'Mağaza / Şube', servisler: [], yontemler: [], yetkiler: [] },
  [MODUL_KULLANICI]: { ad: 'Kullanıcı', servisler: [], yontemler: [], yetkiler: [] },
}

function servisModulu(servis: string): string | undefined {
  for (const [kod, m] of Object.entries(MODULLER)) if (m.servisler.includes(servis)) return kod
  return undefined
}
function yontemModulu(yontem: string): string | undefined {
  for (const [kod, m] of Object.entries(MODULLER)) if (m.yontemler.includes(yontem)) return kod
  return undefined
}
function yetkiModulu(kod: string): string | undefined {
  for (const [mk, m] of Object.entries(MODULLER)) if (m.yetkiler.includes(kod)) return mk
  return undefined
}

/**
 * Program bilinmiyor mu: alan yok veya negatif. Sıfır ürün kapsamı kapalıdır;
 * bilinmeyen eski oturum kapsamı da istemci görünümünü açmaz.
 */
export function programBilinmiyor(bits: number | null | undefined): boolean {
  return bits == null || !Number.isInteger(bits) || bits < 0 || (bits & ~PROGRAM_HEPSI) !== 0
}

/** Görünümde POS satışı var mı; eksik kapsam kapalıdır. */
export function posluMu(bits: number | null | undefined): boolean {
  return !programBilinmiyor(bits) && (bits! & PROGRAM_POS) !== 0
}

/** Küme YALNIZ Hızlı Satış mı (tek ürün, tek yaprak). */
export function posYalniz(bits: number | null | undefined): boolean {
  return !programBilinmiyor(bits) && (bits! & PROGRAM_POS) !== 0 && (bits! & PROGRAM_ERP) === 0
}

/**
 * Kümede Ticari biti var mı; eksik kapsam kapalıdır. Mobilde alış tarafı
 * (tedarikçi, alış/alış iade belgesi, kasa/banka hareketleri ve sipariş) ile
 * asistan bununla açılır. API biti ERP verisi açmaz.
 */
export function erpVar(bits: number | null | undefined): boolean {
  return !programBilinmiyor(bits) && (bits! & PROGRAM_ERP) !== 0
}

/**
 * Mobilin satış belgesi yüzeyi (müşteri, ürün, satış faturası/makbuzu ve
 * kaynaklı satış iadesi) açık mı: Ticari ya da Hızlı Satış biti. Yalnız Hızlı
 * Satış'ta mobil kurulu kasanın kapsamıyla aynıdır — satış tarafı açık, alış
 * tarafı (`erpVar`) kapalıdır.
 */
export function belgeYuzeyiAcik(bits: number | null | undefined): boolean {
  return erpVar(bits) || posluMu(bits)
}

/** Belge türü bu kümede mobil yazımına açık mı: alış yönlü tür yalnız Ticari bitinde. */
export function belgeTuruAcik(bits: number | null | undefined, alis: boolean): boolean {
  return alis ? erpVar(bits) : belgeYuzeyiAcik(bits)
}

/**
 * Modül sahipli görünüm için kümenin modülü taşıması ve açık modül listesi gerekir.
 * Eksik liste görünümü açmaz.
 */
function modulAcik(bits: number, moduller: readonly string[] | undefined, modul: string): boolean {
  if (!kume(bits).moduller.includes(modul)) return false
  if (moduller === undefined) return false
  return moduller.includes(modul)
}

/**
 * Yetki kodu bu kümede ve açık modüllerle görünür mü. Bilinmeyen
 * program kapalıdır.
 */
export function modYetkiGecerli(bits: number | null | undefined, kod: string | undefined, moduller?: readonly string[]): boolean {
  if (!kod) return true
  if (programBilinmiyor(bits)) return false
  if (kod.includes('|')) return kod.split('|').some((k) => modYetkiGecerli(bits, k, moduller))
  kod = YETKI_MOD_TABANI[kod] ?? kod
  if (kume(bits!).yetkiler.includes(kod)) return true
  const m = yetkiModulu(kod)
  return m !== undefined && modulAcik(bits!, moduller, m)
}

/**
 * `Servis/Metot` bu kümede görünür mü. Bağlayıcı karar sunucudaki güncel
 * tenant hak kararı ve yetki denetimidir.
 */
export function modYontemAcik(bits: number | null | undefined, yontem: string | undefined, moduller?: readonly string[]): boolean {
  if (!yontem) return true
  if (programBilinmiyor(bits)) return false
  if (!modServisAcik(bits, yontem.split('/')[0], moduller)) return false
  if (kume(bits!).kapaliYontemler.includes(yontem)) return false
  const m = yontemModulu(yontem)
  return m === undefined || modulAcik(bits!, moduller, m)
}

/** Servis bu kümede ve açık modüllerle görünür mü. Bilinmeyen program kapalıdır. */
export function modServisAcik(bits: number | null | undefined, servis: string | undefined, moduller?: readonly string[]): boolean {
  if (!servis) return true
  if (programBilinmiyor(bits)) return false
  if (kume(bits!).acikServisler.includes(servis)) return true
  const m = servisModulu(servis)
  return m !== undefined && modulAcik(bits!, moduller, m)
}

/**
 * Yardım belgesinin `program:` başlık satırındaki program kodları (erp · pos).
 * Satır yoksa boş dizi (= genel belge). Emekli `api` kodu hiçbir görünümle eşleşmez.
 */
export function belgeProgramBelirtecleri(metin: string): string[] {
  return baslikSatiri(metin, 'program:')
}

/** Yardım belgesinin `modul:` satırındaki görünüm modülü kodları. */
export function belgeModulBelirtecleri(metin: string): string[] {
  return baslikSatiri(metin, 'modul:')
}

/**
 * Yardım belgesinin `paket:` satırındaki paket kodları (P1 · P2 · P3).
 * Satır yoksa boş dizi. Paket NhoAdmin'in satış kaydıdır; istemci paketi
 * bilmez — bu ayrıştırıcı yalnız merkez süzgecinin bekçi aynasıdır.
 */
export function belgePaketBelirtecleri(metin: string): string[] {
  return baslikSatiri(metin, 'paket:')
}

function baslikSatiri(metin: string, onek: string): string[] {
  for (const satir of metin.split('\n')) {
    const t = satir.trim()
    if (!t.startsWith(onek)) continue
    return t
      .slice(onek.length)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  }
  return []
}

const PROGRAM_KODLARI: Record<string, number> = { erp: PROGRAM_ERP, pos: PROGRAM_POS }

/**
 * Yardım belgesi verilen program, paket ve modül görünümünde okunur mu?
 * NhoAdmin `yardim/belge.go` `ProgramaUygun` aynası: `program:`, `paket:` ve
 * `modul:` satırlarının her biri ayrı süzgeçtir. Etiketli belgenin
 * gerektirdiği kapsam eksikse (paket verilmemişse de) görünüm kapalıdır.
 * Bu istemci sunumu TicariCore'da erişim hakkı üretmez.
 */
export function belgeProgramaUygun(belirtecler: readonly string[], bits: number | null | undefined, modulBelirtecleri: readonly string[] = [], moduller?: readonly string[], paketBelirtecleri: readonly string[] = [], paket?: string): boolean {
  if (belirtecler.length > 0 && (programBilinmiyor(bits) || !belirtecler.some((k) => (bits! & (PROGRAM_KODLARI[k] ?? 0)) !== 0))) return false
  if (paketBelirtecleri.length > 0 && (paket === undefined || !paketBelirtecleri.includes(paket))) return false
  if (modulBelirtecleri.length > 0) return modulBelirtecleri.some((m) => moduller?.includes(m) ?? false)
  return true
}
