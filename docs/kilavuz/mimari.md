# Mimari ve paket

Kod düzeni ve kurallar [haritada](../../AGENTS.md) ve
[anayasadadır](../../ANAYASA.md). Bu belge süreçlerin nasıl kurulduğunu ve
kurulum dosyasının nasıl üretildiğini anlatır.

## Süreçler

- **Ana süreç** (`electron/ana/`): pencereler, SQLite, Core taşıyıcısı, adres
  denetimi, yazıcı ve seri port. Derleme çıktısı `out/ana`.
- **Köprü** (`electron/kopru/`, `out/kopru`): `window.hizlipos`; yüzeyi
  `src/kopru-tipi.ts`'teki kapalı listedir (`rpc`, `oturum`, `depo`, `hata`,
  `gunluk`, `pencere`, `yazici`, `dosya`, `seri`, `sistem`, olay
  dinleyicileri). Her kanal girdisi `electron/ana/kanallar.ts`'te doğrulanır.
- **Ekran** (`src/`, `out/ekran`): `app://hizlipos` özel protokolünden
  yüklenir. Pencereler `contextIsolation`, `sandbox`, kapalı
  `nodeIntegration` ve `webSecurity` ile açılır; CSP `default-src 'self'`.
  Yeni pencere ve dış gezinme kapalıdır.
- **Müşteri ekranı** ikinci `BrowserWindow`'dur (`src/musteri.html`); ikinci
  monitör varsa orada tam ekran açılır, veriyi ana pencereden köprüyle alır.

### Kapanış

Oturum açıkken pencerenin kapat düğmesi doğrudan kapatmaz: ana süreç
`kapanis-istegi` olayını gönderir, ekran Hızlı Satış'taki gibi açık sepet
bekçisini ve "Programdan çıkılsın mı?" sorusunu çalıştırır, onayda
`pencere.programiKapat` çağrılır (G56). E2e testleri bu yüzden `kapat()`
yardımcısıyla kapanır.

## Core taşıyıcısı

- Ekran üretilmiş Connect istemcilerini kullanır; taşıyıcısı
  (`src/tel/tasiyici.ts`) gRPC çerçevesini kurar ve ham isteği köprüyle ana
  sürece verir.
- Ana süreç (`electron/ana/grpc.ts`) isteği yalnız kayıtlı firma origin'ine,
  origin başına tek HTTP/2 oturumuyla iletir; 20 sn'de bir canlılık sinyali
  gider. İşletim sisteminin güvendiği kök sertifikalar da kabul edilir
  (yerel geliştirme kökü ve kurumsal ara sertifika).
- Token ve oturum yenileme `electron/ana/oturum.ts`'tedir; ekrana inmez.
  Ekranın gönderebileceği başlıklar kapalı listedir. Ana süreç
  `authorization` ve `x-application-uid: hizlipos` ekler; `x-tenant-code`
  gönderilmez (G44).
- Oturum düşünce ekran `oturum-dustu` olayını nedeniyle alır (`reddedildi`,
  `yenilenemedi`).
