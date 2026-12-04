#!/usr/bin/env node
// Metin dönüştürücü (docs/kilavuz/mimari.md §Metinler): Hızlı Satış Programı'nın
// Strings.resx dosyalarını okur, HizliPOS'ta kalan ekranların anahtarlarını
// src/metin/tr.json'a yazar.
//
//   node araclar/metin-donustur.mjs [--kaynak <Hızlı Satış kök dizini>] [--cikti <tr.json>]
//
// Kaynak varsayılanı: ../nhohesap/hizlisatis (çatıdaki yan klon).
// Marka (Y9): eski ürünün adı bu dosyada düz yazılmaz; bekçinin işlevi
// kullanılır. Markalı bir değer ESLEME tablosunda yoksa dönüştürücü HATA verip
// durur.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { iceriyorMu } from './marka-bekcisi.mjs';

const KOK = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const KABUK_RESX = 'Kabuk/Localization/Strings.resx';
export const SET_RESX = 'BilesenSeti/BilesenSeti.Controls/Localization/Strings.resx';
/** Bileşen seti anahtarlarının önü (Kabuk anahtarlarıyla çakışmaz). */
export const SET_ONEKI = 'tb.';

// ---------------------------------------------------------------------------
// Dışlama listesi. Anahtarlar noktalı parçalardır; önek eşleşmesi parça
// sınırındadır (`Drive` yalnız `Drive` ve `Drive.…` anahtarlarını yakalar,
// `DriveX`i değil). Her satır resx'te gözle doğrulanmıştır. Emin olunmayan
// anahtar TUTULUR: fazla anahtar zarar vermez, eksik anahtar ekranı bozar.
// Çıkan özelliklerin kaynağı: docs/kilavuz/kapsam.md ve Y10.
// ---------------------------------------------------------------------------

/**
 * Dışlanan bir önekin içinde olup HizliPOS'ta kullanılan anahtarlar: evrak ve
 * makbuz tasarımcısının özellik ızgarası etiket tasarımcısının adlarını paylaşır.
 */
export const KORUNAN_ONEKLER = ['EtiketTasarim.Oz', 'EtiketTasarim.Yazici'];

