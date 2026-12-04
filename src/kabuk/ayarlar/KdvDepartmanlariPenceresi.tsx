// KDV departmanları (Hızlı Satış KdvDepartmanlariDialog, 640×460, G60): ürün kartlarındaki KDV
// oranının tek kaynağı. Liste yalnız gösterir; ekleme ve düzeltme ayrı kartta yapılır. Oran
// değişimi bağlı kartlara, silme kartları departmansız bırakmaya yol açar; kasiyer bunu işlemden
// önce görür. Yazarkasa eşlemesi HizliPOS'ta yoktur (ÖKC kapsam dışı).
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Izgara, SetDugme, sor } from '@/bilesen'
import { t } from '@/metin'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import { kdvEtiketi, kdvKullanimMetni, kdvOranMetni, oranDegisiyor, type KdvDepartmanSatiri } from '@/govde/ayar/kdv-departmani'
import { kdvListele, kdvQk, kdvSil } from '@/tel/api/ayar/kdv'
import { AyarCercevesi, Soluk } from './ortak/AyarFormu'
import { hataBandi, useAyarPenceresi } from './ortak/ayar-pencere'
import KdvDepartmanKartiPenceresi from './KdvDepartmanKartiPenceresi'

export default function KdvDepartmanlariPenceresi({ kapat }: PencereOzellikleri) {
  const p = useAyarPenceresi()
  const qc = useQueryClient()
  const liste = useQuery({ queryKey: kdvQk.liste(), queryFn: kdvListele })
  const [seciliUid, setSeciliUid] = useState<string | null>(null)
  const [kart, setKart] = useState<{ mevcut: KdvDepartmanSatiri | null } | null>(null)
  const satirlar = liste.data ?? []
  const secili = satirlar.find((s) => s.uid === seciliUid) ?? null

  const kartKapandi = (kaydedilen: KdvDepartmanSatiri | null) => {
    const onceki = kart?.mevcut ?? null
    setKart(null)
    if (!kaydedilen) return
    void qc.invalidateQueries({ queryKey: kdvQk.kok })
    if (!onceki) p.bantGoster(t('Kdv.Eklendi'), 'basari')
    else if (oranDegisiyor({ ...onceki, oran: kaydedilen.oran }) && onceki.kullanim > 0) p.bantGoster(t('Kdv.GuncellendiYayildi', onceki.kullanim, kaydedilen.oran), 'basari')
    else p.bantGoster(t('Kdv.Guncellendi'), 'basari')
  }

  const sil = async () => {
    if (!secili) return
    // Kart etkisi burada söylenir; onay kodu sunucu isteyince kancadan açılır.
    const soru = secili.kullanim > 0 ? t('Kdv.SilSoruKullanimli', kdvEtiketi(secili), secili.kullanim) : t('Kdv.SilSoru', kdvEtiketi(secili))
    if (!(await sor(t('Kdv.SilBaslik'), soru, 'uyari'))) return
    const tamam = await p.tekYazim(() => kdvSil(secili.uid))
    await qc.invalidateQueries({ queryKey: kdvQk.kok })
    if (!tamam) return
    setSeciliUid(null)
    p.bantGoster(secili.kullanim > 0 ? t('Kdv.SilindiKullanimli', kdvEtiketi(secili), secili.kullanim) : t('Kdv.Silindi', kdvEtiketi(secili)), 'basari')
  }

  const bant = p.bant ?? (liste.error ? hataBandi(liste.error) : null)

  return (
    <>
      <AyarCercevesi
        baslik={t('Kdv.Baslik')}
        genislik={640}
        yukseklik={460}
        bant={bant}
        bantKapat={p.bantKapat}
        mesgul={p.mesgul || liste.isPending}
        vazgec={kapat}
        dugmeler={{ iptal: true }}
        iptalMetni={t('tb.Common.Close')}
        // Hızlı Satış alt çubuğu: eylemler solda (Yeni=vurgu, Sil=tehlike), Kapat sağda.
        altIcerik={
          <div style={{ display: 'flex', gap: 6 }}>
            <SetDugme tur="vurgu" style={{ minWidth: 96 }} onClick={() => setKart({ mevcut: null })}>{t('Kdv.Yeni')}</SetDugme>
            <SetDugme style={{ minWidth: 96 }} disabled={!secili} onClick={() => secili && setKart({ mevcut: secili })}>{t('Kdv.Duzelt')}</SetDugme>
            <SetDugme tur="tehlike" style={{ minWidth: 96 }} disabled={!secili || p.mesgul} onClick={() => void sil()}>{t('Kdv.Sil')}</SetDugme>
          </div>
        }
        kaydir={false}
      >
        <Soluk style={{ marginBottom: 8 }}>{t('Kdv.Aciklama')}</Soluk>
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <Izgara
            veri={satirlar}
            satirKimligi={(s) => s.uid}
            secili={seciliUid}
            seciliDegisti={setSeciliUid}
            etkinlestir={(s) => setKart({ mevcut: s })}
            sutunlar={[
              { kimlik: 'ad', baslik: t('Kdv.Ad'), deger: (s) => (s.ad.length > 0 ? s.ad : '—'), genislik: 220 },
              { kimlik: 'kod', baslik: t('Kdv.Kod'), deger: (s) => (s.kod.length > 0 ? s.kod : '—'), genislik: 110 },
              { kimlik: 'oran', baslik: t('Kdv.Oran'), deger: (s) => kdvOranMetni(s), genislik: 80 },
              { kimlik: 'kullanim', baslik: t('Kdv.Kullanim'), deger: (s) => kdvKullanimMetni(s), genislik: 100 },
            ]}
            aria-label={t('Kdv.Baslik')}
          />
        </div>
      </AyarCercevesi>
      {kart && <KdvDepartmanKartiPenceresi mevcut={kart.mevcut} kapat={kartKapandi} />}
    </>
  )
}
