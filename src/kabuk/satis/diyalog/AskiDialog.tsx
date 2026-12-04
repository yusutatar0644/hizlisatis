// ASKIDAKİ SATIŞLAR — sunucudaki askı kayıtları (web kasa ve mobille ortak); başka kasada çağrılmış
// kayıt "açık" görünür. Alt satır seçili askının kalemlerini gösterir (Hızlı Satış AskiDialog).
// NAKİT (F5) / KART (F6) askıdan TAHSİLATTIR: askı çağrılır ve tahsilat formu o yöntemle açılır.
//
// Seçenek: `fisYazdir` (isteğe bağlı) — "Fişi yazdır" düğmesinin çağırdığı fiş basıcı; verilmezse
// düğme çizilmez (fiş basma satış ekranının işidir, burada yalnız askının künyesi hazırlanır).
// Sonuç: `{ secilen, tahsilat }` — `tahsilat` F5/F6'da Nakit/Kart, düz Çağır'da null. Silme
// diyalogun içinde yapılır (sonuç vermez); yalnız yönetici ve mağaza yöneticisi siler.
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Diyalog, Izgara, Simge, SetDugme, sor, type IzgaraSutunu } from '@/bilesen'
import { tarihSaat } from '@/govde/ortak/bicim'
import { SunucuAski, askiSunucusu, miktarGoster, OdemeYontemi, satirTutar, tlBicim, type AskiDetayi, type AskiOzeti } from '@/govde/satis'
import { useOturum } from '@/kabuk/oturum/baglam'
import { t } from '@/metin'
import type { SatisDiyalogOzellikleri } from './diyalog-ac'
import { AramaKutusu, ListeKarti } from './ortak'
import { satisDiyalogQk } from './qk'
import { askiSuz, type AskiSatiri } from './suzgec'

export type { AskiSatiri }
export interface AskiDialogSecenek {
  /** Seçili askının fişini yeniden basar; verilmezse düğme gösterilmez. */
  fisYazdir?: (detay: AskiDetayi) => Promise<void>
}
export interface AskiDialogSonuc {
  secilen: AskiSatiri
  /** F5 → Nakit, F6 → Kart; düz Çağır'da null (seçim askının planını ezer). */
  tahsilat: OdemeYontemi | null
}

const sunucu = () => new SunucuAski(askiSunucusu())

function satirYap(a: AskiOzeti): AskiSatiri {
  return { no: a.no, zaman: a.zaman, musteri: a.musteri, aciklama: a.baslik, toplam: a.tutar, acikMi: a.acikMi, uid: a.uid }
}

/** Plan türünün ekran adı; tanımadığı tür kendi kodunu yazar. */
export function niyetAdi(tur: string): string {
  switch (tur) {
    case 'nakit':
      return t('Tahsilat.Nakit')
    case 'kart':
      return t('Tahsilat.Kart')
    case 'havale':
      return t('Tahsilat.Havale')
    default:
      return tur
  }
}

/** Seçili askının kalem önizlemesi: kalemler, tahsilat planı, müşteri/telefon künyesi. */
export function onizlemeSatirlari(d: AskiDetayi): string[] {
  const satirlar = d.sepet.satirlar.map((s) => `${s.ad} · ${miktarGoster(s.miktar)} ${s.birim} × ${tlBicim(s.fiyat)} = ${tlBicim(satirTutar(s))}`)
  if (d.odemeNiyeti.length > 0) {
    satirlar.push(t('Aski.PlanSatiri', d.odemeNiyeti.map((n) => `${niyetAdi(n.tur)} ${tlBicim(n.tutar)}`).join(' + ')))
  }
  const kunye = [d.musteri?.unvan ? d.musteri.unvan : d.ad, d.telefon].filter((x) => x.length > 0)
  if (kunye.length > 0) satirlar.push(kunye.join(' · '))
  return satirlar
}

const SUTUNLAR: IzgaraSutunu<AskiSatiri>[] = [
  { kimlik: 'no', baslik: t('Aski.No'), genislik: 70, deger: (a) => a.no },
  { kimlik: 'zaman', baslik: t('Aski.Zaman'), genislik: 140, deger: (a) => tarihSaat(a.zaman.toISOString()) },
  { kimlik: 'musteri', baslik: t('Aski.Musteri'), genislik: 160, deger: (a) => a.musteri },
  { kimlik: 'aciklama', baslik: t('Aski.Aciklama'), genislik: 170, deger: (a) => a.aciklama },
  { kimlik: 'toplam', baslik: t('Satis.Toplam'), genislik: 100, para: true, deger: (a) => tlBicim(a.toplam) },
  { kimlik: 'acik', baslik: t('Aski.Acik'), genislik: 70, hiza: 'orta', deger: (a) => (a.acikMi ? '✓' : '') },
]