/** Kabuk anahtarları: [önek, neden]. */
export const DISLANAN_ONEKLER = [
  // Yazarkasa (ÖKC), InPOS ve cihaz penceresi
  ['Okc', 'yazarkasa'],
  ['OkcEsleme', 'yazarkasa KDV eşlemesi'],
  ['Yazarkasa', 'yazarkasa'],
  ['Cihaz', 'cihaz ayarları penceresi (yazarkasa, lisans)'],
  ['Panel.Lisans', 'cihaz penceresi: lisans paneli'],
  ['Panel.Yazarkasa', 'cihaz penceresi: yazarkasa paneli'],
  ['Cmd.Okc', 'yazarkasa komutları'],
  ['Cmd.OkcSatis', 'yazarkasa satış sonlandırma'],
  ['Cmd.Satis.Baslat', 'yazarkasa satış komutu'],
  ['Cmd.Satis.UrunEkle', 'yazarkasa satış komutu'],
  ['Cmd.Satis.SonKalemSil', 'yazarkasa satış komutu'],
  ['Cmd.Satis.Iptal', 'yazarkasa satış komutu'],
  ['Cmd.Ayar.Cihaz', 'cihaz ayarları (yazarkasa, lisans)'],
  ['Cmd.Gunluk', 'cihaz penceresi günlüğü'],
  ['Cekmece.Oge.yazarKasa', 'yazarkasa menü öğesi'],
  ['Cekmece.Oge.inpos', 'InPOS menü öğesi'],
  ['Satis.KdvDepartmansiz', 'yazarkasadan satılamaz iletisi'],
  ['Satis.FisBasildiKilit', 'yazarkasa fiş kilidi'],
  ['Satis.CihazIsaretiKilit', 'yazarkasa gönderim işareti'],
  ['Sonlandirma.CihazSonucu', 'yazarkasa sonucu'],
  ['Sonlandirma.Asama.Yazarkasada', 'yazarkasa aşaması'],
  ['Tahsilat.FisBasildiYenidenDene', 'yazarkasa fişi'],
  ['Tahsilat.Faturali.Ipucu', 'yazarkasa fatura bilgi fişi'],
  ['Durum.OkcsizSatis', 'ÖKC\'siz satış göstergesi'],

  // Lisans, cihaz belgesi, cihaz anahtarı
  ['Lisans', 'lisans / cihaz belgesi'],
  ['Cmd.Lisans', 'lisans komutları'],

  // Etiket
  ['Etiket', 'etiket'],
  ['EtiketTasarim', 'etiket tasarımcısı'],
  ['ElTerminal', 'el terminali çağırma (etiket)'],
  ['Cmd.Islem.EtiketListesi', 'etiket listesi'],
  ['Cmd.Ayar.EtiketTasarimcisi', 'etiket tasarımcısı'],
  ['Cmd.Yazici.EtiketTest', 'etiket yazıcı sınaması'],
  ['Cmd.Yazici.EtiketDurum', 'etiket yazıcı durumu'],
  ['Cekmece.Oge.etiketListesi', 'etiket listesi'],
  ['Cekmece.Oge.etiketTasarimcisi', 'etiket tasarımcısı'],
  ['Category.EtiketSablon', 'etiket tasarımı özellik grubu'],
  ['Category.EtiketOlcu', 'etiket tasarımı özellik grubu'],
  ['Type.LazerNesnesi', 'etiket nesnesi'],
  ['Type.LazerOzelNesnesi', 'etiket nesnesi'],
  ['Type.BarkodYaziciNesnesi', 'etiket nesnesi'],
  ['Yazici.EtiketBaslik', 'barkod (etiket) yazıcısı'],
  ['Yazici.EtiketSistemBaslik', 'barkod (etiket) yazıcısı'],
  ['Yazici.EtiketSistem', 'barkod (etiket) yazıcısı'],
  ['Yazici.EtiketCizimiTest', 'barkod (etiket) yazıcısı'],
  ['Yazici.Ortam', 'etiket ortamı (boşluklu/siyah işaret/sürekli)'],
  ['Yazici.Dil.Zpl', 'etiket yazıcı dili'],
  ['Yazici.Dil.Cpcl', 'etiket yazıcı dili'],
  ['Yazici.Dil.Tspl', 'etiket yazıcı dili'],
  ['Yazici.Alan.EtiketGen', 'etiket ölçüsü'],
  ['Yazici.Alan.EtiketBoy', 'etiket ölçüsü'],
  ['Yazici.Alan.EtiketOlcu', 'etiket ölçüsü'],
  ['Yazici.Alan.Bosluk', 'etiket boşluğu'],
  ['Yazici.Not.EtiketCizimi', 'etiket çizimi notu'],

  // Vardiya
  ['Vardiya', 'vardiya'],
  ['VardiyaGecmisi', 'vardiya geçmişi'],
  ['VardiyaRapor', 'vardiya kasa raporu'],
  ['Cmd.Islem.Vardiya', 'vardiya'],
  ['Cmd.Rapor.VardiyaGecmisi', 'vardiya geçmişi'],
  ['Cmd.Rapor.VardiyaKasaRaporu', 'vardiya kasa raporu'],
  ['Cekmece.Vardiya', 'vardiya'],
  ['Cekmece.Oge.vardiyaKasaRaporu', 'vardiya kasa raporu'],
  ['Cekmece.Oge.vardiyaGecmisi', 'vardiya geçmişi'],
  ['Rapor.VardiyaGecmisi', 'vardiya geçmişi'],
  ['Rapor.VardiyaKasaRaporu', 'vardiya kasa raporu'],
  ['Rapor.VardiyaSecimi', 'vardiya'],
  ['Rapor.VardiyaYok', 'vardiya'],
  ['Rapor.VardiyaXRaporu', 'vardiya'],

  // Hibrit, senkron, kuyruk, bekleyen satışlar, çevrimdışı mutabakat
  ['Kuyruk', 'satış kuyruğu'],
  ['Cmd.Senkron', 'eşitleme komutları'],
  ['Cekmece.Oge.bekleyenSatislar', 'bekleyen satışlar'],
  ['Cekmece.Oge.degisenleriCek', 'eşitleme'],
  ['Cekmece.Oge.tumunuCek', 'eşitleme'],
  ['Durum.Cevrimdisi', 'çevrimdışı durumu'],
  ['Durum.Kuyruk', 'satış kuyruğu durumu'],
  ['Durum.SonSenkron', 'eşitleme durumu'],
  ['Durum.SonTamSenkron', 'eşitleme durumu'],
  ['Durum.SenkronHatasi', 'eşitleme durumu'],
  ['Satis.Kuyruklandi', 'kuyruğa alınan satış'],
  ['Degisim.Kuyruklandi', 'kuyruğa alınan değişim'],
  ['Gerekce.Kuyrukta', 'kuyruğa alınan silme izi'],
  ['Kur.CevrimdisiBekliyor', 'çevrimdışı kur bekleme'],
  ['Kupon.Cevrimdisi', 'çevrimdışı kupon'],
  ['Aski.Cevrimdisi', 'çevrimdışı askı'],
  ['Aski.EkleCevrimdisi', 'çevrimdışı askı'],
  ['UrunListe.Cevrimdisi', 'çevrimdışı ürün kopyası'],
  ['UrunListe.FiltreCevrimdisi', 'çevrimdışı ürün kopyası'],
  ['UrunKarti.MevcutCevrimdisi', 'çevrimdışı ürün kopyası'],
  ['CariHesap.MusteriCevrimdisi', 'çevrimdışı müşteri kopyası'],
  ['FiyatListesi.Cevrimdisi', 'çevrimdışı fiyat listesi'],
  ['FiyatListesi.MusteriCevrimdisi', 'çevrimdışı fiyat listesi'],
  ['FiyatListesi.Neden.DEMETTE_YOK', 'çevrimdışı fiyat demeti'],
  ['FiyatListesi.DemetYok', 'çevrimdışı fiyat demeti'],
  ['FiyatListesi.DemetteYok', 'çevrimdışı fiyat demeti'],
  ['FiyatListesi.DemetOzet', 'çevrimdışı fiyat demeti'],
  ['FiyatListesi.DemetOzetEski', 'çevrimdışı fiyat demeti'],
  ['FiyatListesi.DemetOzetYok', 'çevrimdışı fiyat demeti'],
  ['Ayar.CalismaModu', 'çevrimiçi/hibrit/çevrimdışı çalışma kipi'],
  ['Enum.CalismaModu', 'çalışma kipi seçenekleri'],
  ['Ayar.DegisiklikAraligi', 'eşitleme aralığı'],
  ['Ayar.TamTazelemeAraligi', 'eşitleme aralığı'],
  ['Enum.DegisiklikAraligi', 'eşitleme aralığı seçenekleri'],
  ['Enum.TamTazelemeAraligi', 'eşitleme aralığı seçenekleri'],

  // Dosyadan Aktar ve aktarım
  ['Aktar', 'Dosyadan Aktar'],
  ['UrunAktar', 'ürün aktarımı'],
  ['Cmd.Ayar.DosyadanAktar', 'Dosyadan Aktar'],
  ['Cekmece.Oge.dosyadanAktar', 'Dosyadan Aktar'],
  ['Cekmece.Oge.aktarMusteri', 'aktarım'],
  ['Cekmece.Oge.aktarBayi', 'aktarım'],
  ['Cekmece.Oge.aktarPersonel', 'aktarım'],
  ['Cekmece.Oge.aktarPazaryeri', 'aktarım'],
  ['Cekmece.Oge.aktarUrun', 'aktarım'],
  ['Cekmece.Oge.aktarUrunGuncelle', 'aktarım'],
  ['Cekmece.Oge.aktarUrunKodu', 'aktarım'],
  ['Cekmece.Oge.aktarBarkod', 'aktarım'],
  ['Cekmece.Oge.aktarUreticiKodu', 'aktarım'],
  ['Cekmece.Oge.aktarUrunResmi', 'aktarım'],

  // Sayım
  ['Sayim', 'sayım'],
  ['Sayimlar', 'sayımlar listesi'],
  ['SayimFarki', 'sayım farkı raporu'],
  ['Cmd.Islem.Sayim', 'sayım'],
  ['Cmd.Islem.SayimYonetimi', 'sayım yönetimi'],
  ['Cmd.Rapor.Sayimlar', 'sayımlar'],
  ['Cmd.Rapor.SayimFarki', 'sayım farkı'],
  ['Cmd.Ayar.Sayim', 'sayım ayarı'],
  ['Cekmece.Oge.sayimlar', 'sayımlar'],
  ['Cekmece.Oge.sayim', 'sayım'],
  ['Cekmece.Oge.sayimYonetimi', 'sayım yönetimi'],
  ['Cekmece.Oge.sayimAyarlari', 'sayım ayarı'],
  ['Cekmece.Oge.sayimFarki', 'sayım farkı'],
  ['Rapor.SayimFarki', 'sayım farkı raporu'],

  // Drive
  ['Drive', 'Drive'],
  ['Cmd.Ayar.Drive', 'Drive'],
  ['Cekmece.Oge.drive', 'Drive'],
  ['MagazaKarti.DrivePaylas', 'Drive paylaşımı'],
  ['UrunDetayPaneli.GorselDrive', 'Drive\'dan resim seç'],
  ['UrunKarti.GorselDrive', 'Drive\'dan resim seç'],

  // Ürün resmi (fiş/evrak tasarımındaki logo/resim öğesi KALIR)
  ['UrunResmi', 'ürün resmi'],
  ['ResimDuzenle', 'ürün resmi düzenleme'],
  ['Cmd.Ayar.UrunResmi', 'ürün resmi'],
  ['UrunKarti.Gorsel', 'ürün kartı görseli'],
  ['UrunKarti.GorselCevrimdisi', 'ürün kartı görseli'],
  ['UrunKarti.GorselIpucu', 'ürün kartı görseli'],
  ['UrunKarti.PanoErisilemedi', 'ürün resmi yapıştırma'],
  ['UrunKarti.PanodaResimYok', 'ürün resmi yapıştırma'],
  ['UrunDetayPaneli.GorselYukle', 'ürün görseli'],
  ['UrunDetayPaneli.GaleriBos', 'ürün görsel galerisi'],
  ['UrunDetayPaneli.GaleriNotuBos', 'ürün görsel galerisi'],
  ['UrunDetayPaneli.GaleriNotuTanimli', 'ürün görsel galerisi'],
  ['UrunDetayPaneli.GorseliSil', 'ürün görseli'],
  ['UrunDetayPaneli.Gorseller', 'ürün görselleri'],
  ['UrunDetayPaneli.GorselEklendi', 'ürün görseli'],
  ['UrunDetayPaneli.GorselEklendiCoklu', 'ürün görseli'],
  ['UrunDetayPaneli.GorselEklenemedi', 'ürün görseli'],
  ['UrunDetayPaneli.GorselSilinemedi', 'ürün görseli'],
  ['TusDuzeni.ResimBoyu', 'hızlı tuş resim seçeneği'],
  ['Category.TusDuzeni.Resim', 'hızlı tuş resim seçenekleri'],

  // Güncelleme
  ['Hakkinda.Guncelleme', 'güncelleme (Y8)'],
  ['Hakkinda.Denetle', 'güncelleme (Y8)'],
  ['Hakkinda.IndirKur', 'güncelleme (Y8)'],
  ['Hakkinda.DenetlenmediMetni', 'güncelleme (Y8)'],
  ['Hakkinda.Denetleniyor', 'güncelleme (Y8)'],
  ['Hakkinda.GuncelMetni', 'güncelleme (Y8)'],
  ['Hakkinda.YenidenYayinMetni', 'güncelleme (Y8)'],
  ['Hakkinda.YeniSurumMetni', 'güncelleme (Y8)'],
  ['Hakkinda.DenetlenemediMetni', 'güncelleme (Y8)'],
  ['Hakkinda.Indiriliyor', 'güncelleme (Y8)'],
  ['Hakkinda.KurulumBasliyor', 'güncelleme (Y8)'],
  ['Hakkinda.IndirmeHatasi', 'güncelleme (Y8)'],
  ['Hakkinda.AcikSepet', 'güncelleme (Y8)'],
  ['Hakkinda.YalnizWindows', 'güncelleme (Y8)'],
  ['Hakkinda.KurulumBaslamadi', 'güncelleme (Y8)'],
  ['Hakkinda.Site', 'hakkında yalnız sürüm numarası gösterir (docs/kilavuz/kapsam.md)'],
  ['Bant.HakkindaIpucu', 'güncelleme rozeti ipucu'],
  ['Bant.YenidenYayin', 'güncelleme rozeti'],
  ['Bant.YeniSurum', 'güncelleme rozeti'],

  // Kaldırılan raporlar (yalnız Günlük Kasa Raporu kalır)
  ['Cmd.Islem.PosEvraki', 'POS Evrakı listesi'],
  ['Cmd.Islem.EBelgeGonder', 'e-Belge Gönder listesi'],
  ['Cekmece.Oge.posEvraki', 'POS Evrakı listesi'],
  ['Cekmece.Oge.eBelgeGonder', 'e-Belge Gönder listesi'],
  ['Cmd.Rapor.KasaRaporuArsivi', 'Kasa Raporu Arşivi'],
  ['Cekmece.Oge.kasaRaporuArsivi', 'Kasa Raporu Arşivi'],
  ['Rapor.KasaRaporuArsivi', 'Kasa Raporu Arşivi'],
  ['UrunHareket', 'Ürün Hareket'],
  ['UrunHareketGenel', 'Ürün Hareket (genel)'],
  ['Cmd.Rapor.UrunHareket', 'Ürün Hareket'],
  ['Cmd.Rapor.UrunHareketGenel', 'Ürün Hareket (genel)'],
  ['Cekmece.Oge.urunHareketRaporu', 'Ürün Hareket'],
  ['Cekmece.Oge.urunHareketGenelRaporu', 'Ürün Hareket (genel)'],
  ['Rapor.UrunHareket', 'Ürün Hareket'],
  ['Rapor.UrunHareketGenel', 'Ürün Hareket (genel)'],
  ['Silinen', 'Silinenler'],
  ['Cmd.Rapor.Silinenler', 'Silinenler'],
  ['Cekmece.Oge.silinenler', 'Silinenler'],
  ['Rapor.Silinenler', 'Silinenler'],
  ['Denetim', 'Denetim Kayıtları'],
  ['Cmd.Rapor.DenetimKayitlari', 'Denetim Kayıtları'],
  ['Cekmece.Oge.denetimKayitlari', 'Denetim Kayıtları'],
  ['Rapor.DenetimKayitlari', 'Denetim Kayıtları'],
  ['Cmd.Rapor.UrunKarlilik', 'Ürün Kârlılık'],
  ['Cmd.Rapor.KanalKarlilik', 'Kanal Kârlılık'],
  ['Cekmece.Oge.urunKarlilik', 'Ürün Kârlılık'],
  ['Cekmece.Oge.kanalKarlilik', 'Kanal Kârlılık'],
  ['Rapor.UrunKarlilik', 'Ürün Kârlılık'],
  ['Rapor.UrunKarlilikBaslik', 'Ürün Kârlılık'],
  ['Rapor.KanalKarlilik', 'Kanal Kârlılık'],
  ['StokDeger', 'Stok Değerleme'],
  ['Cmd.Rapor.StokDegerleme', 'Stok Değerleme'],
  ['Cekmece.Oge.stokDegerleme', 'Stok Değerleme'],
  ['Rapor.StokDegerleme', 'Stok Değerleme'],
  // Sunucu ayarları penceresi yoktur: firma adresi tanım dosyasından (.env) okunur (Y2).
  ...['Baslik', 'Aciklama', 'AltBaslik', 'Serit', 'Slogan', 'SloganVurgu', 'Adim1', 'Adim2', 'Adim3', 'Bilgi', 'AdresBos',
    'Dogrulaniyor', 'Adres', 'AdresOrnek', 'Dene', 'Deneniyor', 'Basarili', 'Reddetti', 'AdresGecersiz', 'DogrulamaGerekli',
  ].map((k) => ['Sunucu.' + k, 'sunucu ayarları penceresi yok; adres tanım dosyasında']),
  ['Cmd.Sunucu', 'sunucu ayarları komutu yok'],
  ['Durum.SunucuYok', 'sunucu ayarları penceresi yok'],
  ['Giris.SunucuAyarlanmadi', 'adres tanım dosyasında; HizliPOS kendi iletisini taşır'],
  // Yönetim ayarları HizliPOS'ta yoktur: Genel Ayarlar (abonelik, gün sonu raporu dahil), Mağaza Düzenle,
  // Kullanıcılar, Onay Kodu ve e-Fatura ayarları.
  ...['GenelAyar', 'MagazaKarti', 'GunSonu', 'Smtp', 'Kullanicilar', 'YetkiSecici', 'OnayKodu', 'Abonelik', 'EBelgeGonder'].map((o) => [o, 'yönetim ayarı ya da e-Belge gönderimi yok']),
  ...['Cmd.Ayar.Genel', 'Cmd.Ayar.Abonelik', 'Cmd.Ayar.Magaza', 'Cmd.Ayar.OnayKodu', 'Cmd.Ayar.GunSonuRaporu', 'Cmd.Ayar.EBelge', 'Cmd.Islem.Kullanicilar',
    'Cekmece.Oge.genelAyarlar', 'Cekmece.Oge.magazaDuzenle', 'Cekmece.Oge.kullanicilar', 'Cekmece.Oge.onayKodu', 'Cekmece.Oge.eBelge',
  ].map((k) => [k, 'yönetim ayarı komutu yok']),
  // e-Belge gönderilmez: faturalı satış ve gönderim düğmesi yoktur.
  ...['Tahsilat.Faturali', 'Sonlandirma.Asama.EBelge', 'Satis.EBelgePenceresiAcilamadi', 'BelgeFormu.EBelgeKirli'].map((k) => [k, 'e-Belge gönderimi yok']),
  // Sabit sekmeler (Kasa 1, Kasa 2, İade): yeni sepet, sekme kapatma ve değişim (satışa bağlama) yoktur.
  ...['Degisim', 'Cmd.Satis.SatisaBagla', 'Cmd.Satis.BagiCoz', 'Cmd.Satis.YeniSepet', 'Satis.SatisaBagla', 'Satis.SatisaBaglaIpucu', 'Satis.BagiCoz',
    'Satis.BagiCozIpucu', 'Sonlandirma.DegisimSuruyor', 'Tahsilat.DegisimFisi', 'Tahsilat.DegisimTahsilat', 'Tahsilat.DegisimOdeme',
    'Tahsilat.DegisimDenk', 'Tahsilat.TahsilEdilecek', 'Tahsilat.MusteriyeOdenecek', 'Tahsilat.FarkYok', 'Ayar.DegisimFisiBas',
    'PosEvraki.DegisimFisi', 'PosEvraki.DegisimFisiIade', 'Cmd.Ayar.DegisimFisiDizayn', 'Cekmece.Oge.degisimFisiDizayn',
    'FisTasarim.Baslik.Degisim', 'FisTasarim.Cip.Degisim', 'Bant.YeniSepet', 'Bant.Iade', 'Bant.SekmeKapat', 'Gerekce.SekmeKapat',
  ].map((k) => [k, 'sabit sekmeler; değişim yok']),
];

