import { YETKI_SECENEKLERI, YENI_YETKI_KODLARI } from './yetki-secenekleri'
/**
 * Yetki kataloğu — KOD tabanlı (TicariCore constant/user_permissions.go ile aynı).
 *
 * Kayıtta users.permissions bu kodların JSON dizisidir: `["partner.read",
 * "invoice.write"]`. Eski bit dizisi ve sıra numarası kalktı: iki head'in
 * listeleri birbirinden kaymıştı, sunucu hiçbirini denetlemiyordu. Artık
 * sunucu her istekte kodu denetler (interceptor.YetkiKapisi); arayüz aynı
 * kodla menüyü ve düğmeleri gizler — ikisi tek kataloğu okur.
 *
 * Katalog LİSTESİ (kategori + etiket) sunucudan gelir
 * (YonetimServisi.YetkiKatalogListele, bkz. api/kullanici.ts yetkiKatalogu);
 * burada yalnız kodların TİPLİ adları durur — kod içinde `can(Yetki.FaturaYaz)`
 * yazılabilsin, yazım hatası derlemede yakalansın.
 *
 * Roller: Admin ve mağaza yöneticisi her yetkiye sahiptir; katalog yalnız
 * Personel rolüne uygulanır.
 */

export const Yetki = {
  UrunListele: 'product.list',
  /** Kart düzeltme (UrunServisi/Guncelle). Kartın fiyatı ayrı izindir: UrunFiyat. */
  UrunDuzelt: 'product.update',
  /** Fiyat listesi satırı yazma (ListeFiyatiServisi/Guncelle). */
  FiyatListesiDuzelt: 'price_list.update',
  FiyatListesiYonet: 'price_list.create|price_list.update|price_list.bulk',
  PosGunlukRapor: 'pos.daily_report',
  MusteriOku: 'customer.list',
  MusteriEkle: 'customer.create',
  MusteriDuzelt: 'customer.update',
  TedarikciOku: 'supplier.list',
  TedarikciEkle: 'supplier.create',
  TedarikciDuzelt: 'supplier.update',
  PersonelOku: 'personnel.list',
  PersonelEkle: 'personnel.create',
  PersonelDuzelt: 'personnel.update',
  BayiOku: 'dealer.list',
  BayiEkle: 'dealer.create',
  BayiDuzelt: 'dealer.update',
  PazaryeriOku: 'marketplace.list',
  PazaryeriEkle: 'marketplace.create',
  PazaryeriDuzelt: 'marketplace.update',
  HizmetOku: 'service.list',
  HizmetEkle: 'service.create',
  HizmetDuzelt: 'service.update',
  MasrafOku: 'expense.list',
  MasrafEkle: 'expense.create',
  MasrafDuzelt: 'expense.update',
  KasaOku: 'cash.list',
  KasaEkle: 'cash.create',
  KasaDuzelt: 'cash.update',
  BankaOku: 'bank.list',
  BankaEkle: 'bank.create',
  BankaDuzelt: 'bank.update',

  CariOku: 'partner.read',
  CariYaz: 'partner.write',
  CariSil: 'partner.delete',
  CariBakiye: 'partner.balance',

  UrunOku: 'product.read',
  UrunYaz: 'product.write',
  UrunSil: 'product.delete',
  UrunMaliyet: 'product.cost',
  /** Kartın temel fiyatını yazmak (TemelFiyatServisi/Guncelle) ve fiyat alanları. */
  UrunFiyat: 'product.price',

  StokOku: 'stock.read',
  StokYaz: 'stock.write',
  StokSil: 'stock.delete',
  StokSayim: 'stock.count',

  FaturaOku: 'invoice.read',
  FaturaYaz: 'invoice.write',
  FaturaSil: 'invoice.delete',
  /** Fatura iptali (VOID) — silmeden ayrı insan izni. */
  FaturaIptal: 'invoice.void',

  IrsaliyeOku: 'despatch.read',
  IrsaliyeYaz: 'despatch.write',
  IrsaliyeSil: 'despatch.delete',

  SiparisOku: 'order.read',
  SiparisYaz: 'order.write',
  SiparisSil: 'order.delete',
  /** Siparişten fatura kesme. */
  SiparisFaturala: 'order.invoice',

  TeklifOku: 'offer.read',
  TeklifYaz: 'offer.write',
  TeklifSil: 'offer.delete',

  OdemeOku: 'payment.read',
  OdemeYaz: 'payment.write',
  OdemeVirman: 'payment.transfer',
  OdemeSil: 'payment.delete',
  HesapYaz: 'account.write',

  CekSenetOku: 'check.read',
  CekSenetYaz: 'check.write',
  /** Bordro iptali — ayrı yetki. */
  CekSenetIptal: 'check.void',

  MuhasebeOku: 'ledger.read',
  MuhasebeYaz: 'ledger.write',

  RaporOku: 'report.read',

  PosVardiya: 'pos.session',
  PosKurulum: 'pos.setup',
  /** Kasa satışında indirim — fiyat listesi iskontosu kaydını eklemek dahil. */
  PosIndirim: 'pos.discount',

  EBelgeOku: 'einvoice.read',
  EBelgeGonder: 'einvoice.send',

  TanimYaz: 'catalog.write',
  KanalOku: 'channel.read',
  KanalYaz: 'channel.write',

  TaslakYaz: 'draft.write',
  AktarimYaz: 'import.write',
  RandevuYaz: 'appointment.write',
  YapayZeka: 'ai.use',
  DosyaYaz: 'file.write',

  /** Drive (G66): listele, ara, indir, önizle, depolama, yıldız. */
  DriveOku: 'drive.read',
  /** Yükle, klasör aç, yeniden adlandır, renk, taşı, çöpten geri al. */
  DriveYaz: 'drive.write',
  /** Çöpe at, çöpten kalıcı sil, çöpü boşalt. */
  DriveSil: 'drive.delete',
  /** Paylaşım bağlantısı oluştur, değiştir, kaldır, gönder; erişim günlüğü. */
  DrivePaylas: 'drive.share',
} as const

