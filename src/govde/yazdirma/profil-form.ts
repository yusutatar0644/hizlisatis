// Yazıcı Ayarları formunun saf kuralları (Hızlı Satış `YaziciProfilPaneli.Gorunurluk`):
// hangi alanın göründüğü ve not satırı profilden türer; ekran yalnız çizer.
import type { MetinAnahtari } from '@/metin'
import type { YaziciProfili } from './profil'

export interface AlanGorunurlugu {
  windows: boolean
  adres: boolean
  port: boolean
  com: boolean
  baud: boolean
  dpi: boolean
  genislik: boolean
  /** Not satırının metin anahtarı; yoksa null. */
  not: MetinAnahtari | null
}

/** Yalnız seçili dile ve bağlantıya ait alanlar görünür. */
export function alanGorunurlugu(p: YaziciProfili, windowsYazicisiVar: boolean): AlanGorunurlugu {
  const raster = p.dil === 'EscPosGrafik'
  const windowsBaglanti = p.baglanti === 'WindowsYazicisi'
  const kasa = p.baglanti === 'KasaAyari'
  const bluetooth = p.baglanti === 'BluetoothCom'
  return {
    windows: windowsBaglanti || (kasa && windowsYazicisiVar),
    adres: p.baglanti === 'Ag',
    port: p.baglanti === 'Ag',
    com: bluetooth,
    baud: bluetooth,
    dpi: raster || p.dil === 'WindowsCizimi',
    genislik: raster || p.dil === 'WindowsCizimi',
    not:
      windowsBaglanti && !windowsYazicisiVar
        ? 'Yazici.Not.WindowsYazicisiYok'
        : kasa
          ? 'Yazici.Not.KasaAyari'
          : bluetooth
            ? 'Yazici.Not.Bluetooth'
            : raster
              ? 'Yazici.Not.Raster'
              : null,
  }
}

/** "Kasa ayarlarındaki yazıcı" bağlantısında listeden yazıcı seçmek bağlantıyı Windows yazıcısına çevirir. */
export function windowsYazicisiSecildi(p: YaziciProfili, ad: string): YaziciProfili {
  return { ...p, windowsAdi: ad, baglanti: p.baglanti === 'KasaAyari' && ad !== '' ? 'WindowsYazicisi' : p.baglanti }
}
