// BELGEYE ÜRÜN EKLE — belge formunun Ürün Ara penceresi (Hızlı Satış formu satış ekranının arama penceresini
// fiyatsız açar, başlık "Ürün Ara", onay "Belgeye Ekle"). HizliPOS'ta yerel katalog yoktur (Y1): arama sunucuda
// yapılır, sonuç TanStack Query önbelleğindedir (G33). Fiyat burada gösterilir ama satıra geçmez; satırın
// fiyatı seçimden sonra sunucu çözücüsünden gelir (G2). ↑/↓ seçer, Enter ya da çift tık ekler, Esc kapatır.
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Diyalog, Izgara, KasaAlan, KasaSimgeleri, Simge, type IzgaraSutunu } from '@/bilesen'
import { t } from '@/metin'
import { paraGoster } from '@/govde/arka-ofis/fatura/belge-tipleri'
import { qk } from '@/tel/api/arka-ofis/fatura/qk'
import { urunAra, type UrunAramaSatiri } from '@/tel/api/arka-ofis/fatura/kaynaklar'

export interface UrunAraOzellikleri {
  /** Açılıştaki arama metni (okutma kutusundaki metin). */
  arama?: string
  /** Seçilen ürün; vazgeçilirse null. */
  kapat: (urun: UrunAramaSatiri | null) => void
}

const GECIKME = 250

export default function UrunAraPenceresi({ arama = '', kapat }: UrunAraOzellikleri) {
  const [metin, setMetin] = useState(arama)
  const [sorgu, setSorgu] = useState(arama.trim())
  const [secili, setSecili] = useState<string | null>(null)

  useEffect(() => {
    const z = setTimeout(() => setSorgu(metin.trim()), GECIKME)
    return () => clearTimeout(z)
  }, [metin])

  const sonuc = useQuery({ queryKey: qk.urunArama(sorgu), queryFn: () => urunAra(sorgu), staleTime: 30_000 })
  const satirlar = sonuc.data ?? []
  const seciliUrun = satirlar.find(u => u.uid === secili) ?? satirlar[0] ?? null

  const sutunlar: IzgaraSutunu<UrunAramaSatiri>[] = [
    { kimlik: 'ad', baslik: t('Urun.Ad'), deger: u => u.ad, genislik: 300 },
    { kimlik: 'kod', baslik: t('Urun.Kod'), deger: u => u.kod, genislik: 120 },
    { kimlik: 'barkod', baslik: t('Urun.Barkod'), deger: u => (u.barkod.length > 0 ? u.barkod : '—'), genislik: 150 },
    { kimlik: 'birim', baslik: t('Urun.Birim'), deger: u => (u.birim.length > 0 ? u.birim : '—'), genislik: 80 },
    { kimlik: 'fiyat', baslik: t('Urun.SatisFiyati'), deger: u => paraGoster(u.satisFiyati), genislik: 120, para: true },
  ]

  return (
    <Diyalog
      acik
      cerceve="pencere"
      baslik={t('BelgeFormu.UrunAraBaslik')}
      genislik={1000}
      yukseklik={640}
      enAzGenislik={760}
      enAzYukseklik={460}
      dugmeler={{ tamam: true, iptal: true }}
      tamamMetni={t('BelgeFormu.BelgeyeEkle')}
      iptalMetni={t('tb.Common.Cancel')}
      tamamEtkin={seciliUrun !== null}
      kabul={() => seciliUrun && kapat(seciliUrun)}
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
              const i = seciliUrun ? satirlar.indexOf(seciliUrun) : -1
              const j = Math.max(0, Math.min(satirlar.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))
              setSecili(satirlar[j]?.uid ?? null)
            }
          }}
        />
        <div style={{ flex: '1 1 auto', minHeight: 0, display: 'flex', borderRadius: 10, border: '1px solid var(--tb-border)', background: 'var(--tb-grid-surface)', overflow: 'hidden' }}>
          <Izgara
            veri={satirlar}
            sutunlar={sutunlar}
            satirKimligi={u => u.uid}
            secili={seciliUrun?.uid ?? null}
            seciliDegisti={k => setSecili(k)}
            etkinlestir={u => kapat(u)}
            yogunluk="rahat"
            aria-label={t('BelgeFormu.UrunAraBaslik')}
            style={{ flex: '1 1 auto' }}
            bos={
              <div style={{ padding: 24, textAlign: 'center', opacity: 0.7 }}>
                {sonuc.isError ? (sonuc.error as Error).message : sonuc.isFetching ? '…' : t('UrunAra.Bulunamadi')}
              </div>
            }
          />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, opacity: 0.7 }}>
          <span>{t('UrunAra.Sayac', satirlar.length)}</span>
          <span>{t('UrunAra.KlavyeIpucu')}</span>
        </div>
      </div>
    </Diyalog>
  )
}
