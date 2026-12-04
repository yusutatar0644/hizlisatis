// Yazıcı Ayarları → "Test bas" çıktısı: Türkçe karakterli metin, profil özeti ve
// barkod — kod sayfası, genişlik ve barkod okunurluğu tek bakışta görülsün.
// Satış ya da ticari kayıt doğmaz.
import { kagitMm as kagit, sutunSayisi, type FisCiktiSatiri, type FisCiktisi } from '../fis/cizim/fis-sablon'
import { profilOzeti, type KasaYaziciAyari, type YaziciProfili } from './profil'

export const TEST_TURKCE_SATIR = 'ĞÜŞİÖÇ ğüşıöç'
export const TEST_BARKOD = '1234567890128'

const iki = (n: number) => String(n).padStart(2, '0')

/** "dd.MM.yyyy HH:mm" (yerel saat). */
function tarihMetni(an: Date): string {
  return `${iki(an.getDate())}.${iki(an.getMonth() + 1)}.${an.getFullYear()} ${iki(an.getHours())}:${iki(an.getMinutes())}`
}

export function testCiktisi(p: YaziciProfili, kasa: KasaYaziciAyari, genislikMm: number, an: Date): FisCiktisi {
  const mm = kagit(genislikMm)
  const sutun = sutunSayisi(mm)
  const orta = (s: string) => (s.length >= sutun ? s : ' '.repeat(Math.floor((sutun - s.length) / 2)) + s)
  const ozet = profilOzeti(p, kasa)
  const satir = (metin: string, kalin = false, buyuk = false, barkod = false): FisCiktiSatiri => ({ metin, kalin, buyuk, ...(barkod ? { barkod: true } : {}) })
  return {
    kagitMm: mm,
    sutun,
    ruloBelge: false,
    satirlar: [
      // Çift boy satır yarım sütun genişliğindedir: ortalama da yarım sütuna göre.
      satir(' '.repeat(Math.max(0, Math.floor((sutun / 2 - 12) / 2))) + 'YAZICI TESTİ', true, true),
      satir(''),
      satir(orta(TEST_TURKCE_SATIR), true),
      satir(ozet.length > sutun ? ozet.slice(0, sutun) : ozet),
      satir(`${mm} mm · ${tarihMetni(an)}`),
      satir('-'.repeat(sutun)),
      satir(TEST_BARKOD, false, false, true),
      satir('-'.repeat(sutun)),
      satir(orta('Teşekkürler')),
    ],
  }
}