/** Bileşen seti anahtarları (`tb.` öneki olmadan): [önek, neden]. */
export const SET_DISLANAN_ONEKLER = [
  ['Ai', 'asistan (G46 istisnası)'],
  ['Sayim', 'sayım kapsamı'],
  ['Pivot', 'pivot ızgara; HizliPOS ekranlarında kullanılmaz'],
];

// ---------------------------------------------------------------------------
// Marka ve program adı tablosu. Eski ürünün markasını (Y9) ya da eski program
// adını taşıyan değerler HizliPOS metniyle burada açıkça yazılır. Kaynakta
// markalı olup tabloda olmayan değer HATA verir; tabloda olup kaynakta
// bulunmayan anahtar da HATA verir (bayat tablo).
// ---------------------------------------------------------------------------
export const ESLEME = {
  'Uygulama.Ad': 'HizliPOS',
  'Hakkinda.AltBaslik': 'HizliPOS · çevrimiçi satış programı',
  'Kapanis.Soru': 'HizliPOS programını kapatmak istiyor musunuz?',
  'UrunListe.VaryantTicaride': "Varyant HizliPOS'ta açılmaz, düzeltilmez ve silinmez — Ticari'deki ürün kartından yönetin.",
  // Yerel veri dosyası iletileri: gönderilmemiş satış kuyruğu yoktur (Y1, Y4).
  'YerelDosya.Bozuk':
    'Satış başlatılmadı: HizliPOS\'un yerel veri dosyası bozuk.\n{0}\n\nDosya silinmedi ve değiştirilmedi. Dosyayı silmeyin, taşımayın; destek ekibine bu mesajla başvurun.',
  'YerelDosya.DiskDolu':
    'Satış başlatılmadı: diskte yer kalmadığı için HizliPOS\'un yerel veri dosyasına yazılamıyor.\n{0}\n\nDiskte yer açıp programı yeniden başlatın. Dosyayı silmeyin.',
  'YerelDosya.YazmaIzniYok':
    'Satış başlatılmadı: HizliPOS\'un yerel veri dosyasına yazma izni yok.\n{0}\n\nDosyanın ve klasörünün salt okunur olmadığını, Windows kullanıcısının yazma izni olduğunu kontrol edip programı yeniden başlatın. Dosyayı silmeyin.',
  'YerelDosya.Kilitli':
    'Satış başlatılmadı: HizliPOS\'un yerel veri dosyası başka bir program tarafından kullanılıyor.\n{0}\n\nDosyayı açık tutan programı (yedekleme, virüs taraması) kapatın ya da bilgisayarı yeniden başlatıp tekrar deneyin. Dosyayı silmeyin.',
  'YerelDosya.Acilamadi':
    'Satış başlatılmadı: HizliPOS\'un yerel veri dosyası açılamadı.\n{0}\n\n{1}\n\nBilgisayarı yeniden başlatıp tekrar deneyin; sürerse destek ekibine bu mesajla başvurun. Dosyayı silmeyin.',
};