- Firma adresi tanım dosyasından gelir (aşağıda). `oturum.sunucu` açılışta
  dosyayı bir kez okur ve adresi firma kimliği işlemiyle doğrular;
  `oturum.sunucuYenile` dosyayı yeniden okur (giriş ekranındaki "Yeniden
  dene"). Doğrulanan adres ya da firma UID'si kayıtlıdan farklıysa açık oturum
  kapanır ve yeni değerler yerel depoya yazılır.
- Ağ hatası sunucu reddinden ayrı gösterilir; uyarı "Sunucuya
  ulaşılamıyor"dur. Sonucu belirsiz satışta aynı `clientUid` ile yeniden
  denenir ya da sonuç sorgulanır (G59/2).

## Tanım dosyası

Kuruluma özgü tanımlar `.env` dosyasındadır (`electron/ana/tanim-dosyasi.ts`).
Örnek depoda ve kurulum klasöründe `.env.ornek`'tir; gerçek `.env` Git'e ve
pakete girmez.

- **Aranan yerler** (ilk bulunan okunur, dosyalar birleştirilmez):
  1. veri klasörü `%APPDATA%/HizliPOS/.env` (kaldırıp yeniden kurmada
     silinmez; testte `HIZLIPOS_VERI_DIZINI`);
  2. `HizliPOS.exe`'nin klasörü;
  3. geliştirmede depo kökü (`hizlipos/.env`; testte aranmaz).
- **Biçim:** satır başına `anahtar=değer`; `#` yorum, değer tırnaklı
  olabilir, `export` öneki ve BOM yok sayılır, anahtar büyük/küçük harf
  duyarsızdır. Bilinmeyen anahtar ve bozuk satır yok sayılır, günlüğe uyarı
  düşer (değer yazılmaz).
- **Anahtarlar:** `sunucu` firmanın tam adresidir (`https://…`). Yeni anahtar
  `TANIM_ANAHTARLARI`'na açıklamasıyla eklenir, `.env.ornek` ve bu liste
  birlikte güncellenir.
- Adres tanımsızsa ya da doğrulanamazsa giriş ekranı formu açmaz; nedeni,
  okunan dosyayı ya da aranan yerleri gösterir.

## SQLite

`better-sqlite3`, ana süreçte; tek dosya `%APPDATA%/HizliPOS/hizlipos.db`
(testte `HIZLIPOS_VERI_DIZINI`). Tablolar: `sema`, `ayar` (cihaz ayarları
`cihaz.` önekiyle), `acik_sepet`, `hata_bekleyen`, `gunluk`. Açılışta
`quick_check` ve yazım denemesi yapılır; sorun varsa satış başlamaz, dosya
silinmez. Şema sürümü artınca göç adımı yazılır ve test edilir.

## Tasarım çevirisi

- `KasaRenkleri.axaml` → `src/bilesen/tema.css` Tailwind 4 `@theme`
  değişkenleri (anahtar adları korunur).
- `KasaStilleri.axaml` sınıfları → `src/bilesen/` bileşenleri (`KasaDugme`,
  `KasaKart`, `KasaAlan`, `Diyalog`, `Tost`, `Izgara`, `TarihKutusu`,
  `AlanSecimliKutu`, `SekmeSeridi`, `HapSecici`, `SimgeliAlan`,
  `CizgiEtiketi`). Bileşen vitrini `src/bilesen/vitrin/`.
- Simgeler Hızlı Satış'taki yol verileriyle SVG bileşenidir.
- Ölçüler, punto, köşe yarıçapı ve boşluklar XAML değerleriyle birebir
  yazılır; Tailwind'in hazır ölçeği kullanılmaz.
- Arka ofis pencereleri sayfa içi `<Diyalog>`'dur (G59/4); kayıt
  `src/kabuk/pencereler.ts` (`PENCERELER`). Satış diyalogları
  `src/kabuk/satis/diyalog/diyalog-ac.tsx` `diyalogAc()` ile açılır ve sonuç
  sözü döndürür.
- Komut defteri `src/kabuk/komutlar.ts`'tir; çekmece menüsü, araç çubukları
  ve kısayollar buradan kurulur, kimlikler Hızlı Satış'takilerle aynıdır.

## Metinler

`araclar/metin-donustur.mjs` Hızlı Satış'ın `Strings.resx`'ini okuyup
`src/metin/tr.json`'u yazar. Çıkan özelliklerin anahtarları alınmaz, markalı
değerler eşleme tablosundan HizliPOS metniyle değiştirilir; tabloda olmayan
markalı değer dönüştürmeyi kırar. Yeniden üretim:
`node araclar/metin-donustur.mjs`.

## Yazdırma

- Fiş ve rulo makbuz `src/govde/fis/` ve `src/govde/yazdirma/` çizicisiyle
  `EscPosMetin`/`EscPosGrafik` baytına ya da `WindowsCizimi` için HTML'e
  dönüşür.
- Ana süreçteki hedefler (`electron/ana/yazici.ts`): `ag:<host>:<port>` TCP
  ham port; `windows:<ad>` RAW; `seri:<yol>:<baud>` seri port. HTML
  `webContents.print({ silent })` ile basılır, A4 evrak `printToPDF` ile PDF
  olur.
- **Windows RAW:** `electron/ana/winspool/winspool.cc` N-API eklentisi
  (`OpenPrinterW`, `StartDocPrinterW` `RAW`, `WritePrinter`). Eklenti yalnız
  Windows'ta derlenir. Bulunmazsa ana süreç aynı işi PowerShell'de
  `winspool.drv`'yi `Add-Type` ile çağıran betikle yapar
  (`POWERSHELL_HAM_YAZ`; veri geçici dosyadan okunur, 30 sn süre). macOS'tan
  üretilen kurulumda eklenti yoktur ve bu yol çalışır.
- Doğrudan baskı durunca Hızlı Satış'taki üç seçenekli baskı sorusu
  gösterilir; kendiliğinden başka yola geçilmez.
- Fiş şablonları önbellektedir; fiş tasarım penceresi kaydedince
  `fisSablonlariniTazele()` önbelleği boşaltır.

## Donanım

Terazi çerçeve ayrıştırması ve 2×20 gösterge biçimi `src/govde/donanim/`'da
saf TypeScript'tir. Seri müşteri göstergesine satışta yazılmaz; Hızlı Satış'taki
gibi yalnız Terazi Ayarları'ndaki deneme düğmesi yazar. Seri port `serialport` ile ana süreçte açılır
(`electron/ana/seri.ts`). Ekran klavyesi Windows'ta `osk.exe`'dir
(`pencere.ekranKlavyesiAc`).

## Marka bekçisi

`araclar/marka-bekcisi.mjs` yasak deseni karakter kodlarından kurar. Metni
NFKC'ye ve küçük harfe çevirir, Türkçe `İ/ı` farkını giderir, harf arasındaki
ayraçları yok sayar. Taradığı yerler: Git'teki dosyalar (ikili dosyalarda
UTF-8 ve UTF-16 gömülü metin), commit mesajları, `--dizin` ile verilen
çıktı. 8 MB'tan büyük dosyalar örtüşen parçalarla taranır; 128 MB'lık
kurulum çıktısı yaklaşık üç dakikada biter.