/**
 * "Başka mağaza adına evrak" izni (G21, katalog kategorisi "Belge"). Rol
 * kuralı `can`'dan farklıdır: Admin her zaman taşır, mağaza yöneticisi dahil
 * diğer roller yalnız açıkça atanmış izinle — sunucunun kuralıyla aynı
 * (core.BaskaMagazaIzniVar). Bu yüzden `can` ile değil
 * `baskaMagazaEvrakIzniVar` ile sorulur.
 */
export const BASKA_MAGAZA_EVRAK_IZNI = 'document.other_store'

/** Kullanıcı belge başlığında başka mağaza seçebilir mi (görünürlük; kapı sunucudadır). */
export function baskaMagazaEvrakIzniVar(rolTipi: number, yetkilerJson?: string | null): boolean {
  return rolTipi === 1 || parseYetkiler(yetkilerJson).has(BASKA_MAGAZA_EVRAK_IZNI)
}

/** Kayıttaki JSON kod dizisini kümeye çevirir; eski/bozuk biçim boş küme. */
export function parseYetkiler(json?: string | null): Set<string> {
  const set = new Set<string>()
  if (!json || !json.trim().startsWith('[')) return set
  try {
    const arr = JSON.parse(json) as unknown
    if (Array.isArray(arr)) for (const k of arr) if (typeof k === 'string' && k.includes('.')) set.add(k)
  } catch {
    /* geçersiz JSON → boş */
  }
  return set
}

/** Kod kümesini kayıt biçimine (sıralı JSON dizi) çevirir. */
export function serializeYetkiler(kodlar: Iterable<string>): string {
  return JSON.stringify([...new Set(kodlar)].sort())
}

/**
 * Kullanıcı için yetki değerlendiricisi: Admin ve mağaza yöneticisi (rol 1, 2)
 * her şeyi yapar; Personel (3) yalnız kümedeki kodları. Sunucu aynı kuralı
 * uygular — burası gösterim içindir, güvenlik sınırı değildir.
 */
export function yetkiDegerlendirici(rolTipi: number, yetkilerJson?: string | null): (kod: string) => boolean {
  if (rolTipi === 1 || rolTipi === 2) return () => true
  const kume = parseYetkiler(yetkilerJson)
  return (kod: string) => kod.split('|').some((tek) => YENI_YETKI_KODLARI.has(tek) ? kume.has(tek) : (YETKI_SECENEKLERI[tek] ?? []).some((k) => kume.has(k)))
}
