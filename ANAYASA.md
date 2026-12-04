# HizliPOS Anayasası

> Bu belge tek başına yeterli değildir. Birden fazla bileşeni bağlayan kurallar
> çalışma alanının [ortak anayasasındadır](../ANAYASA.md). Buradaki maddeler
> yalnız HizliPOS'a (bu depo) özgüdür.

HizliPOS, Hızlı Satış Programı'nın yalnız çevrimiçi çalışan, React ile
yazılmış ve Electron'la paketlenen karşılığıdır. Satışın sözleşmesi G59,
firma adresi G44, güncel işlem hakları G55, güncelleme G56, tel kopyası
G57'dir. Ekranların düzeni Hızlı Satış Programı'yla birebir aynıdır;
giriş ekranı (Y9), satış ekranı, çekmece ve ürün kartı (Y10) istisnadır.

---

### Y1 — Yalnız çevrimiçi çalışır

Satış ve her yazım sunucuya anında gider. Satış kuyruğu, satır iptali
kuyruğu, anlık görüntü, fiyat demeti ve vade sonrası mutabakat yoktur
(G59/8 burada doğmaz). Ürün her okutmada sunucudan çözülür; aynı barkod
oturumda ikinci kez sorulmaz. Satır iptali izi ve askı silmesi anında
sunucuya yazılır; yazılamazsa satır değişmez.

Giriş yalnız sunucuyla yapılır; parola özeti veya giriş yanıtı saklanmaz,
çevrimdışı giriş yoktur. Kullanıcı "Şifreyi kaydet" derse sunucunun doğruladığı
şifre ana süreçte işletim sisteminin anahtar deposuyla şifrelenip yerel dosyada
saklanır; kayıt firma adresine, firma UID'sine ve kullanıcıya bağlıdır, ekrana
geri inmez ve yalnız o adrese giden girişte kullanılır. Sunucunun reddettiği
kayıt silinir; yönetici hesabının şifresi kaydedilmez; şifreli saklama
yapılamayan bilgisayarda seçenek kapalıdır.
Ağ hatası "sunucuya ulaşılamıyor" uyarısıdır ve satış durur; sunucunun
oturum, yetki veya parola reddi ağ hatası sayılmaz, nedeniyle ayrı görünür.
Sonucu belirsiz satış aynı `clientUid` ile yeniden denenir ya da sonucu
sorgulanır; anahtar değişmez (G59/2).

*Neden:* hibrit kip satışı iki yazarlı hâle getirir ve mutabakat ister;
bu program bunu taşımaz.

### Y2 — Yalnız firma adresine bağlanır

Program yalnız tanım dosyasındaki firma adresinin origin'ine istek atar.
Ana süreç başka her isteği reddeder ve günlüğe yazar. Ekran kodu ağa
çıkmaz; bütün sunucu çağrıları köprüden ana sürece gider. Güncelleme
denetimi, telemetri, uzak yazı tipi veya CDN isteği yoktur.

Firma adresi programın tanım dosyasındaki (`.env`) `sunucu` değeridir;
program içinde adres girilmez, değiştirilmez ve kısa ad tamamlanmaz. Tanım
dosyası kuruluma özgüdür, depoya ve kurulum paketine girmez. Adres girişten
önce firma kimliği işlemiyle doğrulanır; tanımsız ya da doğrulanamamış
adreste giriş açılmaz. Origin ya da firma UID'si değişince yeniden giriş
gerekir (G44).

Pencereler `contextIsolation`, `sandbox` ve kapalı `nodeIntegration` ile
açılır. Köprü yüzeyi kapalı bir listedir; her kanal girdisi ana süreçte
doğrulanır. Token yalnız ana süreçtedir.

*Neden:* programın neyle konuştuğu tek yerden denetlenebilmeli; kullanıcının
haberi olmadan başka bir adrese giden istek olmamalı.

### Y3 — İş mantığı gövdededir

Sepet, para ve vergi hesabı, tahsilat kuralları, fiş ve evrak çizimi, girdi
kurucuları ve donanım çerçeveleri `src/govde/` altında saf TypeScript'tir;
DOM ve Electron bilmez, birim testiyle sınanır. Ekran tel girdisini kendisi
kurmaz, gövdenin kurucusunu çağırır. Sunucu verisi TanStack Query ile iner
(G33); sayfalar tel tipini değil görünüm modelini tüketir (G34).

