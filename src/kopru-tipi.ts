// Köprü yüzeyinin tipi (Y2): ekranın ana süreçle konuştuğu kapalı liste.
// Köprü (`electron/kopru/index.ts`) bu arayüzü `window.hizlipos` olarak
// açar; ana süreç kanalları `electron/ana/kanallar*.ts`'tedir.

export interface HamRpcIstegi {
  yol: string
  basliklar: Array<[string, string]>
  govde: Uint8Array
  anonim: boolean
}

export type HamRpcSonucu =
  | { tur: 'yanit'; durum: number; basliklar: Array<[string, string]>; govde: Uint8Array; sonBasliklar: Array<[string, string]> }
  | { tur: 'ag'; mesaj: string }

export type AdresSonucu =
  | { durum: 'dogrulandi'; origin: string; firmaUid: string; degisti: boolean }
  | { durum: 'bicim' | 'bilinmeyen' | 'erisilemiyor' | 'gecersiz'; neden: string }

/**
 * Tanım dosyasındaki (`.env`) firma adresinin durumu. `tanimsiz`: dosya ya da `sunucu`
 * anahtarı yok; öteki retler adresin firma kimliği işlemiyle doğrulanamamasıdır (G44).
 */
export type SunucuDurumu =
  | { durum: 'dogrulandi'; origin: string; firmaUid: string; dosya: string }
  | { durum: 'tanimsiz'; neden: string; dosya: string | null; aranan: string[] }
  | { durum: 'bicim' | 'bilinmeyen' | 'erisilemiyor' | 'gecersiz'; neden: string; dosya: string }

export interface OturumBilgisi {
  origin: string | null
  firmaUid: string | null
  acik: boolean
}

export interface DepoDurumu {
  saglam: boolean
  neden: string
  yol: string
}

export interface HataRaporu {
  tur: string
  mesaj: string
  yer: string
  yigin: string
}

export type AnaOlay =
  | { tur: 'oturum-dustu'; neden: 'reddedildi' | 'yenilenemedi' }
  | { tur: 'oturum-yenilendi' }
  | { tur: 'adres-degisti' }
  | { tur: 'musteri-ekrani-kapandi' }
  | { tur: 'program-kapaniyor' }
  /** İşletim sisteminin kapat düğmesi: ekran kapanış bekçisini sorar, onaylarsa programiKapat çağırır. */
  | { tur: 'kapanis-istegi' }

export interface YaziciBilgisi {
  ad: string
  varsayilan: boolean
}

export interface SeriPortBilgisi {
  yol: string
  aciklama: string
}

export interface MusteriEkraniDurumu {
  acik: boolean
  ikinciMonitor: boolean
}

export interface HizliPosKoprusu {
  rpc: {
    ilet(istek: HamRpcIstegi): Promise<HamRpcSonucu>
  }
  oturum: {
    /** Tanım dosyasındaki firma adresinin doğrulanmış durumu (açılışta bir kez okunur). */
    sunucu(): Promise<SunucuDurumu>
    /** Tanım dosyasını yeniden okur ve adresi yeniden doğrular. */
    sunucuYenile(): Promise<SunucuDurumu>
    bilgi(): Promise<OturumBilgisi>
    kapat(): Promise<void>
    guvenilirCihaziUnut(): Promise<void>
    /** "Şifreyi kaydet": saklama yapılabilir mi, bu kullanıcının kayıtlı şifresi var mı (şifre inmez). */
    sifreKaydi(kullanici: string): Promise<{ kullanilabilir: boolean; kayitli: boolean }>
    /** Sonraki girişte şifre kaydedilsin (true) ya da kayıt silinsin (false); boş şifreli giriş kaydı kullanır. */
    sifreKaydet(kaydet: boolean): Promise<void>
  }
  depo: {
    durum(): Promise<DepoDurumu>
    ayarOku(anahtar: string): Promise<string | null>
    ayarYaz(anahtar: string, deger: string | null): Promise<void>
    ayarlar(onek: string): Promise<Record<string, string>>
    sepetYaz(sekme: string, govde: string | null): Promise<void>
    sepetler(): Promise<Array<{ sekme: string; govde: string }>>
  }
  hata: {
    bildir(rapor: HataRaporu): Promise<void>
  }
  gunluk: {
    yaz(duzey: 'bilgi' | 'uyari' | 'hata', konu: string, metin: string): Promise<void>
  }
  pencere: {
    tamEkran(acik: boolean): Promise<void>
    programiKapat(): Promise<void>
    kucult(): Promise<void>
    /** Windows ekran klavyesini (osk.exe) açar; açılamazsa nedenle reddeder. */
    ekranKlavyesiAc(): Promise<void>
    musteriEkraniAc(): Promise<MusteriEkraniDurumu>
    musteriEkraniKapat(): Promise<void>
    /** Müşteri ekranına görünüm verisi gönderir (JSON). */
    musteriEkraniGonder(veri: string): Promise<void>
  }
  yazici: {
    listele(): Promise<YaziciBilgisi[]>
    /** Ham baytı yazıcıya gönderir. hedef: `ag:<host>:<port>`, `windows:<ad>`, `seri:<yol>:<baud>`. */
    hamGonder(hedef: string, veri: Uint8Array): Promise<void>
    /** HTML'i sessizce sistem yazıcısına basar (WindowsCizimi, A4). */
    htmlBas(yazici: string, html: string, secenek: string): Promise<void>
    /** HTML'den PDF üretir. */
    pdfUret(html: string, secenek: string): Promise<Uint8Array>
    /** PDF'i kullanıcının seçtiği yere kaydeder. */
    pdfKaydet(onerilenAd: string, veri: Uint8Array): Promise<boolean>
    /** PDF'i geçici dosyaya yazıp sistemin görüntüleyicisiyle açar. */
    pdfAc(ad: string, veri: Uint8Array): Promise<void>
  }
  dosya: {
    /** Dosyayı kullanıcının seçtiği yere kaydeder; vazgeçilirse false. uzanti: 'csv', 'xlsx', 'xml'… */
    kaydet(onerilenAd: string, veri: Uint8Array, uzanti: string): Promise<boolean>
  }
  seri: {
    listele(): Promise<SeriPortBilgisi[]>
    /** Porta bayt yazar (gösterge, çekmece, terazi sıfırlama). */
    yaz(yol: string, baud: number, veri: Uint8Array): Promise<void>
    /** Porttan bir çerçeve okur: satır sonuna, 64 karaktere ya da 1,5 sn'ye kadar. */
    cerceveOku(yol: string, baud: number): Promise<string>
  }
  sistem: {
    surum(): Promise<string>
    platform(): Promise<string>
  }
  olayDinle(dinleyici: (olay: AnaOlay) => void): () => void
  /** Yalnız müşteri ekranı penceresi: ana pencereden gelen görünüm verisi. */
  musteriVeriDinle(dinleyici: (veri: string) => void): () => void
}

declare global {
  interface Window {
    hizlipos: HizliPosKoprusu
  }
}
