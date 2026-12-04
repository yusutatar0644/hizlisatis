// EVRAK TASARIMCISI PENCERESİ — genel evrak (fatura, irsaliye, sipariş, teklif) ya da Ekstre Tasarım.
// `tur: 'ekstre'` pencereyi Cari Ekstresi'ne kilitler (tür seçicisi gizli; eski HTML ekstre şablonu
// salt okunur açılır, önizlemesi eski şablonu örnek ekstreyle gösterir).
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import { EvrakTasarimcisi } from './EvrakTasarimcisi'

export default function EvrakTasarimcisiPenceresi({ kapat, secenek }: PencereOzellikleri<{ tur: 'evrak' | 'ekstre' }>) {
  return <EvrakTasarimcisi kip={secenek?.tur === 'ekstre' ? 'ekstre' : 'evrak'} kapat={kapat} />
}