*Neden:* kural ekrana dağılınca sınanamaz; Hızlı Satış Programı'nın H2
maddesiyle aynı ayrım.

### Y4 — Yerel veri tek SQLite dosyasındadır

Yerel ayar, cihaz ayarı (`cihaz.` önekiyle), açık sepet kurtarma kaydı,
şifreli kayıtlı şifre (Y1), ağ yokken bekleyen hata bildirimi ve günlük tek dosyadadır
(`%APPDATA%/HizliPOS/hizlipos.db`). Satış, kart veya sunucu verisinin
kopyası burada tutulmaz. Açılışta dosya denetlenir; bozuk ya da yazılamaz
dosyada satış başlamaz, dosya silinmez.

Sunucunun ayar demetleri tam yazıldığı için program demeti taze okur,
yalnız kendi anahtarlarını değiştirir ve kalanını aynen geri yazar.

### Y5 — Bir tuş tek komuttur

Menü, araç çubukları ve kısayollar tek komut defterinden kurulur; bir tuş
iki komuta verilmez. Çakışma testi bunu mekanik olarak denetler,
susturulmaz.

### Y6 — Arayüz kültürü tr-TR'dir

Metinler işletim sisteminin dilinden bağımsız Türkçedir. Para ve sayı biçimi
hiçbir yerde örtük yerel ayara bırakılmaz: ekranda `tr-TR`, telde ve depoda
açıkça biçimsiz değer kullanılır. Para `number` ile hesaplanmaz (G5).

### Y7 — Kendi hatasını sunucunun hata kaydına bildirir

Programda doğan beklenmedik hata `sistem.HataKaydiServisi/Bildir` ile
gönderilir. Sunucu reddi, ağ kesintisi ve iptal gönderilmez. Ağ yokken doğan
hata atılmaz; bekler ve bağlantı dönünce aynı firmanın oturumuyla gider.
Sır, token ve kişisel veri rapora eklenmez; aynı hatanın sınırsız birikmesi
engellenir.

### Y8 — Kendiliğinden güncellenmez

Program hiçbir güncelleme adresi okumaz, dosya indirmez. Yeni sürüm kurulum
dosyasıyla elle kurulur; kurulum açık programı kapatmadan önce kullanıcıya
sorar (G56).

### Y9 — Program markasızdır

Program kullanıcıya HizliPOS olarak görünür. Giriş ekranı HizliPOS'un kendi
tasarımıdır; Hızlı Satış Programı'nın marka panelli girişi alınmaz. Eski
ürünün markası; kaynakta, metinde, testte, resim ve yazı tipi meta verisinde,
paket çıktısında, kurulum dosyası bilgilerinde ve commit mesajlarında hiçbir
yazımla (bitişik, boşluklu, noktalı, tireli, büyük/küçük harf) geçmez. Başka
depodan kopyalanan her dosya depoya girmeden temizlenir.

Marka bekçisi (`araclar/marka-bekcisi.mjs`) bu kuralı `make check` içinde
mekanik olarak denetler; yasak desen bekçide düz metin olarak yazılmaz.

### Y10 — Kapsam

Yazarkasa (ÖKC), cihaz belgesi, etiket, vardiya, Drive, ürün resmi,
Dosyadan Aktar, sayım, yardım belgesi ve asistan yoktur (G45, G46
istisnaları). Raporlardan yalnız Günlük Kasa Raporu vardır; ayrı
Raporlar menüsü yoktur, rapor İşlemler menüsündedir.

Satış ekranı, çekmece, ürün kartı ve sayfa pencerelerinin ölçüsü HizliPOS'un kendi
yerleşimidir; ürün kartının alanları, satış ekranının kısayolları Hızlı
Satış'ınkilerle aynıdır (Y5).
Üç sabit sekme vardır: Kasa 1, Kasa 2 ve İade; sekme eklenmez,
kapanmaz. İade satışa bağlanmaz; değişim yoktur. Program e-Belge göndermez;
faturalı satış ve fatura girişi yoktur. Genel Ayarlar, Mağaza Düzenle, Kullanıcılar, Onay Kodu
ve e-Fatura ayarları programda yoktur; bunlar Ticari'den yönetilir. Program firma modülü açıp kapatmaz (G69). Fiş ve evrak
tasarımındaki şablona gömülü resim öğesi kalır; bir adrese gitmez. Kapsamı
genişletmek yeni karar ister.
