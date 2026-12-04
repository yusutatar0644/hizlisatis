// Komut defteri (Y5): menü, çekmece, araç düğmeleri ve kısayollar bu tek
// listeden kurulur. Kimlikler Hızlı Satış Programı'nınkilerle aynıdır.
// Görünürlük yalnız görünümdür (G67); bağlayıcı kapı Core'dadır. Bir tuş iki
// komuta verilmez — `komutlar.test.ts` bunu mekanik olarak denetler.
import { KasaSimgeleri } from '@/bilesen/simge'
import type { MetinAnahtari } from '@/metin'

/** KasaSimgeleri adı verilirse Material adına çevrilir; Material adı aynen kalır. */
const S = (ad: string): string => (KasaSimgeleri as Record<string, string>)[ad] ?? ad

/** Komutun kimin menüsünde görüneceği (Hızlı Satış Yonetici / SistemYoneticisi kapıları). */
export type KomutKapisi = 'herkes' | 'yonetici' | 'sistem'

/** Komutun bağlı olduğu firma modülü (G69); kapalıyken komut gizlenir. */
export type KomutModulu = 'doviz' | 'promosyon'

export interface KomutTanimi {
  id: string
  metin: MetinAnahtari
  /** Simge adı (bileşen setinin simge kaydındaki ad). */
  simge: string
  /** Kısayol, `Ctrl+Shift+F9` biçiminde; değiştiriciler sabit sırada (Ctrl, Alt, Shift). */
  kisayol?: string
  kapi?: KomutKapisi
  modul?: KomutModulu
  /** Sunucu ister: oturum yokken pasiftir. */
  sunucu?: boolean
  /** Satış ekranının kendi komutu (`satis.` öneki); sonlandırma sürerken de satış ekranı karar verir. */
  satis?: boolean
}

const K = (id: string, metin: MetinAnahtari, simge: string, ek: Partial<KomutTanimi> = {}): KomutTanimi => ({ id, metin, simge: S(simge), ...ek })

/** Satış ekranının komutları (SatisGorunumu.KomutlariKur aynası). */
export const SATIS_KOMUTLARI: readonly KomutTanimi[] = [
  K('satis.barkodOdak', 'Cmd.Satis.BarkodOdak', 'BarcodeScan', { kisayol: 'F1', satis: true }),
  K('satis.fiyatGor', 'Cmd.Satis.FiyatGor', 'TagOutline', { kisayol: 'F2', satis: true }),
  K('satis.urunAra', 'Cmd.Satis.UrunAra', 'Magnify', { kisayol: 'Ctrl+F', satis: true }),
  K('satis.manuelUrun', 'Cmd.Satis.ManuelUrun', 'Plus', { satis: true }),
  K('satis.indirim', 'Cmd.Satis.Indirim', 'Percent', { kisayol: 'F3', satis: true }),
  K('satis.sonUrunTekrar', 'Cmd.Satis.SonUrunTekrar', 'Repeat', { kisayol: 'F4', satis: true }),
  K('satis.nakit', 'Cmd.Satis.Nakit', 'Cash', { kisayol: 'F5', satis: true }),
  K('satis.kart', 'Cmd.Satis.Kart', 'CreditCardOutline', { kisayol: 'F6', satis: true }),
  K('satis.musteri', 'Cmd.Satis.Musteri', 'AccountOutline', { kisayol: 'F7', satis: true }),
  K('satis.musteriDegistir', 'Cmd.Satis.MusteriDegistir', 'AccountOutline', { satis: true }),
  K('satis.iade', 'Cmd.Satis.Iade', 'UndoVariant', { kisayol: 'F8', satis: true }),
  K('satis.askiyaAl', 'Cmd.Satis.AskiyaAl', 'Pause', { kisayol: 'F9', satis: true }),
  K('satis.askidanCagir', 'Cmd.Satis.AskidanCagir', 'PlayOutline', { kisayol: 'Shift+F9', satis: true }),
  K('satis.kupon', 'Cmd.Satis.Kupon', 'TicketPercentOutline', { kisayol: 'F10', satis: true, modul: 'promosyon' }),
  K('satis.yazdir', 'Cmd.Satis.Yazdir', 'PrinterOutline', { kisayol: 'F12', satis: true }),
  K('satis.satirSil', 'Cmd.Satis.SatirSil', 'TrashCanOutline', { kisayol: 'Delete', satis: true }),
  K('satis.miktar', 'Cmd.Satis.Miktar', 'Calculator', { kisayol: 'Ctrl+M', satis: true }),
  K('satis.temizle', 'Cmd.Satis.Temizle', 'TrashCanOutline', { kisayol: 'Ctrl+Delete', satis: true }),
  K('satis.fisBul', 'Cmd.Satis.FisBul', 'Magnify', { kisayol: 'Ctrl+F8', satis: true }),
]