export default function AskiDialog({ secenek, bitir }: SatisDiyalogOzellikleri<AskiDialogSecenek, AskiDialogSonuc>) {
  const oturum = useOturum()
  const istemci = useQueryClient()
  const [arama, setArama] = useState('')
  const [seciliUid, setSeciliUid] = useState<string | null>(null)
  const [ileti, setIleti] = useState<string | null>(null)

  const liste = useQuery({
    queryKey: satisDiyalogQk.aski.liste(),
    queryFn: async () => (await sunucu().listele()).map(satirYap),
    gcTime: 0,
    staleTime: 0,
  })
  const satirlar = useMemo(() => askiSuz(liste.data ?? [], arama), [liste.data, arama])
  const secili = satirlar.find((a) => a.uid === seciliUid) ?? satirlar[0] ?? null

  const detay = useQuery({
    queryKey: satisDiyalogQk.aski.detay(secili?.uid ?? ''),
    queryFn: () => sunucu().getir(secili!.uid),
    enabled: secili !== null,
    gcTime: 0,
  })

  const yonetici = oturum.yonetici || oturum.sistemYoneticisi

  const onizleme = (() => {
    if (liste.isError) return t('Aski.SunucuOkunamadi', (liste.error as Error).message)
    if (liste.isPending) return t('Aski.Yukleniyor')
    if (satirlar.length === 0) return t((liste.data ?? []).length === 0 ? 'Aski.Bos' : 'Aski.AramaBos')
    if (!secili) return t('Aski.SecimYok')
    if (ileti) return ileti
    if (detay.isPending) return t('Aski.Yukleniyor')
    if (!detay.data) return t('Aski.Okunamadi')
    return onizlemeSatirlari(detay.data).join('\n')
  })()

  const cagir = (tahsilat: OdemeYontemi | null) => {
    if (secili) bitir({ secilen: secili, tahsilat })
  }

  const sil = async () => {
    if (!secili) return
    if (!(await sor(t('Aski.Sil'), t('Aski.SilSoru', secili.no), 'uyari'))) return
    try {
      await sunucu().sil(secili.uid)
      setIleti(null)
      await istemci.invalidateQueries({ queryKey: satisDiyalogQk.aski.kok })
    } catch (e) {
      setIleti((e as Error).message)
    }
  }

  const fisYazdir = async () => {
    const d = detay.data
    if (!d || !secenek.fisYazdir) {
      setIleti(t('Aski.Okunamadi'))
      return
    }
    try {
      await secenek.fisYazdir(d)
    } catch (e) {
      setIleti(t('Satis.FisHatasi', (e as Error).message))
    }
  }

  const yenile = () => {
    setIleti(null)
    void istemci.invalidateQueries({ queryKey: satisDiyalogQk.aski.kok })
  }

  return (
    <Diyalog
      acik
      cerceve="pencere"
      baslik={t('Aski.Baslik')}
      genislik={820}
      yukseklik={560}
      kaydir={false}
      tamamMetni={t('Aski.Cagir')}
      tamamEtkin={secili !== null}
      kabul={() => cagir(null)}
      vazgec={() => bitir(null)}
      altIcerik={
        <div style={{ display: 'flex', gap: 8 }}>
          {yonetici && <SetDugme onClick={() => void sil()}>{t('Aski.Sil')}</SetDugme>}
          {secenek.fisYazdir && <SetDugme onClick={() => void fisYazdir()}>{t('Aski.FisiYazdir')}</SetDugme>}
          <SetDugme onClick={() => cagir(OdemeYontemi.Nakit)}>{t('Aski.NakitF5')}</SetDugme>
          <SetDugme onClick={() => cagir(OdemeYontemi.Kart)}>{t('Aski.KartF6')}</SetDugme>
        </div>
      }
    >
      <div
        style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minHeight: 0 }}
        onKeyDown={(e) => {
          if (e.key !== 'F5' && e.key !== 'F6') return
          e.preventDefault()
          e.stopPropagation()
          cagir(e.key === 'F5' ? OdemeYontemi.Nakit : OdemeYontemi.Kart)
        }}
      >
        <div style={{ color: 'var(--tb-text-secondary)' }}>{t('Aski.Aciklama.Satir')}</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <AramaKutusu olcu="form" ipucu={t('Aski.Ara')} value={arama} onChange={(e) => setArama(e.target.value)} data-ilk-odak="" style={{ flex: 1 }} />
          <SetDugme onClick={yenile} disabled={liste.isFetching} title={t('Aski.Yenile')} aria-label={t('Aski.Yenile')}>
            <Simge ad="Refresh" boyut={18} />
          </SetDugme>
        </div>
        <ListeKarti style={{ flex: 1 }}>
          <Izgara
            veri={satirlar}
            sutunlar={SUTUNLAR}
            satirKimligi={(a) => a.uid}
            secili={secili?.uid ?? null}
            seciliDegisti={(k) => {
              setIleti(null)
              setSeciliUid(k)
            }}
            etkinlestir={() => cagir(null)}
            style={{ flex: 1, minHeight: 0 }}
            aria-label={t('Aski.Baslik')}
          />
        </ListeKarti>
        <div style={{ whiteSpace: 'pre-wrap', fontFamily: 'var(--font-mono)', maxHeight: 140, overflow: 'auto' }}>{onizleme}</div>
      </div>
    </Diyalog>
  )
}

