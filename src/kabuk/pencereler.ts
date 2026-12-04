// Komut → pencere kaydı. Her pencere ayrı dosyada, tembel yüklenir; kabuk
// komutu çalıştırınca pencereyi bu kayıttan açar. Pencere dosyasını ilgili
// aşamanın sahibi doldurur; bu dosya yalnız bağları tutar.
import type { Pencere } from './diyalog-tipi'

export interface PencereKaydi {
  yukle: () => Promise<{ default: Pencere<never> }>
  secenek?: unknown
}

// Seçenek tipi pencerenin kendi imzasındadır; kayıt onu bilinçli olarak genişletir.
const P = (yukle: () => Promise<{ default: unknown }>, secenek?: unknown): PencereKaydi => ({ yukle: yukle as PencereKaydi['yukle'], secenek })

export const PENCERELER: Readonly<Record<string, PencereKaydi>> = {
  'islem.urunler': P(() => import('./arka-ofis/urunler/UrunlerPenceresi')),
  'islem.musteriler': P(() => import('./arka-ofis/musteriler/MusterilerPenceresi')),
  'islem.kategoriler': P(() => import('./arka-ofis/kategoriler/KategorilerPenceresi')),
  'islem.fiyatListeleri': P(() => import('./arka-ofis/fiyat-listeleri/FiyatListeleriPenceresi')),
  'islem.stokGirisCikis': P(() => import('./arka-ofis/stok/StokGirisCikisPenceresi')),
  'islem.kasalar': P(() => import('./arka-ofis/hesaplar/HesaplarPenceresi'), 'kasa'),
  'islem.bankalar': P(() => import('./arka-ofis/hesaplar/HesaplarPenceresi'), 'banka'),
  'rapor.gunlukKasa': P(() => import('./raporlar/GunlukKasaRaporuPenceresi')),
  'ayar.yerel': P(() => import('./ayarlar/YerelAyarlarPenceresi')),
  'ayar.barkodKarakterleri': P(() => import('./ayarlar/BarkodKarakterleriPenceresi')),
  'ayar.terazi': P(() => import('./ayarlar/TeraziBarkoduPenceresi')),
  'ayar.sayaclar': P(() => import('./ayarlar/SayaclarPenceresi')),
  'ayar.dovizBirimleri': P(() => import('./ayarlar/doviz/DovizBirimleriPenceresi')),
  'ayar.dovizKurlari': P(() => import('./ayarlar/doviz/DovizKurlariPenceresi')),
  'ayar.kdvDepartmanlari': P(() => import('./ayarlar/KdvDepartmanlariPenceresi')),
  'ayar.hizliTus': P(() => import('./ayarlar/hizli-tus/HizliTusAyarPenceresi')),
  'ayar.fisDizayn': P(() => import('./dizayn/fis/FisTasarimPenceresi'), 'satis'),
  'ayar.iadeFisiDizayn': P(() => import('./dizayn/fis/FisTasarimPenceresi'), 'iade'),
  'ayar.askiFisiDizayn': P(() => import('./dizayn/fis/FisTasarimPenceresi'), 'aski'),
  'ayar.evrakTasarimcisi': P(() => import('./dizayn/evrak/EvrakTasarimcisiPenceresi'), { tur: 'evrak' }),
  'ayar.ekstreSablonlari': P(() => import('./dizayn/evrak/EvrakTasarimcisiPenceresi'), { tur: 'ekstre' }),
  'ayar.tahsilatMakbuzuTasarim': P(() => import('./dizayn/makbuz/MakbuzTasarimcisiPenceresi'), 'tahsilat'),
  'ayar.odemeMakbuzuTasarim': P(() => import('./dizayn/makbuz/MakbuzTasarimcisiPenceresi'), 'odeme'),
  'ayar.yazici': P(() => import('./cihaz/YaziciAyarlariPenceresi')),
  'ayar.teraziCihazi': P(() => import('./cihaz/TeraziAyarlariPenceresi')),
  'hesap.profil': P(() => import('./hesap/ProfilPenceresi')),
  'hesap.sifre': P(() => import('./hesap/SifreDegistirPenceresi')),
  'hesap.hakkinda': P(() => import('./hesap/HakkindaPenceresi')),
}
