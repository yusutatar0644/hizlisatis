# Kapsam

HizliPOS, Hızlı Satış Programı'nın (`../nhohesap/hizlisatis`) yalnız çevrimiçi
React/Electron karşılığıdır. Bağlayıcı sınır [anayasada](../../ANAYASA.md)
(Y1, Y8, Y10); bu belge hangi komutun kaldığını, hangisinin çıktığını ve
ekranın Hızlı Satış'taki kaynağını gösterir.

## Kalan davranış

- **Girişte "Şifreyi kaydet" vardır.** Şifre kutusunun altındaki anahtar
  işaretliyse sunucunun doğruladığı şifre ana süreçte işletim sisteminin
  anahtar deposuyla (Electron `safeStorage`; Windows'ta kullanıcı hesabına bağlı
  DPAPI) şifrelenir ve yerel dosyada `_sifreKaydi` kaydında saklanır. Kayıt tek
  kullanıcılıktır, firma adresine ve firma UID'sine bağlıdır; ekrana inmez.
  Kayıt varken şifre kutusu noktalarla dolu gelir (yer tutucu; gerçek şifre
  değildir, gösterilemez) ve altında "Kayıtlı şifre kullanılacak" yazar; girişe
  ana süreç kayıtlı şifreyi koyar. Kutuya yazılan ilk karakter yer tutucuyu
  siler; yazılan şifre kaydın yerine geçer. Anahtar kapatılıp giriş yapılınca kayıt silinir; sunucunun reddettiği
  kayıtlı şifre de silinir ve kullanıcıdan yeniden istenir. Yönetici (Admin)
  hesabında ve şifreli saklama yapılamayan bilgisayarda anahtar kapalıdır.
  Şifreyi kaydetmek kullanıcı adını hatırlamayı da açar.
- **Satış ekranı HizliPOS'un kendi yerleşimidir** (Hızlı Satış'ın
  `SatisGorunumu` düzeni alınmaz). Barkod kutusu üst bandın ortasındadır; bantta
  ayrıca hamburger, program adı, kullanıcı menüsü (Şifre Değiştir, Oturumu
  Kapat) ve kapatma menüsü (Aşağı İndir, Programı Kapat) bulunur. Ekran iki
  eşit yarıdır:
  - **Sol:** dikey kategori şeridi (altta Manuel), başlıkta palet ve fiyat
    listesi seçimi, hızlı tuşlar (sepetteki ürünün tuşu adedini gösterir),
    altta Fiyat Gör, Son Ürün, Kupon, Fiş Bul, Askıdakiler, Tuş Takımı ve
    Klavye.
  - **Sağ:** sekmeler, müşteri satırı (Değiştir; iade sekmesinde Fiş Bul),
    sütunlu sepet tablosu, seçili satırın işlemleri (Miktar, İndirim,
    Personel, Sil), toplam ve döviz seçimi, Nakit (F5), Kredi Kartı (F6),
    Müşteri Satış (F7), altında Askı, İndirim, Yazdır, Temizle.
  - Müşteriyi değiştirmek satış başlatmaz ve kısayolu yoktur; F7 müşteriye
    (açık hesaba) satıştır. Ana ekranın renkleri sabittir; Gece görünümü
    yalnız diyalogları değiştirir.
- **Görünüm seçilmemişse program gündüz açılır.** İşletim sistemi koyu temada
  olsa da ilk açılış açık renktir; Sistem ancak Yerel Ayarlar'da seçilirse
  işletim sistemini izler.
- **Çekmece HizliPOS'un kendi tasarımıdır.** Soldan açılan açık panelde üstte
  iki grup sekmesi vardır: İşlemler ve Ayarlar; Raporlar grubu yoktur. Günlük
  Kasa Raporu İşlemler'de Bankalar'ın altındadır. Öğeler renkli simge kutulu
  satırlardır; kullanıcı kartı altta, menüsü kartın üstünde açılır. Renkler
  pencerelerle aynı temadan gelir: Gece görünümünde çekmece de koyudur.
- **Çekmeceden açılan sayfalar ana pencereyi kaplar.** Ürünler, Müşteriler,
  Kategoriler, Fiyat Listeleri, Stok Giriş-Çıkış, Kasalar, Bankalar ve Günlük
  Kasa Raporu programın tam genişlik ve yüksekliğindedir; Hızlı Satış'taki
  ortalanmış pencere ölçüsü alınmaz. Bir formdan alt pencere olarak açılan liste
  (ürün kartından Kategoriler) ortalanmış pencere kalır; kartlar ve küçük
  ayar pencereleri de ortalanmış penceredir. Tam sayfanın sağ üstünde tek
  kapatma düğmesi vardır: yuvarlak, kırmızı zeminli. Liste sayfalarında ayrı
  pencere başlık çubuğu yoktur; başlık ve kapatma sayfanın başlık şeridindedir.