## Paket

- `make paket`: `electron-vite build`, ardından `electron-builder --win --x64`
  (NSIS, imzasız, `appId: hizlipos`). Ardından bekçi
  `release/win-unpacked`'i tarar. Çıktı `release/HizliPOS-Kurulum-<sürüm>.exe`.
- **macOS'ta da üretilir.** `npmRebuild: false`: yerel modüller kaynaktan
  derlenmez (node-gyp çapraz derleme yapmaz), paketlerin hazır N-API
  ikilileri kullanılır. Bunlar `better-sqlite3` ve `@serialport/bindings-cpp`
  `prebuilds/` dizinleridir. `files` yabancı platform ikililerini ve
  geliştirme makinesinde derlenmiş `build/` dizinini dışlar. Paketi açıp
  yalnız `win32` `.node` dosyaları olduğunu denetlemek yeterlidir.
- `build/Release/winspool.node` yoksa (Windows dışı) `extraResources`
  yalnız uyarı verir; RAW baskı PowerShell yoluna düşer.
- Güncelleme yayını yoktur: `publish: null`, fark paketi kapalı, güncelleyici
  bağımlılığı yoktur (Y8). Kaldırmada `%APPDATA%/HizliPOS` silinmez.
- Simge `kaynak/icon.png`'dir (512 px). Yeniden üretim:
  `node_modules/.bin/electron araclar/simge-uret.cjs kaynak/icon.png`.

## Kanıt

| Komut | Kanıtladığı |
|---|---|
| `make marka` | Depo ve commit mesajlarında eski marka yok (Y9) |
| `make tip` | İki tsconfig temiz |
| `make birim` | Vitest (Electron'un Node'unda) ve araç testleri |
| `make e2e` | Derlenmiş program, demo firması: açılış, adres, giriş; nakit, kart, karma, veresiye, döviz tahsilatı; askı; sabit sekmeler (Kasa 1, Kasa 2, İade) ve Fiş Bul ile iade; baskı (yazıcısız, baskı sorusu, sahte TCP yazıcısına ESC/POS, A4 PDF); Günlük Kasa Raporu toplamlarının sunucuyla eşliği. Yerel Core (`make yerel`, `https://demo.nho.test`) yoksa sunucu isteyen testler atlanır. |
| `make check` | Yukarıdakiler ve `out/` taraması |
| `make kare` | Hızlı Satış ile ekran karesi karşılaştırması; dotnet ve yerel Core ister, rapor geçici dizine yazılır, depoya girmez |

Yerel test Windows cihaz kabulü değildir. Yazıcı (RAW, ağ, Windows çizimi),
terazi, çekmece, müşteri göstergesi, ikinci monitör ve ekran klavyesi
gerçek Windows makinesinde sınanır (G40).
