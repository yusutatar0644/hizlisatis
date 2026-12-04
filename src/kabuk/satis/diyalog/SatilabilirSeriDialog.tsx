// SATILABİLİR SERİ SEÇ — seri takipli ürün okutulunca açılır (Hızlı Satış SatilabilirSeriDialog).
// Liste sunucudan gelir (mağazanın kendi stok yerinde STOKTA olanlar); sepette bulunan seriler çağıran
// tarafından zaten düşülmüştür (`sepettekileriDus`). Çoklu seçim seçim kutularıyladır (dokunmatik);
// arama kutusu süzer, TAM seri no okutulursa o seri işaretlenir ve kutu boşalır. Seçilen her seri
// sepette ayrı, 1 adetli satır olur. Esc kapatır; Enter: kutuda okutulanı işler, kutu boşken ekler.
//
// Seçenek: `urunAdi` (başlıkta), `liste` satılabilir seriler. Sonuç: işaretlenen seriler, listedeki
// sırayla (`SatilabilirSeri[]`); hiç işaret yokken Sepete Ekle reddedilir ve nedeni söyler.
import { useMemo, useRef, useState } from 'react'
import { BosDurum, Diyalog, EylemDugmesi, Izgara, Simge, type IzgaraSutunu } from '@/bilesen'
import { okutulanSeri, seriAra, tamEslesenSeri, type SatilabilirSeri } from '@/govde/satis'
import { t } from '@/metin'
import type { SatisDiyalogOzellikleri } from './diyalog-ac'
import { AramaKutusu, ListeKarti, SolukYazi } from './ortak'

export interface SatilabilirSeriDialogSecenek {
  urunAdi: string
  liste: readonly SatilabilirSeri[]
}
export type SatilabilirSeriDialogSonuc = SatilabilirSeri[]