- **Ürün kartı HizliPOS'un kendi yerleşimidir.** Alanlar Hızlı Satış'ınkilerle
  aynıdır; başlıklı bölümler satır satır Kimlik · Birim ve vergi, Fiyat ve
  stok · Marka ve üretim, altta Açıklama'dır. Enter bu sırayla ilerler.
- **Satış ekranında üç sabit sekme vardır:** Kasa 1, Kasa 2 ve İade açılışta
  hazırdır; sekme eklenmez, kapanmaz. Satışı biten sekme boşalır, yerinde kalır.
  İade sekmesi iade yetkisi ister (F8 ile aynı kapı). Askıdan çağrılan satış
  boş bir Kasa sekmesine yüklenir; ikisi de doluysa askı çağrılmaz. İade
  satışa bağlanmaz: değişim (Satışa Bağla, Bağı Çöz, değişim fişi) yoktur.
- **Tahsilat formu HizliPOS'un kendi düzenidir.** Başlık yazısı yoktur; üstte
  koyu lacivert (iadede amber) toplam kutusu, "Ödeme yöntemi" başlığının sağında form ayarı düğmesi, üç
  yöntem kartı, renk şeritli ödeme satırları, Ödenen ve Kalan/Para Üstü
  kutuları, en altta Bilgi fişi yazdır ile İptal / Tamamla bulunur. Fiş
  Bilgileri paneli yoktur: fiş alıcısı (ad, vergi no, telefon, e-posta,
  adres), açıklama ve personel tahsilatta alınmaz.
- **e-Belge gönderilmez.** Tahsilatta faturalı satış seçeneği, fatura
  formunda e-Belge Gönder düğmesi ve e-Fatura ayarları yoktur.
- **Fatura kesilmez.** Müşteriler sayfasında Fatura menüsü (satış ve satış
  iade faturası girişi) yoktur. Müşterinin ekstresinde ya da hareketlerinde
  görünen mevcut bir fatura satırı yine açılıp görüntülenebilir.
- **Müşteriler sayfasında açılır menü yoktur.** Tahsilat (Nakit, Kredi Kartı,
  Havale Al, Alacak Dekontu) ve Ödeme (Nakit, Kredi Kartı, Havale Gönder, Borç
  Dekontu) türleri aramanın altındaki hareket panelinde doğrudan düğmedir;
  Ekstre arama satırındadır.
- **Yönetim ayarları yoktur:** Genel Ayarlar (abonelik, döviz modülü anahtarı,
  gün sonu raporu dahil), Mağaza Düzenle, Kullanıcılar, Onay Kodu ayarı ve
  e-Fatura ayarları Ticari'den yönetilir. Onay kodu gereken işlemde kod yine
  sorulur.
- **Satış vardiyasızdır.** Nakit kasası tahsilat formunun yıldızlı hesabı,
  yoksa kullanıcının varsayılan kasasıdır.