// ---------------------------------------------------------------------------
// HizliPOS'a özgü metinler: kaynakta karşılığı olmayan ekranların metinleri
// (tanım dosyasından okunan firma adresi, giriş ekranı). Anahtar kaynakta
// varsa HATA verir: aynı anahtar iki yerden yazılmaz.
// ---------------------------------------------------------------------------
export const EK_METINLER = {
  'Giris.Sunucu.Baglaniyor': 'Sunucuya bağlanılıyor…',
  'Giris.Sunucu.Tanimsiz': 'Firma adresi tanımlı değil',
  'Giris.Sunucu.TanimsizAciklama':
    'Programın tanım dosyasına (.env) firmanızın tam adresini yazın, ardından Yeniden dene düğmesine basın. Örnek satır: sunucu=https://firmaniz.ornek.com',
  'Giris.Sunucu.Hata': 'Firma adresi doğrulanamadı',
  'Giris.Sunucu.Dosya': 'Tanım dosyası',
  'Giris.Sunucu.Aranan': 'Aranan yerler',
  'Giris.Sunucu.YenidenDene': 'Yeniden dene',
  'Giris.Sunucu.HazirDegil': 'Firma adresi doğrulanmadan giriş yapılamaz.',
  'Giris.Sunucu.Bagli': 'Bağlı',
  'Giris.Slogan': 'Satışa hazır.',
  'Aski.BosKasaYok': 'Kasa 1 ve Kasa 2 dolu; askıyı çağırmak için birini boşaltın.',
  'Cmd.Satis.MusteriDegistir': 'Müşteriyi değiştir',
  'Ekran.BarkodIpucu': 'Barkod okutun veya ürün arayın',
  'Ekran.UrunSayisi': '{0} ürün',
  'Ekran.Sepette': 'Sepette {0}',
  'Ekran.Manuel': 'Manuel',
  'Ekran.FiyatGor': 'Fiyat Gör',
  'Ekran.SonUrun': 'Son Ürün',
  'Ekran.Kupon': 'Kupon',
  'Ekran.Askidakiler': 'Askıdakiler',
  'Ekran.TusTakimi': 'Tuş Takımı',
  'Ekran.Perakende': 'Perakende müşteri',
  'Ekran.Degistir': 'Değiştir',
  'Ekran.AraToplamOzet': '{0} ürün · {1} adet · Ara toplam',
  'Ekran.Indirim': 'İndirim',
  'Ekran.MusteriSatis': 'Müşteri Satış',
  'Ekran.Aski': 'Askı',
  'Ekran.Yazdir': 'Yazdır',
  'Ekran.Temizle': 'Temizle',
  'Ekran.Kullanici': 'Kullanıcı',
  'UrunKarti.Bolum.Kimlik': 'Kimlik',
  'UrunKarti.Bolum.Vergi': 'Birim ve vergi',
  'UrunKarti.Bolum.Fiyat': 'Fiyat ve stok',
  'UrunKarti.Bolum.Siniflandirma': 'Marka ve üretim',
  'UrunKarti.BarkodIpucu': "Okutup Enter'a basın",
  'Tahsilat.OdemeYontemi': 'Ödeme yöntemi',
  'Giris.SifreKaydet': 'Şifreyi kaydet',
  'Giris.SifreKaydetIpucu': 'Şifre bu bilgisayarda, işletim sistemi hesabınıza bağlı olarak şifreli saklanır; sonraki girişte yazmanız gerekmez.',
  'Giris.SifreKaydiYok': 'Bu bilgisayarda şifre güvenli saklanamıyor.',
  'Giris.KayitliSifre': 'Kayıtlı şifre kullanılacak',
  'Giris.KayitliSifreReddedildi': 'Kayıtlı şifre artık geçerli değil ve silindi. Şifrenizi yazın.',
  'Ekran.FiyatListesiIpucu': 'Fiyat listesi',
};

