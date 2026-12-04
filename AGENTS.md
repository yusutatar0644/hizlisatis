# HizliPOS — kaynak haritası

React + Electron satış programı. TicariCore'a ana süreçten native gRPC ile
bağlanır; yalnız çevrimiçi çalışır. Kurallar [HizliPOS anayasasında](ANAYASA.md)
(Y maddeleri) ve [ortak anayasadadır](../ANAYASA.md). Ekranların kaynağı
Hızlı Satış Programı'dır (`../nhohesap/hizlisatis`); iş mantığının kaynağı
mobil POS çekirdeği (`../nhohesap/mobil/src/lib`) ve Web Ticari API katmanıdır
(`../nhohesap/ticari/src/lib/api`).

Kapsam, mimari ve paket: [kılavuzlar](docs/kilavuz/README.md).

## Dizinler

| Yol | Sorumluluk |
|---|---|
| `electron/ana/` | Ana süreç: pencereler, SQLite, Core taşıyıcısı, adres denetimi, yazıcı, seri port |
| `electron/kopru/` | Preload: dar, tipli köprü (Y2) |
| `src/govde/` | Saf TypeScript iş mantığı (Y3) |
| `src/tel/rpc/` | `ticari.v1` TS istemcisi; çatıda `make proto-ts` üretir, elle düzenlenmez (G57) |
| `src/tel/` | Görünüm modelleri ve eşleyiciler (G34) |
| `src/kabuk/` | React ekranları |
| `src/bilesen/` | Hızlı Satış bileşen setinin Tailwind karşılığı |
| `src/metin/` | Metinler (Hızlı Satış metin anahtarlarıyla) |
| `test/` | Vitest ve Playwright (Electron) testleri |
| `araclar/` | Marka bekçisi, metin dönüştürücü, kare karşılaştırıcı |

## Komutlar

```bash
make check   # marka bekçisi + tip denetimi + testler (G40)
make run     # geliştirme kipinde açar
make paket   # Windows x64 kurulum dosyası (macOS'ta da üretilir)
make kare    # Hızlı Satış ile kare karşılaştırması (dotnet + make yerel)
```

## Depo ve GitHub hesabı

Depo `github.com/yusutatar0644/hizlisatis` adresindedir. Bu depoda commit ve
push yalnız `yusutatar0644` hesabıyla yapılır; çalışma alanının öteki depoları
kendi hesaplarını kullanır. Kimlik ve kimlik bilgisi depo yerel ayarındadır
(`.git/config`, sır içermez):

```bash
git config --local user.name yusutatar0644
git config --local user.email 364848094+yusutatar0644@users.noreply.github.com
git config --local credential.https://github.com.helper ""
git config --local --add credential.https://github.com.helper \
  '!f() { test "$1" = get || exit 0; echo username=yusutatar0644; echo "password=$(gh auth token --user yusutatar0644)"; }; f'
```

Hesap `gh auth login` ile bir kez eklenir; ardından `gh auth switch` ile
öteki depoların hesabı yeniden etkin yapılır. Token yalnız `gh`'nin anahtar
deposundadır.

## Tuzaklar

- Eski ürünün markası depoda hiçbir yazımla geçmez (Y9). Başka depodan
  kopyalanan dosyayı önce bekçiden geçir: `node araclar/marka-bekcisi.mjs`.
- Ekran kodu ağa çıkmaz; yeni bir sunucu çağrısı köprüden gider (Y2).
- `src/tel/rpc/` elle düzenlenmez; çatıda `make proto-ts` yeniler.
- Para `number` ile hesaplanmaz; biçim açıkça `tr-TR` verilir (Y6).
- Firma adresi `.env` tanım dosyasındadır (Y2); yerel geliştirmede
  `hizlipos/.env` (Git'e girmez), örneği `.env.ornek`.
