// MÜŞTERİ SEÇ — müşteriye satış (F7), askıya al ve tahsilat formunun cari seçimi (Hızlı Satış
// MusteriSecDialog). Arama KELİME KELİMEDİR (kod · ünvan · telefon), "meh kas" → "Mehmet Kasap".
// Kasiyerin eli klavyede kalır: imleç arama kutusundadır; ↓ ya da Listele listeye geçer (ilk satır
// seçili), Enter seçer; aramada tek sonuç kalmışsa Enter doğrudan onu seçer (müşteri kodu okutulup
// Enter'lanır), birden çoksa listeye geçer. Esc her yerde formu kapatır.
//
// Seçenek: `musteriler` (anlık liste; tedarikçi de varsa `tedarikci` işaretli ve Tür sütunu çıkar),
// `perakendeSecilebilir` (müşteriye satışta yoktur; varsayılan true), `musteriEkle` (yeni kart açıcı;
// verilmezse Müşteri Ekle düğmesi görünmez — bkz. YeniMusteri).
// Sonuç: `{ secilen, perakende }`; Perakende'de `secilen` null ve `perakende` true.
import { useMemo, useRef, useState } from 'react'
import { BosDurum, Diyalog, EylemDugmesi, Izgara, type IzgaraSutunu } from '@/bilesen'
import { Para } from '@/govde/ortak/para'
import { BakiyeYonu, bakiyeYonu, tlBicim, type MusteriOzeti } from '@/govde/satis'
import { t } from '@/metin'
import type { SatisDiyalogOzellikleri } from './diyalog-ac'
import { EkranKlavyesiDugmesi } from './EkranKlavyesi'
import { AramaKutusu, ListeKarti, SolukYazi } from './ortak'
import { musteriSuz, type MusteriSatiri } from './suzgec'

export type { MusteriSatiri }
export interface MusteriSecDialogSecenek {
  musteriler: readonly MusteriSatiri[]
  perakendeSecilebilir?: boolean
  musteriEkle?: (() => Promise<MusteriOzeti | null>) | null
}
export interface MusteriSecDialogSonuc {
  secilen: MusteriSatiri | null
  perakende: boolean
}

const turAdi = () => t('Musteri.TurTedarikci')

function bakiyeHucresi(m: MusteriSatiri) {
  const bakiye = Para.oku(m.bakiye || '0')
  const yon = bakiyeYonu(bakiye)
  const renk = yon === BakiyeYonu.Borc ? 'var(--tb-danger)' : yon === BakiyeYonu.Alacak ? 'var(--tb-success)' : undefined
  return <span style={{ color: renk }}>{tlBicim(bakiye)}</span>
}