// ---------------------------------------------------------------------------

function onekEslesir(anahtar, onek) {
  return anahtar === onek || anahtar.startsWith(onek + '.');
}

/** Dışlama tablosundaki önekler; çift kayıt ve boş neden derleme hatasıdır. */
export function dislamaDenetle(tablo, ad) {
  const goruldu = new Set();
  for (const [onek, neden] of tablo) {
    if (!onek || !neden) throw new Error(`${ad}: boş önek ya da neden`);
    if (goruldu.has(onek)) throw new Error(`${ad}: önek iki kez yazılmış: ${onek}`);
    goruldu.add(onek);
  }
}

const VARLIKLAR = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };

export function varlikCoz(metin) {
  return metin.replace(/&(?:#x([0-9a-fA-F]+)|#([0-9]+)|[a-z]+);/g, (tam, hex, onlu) => {
    if (hex) return String.fromCodePoint(parseInt(hex, 16));
    if (onlu) return String.fromCodePoint(parseInt(onlu, 10));
    if (tam in VARLIKLAR) return VARLIKLAR[tam];
    throw new Error('bilinmeyen XML varlığı: ' + tam);
  });
}

/** resx metninden [anahtar, değer] çiftlerini kaynak sırasıyla çıkarır. */
export function resxOku(metin) {
  const sade = metin.replace(/<!--[\s\S]*?-->/g, '');
  const sonuc = [];
  const goruldu = new Set();
  for (const m of sade.matchAll(/<data\s+name="([^"]*)"[^>]*>\s*<value>([\s\S]*?)<\/value>\s*<\/data>/g)) {
    const anahtar = varlikCoz(m[1]);
    if (goruldu.has(anahtar)) throw new Error('resx\'te çift anahtar: ' + anahtar);
    goruldu.add(anahtar);
    sonuc.push([anahtar, varlikCoz(m[2]).replace(/\r\n?/g, '\n')]);
  }
  return sonuc;
}

