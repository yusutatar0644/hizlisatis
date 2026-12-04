// Kart sayaçları (Hızlı Satış SayaclarDialog, 640×440): sunucu sayaçları tür 20; liste (Ad, Önek,
// Sıradaki, Örnek, Aktif) ve altta Yeni / Düzenle / Sil; satıra çift tık kartı açar. Evrak numarası
// sunucunundur (G26); burası kart kodları içindir.
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Izgara, KasaSimgeleri, sor } from '@/bilesen'
import { t } from '@/metin'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import { sayacOrnegi, type SayacSatiri } from '@/govde/ayar/sayac'
import { sayacListele, sayacQk, sayacSil } from '@/tel/api/ayar/sayac'
import { AyarCercevesi, KucukEylem } from './ortak/AyarFormu'
import { hataBandi, useAyarPenceresi } from './ortak/ayar-pencere'
import SayacKartiPenceresi from './SayacKartiPenceresi'

export default function SayaclarPenceresi({ kapat }: PencereOzellikleri) {
  const p = useAyarPenceresi()
  const qc = useQueryClient()
  const liste = useQuery({ queryKey: sayacQk.liste(), queryFn: sayacListele })
  const [seciliUid, setSeciliUid] = useState<string | null>(null)
  const [kart, setKart] = useState<{ mevcut: SayacSatiri | null } | null>(null)
  const satirlar = liste.data ?? []
  const secili = satirlar.find((s) => s.uid === seciliUid) ?? null

  const duzelt = () => {
    if (secili) setKart({ mevcut: secili })
  }

  const sil = async () => {
    if (!secili) return
    if (!(await sor(t('Sayac.Sil'), t('Sayac.SilSoru', secili.ad), 'uyari'))) return
    const tamam = await p.tekYazim(() => sayacSil(secili.uid))
    await qc.invalidateQueries({ queryKey: sayacQk.kok })
    if (tamam) setSeciliUid(null)
  }

  const bant = p.bant ?? (liste.error ? hataBandi(liste.error) : null)

  return (
    <>
      <AyarCercevesi baslik={t('Ayar.Sayaclar')} genislik={640} yukseklik={440} bant={bant} bantKapat={p.bantKapat} mesgul={p.mesgul || liste.isPending} vazgec={kapat} dugmeler={{}} altSerit={false} kaydir={false}>
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <Izgara
            veri={satirlar}
            satirKimligi={(s) => s.uid}
            secili={seciliUid}
            seciliDegisti={setSeciliUid}
            etkinlestir={(s) => setKart({ mevcut: s })}
            sutunlar={[
              { kimlik: 'ad', baslik: t('Ayar.SayacAd'), deger: (s) => s.ad, genislik: 200 },
              { kimlik: 'onek', baslik: t('Ayar.SayacOnek'), deger: (s) => s.onek, genislik: 80 },
              { kimlik: 'sonraki', baslik: t('Ayar.SayacSonraki'), deger: (s) => String(s.sonraki), genislik: 100, para: true },
              { kimlik: 'ornek', baslik: t('Terazi.Ornek'), deger: (s) => sayacOrnegi(s), genislik: 120 },
              { kimlik: 'aktif', baslik: t('Urun.Aktif'), deger: (s) => (s.aktif ? t('tb.Common.Yes') : t('tb.Common.No')), genislik: 60 },
            ]}
            aria-label={t('Ayar.Sayaclar')}
          />
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12, flex: 'none' }}>
          <KucukEylem simge={KasaSimgeleri.Arti} metin={t('Sayac.Yeni')} tur="onay" onClick={() => setKart({ mevcut: null })} />
          <KucukEylem metin={t('Sayac.Duzenle')} disabled={!secili} onClick={duzelt} />
          <KucukEylem simge={KasaSimgeleri.Cop} metin={t('Sayac.Sil')} tur="silme" disabled={!secili || p.mesgul} onClick={() => void sil()} />
        </div>
      </AyarCercevesi>
      {kart && (
        <SayacKartiPenceresi
          mevcut={kart.mevcut}
          kapat={(kaydedildi) => {
            setKart(null)
            if (kaydedildi) void qc.invalidateQueries({ queryKey: sayacQk.kok })
          }}
        />
      )}
    </>
  )
}
