import type { Para } from '@/govde/ortak/para'
import { bosHesapDurumu } from '@/govde/fis/cizim/rulo-baski-bilgisi'
import { toplamYaziyla, type RuloBelgeCarisi, type RuloBelgeVerisi, type RuloMagaza } from '@/govde/fis/cizim/rulo-belge'
import { paraMetni } from '@/govde/fis/fis-verisi'
import type { EvrakVerisi } from './render'
import { EVRAK_TIPLERI } from './tasarim'

/**
 * MAKBUZ BELGESİ — tahsilat/ödeme makbuzunun taşıyıcıdan bağımsız hâli. A4
 * evrak verisi (render.ts) ve rulo belge verisi (rulo-belge.ts) aynı
 * kaynaktan kurulur: firma künyesi gerçek mağazadan, cari künyesi cari
 * kartından, satırlar her ödeme satırından (vadesiyle). Tutarlar sunucunun
 * ya da kullanıcının girdiği değerin TR yazımıdır; hesap yapılmaz (G5).
 */
export type MakbuzTipi = 'collection_receipt' | 'payment_receipt'

export interface MakbuzSatiri {
  /** "Nakit", "Kredi Kartı", "Havale", "Çek"… */
  odemeTuru: string
  aciklama: string
  /** gg.aa.yyyy; vadesiz satırda boş. */
  vade: string
  tutar: Para
  /** Para birimi kodu ("TL", "USD"). */
  doviz: string
}

export interface MakbuzGirdisi {
  tip: MakbuzTipi
  belgeNo: string
  /** gg.aa.yyyy */
  tarih: string
  /** SS:dd; bilinmiyorsa boş. */
  saat: string
  aciklama: string
  duzenleyen: string
  firma: RuloMagaza
  cari: RuloBelgeCarisi
  satirlar: MakbuzSatiri[]
  toplam: Para
  /** Toplamın para birimi kodu. */
  paraBirimi: string
}

/** Ödeme/tahsilat işlem türünün makbuz satırındaki adı. */
export function odemeTuruAdi(transType: number): string {
  switch (transType) {
    case 1047:
    case 1049:
      return 'Nakit'
    case 1048:
    case 1050:
      return 'Kredi Kartı'
    case 1051:
    case 1052:
      return 'Havale'
    case 1053:
      return 'Alacak Dekontu'
    case 1054:
      return 'Borç Dekontu'
    case 1057:
      return 'Hakediş'
    default:
      return 'Ödeme'
  }
}

/** Makbuz tipi ödeme ailesinden mi (ödeme makbuzu): 1049–1051, 1054 ve karma ödeme 2002. */
export function makbuzTipi(transType: number): MakbuzTipi {
  return [1049, 1050, 1051, 1054, 2002].includes(transType) ? 'payment_receipt' : 'collection_receipt'
}

/** "YYYY-MM-DD…" → "gg.aa.yyyy" (boş/bozuk değer boş). */
export function trTarih(iso: string | null | undefined): string {
  const [y, m, d] = (iso ?? '').slice(0, 10).split('-')
  return d && m && y ? `${d}.${m}.${y}` : ''
}

const belgeAdi = (tip: MakbuzTipi) => EVRAK_TIPLERI.find((x) => x.tip === tip)?.belgeAdi ?? ''

/** A4 evrak verisi (bant düzeninin alan/kalem sözlüğü). */
export function makbuzEvrakVerisi(g: MakbuzGirdisi): EvrakVerisi {
  const toplam = paraMetni(g.toplam)
  return {
    alanlar: {
      firmaAdi: g.firma.ad,
      belgeAdi: belgeAdi(g.tip),
      belgeNo: g.belgeNo,
      tarih: g.tarih,
      vade: '',
      cariUnvan: g.cari.unvan,
      cariVkn: g.cari.vkn,
      cariVergiDairesi: g.cari.vergiDairesi,
      cariAdres: g.cari.adres,
      cariTel: g.cari.tel,
      cariEposta: g.cari.eposta,
      belgeNotu: g.aciklama,
      araToplam: `${toplam} ${g.paraBirimi}`,
      iskonto: '',
      kdv: '',
      genelToplam: `${toplam} ${g.paraBirimi}`,
      genelToplamYaziyla: toplamYaziyla(toplam, g.paraBirimi),
      sayfa: '',
    },
    kalemler: g.satirlar.map((s, i) => ({
      sira: String(i + 1),
      kod: s.odemeTuru,
      ad: s.aciklama,
      vade: s.vade,
      tutar: paraMetni(s.tutar),
      birim: s.doviz,
    })),
  }
}

/** Rulo belge verisi (içerik bandı her ödeme satırı için tekrarlanır). */
export function makbuzRuloVerisi(g: MakbuzGirdisi): RuloBelgeVerisi {
  return {
    tur: g.tip === 'payment_receipt' ? 'OdemeMakbuzu' : 'TahsilatMakbuzu',
    magaza: g.firma,
    belge: {
      belgeAdi: belgeAdi(g.tip),
      belgeNo: g.belgeNo,
      tarih: g.tarih,
      saat: g.saat,
      vade: '',
      belgeNotu: g.aciklama,
      duzenleyen: g.duzenleyen,
      paraBirimi: g.paraBirimi,
      araToplam: '',
      iskontoToplam: '',
      netToplam: '',
      kdvToplam: '',
      toplam: paraMetni(g.toplam),
      // Sunucunun baskı bilgisinden (veri.ts ruloVerisiGetir → baskiBilgisiniUygula); okunamazsa boş.
      odemeTipi: '',
      satisci: '',
      toplamMiktar: '',
      kalanTutar: '',
      paylasimBaglantisi: '',
    },
    cari: g.cari,
    odemeSatirlari: g.satirlar.map((s) => ({ odemeTuru: s.odemeTuru, aciklama: s.aciklama, vade: s.vade, tutar: paraMetni(s.tutar), doviz: s.doviz })),
    kalemler: [],
    vergiKirilimi: [],
    hesap: bosHesapDurumu(),
    odemeDokumu: [],
  }
}

/** Boş cari künyesi (cari okunamazsa yalnız unvan basılır). */
export function bosCari(unvan = ''): RuloBelgeCarisi {
  return { unvan, kod: '', vkn: '', vergiDairesi: '', adres: '', tel: '', eposta: '' }
}