/**
 * Dönüşümün çekirdeği; dosya okumaz. `kabuk` ve `set` resx metinleridir.
 * Dönen: { metinler, istatistik }.
 */
export function donustur({ kabuk, set }, secenek = {}) {
  const onekler = secenek.onekler ?? DISLANAN_ONEKLER;
  const setOnekler = secenek.setOnekler ?? SET_DISLANAN_ONEKLER;
  const esleme = secenek.esleme ?? ESLEME;
  dislamaDenetle(onekler, 'DISLANAN_ONEKLER');
  dislamaDenetle(setOnekler, 'SET_DISLANAN_ONEKLER');

  const korunanlar = secenek.korunanlar ?? (secenek.onekler ? [] : KORUNAN_ONEKLER);
  const kullanilanKorunan = new Set();
  const metinler = {};
  const nedenler = new Map();
  let toplam = 0;

  const isle = (ciftler, tablo, onekEk) => {
    const kullanilan = new Set();
    for (const [anahtar, deger] of ciftler) {
      toplam++;
      const korunan = onekEk === '' && korunanlar.find((o) => onekEslesir(anahtar, o));
      if (korunan) kullanilanKorunan.add(korunan);
      const eslesen = korunan ? undefined : tablo.find(([onek]) => onekEslesir(anahtar, onek));
      if (eslesen) {
        kullanilan.add(eslesen[0]);
        nedenler.set(eslesen[1], (nedenler.get(eslesen[1]) ?? 0) + 1);
        continue;
      }
      const tamAnahtar = onekEk + anahtar;
      if (tamAnahtar in metinler) throw new Error('anahtar çakışması: ' + tamAnahtar);
      metinler[tamAnahtar] = deger;
    }
    // Bayat dışlama: kaynakta hiçbir anahtara uymayan önek tabloyu çürütür.
    const bos = tablo.filter(([o]) => !kullanilan.has(o)).map(([o]) => o);
    if (bos.length) throw new Error('dışlama önekleri kaynakta hiçbir anahtara uymuyor: ' + bos.join(', '));
  };
  isle(resxOku(kabuk), onekler, '');
  if (set !== undefined) isle(resxOku(set), setOnekler, SET_ONEKI);
  const bayatKorunan = korunanlar.filter((o) => !kullanilanKorunan.has(o));
  if (bayatKorunan.length) throw new Error('korunan önekler kaynakta hiçbir anahtara uymuyor: ' + bayatKorunan.join(', '));

  // Marka / program adı eşlemesi.
  const eksik = Object.keys(esleme).filter(k => !(k in metinler));
  if (eksik.length) throw new Error('ESLEME tablosundaki anahtar kaynakta yok ya da dışlanmış: ' + eksik.join(', '));
  for (const [k, v] of Object.entries(esleme)) metinler[k] = v;

  // HizliPOS'a özgü metinler.
  // Varsayılan yalnız gerçek dönüşümdedir; tablo veren testler ekleri açıkça verir.
  const ekler = secenek.ek ?? (Object.keys(secenek).length ? {} : EK_METINLER);
  const cakisan = Object.keys(ekler).filter((k) => k in metinler);
  if (cakisan.length) throw new Error('EK_METINLER anahtarı kaynakta da var: ' + cakisan.join(', '));
  Object.assign(metinler, ekler);

  // Marka kalırsa dur (Y9).
  const markali = Object.entries(metinler).filter(([k, v]) => iceriyorMu(k) || iceriyorMu(v)).map(([k]) => k);
  if (markali.length) {
    throw new Error('markalı değer ESLEME tablosunda yok (Y9): ' + markali.join(', '));
  }

  const alinan = Object.keys(metinler).length;
  return { metinler, istatistik: { toplam, alinan, dislanan: toplam - alinan, nedenler } };
}

export function jsonYaz(metinler) {
  return JSON.stringify(metinler, null, 2) + '\n';
}

function calistir(argv) {
  const al = (ad, varsayilan) => { const i = argv.indexOf(ad); return i >= 0 ? argv[i + 1] : varsayilan; };
  const kaynak = resolve(al('--kaynak', join(KOK, '..', 'nhohesap', 'hizlisatis')));
  const cikti = resolve(al('--cikti', join(KOK, 'src', 'metin', 'tr.json')));
  const { metinler, istatistik } = donustur({
    kabuk: readFileSync(join(kaynak, KABUK_RESX), 'utf8'),
    set: readFileSync(join(kaynak, SET_RESX), 'utf8'),
  });
  writeFileSync(cikti, jsonYaz(metinler));
  console.log(`✔ ${istatistik.alinan} anahtar yazıldı (${istatistik.toplam} kaynak, ${istatistik.dislanan} dışlandı): ${cikti}`);
  for (const [neden, n] of [...istatistik.nedenler].sort((a, b) => b[1] - a[1])) console.log(`  - ${neden}: ${n}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    calistir(process.argv.slice(2));
  } catch (e) {
    console.error('metin dönüştürücü: ' + e.message);
    process.exitCode = 1;
  }
}