- **Ürün her okutmada sunucuya sorulur;** aynı barkod oturumda ikinci kez
  sorulmaz (Hızlı Satış'taki oturum önbelleği).
- **Bağlantı koparsa satış durur.** Satır iptali izi ve askı silmesi anında
  sunucuya gider; yazılamazsa satır değişmez.
- **Cihaz belgesi yoktur.** Program yalnız kullanıcı girişiyle çalışır;
  NhoAdmin'de cihaz kaydı gerekmez.
- **Yazıcı dilleri** `WindowsCizimi`, `EscPosMetin`, `EscPosGrafik`'tir.
- **Geçmiş satış** listelenmez ve iptal edilmez. Fiş Bul ile iade kalır.
- **Dizaynlar:** satış, iade ve askı fişi; evrak tasarımcısı;
  tahsilat ve ödeme makbuzu; ekstre şablonları; şablon kütüphanesi (merkezden
  al). Şablona gömülü resim öğesi (logo) şablonun içinde saklanır, bir
  adrese gitmez.
- **Donanım:** seri terazi, ikinci monitörde müşteri ekranı (resimsiz), seri
  müşteri göstergesi, yazıcı ya da seri port üzerinden çekmece.
- **Firma adresi** tanım dosyasındadır (`.env`, `sunucu=`); program içinde
  adres girilmez, kısa ad tamamlanmaz (Y2, G44). Sunucu Ayarları penceresi
  yoktur. Ayrıntı [Mimari → Tanım dosyası](mimari.md#tanım-dosyası).
- **Giriş ekranı** HizliPOS'un kendi tasarımıdır (Y9); alanlar ve akış Hızlı
  Satış girişiyle aynıdır, marka paneli yoktur.
- **Kurulum imzasızdır;** yayıncı alanında HizliPOS yazar, Windows ilk
  kurulumda bilinmeyen yayıncı uyarısı verir. Hedef Windows x64'tür; macOS
  yalnız geliştirme içindir.
- **Proje dışı:** e-posta doğrulama ve giriş kodu e-postaları ile gün sonu
  raporu PDF'inin oluşturan bilgisi Core'dadır; Core metinleri bu projenin
  marka kuralına (Y9) girmez.

## Kalan komutlar

| Grup | Komut | Hızlı Satış kaynağı |
|---|---|---|
| Satış | Satış ekranı (kendi yerleşimi), sabit sekmeler (Kasa 1, Kasa 2, İade) | Davranış: `Kabuk/Satis/SatisGorunumu*`; düzen HizliPOS'undur |
| Satış | Barkod (GS1, terazi barkodu, ekspres karakterler), Ürün Ara, Kayıt Bulunamadı, uyarı sesi | `UrunAraDialog`, `KayitBulunamadiPenceresi`, `UyariSesi` |
| Satış | Muhtelif ürün ve ayarı, miktar, satır silme gerekçesi | `ManuelUrunDialog`, `ManuelUrunAyarDialog`, `MiktarDialog`, `IptalGerekceDialog` |
| Satış | İndirim, kupon, liste iskontosu, fiyat listesi paneli ve ayarı | `IndirimDialog`, `KuponDialog`, `FiyatListesiAyarDialog`, `SatisGorunumu.FiyatListesi.cs` |
| Satış | Müşteri seç, yeni müşteri, personel seç | `MusteriSecDialog`, `YeniMusteri`, `PersonelSecDialog` |
| Satış | Askıya al, askıdan çağır | `AskiyaAlDialog`, `AskiDialog` |
| Satış | Fiş Bul, iade | `SatisGorunumu.axaml.cs` |
| Satış | Seri no, satılabilir seriler | `SeriNoDialog`, `SatilabilirSeriDialog`, `SatisGorunumu.Seri.cs` |
| Satış | Döviz hapı, kur değişiminde yeniden fiyatlama | `SatisGorunumu.Kur.cs` |
| Satış | Tahsilat (nakit, kart, karma, veresiye, döviz), tahsilat form ayarı, KDV istisna paneli | `TahsilatDialog`, `TahsilatFormAyariDialog`, `KdvIstisnaPaneli` |
| Satış | Hızlı tuş paleti, numpad, ekran klavyesi | `TusYuzu`, `EkranKlavyesi` |
| Satış | Açık sepet kurtarma | `Uygulama/Depo/YerelDepo.cs` |
| Satış | Müşteri ekranı (ikinci monitör) | `MusteriEkraniPenceresi` |
| İşlemler | `islem.urunler` | `UrunlerDialog`, `UrunDetayDialog`, `UrunDetayPaneli`, `UrunKartiDialog.Katalog`, `UrunFormAyarlariDialog`, `TanimListesiDialog` |
| İşlemler | `islem.musteriler` | `MusterilerDialog`, `MusteriDetayPaneli`, `MusteriKartiDialog`, `CariHareketDialog`, `EkstreDialog`, `PosEvrakFormDialog`, `SatisFaturaFormDialog`, `FaturaKurDialog`, `EvrakKurlariDialog` |
| İşlemler | `islem.kategoriler` | `KategorilerDialog`, `KategoriKartiDialog` |
| İşlemler | `islem.fiyatListeleri` | `FiyatListeleriDialog`, `FiyatListesiKartiDialog`, `FiyatListesiCalismaDialog`, `FiyatSatiriDialog`, `FiyatTopluIslemDialog` |
| İşlemler | `islem.stokGirisCikis` | `StokGirisCikisDialog`, `CihazSeriNoDialog` |
| İşlemler | `islem.kasalar`, `islem.bankalar` | `HesaplarDialog`, `HesapDetayPaneli`, `KasaKartiDialog`, `BankaKartiDialog`, `HesapHareketDialog` |
| İşlemler | `rapor.gunlukKasa` | `RaporDialoglari.cs` `GunlukKasaRaporuDialog` |
| Ayarlar | `gorunum.musteriEkrani`, `gorunum.koyu` | `MusteriEkraniPenceresi`, çekmece görünüm seçimi |
| Ayarlar | `ayar.hizliTus` | `HizliTusAyarDialog`, `TusDuzeniDialog` (resim seçenekleri hariç) |
| Ayarlar | `ayar.fisDizayn`, `ayar.iadeFisiDizayn`, `ayar.askiFisiDizayn` | `FisTasarimDialog`, `FisSatirEditoru`, `FisOzellikNesneleri` |
| Ayarlar | `ayar.evrakTasarimcisi`, `ayar.ekstreSablonlari` | `EvrakTasarimcisiDialog`, `EvrakTasarimYuzeyi`, `EvrakOzellikNesneleri`, `EvrakOnizlemeDialog`, `EskiEkstreSablonuDialog` |
| Ayarlar | `ayar.tahsilatMakbuzuTasarim`, `ayar.odemeMakbuzuTasarim` | `TahsilatMakbuzuTasarimcisiDialog`, `OdemeMakbuzuTasarimcisiDialog`, `RuloBelgeKipi` |
| Ayarlar | Şablon kütüphanesi | `SablonKutuphanesiIstemi`, `MerkezdenAlDialog` |
| İşlem anı | Onay kodu istemi | `OnayKoduIstemi` |
| Ayarlar | `ayar.yerel` | `YerelAyarlarDialog` |
| Ayarlar | `ayar.kdvDepartmanlari` | `KdvDepartmanDialoglari` |
| Ayarlar | `ayar.dovizBirimleri`, `ayar.dovizKurlari` | `DovizDialoglari` (döviz modülüyle görünür, G69) |
| Ayarlar | `ayar.sayaclar` | `SayaclarDialog` |
| Ayarlar | `ayar.terazi`, `ayar.barkodKarakterleri` | `TeraziBarkoduDialog`, `BarkodKarakterleriDialog` |
| Ayarlar | `ayar.yazici`, `ayar.teraziCihazi` | `YaziciAyarlariPenceresi`, `YaziciProfilPaneli`, `YaziciSecici`, `TeraziAyarlariPenceresi` |
| Hesap | `hesap.profil`, `hesap.sifre`, `hesap.hakkinda`, `cikis`, `programiKapat` | `ProfilDialog`, `SifreDegistirDialog`, `HakkindaDialog` (yalnız sürüm) |
| Giriş | Giriş (kendi tasarımı), e-posta doğrulama, giriş kodu | `GirisPenceresi` (alanlar ve akış), `EpostaDogrulamaDialog`, `GirisKoduDialog` |

## Çıkan komutlar

`ayar.cihaz`, `ayar.dosyadanAktar`, `ayar.drive`, `ayar.etiketTasarimcisi`,
`ayar.sayim`, `ayar.urunResmi`, `aktar.*`, `islem.eBelgeGonder`,
`islem.etiketListesi`, `islem.posEvraki`, `islem.sayim`,
`islem.sayimYonetimi`, `islem.vardiya`, `rapor.denetimKayitlari`,
`rapor.kanalKarlilik`, `rapor.kasaArsivi`, `rapor.sayimFarki`,
`rapor.silinenler`, `rapor.stokDegerleme`, `rapor.urunHareket`,
`rapor.urunHareketGenel`, `rapor.urunKarlilik`, `rapor.vardiyaGecmisi`,
`rapor.vardiyaKasa`, `ayar.sunucu`, `senkron.bekleyen`, `senkron.simdi`, `senkron.tamami`,
`satis.yeniSepet`, `satis.satisaBagla`, `satis.bagiCoz`, `ayar.degisimFisiDizayn`, `ayar.genel`,
`ayar.abonelik`, `ayar.gunSonuRaporu`, `ayar.magaza`, `islem.kullanicilar`, `ayar.onayKodu`, `ayar.ebelge`.

Karşılığı olmayan Hızlı Satış parçaları: değişim, müşteriden fatura girişi,
faturalı satış ve e-Fatura
gönder paneli, Genel Ayarlar, Mağaza Düzenle, Kullanıcılar, Onay Kodu ve
e-Fatura ayarları pencereleri, bekleyen satışlar, cihaz sorusu,
Drive, etiket, el terminali, yazıcı görünümü, sayım, vardiya, POS evrakı
listesi, e-Belge gönder listesi, ürün resmi, Dosyadan Aktar, aktarım geçmişi,
yazarkasa ve lisans pencereleri; gövdede `Okc`, `Lisans`, `Kuyruk`, `Senkron`,
`Etiket`, `Aktarim`, `Drive`, `Guncelleme`. Metin dönüştürücü bu özelliklerin
anahtarlarını almaz.
