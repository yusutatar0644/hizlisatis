// FİŞE ÜRÜN EKLE — stok fişinin ürün arama penceresi. Hızlı Satış burada satış ekranının Ürün Ara penceresini
// fiyatsız açar; HizliPOS'ta o pencere henüz bu klasörün dışında olduğundan fişin kendi kataloğu üzerinde aynı
// düzende sade bir arama kurulur: üstte arama kutusu, ortada ürün ızgarası, altta sayaç, İptal ve "Fişe Ekle".
// ↑/↓ seçer, Enter ya da çift tık ekler, Esc kapatır.
import { useMemo, useState } from 'react'
import { Diyalog, Izgara, KasaAlan, KasaSimgeleri, Simge, type IzgaraSutunu } from '@/bilesen'
import { urunAra, type StokFisiUrunu } from '@/govde/arka-ofis/stok/stok-fisi'
import { t } from '@/metin'

export interface UrunAraOzellikleri {
  katalog: readonly StokFisiUrunu[]
  /** Açılıştaki arama metni (okutma kutusundaki metin). */
  arama?: string
  /** Seçilen ürün; vazgeçilirse null. */
  kapat: (urun: StokFisiUrunu | null) => void
}

export default function UrunAraPenceresi({ katalog, arama = '', kapat }: UrunAraOzellikleri) {
  const [metin, setMetin] = useState(arama)
  const sonuc = useMemo(() => urunAra(katalog, metin), [katalog, metin])
  const [secili, setSecili] = useState<string | null>(null)
  const seciliUrun = sonuc.find(u => u.uid === secili) ?? sonuc[0] ?? null

  const sutunlar: IzgaraSutunu<StokFisiUrunu>[] = [
    { kimlik: 'kod', baslik: t('StokFis.Sutun.UrunKodu'), deger: u => u.kod, genislik: 130 },
    { kimlik: 'ad', baslik: t('StokFis.Sutun.UrunAdi'), deger: u => u.ad, genislik: 320 },
    { kimlik: 'barkod', baslik: t('StokFis.Sutun.Barkod'), deger: u => (u.barkod.length > 0 ? u.barkod : '—'), genislik: 160 },
    { kimlik: 'birim', baslik: t('StokFis.Sutun.Birim'), deger: u => (u.birim.length > 0 ? u.birim : '—'), genislik: 80 },
  ]

  const ekle = () => {
    if (seciliUrun) kapat(seciliUrun)
  }

  return (
    <Diyalog
      acik
      cerceve="pencere"
      baslik={t('StokFis.UrunAraBaslik')}
      genislik={820}
      yukseklik={600}
      enAzYukseklik={420}
      dugmeler={{ tamam: true, iptal: true }}
      tamamMetni={t('StokFis.FiseEkle')}
      tamamEtkin={seciliUrun !== null}
      kabul={ekle}
      vazgec={() => kapat(null)}
      kaydir={false}
    >
      <div style={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0, gap: 12 }}>
        <KasaAlan
          autoFocus
          aria-label={t('UrunAra.Ipucu')}
          value={metin}
          ipucu={t('UrunAra.Ipucu')}
          solIcerik={<Simge ad={KasaSimgeleri.Ara} boyut={20} style={{ margin: '0 8px 0 14px', color: 'var(--color-kasa-metin-ikincil)' }} />}
          onChange={e => {
            setMetin(e.target.value)
            setSecili(null)
          }}
          onKeyDown={e => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              const i = seciliUrun ? sonuc.indexOf(seciliUrun) : -1
              const j = Math.max(0, Math.min(sonuc.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))
              setSecili(sonuc[j]?.uid ?? null)
            }
          }}
        />
        <div style={{ flex: '1 1 auto', minHeight: 0, display: 'flex', borderRadius: 10, border: '1px solid var(--tb-border)', background: 'var(--tb-grid-surface)', overflow: 'hidden' }}>
          <Izgara
            veri={sonuc}
            sutunlar={sutunlar}
            satirKimligi={u => u.uid}
            secili={seciliUrun?.uid ?? null}
            seciliDegisti={k => setSecili(k)}
            etkinlestir={u => kapat(u)}
            yogunluk="rahat"
            aria-label={t('StokFis.UrunAraBaslik')}
            style={{ flex: '1 1 auto' }}
            bos={<div style={{ padding: 24, textAlign: 'center', opacity: 0.7 }}>{t('UrunAra.Bulunamadi')}</div>}
          />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, opacity: 0.7 }}>
          <span>{t('UrunAra.Sayac', sonuc.length)}</span>
          <span>{t('UrunAra.KlavyeIpucu')}</span>
        </div>
      </div>
    </Diyalog>
  )
}