export default function MusteriSecDialog({ secenek, bitir }: SatisDiyalogOzellikleri<MusteriSecDialogSecenek, MusteriSecDialogSonuc>) {
  const [eklenenler, setEklenenler] = useState<readonly MusteriSatiri[]>([])
  const [arama, setArama] = useState('')
  const [seciliUid, setSeciliUid] = useState<string | null>(null)
  const kap = useRef<HTMLDivElement>(null)
  const aramaKutusu = useRef<HTMLInputElement>(null)

  const hepsi = useMemo(() => {
    const yeniler = new Set(eklenenler.map((m) => m.uid))
    return [...eklenenler, ...secenek.musteriler.filter((m) => !yeniler.has(m.uid))]
  }, [eklenenler, secenek.musteriler])
  const tedarikciVar = hepsi.some((m) => m.tedarikci)
  const liste = useMemo(() => musteriSuz(hepsi, arama, turAdi()), [hepsi, arama])
  const secili = liste.find((m) => m.uid === seciliUid) ?? null
  const perakendeSecilebilir = secenek.perakendeSecilebilir ?? true

  const sutunlar = useMemo<IzgaraSutunu<MusteriSatiri>[]>(
    () => [
      { kimlik: 'kod', baslik: t('Musteri.Kod'), genislik: 120, deger: (m) => m.kod },
      { kimlik: 'ad', baslik: t('Musteri.Ad'), genislik: 320, deger: (m) => m.ad },
      ...(tedarikciVar ? [{ kimlik: 'tur', baslik: t('Musteri.Tur'), genislik: 110, deger: (m: MusteriSatiri) => (m.tedarikci ? turAdi() : '') }] : []),
      { kimlik: 'tel', baslik: t('Musteri.Telefon'), genislik: 140, deger: (m) => m.telefon },
      { kimlik: 'bakiye', baslik: t('Musteri.Bakiye'), genislik: 140, para: true, deger: bakiyeHucresi },
    ],
    [tedarikciVar],
  )

  const sec = (m: MusteriSatiri | null) => {
    if (m) bitir({ secilen: m, perakende: false })
  }

  /** LİSTELE: imleci listeye verir; seçim yoksa ilk satır seçilir. Sonuç yoksa imleç aramada kalır. */
  const listeyeGec = (): boolean => {
    if (liste.length === 0) {
      aramaKutusu.current?.focus()
      return false
    }
    if (!secili) setSeciliUid(liste[0].uid)
    kap.current?.querySelector<HTMLElement>('[role="grid"]')?.focus()
    return true
  }

  const musteriEkle = async () => {
    const yeni = await secenek.musteriEkle?.()
    if (!yeni) return
    setEklenenler((onceki) => [yeni, ...onceki.filter((m) => m.uid !== yeni.uid)])
    setArama('')
    setSeciliUid(yeni.uid)
    setTimeout(() => kap.current?.querySelector<HTMLElement>('[role="grid"]')?.focus(), 0)
  }

  const tus = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return
    const aramada = e.target === aramaKutusu.current
    if (e.key === 'ArrowDown' && aramada) {
      if (listeyeGec()) e.preventDefault()
    } else if (e.key === 'Enter' && aramada) {
      e.preventDefault()
      e.stopPropagation()
      if (liste.length === 1) sec(liste[0])
      else listeyeGec()
    }
  }

  const sayiMetni =
    liste.length === hepsi.length
      ? t(tedarikciVar ? 'Musteri.SonucSayisiCari' : 'Musteri.SonucSayisi', liste.length)
      : t(tedarikciVar ? 'Musteri.SonucSayisiSuzuluCari' : 'Musteri.SonucSayisiSuzulu', liste.length, hepsi.length)

  return (
    <Diyalog
      acik
      cerceve="panel"
      olcu="oturt"
      baslik={t('Musteri.SecBaslik')}
      aciklama={t('Musteri.SecAciklama')}
      genislik={860}
      enAzGenislik={680}
      enAzYukseklik={460}
      kaydir={false}
      altSerit={false}
      kabul={() => sec(secili)}
      vazgec={() => bitir(null)}
    >
      <div ref={kap} onKeyDownCapture={tus} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <AramaKutusu
            ref={aramaKutusu}
            ipucu={t('Musteri.AraIpucu')}
            value={arama}
            onChange={(e) => setArama(e.target.value)}
            data-ilk-odak=""
            style={{ flex: 1 }}
          />
          <EylemDugmesi simge="Magnify" metin={t('Musteri.Listele')} tur="secili" title={t('Musteri.ListeleIpucu')} onClick={() => listeyeGec()} />
          {secenek.musteriEkle && <EylemDugmesi simge="Plus" metin={t('Musteri.Ekle')} title={t('Musteri.EkleIpucu')} onClick={() => void musteriEkle()} />}
        </div>
        <ListeKarti style={{ flex: 1 }}>
          {liste.length === 0 ? (
            <BosDurum simge="AccountMultipleOutline" aciklama={t('Musteri.SonucYok')} style={{ flex: 1 }} />
          ) : (
            <Izgara
              veri={liste}
              sutunlar={sutunlar}
              satirKimligi={(m) => m.uid}
              secili={secili?.uid ?? null}
              seciliDegisti={(k) => setSeciliUid(k)}
              etkinlestir={sec}
              yogunluk="rahat"
              baslikYaziBoyu={15}
              yaziBoyu={15}
              style={{ flex: 1, minHeight: 0 }}
              aria-label={t('Musteri.SecBaslik')}
            />
          )}
        </ListeKarti>
        <div style={{ display: 'flex', justifyContent: 'space-between', margin: '10px 4px 0' }}>
          <SolukYazi>{sayiMetni}</SolukYazi>
          <SolukYazi>{t('Musteri.KlavyeIpucu')}</SolukYazi>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 14, alignItems: 'center' }}>
          {perakendeSecilebilir && <EylemDugmesi simge="AccountOutline" metin={t('Musteri.Perakende')} onClick={() => bitir({ secilen: null, perakende: true })} />}
          <EkranKlavyesiDugmesi />
          <div style={{ flex: 1 }} />
          <EylemDugmesi simge="Close" metin={t('Musteri.Iptal')} onClick={() => bitir(null)} />
          <EylemDugmesi simge="Check" metin={t('Musteri.Sec')} tur="onay" disabled={secili === null} onClick={() => sec(secili)} />
        </div>
      </div>
    </Diyalog>
  )
}