/** Ana pencere komutları (AnaPencere.KomutlariKur aynası; HizliPOS kapsamı, Y10). */
export const ANA_KOMUTLAR: readonly KomutTanimi[] = [
  K('gorunum.koyu', 'Cmd.Gorunum.Koyu', 'WeatherNight', { kisayol: 'Ctrl+D' }),
  K('gorunum.musteriEkrani', 'Cmd.MusteriEkrani', 'Monitor'),
  K('hesap.profil', 'Cmd.Profil', 'AccountOutline', { sunucu: true }),
  K('hesap.sifre', 'Cmd.SifreDegistir', 'LockOutline', { sunucu: true }),
  K('hesap.hakkinda', 'Cmd.Hakkinda', 'InformationOutline'),
  K('cikis', 'Cmd.Cikis', 'Logout', { kisayol: 'Ctrl+Q' }),
  K('programiKapat', 'Cmd.ProgramiKapat', 'Power'),
  // İşlemler: her madde bir diyalogdur (G59/4).
  K('islem.urunler', 'Cmd.Islem.Urunler', 'Urunler', { sunucu: true }),
  K('islem.musteriler', 'Cmd.Islem.Musteriler', 'Musteriler', { sunucu: true }),
  K('islem.kasalar', 'Cmd.Islem.Kasalar', 'Kasalar', { sunucu: true }),
  K('islem.bankalar', 'Cmd.Islem.Bankalar', 'Bankalar', { sunucu: true }),
  K('islem.kategoriler', 'Cmd.Islem.Kategoriler', 'Kategoriler', { sunucu: true }),
  K('islem.fiyatListeleri', 'Cmd.Islem.FiyatListeleri', 'FiyatListeleri', { sunucu: true }),
  K('islem.stokGirisCikis', 'Cmd.Islem.StokGirisCikis', 'StokGirisCikis', { sunucu: true }),
  // Raporlar: yalnız Günlük Kasa Raporu (Y10).
  K('rapor.gunlukKasa', 'Cmd.Rapor.GunlukKasa', 'Grafik', { sunucu: true }),
  // Ayarlar.
  K('ayar.yerel', 'Cmd.Ayar.Yerel', 'Ayarlar'),
  K('ayar.yazici', 'Cmd.Ayar.Yazici', 'PrinterOutline'),
  K('ayar.teraziCihazi', 'Cmd.Ayar.TeraziCihazi', 'Terazi'),
  K('ayar.barkodKarakterleri', 'Cmd.Ayar.BarkodKarakterleri', 'Barkod', { sunucu: true, kapi: 'yonetici' }),
  K('ayar.terazi', 'Cmd.Ayar.Terazi', 'Terazi', { sunucu: true, kapi: 'yonetici' }),
  K('ayar.sayaclar', 'Cmd.Ayar.Sayaclar', 'Sayac', { sunucu: true, kapi: 'sistem' }),
  K('ayar.dovizBirimleri', 'Cmd.Ayar.DovizBirimleri', 'Doviz', { sunucu: true, modul: 'doviz' }),
  K('ayar.dovizKurlari', 'Cmd.Ayar.DovizKurlari', 'Doviz', { sunucu: true, modul: 'doviz' }),
  K('ayar.kdvDepartmanlari', 'Cmd.Ayar.KdvDepartmanlari', 'Yuzde', { sunucu: true }),
  K('ayar.hizliTus', 'Cmd.Ayar.HizliTus', 'HizliTus', { sunucu: true, kapi: 'yonetici' }),
  K('ayar.fisDizayn', 'Cmd.Ayar.FisDizayn', 'Fis'),
  K('ayar.iadeFisiDizayn', 'Cmd.Ayar.IadeFisiDizayn', 'Fis'),
  K('ayar.askiFisiDizayn', 'Cmd.Ayar.AskiFisiDizayn', 'Fis'),
  K('ayar.evrakTasarimcisi', 'Cmd.Ayar.EvrakTasarimcisi', 'Evrak'),
  K('ayar.tahsilatMakbuzuTasarim', 'Cmd.Ayar.TahsilatMakbuzuTasarim', 'Evrak'),
  K('ayar.odemeMakbuzuTasarim', 'Cmd.Ayar.OdemeMakbuzuTasarim', 'Evrak'),
  K('ayar.ekstreSablonlari', 'Cmd.Ayar.EkstreSablonlari', 'Evrak'),
]

