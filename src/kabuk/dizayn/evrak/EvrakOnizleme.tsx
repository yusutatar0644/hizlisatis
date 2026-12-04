// ÖNİZLEME PENCERELERİ (Hızlı Satış `EvrakOnizlemeDialog` + `EskiEkstreSablonuDialog`).
// Evrak önizlemesi açık tasarımı türün örnek belgesiyle, basılan çıktıyla aynı motorla sayfa sayfa
// SAYFA İÇİNDE çizer; Yazdır sistem yazıcısına (`yazdirma().a4Bas`), Kaydet PDF'e
// (`yazdirma().pdfKaydet`) gider. Eski HTML ekstre şablonu yalnız salt okunur, korumalı (betiksiz)
// çerçevede örnek ekstreyle görünür; basılmaz.
import { Diyalog, EylemDugmesi, type Onem } from '@/bilesen'
import { evrakOnizlemeBasligi, evrakPdfAdi } from '@/govde/dizayn/evrak-tasarimcisi'
import { ekstreRender } from '@/govde/evrak/ekstre-render'
import { ornekEkstreVerisi } from '@/govde/evrak/ekstre'
import { evrakBasimHtml, evrakSayfalariHtml, type EvrakVerisi } from '@/govde/evrak/render'
import type { EvrakTasarim } from '@/govde/evrak/tasarim'
import { yazdirma } from '@/govde/yazdirma'
import { hataBandi } from '@/kabuk/arka-ofis/ortak'
import { t } from '@/metin'
import { useMemo } from 'react'

export interface EvrakOnizlemeOzellikleri {
  tasarim: EvrakTasarim
  ornek: EvrakVerisi
  /** Salt okunur şablon basılmaz ve PDF'e yazılmaz (bant uyarısı). */
  saltOkunurMesaji: string | null
  /** Tasarımcının bandı. */
  bildir: (mesaj: string, onem: Onem) => void
  kapat: () => void
}

export function EvrakOnizlemePenceresi({ tasarim, ornek, saltOkunurMesaji, bildir, kapat }: EvrakOnizlemeOzellikleri) {
  const baslik = evrakOnizlemeBasligi(tasarim.evrak)
  const sayfalar = useMemo(() => evrakSayfalariHtml(tasarim, ornek), [tasarim, ornek])

  const engel = (): boolean => {
    if (saltOkunurMesaji === null) return false
    bildir(saltOkunurMesaji, 'uyari')
    return true
  }

  const yazdir = async () => {
    if (engel()) return
    const s = await yazdirma().a4Bas(evrakBasimHtml(tasarim, ornek, baslik))
    if (!s.tamam) bildir(t('FisTasarim.YazdirilamadiOnek', s.hata ?? ''), 'hata')
  }

  const pdfKaydet = async () => {
    if (engel()) return
    const ad = evrakPdfAdi(tasarim.evrak, new Date())
    try {
      if (await yazdirma().pdfKaydet(ad, evrakBasimHtml(tasarim, ornek, baslik))) bildir(t('EvrakTasarim.PdfYazildi', ad), 'basari')
    } catch (e) {
      bildir(hataBandi(e).mesaj, 'hata')
    }
  }

  return (
    <Diyalog
      acik
      cerceve="pencere"
      baslik={baslik}
      aciklama={t('EvrakTasarim.OnizlemeIpucu')}
      genislik={1000}
      yukseklik={860}
      dugmeler={{ iptal: true }}
      iptalMetni={t('tb.Common.Close')}
      vazgec={kapat}
      kaydir={false}
      altIcerik={
        <div style={{ display: 'flex', gap: 8 }}>
          <EylemDugmesi simge="PrinterOutline" metin={t('tb.Viewer.Print')} onClick={() => void yazdir()} />
          <EylemDugmesi simge="ContentSaveOutline" metin={t('tb.Viewer.SaveDocument')} onClick={() => void pdfKaydet()} />
        </div>
      }
    >
      <div
        data-evrak-onizleme
        style={{ flex: '1 1 auto', minHeight: 0, overflow: 'auto', background: 'var(--tb-surface-sunken)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: 12 }}
        dangerouslySetInnerHTML={{ __html: sayfalar }}
      />
    </Diyalog>
  )
}

/** Eski HTML ekstre şablonunun salt okunur önizlemesi (örnek ekstreyle, betiksiz çerçevede). */
export function EskiEkstrePenceresi({ ad, html, kapat }: { ad: string; html: string; kapat: () => void }) {
  const belge = useMemo(() => ekstreRender(html, ornekEkstreVerisi(), false), [html])
  return (
    <Diyalog
      acik
      cerceve="pencere"
      baslik={t('EkstreTasarim.EskiOnizlemeBaslik', ad)}
      aciklama={t('EkstreTasarim.EskiOnizlemeAciklama')}
      genislik={1000}
      yukseklik={800}
      dugmeler={{ iptal: true }}
      iptalMetni={t('tb.Common.Close')}
      vazgec={kapat}
      kaydir={false}
    >
      <iframe data-eski-ekstre title={ad} sandbox="" srcDoc={belge} style={{ flex: '1 1 auto', minHeight: 0, width: '100%', border: '1px solid var(--tb-border)', background: '#fff' }} />
    </Diyalog>
  )
}
