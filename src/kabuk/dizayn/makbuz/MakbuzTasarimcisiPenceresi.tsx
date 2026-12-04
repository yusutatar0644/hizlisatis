// MAKBUZ TASARIMCISI PENCERESİ (Hızlı Satış `TahsilatMakbuzuTasarimcisiDialog` /
// `OdemeMakbuzuTasarimcisiDialog`) — evrak tasarımcısının tahsilat ya da ödeme makbuzuna kilitli
// kopyası: tür seçicisi yoktur; kalem tablosu ödeme satırlarıdır, kolon başlığı olduğu gibi görünür.
// Sayfa Boyutu Rulo 58/80 mm seçilince satır tabanlı rulo makbuz düzenleyicisine geçilir.
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import { EvrakTasarimcisi } from '../evrak/EvrakTasarimcisi'

export default function MakbuzTasarimcisiPenceresi({ kapat, secenek }: PencereOzellikleri<'tahsilat' | 'odeme'>) {
  return <EvrakTasarimcisi kip={secenek === 'odeme' ? 'odeme' : 'tahsilat'} kapat={kapat} />
}