export const KOMUTLAR: readonly KomutTanimi[] = [...SATIS_KOMUTLARI, ...ANA_KOMUTLAR]

const DIZIN = new Map(KOMUTLAR.map((k) => [k.id, k]))

export function komut(id: string): KomutTanimi {
  const k = DIZIN.get(id)
  if (!k) throw new Error(`bilinmeyen komut: ${id}`)
  return k
}

/** Sonlandırma sürerken açık kalan ana pencere komutları (Hızlı Satış SonlandirmadaAcikKomutlar). */
export const SONLANDIRMADA_ACIK = new Set(['gorunum.musteriEkrani', 'gorunum.koyu', 'hesap.hakkinda'])

export interface CekmeceOgesi {
  id: string
  metin: MetinAnahtari
  simge: string
  komut?: string
  cocuklar?: readonly CekmeceOgesi[]
}

export interface CekmeceGrubu {
  id: string
  metin: MetinAnahtari
  bolum: MetinAnahtari
  simge: string
  ogeler: readonly CekmeceOgesi[]
}

const O = (id: string, komutId: string, simge: string): CekmeceOgesi => ({ id, metin: `Cekmece.Oge.${id}` as MetinAnahtari, simge: S(simge), komut: komutId })

/** Çekmece grupları: İşlemler ve Ayarlar (AnaPencere.CekmeceyiKur'un öğeleri; çıkan öğeler alınmaz, Raporlar grubu
 *  yoktur — Günlük Kasa Raporu İşlemler'dedir, Y10). */
