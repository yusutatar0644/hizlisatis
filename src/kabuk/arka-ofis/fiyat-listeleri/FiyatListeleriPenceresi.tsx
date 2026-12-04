// FİYAT LİSTELERİ (Hızlı Satış `FiyatListeleriDialog`, liste penceresi) — liste TANIMLARI. Başlıkta
// Yenile ve yeşil Yeni Fiyat Listesi; araç çubuğunda arama (ad ve varsayılan formül). Izgaranın ✎ ve
// 🗑 sütunları kendi işini yapar, satırın geri kalanı listenin çalışma sayfasını açar. Liste parasızdır
// ve mağaza-üstü ortak karttır (G23/G71); varsayılan formülün sözdizimini sunucu doğrular (G16).
// Klavye: açılışta imleç aramada, ↓ ya da Enter listeye geçer, listede Enter çalışma sayfasını açar,
// Esc kapatır.
import { useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { EylemDugmesi, KasaSimgeleri, sor } from '@/bilesen'
import { t } from '@/metin'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import { ListePenceresi, WebIzgara, useArkaOfisIsi, type WebIzgaraSutunu } from '@/kabuk/arka-ofis/ortak'
import {
  donemEtiketi,
  durumMetni,
  listeIskontosuMetni,
  listeSuz,
  magazaMetni,
  magazayaOzel,
  type FiyatListesiTanimi,
} from '@/govde/arka-ofis/fiyat-listeleri/fiyat-listesi'
import { fiyatListeleri, fiyatListesiSil, qk } from '@/tel/api/arka-ofis/fiyat-listeleri/fiyat-listesi'
import { AramaKutusu, Ton, izgarayaGec, useSorguBandi } from '../kategoriler/pencere-parcalari'
import { HucreDugmesi } from './hucre-dugmesi'
import FiyatListesiKartiPenceresi from './FiyatListesiKartiPenceresi'
import FiyatListesiCalismaPenceresi from './FiyatListesiCalismaPenceresi'

/** "Hızlı Satış" sütunu: kasanın fiyat listesi panelinde kaçıncı sırada; işaretsiz "—". */
export function hizliSatisMetni(l: FiyatListesiTanimi): string {
  if (!l.hizliSatistaGoster) return '—'
  return l.hizliSatisSirasi > 0 ? t('FiyatListeleri.HizliSatisSira', l.hizliSatisSirasi) : t('FiyatListeleri.HizliSatisGosteriliyor')
}

/** Silme sorusu: içinde fiyat olan liste satır sayısıyla sorulur. */
export function silmeSorusu(l: FiyatListesiTanimi): string {
  return l.fiyatSayisi > 0 ? t('FiyatListeleri.SilSoruSatirli', l.ad, l.fiyatSayisi) : t('FiyatListeleri.SilSoru', l.ad)
}

const trSayi = (n: number) => n.toLocaleString('tr-TR')

export default function FiyatListeleriPenceresi({ kapat }: PencereOzellikleri) {
  const qc = useQueryClient()
  const is0 = useArkaOfisIsi()
  const sorgu = useQuery({ queryKey: qk.listeler(), queryFn: fiyatListeleri })
  const is = useSorguBandi(is0, sorgu, m => t('FiyatListeleri.Yuklenemedi', m))
  const listeler = sorgu.data ?? []

  const [arama, setArama] = useState('')
  const [seciliUid, setSeciliUid] = useState<string | null>(null)
  const [kart, setKart] = useState<{ liste: FiyatListesiTanimi | null } | null>(null)
  const [calismaUid, setCalismaUid] = useState<string | null>(null)
  const izgaraKabi = useRef<HTMLDivElement>(null)
  /** Satıra basılınca (pointerdown) seçilen satır — ardından gelen tıklama onu açar. */
  const basilan = useRef<FiyatListesiTanimi | null>(null)

  const satirlar = listeSuz(listeler, arama)
  const secili = satirlar.find(l => l.uid === seciliUid) ?? null
  const altPencereAcik = kart !== null || calismaUid !== null

  const yenile = () => void qc.invalidateQueries({ queryKey: qk.kok })

  const sil = async (l: FiyatListesiTanimi) => {
    if (!(await sor(t('FiyatListeleri.SilBaslik'), silmeSorusu(l), 'uyari'))) return
    if (!(await is.tekYazim(() => fiyatListesiSil(l.uid)))) return
    await qc.invalidateQueries({ queryKey: qk.kok })
    is.bantGoster(t('FiyatListeleri.Silindi'), 'basari')
  }

  const sutunlar: WebIzgaraSutunu<FiyatListesiTanimi>[] = [
    { kimlik: 'ad', baslik: t('FiyatListeleri.Sutun.Ad'), genislik: 260, metin: l => l.ad, deger: l => <Ton kalin>{l.ad}</Ton> },
    {
      kimlik: 'donem',
      baslik: t('FiyatListeleri.Sutun.Donem'),
      genislik: 200,
      metin: donemEtiketi,
      deger: l => <Ton ton={l.baslangic.length === 0 && l.bitis.length === 0 ? 'soluk' : undefined}>{donemEtiketi(l)}</Ton>,
    },
    {
      kimlik: 'formul',
      baslik: t('FiyatListeleri.Sutun.Formul'),
      genislik: 160,
      metin: l => l.varsayilanFormul || '—',
      deger: l => <Ton ton={l.varsayilanFormul.length > 0 ? undefined : 'soluk'}>{l.varsayilanFormul || '—'}</Ton>,
    },
    {
      kimlik: 'iskonto',
      baslik: t('FiyatListeleri.Sutun.Iskonto'),
      genislik: 120,
      metin: listeIskontosuMetni,
      deger: l => <Ton ton={l.listeIskontosu === null ? 'soluk' : undefined}>{listeIskontosuMetni(l)}</Ton>,
    },
    {
      kimlik: 'magaza',
      baslik: t('FiyatListeleri.Sutun.Magaza'),
      genislik: 140,
      metin: magazaMetni,
      deger: l => <Ton ton={magazayaOzel(l) ? undefined : 'soluk'}>{magazaMetni(l)}</Ton>,
    },
    { kimlik: 'fiyatSayisi', baslik: t('FiyatListeleri.Sutun.FiyatSayisi'), genislik: 110, para: true, metin: l => trSayi(l.fiyatSayisi), deger: l => trSayi(l.fiyatSayisi) },
    {
      kimlik: 'durum',
      baslik: t('FiyatListeleri.Sutun.Durum'),
      genislik: 90,
      metin: durumMetni,
      deger: l => (
        <Ton ton={l.durum ? 'basari' : 'soluk'} dolgu>
          {durumMetni(l)}
        </Ton>
      ),
    },
    {
      kimlik: 'hizliSatis',
      baslik: t('FiyatListeleri.Sutun.HizliSatis'),
      genislik: 120,
      metin: hizliSatisMetni,
      deger: l => (
        <Ton ton={l.hizliSatistaGoster ? 'birincil' : 'soluk'} dolgu={l.hizliSatistaGoster}>
          {hizliSatisMetni(l)}
        </Ton>
      ),
    },
    {
      kimlik: 'duzenle',
      baslik: '',
      genislik: 48,
      hiza: 'orta',
      boyutlanir: false,
      deger: l => <HucreDugmesi simge="PencilOutline" ipucu={t('tb.Common.Edit')} tik={() => setKart({ liste: l })} />,
    },
    {
      kimlik: 'sil',
      baslik: '',
      genislik: 48,
      hiza: 'orta',
      boyutlanir: false,
      deger: l => <HucreDugmesi simge={KasaSimgeleri.Cop} ipucu={t('FiyatListeleri.SilBaslik')} tehlike tik={() => void sil(l)} />,
    },
  ]

  const aramaTusu = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    if (e.key !== 'ArrowDown' && e.key !== 'Enter') return
    if (izgarayaGec(izgaraKabi.current, satirlar, secili !== null, l => setSeciliUid(l.uid))) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  // Izgara hücreyi boyar: ✎/🗑 dışındaki her yere tıklamak çalışma sayfasını açar.
  const satirTiklandi = (e: MouseEvent<HTMLDivElement>) => {
    const hedef = e.target as HTMLElement
    const l = basilan.current
    basilan.current = null
    if (!l || altPencereAcik || hedef.closest('[data-hucre-dugmesi]') || !hedef.closest('[role="row"]')) return
    if (hedef.closest('[role="columnheader"]')) return
    setCalismaUid(l.uid)
  }

  return (
    <>
      <ListePenceresi
        genislik={1240}
        yukseklik={720}
        baslik={t('FiyatListeleri.Baslik')}
        simge={KasaSimgeleri.FiyatListeleri}
        altBaslik={t('FiyatListeleri.Aciklama', listeler.length)}
        kapat={kapat}
        is={is}
        eylemler={
          <>
            <EylemDugmesi simge={KasaSimgeleri.Esitle} metin={t('FiyatListeleri.Yenile')} onClick={yenile} />
            <EylemDugmesi tur="onay" simge={KasaSimgeleri.Arti} metin={t('FiyatListeleri.Yeni')} onClick={() => setKart({ liste: null })} />
          </>
        }
        aracCubugu={
          <div style={{ maxWidth: 560 }}>
            <AramaKutusu data-ilk-odak="" value={arama} ipucu={t('FiyatListeleri.AraIpucu')} onChange={e => setArama(e.target.value)} onKeyDown={aramaTusu} aria-label={t('FiyatListeleri.AraIpucu')} />
          </div>
        }
      >
        <div ref={izgaraKabi} onClick={satirTiklandi} style={{ flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <WebIzgara
            veri={satirlar}
            sutunlar={sutunlar}
            satirKimligi={l => l.uid}
            secili={secili?.uid ?? null}
            seciliDegisti={(uid, l) => {
              setSeciliUid(uid)
              basilan.current = l
            }}
            etkinlestir={l => !altPencereAcik && setCalismaUid(l.uid)}
            secimli={false}
            dosyaAdi="fiyat-listeleri"
            aria-label={t('FiyatListeleri.Baslik')}
            bos={
              sorgu.isSuccess ? (
                <div data-bos="" style={{ opacity: 0.7, textAlign: 'center', padding: 24 }}>
                  {t(listeler.length === 0 ? 'FiyatListeleri.Bos' : 'FiyatListeleri.AramaBos')}
                </div>
              ) : null
            }
          />
        </div>
      </ListePenceresi>
      {kart && (
        <FiyatListesiKartiPenceresi
          liste={kart.liste}
          kapat={() => setKart(null)}
          kaydedildi={async () => {
            const yeni = kart.liste === null
            setKart(null)
            await qc.invalidateQueries({ queryKey: qk.kok })
            is.bantGoster(t(yeni ? 'FiyatListeleri.Eklendi' : 'FiyatListeleri.Guncellendi'), 'basari')
          }}
        />
      )}
      {calismaUid !== null && (
        <FiyatListesiCalismaPenceresi
          ilkListeUid={calismaUid}
          kapat={() => {
            setCalismaUid(null)
            void qc.invalidateQueries({ queryKey: qk.listeler() })
          }}
        />
      )}
    </>
  )
}