function IsaretKutusu({ isaretli }: { isaretli: boolean }) {
  return (
    <span
      aria-hidden
      data-isaretli={isaretli ? 'true' : undefined}
      style={{
        width: 18,
        height: 18,
        borderRadius: 3,
        border: '1px solid var(--tb-control-border)',
        background: isaretli ? 'var(--tb-accent)' : 'var(--tb-input)',
        color: 'var(--tb-accent-fg, #fff)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {isaretli && <Simge ad="Check" boyut={14} />}
    </span>
  )
}

export default function SatilabilirSeriDialog({ secenek, bitir }: SatisDiyalogOzellikleri<SatilabilirSeriDialogSecenek, SatilabilirSeriDialogSonuc>) {
  const tum = secenek.liste
  const [arama, setArama] = useState('')
  const [isaretli, setIsaretli] = useState<ReadonlySet<string>>(new Set())
  const [imlec, setImlec] = useState<string | null>(null)
  const [uyari, setUyari] = useState<string | null>(null)
  const kap = useRef<HTMLDivElement>(null)
  const dokunuldu = useRef(false)
  const liste = useMemo(() => seriAra(tum, arama), [tum, arama])

  const degistir = (seriNo: string, durum?: boolean) =>
    setIsaretli((o) => {
      const y = new Set(o)
      if (durum ?? !y.has(seriNo)) y.add(seriNo)
      else y.delete(seriNo)
      return y
    })

  const sutunlar = useMemo<IzgaraSutunu<SatilabilirSeri>[]>(
    () => [
      { kimlik: 'isaret', baslik: '', genislik: 44, hiza: 'orta', boyutlanir: false, deger: (s) => <IsaretKutusu isaretli={isaretli.has(s.seriNo)} /> },
      { kimlik: 'seri', baslik: t('SeriSec.Sutun.Seri'), genislik: 240, deger: (s) => s.seriNo },
      { kimlik: 'kod', baslik: t('Urun.Kod'), genislik: 140, deger: (s) => s.urunKodu },
      { kimlik: 'ad', baslik: t('Urun.Ad'), genislik: 300, deger: (s) => s.urunAdi },
    ],
    [isaretli],
  )

  const kabul = () => {
    if (isaretli.size === 0) {
      setUyari(t('SeriSec.SecimYok'))
      return
    }
    bitir(tum.filter((s) => isaretli.has(s.seriNo)))
  }

  /** Kutudaki metni işler (Enter): TAM eşleşen seri işaretlenir ve kutu boşalır; tek sonuç kaldıysa o işaretlenir. */
  const okut = () => {
    if (arama.trim().length === 0) {
      if (isaretli.size > 0) kabul()
      return
    }
    const bulunan = tamEslesenSeri(tum, arama) ?? (liste.length === 1 ? liste[0] : null)
    if (!bulunan) {
      setUyari(t('SeriSec.Yok', okutulanSeri(arama)))
      return
    }
    degistir(bulunan.seriNo, true)
    setUyari(null)
    setArama('')
  }

  const tus = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return
    if (e.key === 'Enter') {
      e.preventDefault()
      e.stopPropagation()
      if (e.target instanceof HTMLInputElement) okut()
      else kabul()
    } else if (e.key === ' ' && imlec !== null && (e.target as HTMLElement).getAttribute('role') === 'grid') {
      e.preventDefault()
      degistir(imlec)
    }
  }

  return (
    <Diyalog
      acik
      cerceve="pencere"
      olcu="oturt"
      baslik={t('SeriSec.Baslik', secenek.urunAdi)}
      genislik={760}
      enAzGenislik={620}
      enAzYukseklik={420}
      kaydir={false}
      altSerit={false}
      vazgec={() => bitir(null)}
    >
      <div
        ref={kap}
        onKeyDownCapture={tus}
        onPointerDownCapture={() => {
          dokunuldu.current = true
        }}
        style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}
      >
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <AramaKutusu ipucu={t('SeriSec.Ipucu')} value={arama} onChange={(e) => setArama(e.target.value)} data-ilk-odak="" style={{ flex: 1 }} />
          <EylemDugmesi
            simge="Check"
            metin={t('SeriSec.TumunuSec')}
            onClick={() => setIsaretli((o) => new Set([...o, ...liste.map((s) => s.seriNo)]))}
          />
        </div>
        <ListeKarti style={{ flex: 1 }}>
          {liste.length === 0 ? (
            <BosDurum simge="PackageVariantClosed" aciklama={t('SeriSec.Bulunamadi')} style={{ flex: 1 }} />
          ) : (
            <Izgara
              veri={liste}
              sutunlar={sutunlar}
              satirKimligi={(s) => s.seriNo}
              secili={imlec}
              seciliDegisti={(k) => {
                setImlec(k)
                if (k !== null && dokunuldu.current) degistir(k)
                dokunuldu.current = false
              }}
              etkinlestir={() => undefined}
              yogunluk="rahat"
              yaziBoyu={15}
              style={{ flex: 1, minHeight: 0 }}
              aria-label={t('SeriSec.Baslik', secenek.urunAdi)}
            />
          )}
        </ListeKarti>
        {uyari && <div style={{ color: 'var(--tb-danger)', marginTop: 8, overflowWrap: 'anywhere' }}>{uyari}</div>}
        <div style={{ display: 'flex', gap: 8, marginTop: 14, alignItems: 'center' }}>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <SolukYazi style={{ fontSize: 'inherit' }}>{t('SeriSec.Sayac', isaretli.size, tum.length)}</SolukYazi>
            <SolukYazi>{t('SeriSec.KlavyeIpucu')}</SolukYazi>
          </div>
          <EylemDugmesi simge="Close" metin={t('Musteri.Iptal')} onClick={() => bitir(null)} />
          <EylemDugmesi simge="CartOutline" metin={t('SeriSec.SepeteEkle')} tur="onay" onClick={kabul} />
        </div>
      </div>
    </Diyalog>
  )
}