export const CEKMECE: readonly CekmeceGrubu[] = [
  {
    id: 'islemler',
    metin: 'Cekmece.Grup.Islemler',
    bolum: 'Cekmece.Bolum.Yonetim',
    simge: S('Hesap'),
    ogeler: [
      O('urunler', 'islem.urunler', 'Urunler'),
      O('musteriler', 'islem.musteriler', 'Musteriler'),
      O('kategoriler', 'islem.kategoriler', 'Kategoriler'),
      O('fiyatListeleri', 'islem.fiyatListeleri', 'FiyatListeleri'),
      O('stokGirisCikis', 'islem.stokGirisCikis', 'StokGirisCikis'),
      O('kasalar', 'islem.kasalar', 'Kasalar'),
      O('bankalar', 'islem.bankalar', 'Bankalar'),
      // Raporlar grubu yoktur: tek rapor Bankalar'ın altındadır (Y10).
      O('gunlukKasaRaporu', 'rapor.gunlukKasa', 'Grafik'),
    ],
  },
  {
    id: 'ayarlar',
    metin: 'Cekmece.Grup.Ayarlar',
    bolum: 'Cekmece.Bolum.Ayarlar',
    simge: S('Ayarlar'),
    ogeler: [
      O('musteriEkrani', 'gorunum.musteriEkrani', 'Ekran'),
      O('hizliTusListesi', 'ayar.hizliTus', 'HizliTus'),
      {
        id: 'dizaynlar',
        metin: 'Cekmece.Oge.dizaynlar',
        simge: S('Yazici'),
        cocuklar: [
          O('fisDizayn', 'ayar.fisDizayn', 'Fis'),
          O('iadeFisiDizayn', 'ayar.iadeFisiDizayn', 'Fis'),
          O('askiFisiDizayn', 'ayar.askiFisiDizayn', 'Fis'),
          O('evrakTasarimcisi', 'ayar.evrakTasarimcisi', 'Evrak'),
          O('tahsilatMakbuzuTasarim', 'ayar.tahsilatMakbuzuTasarim', 'Evrak'),
          O('odemeMakbuzuTasarim', 'ayar.odemeMakbuzuTasarim', 'Evrak'),
          O('ekstreSablonlari', 'ayar.ekstreSablonlari', 'Evrak'),
        ],
      },
      O('yerelAyarlar', 'ayar.yerel', 'Ayarlar'),
      O('kdvDepartmanlari', 'ayar.kdvDepartmanlari', 'Yuzde'),
      O('dovizBirimleri', 'ayar.dovizBirimleri', 'Doviz'),
      O('dovizKurlari', 'ayar.dovizKurlari', 'Doviz'),
      {
        id: 'tanimlar',
        metin: 'Cekmece.Oge.tanimlar',
        simge: S('Ayarlar'),
        cocuklar: [O('kartSayaclari', 'ayar.sayaclar', 'Sayac'), O('evrakSayaclari', 'ayar.sayaclar', 'Fis')],
      },
      O('teraziBarkodu', 'ayar.terazi', 'Terazi'),
      O('barkodKarakterleri', 'ayar.barkodKarakterleri', 'Barkod'),
      O('yaziciAyarlari', 'ayar.yazici', 'PrinterOutline'),
      O('teraziAyarlari', 'ayar.teraziCihazi', 'Terazi'),
    ],
  },
]

/** Görünürlüğün girdisi: oturumun rolü ve açık modülleri. */
export interface GorunurlukDurumu {
  /** 1 Admin, 2 Mağaza Yöneticisi, 3 Personel; oturum yoksa null. */
  rol: number | null
  dovizAcik: boolean
  promosyonAcik: boolean
}

/** Komut menüde/kısayolda görünür mü (G67/G69). */
export function komutGorunur(k: KomutTanimi, d: GorunurlukDurumu): boolean {
  if (k.kapi === 'sistem' && d.rol !== 1) return false
  if (k.kapi === 'yonetici' && d.rol !== 1 && d.rol !== 2) return false
  if (k.modul === 'doviz' && !d.dovizAcik) return false
  if (k.modul === 'promosyon' && !d.promosyonAcik) return false
  if (k.sunucu && d.rol === null) return false
  return true
}

/** Çekmece öğesi görünür mü: komutlu öğe komutuyla, çocuklu öğe en az bir görünür çocukla. */
export function ogeGorunur(o: CekmeceOgesi, d: GorunurlukDurumu): boolean {
  if (o.komut) return komutGorunur(komut(o.komut), d)
  return (o.cocuklar ?? []).some((c) => ogeGorunur(c, d))
}

/** Klavye olayının kısayol metni (`Ctrl+Shift+F9`); yalnız değiştirici tuşa basıldıysa null. */
export function kisayolMetni(o: { key: string; ctrlKey: boolean; metaKey?: boolean; altKey: boolean; shiftKey: boolean }): string | null {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(o.key)) return null
  const tus = o.key.length === 1 ? o.key.toUpperCase() : o.key
  const parcalar: string[] = []
  if (o.ctrlKey || o.metaKey) parcalar.push('Ctrl')
  if (o.altKey) parcalar.push('Alt')
  if (o.shiftKey) parcalar.push('Shift')
  parcalar.push(tus)
  return parcalar.join('+')
}

/** Kısayoldan komut bulur. */
export function kisayolKomutu(kisayol: string): KomutTanimi | undefined {
  return KOMUTLAR.find((k) => k.kisayol === kisayol)
}
