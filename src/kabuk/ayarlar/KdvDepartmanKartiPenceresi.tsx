// KDV departmanı kartı (Hızlı Satış KdvDepartmanKartiDialog, 460×420): tek pencere, iki kip.
// Düzeltmede oran değişirse kaç kartın etkileneceği kayıttan ÖNCE sorulur (G60). Onay kodunu
// sunucu isteyince onay kancası kendiliğinden açar; burada UI yoktur.
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { sor } from '@/bilesen'
import { t } from '@/metin'
import { kdvGirdisi, kdvEtiketi, kdvOranCoz, oranDegisiyor, yeniKdvDepartmani, type KdvDepartmanSatiri } from '@/govde/ayar/kdv-departmani'
import { kdvKaydet, kdvQk } from '@/tel/api/ayar/kdv'
import { AyarAltiTb, AyarCercevesi, OzellikIzgarasi, Soluk, type OzellikSatiri } from './ortak/AyarFormu'
import { useAyarPenceresi } from './ortak/ayar-pencere'
import { MetinDenetimi, SayiDenetimi } from './ozellik/denetimler'

export default function KdvDepartmanKartiPenceresi({ mevcut, kapat }: { mevcut: KdvDepartmanSatiri | null; kapat: (kaydedilen: KdvDepartmanSatiri | null) => void }) {
  const p = useAyarPenceresi()
  const qc = useQueryClient()
  const [d, setD] = useState<KdvDepartmanSatiri>(() => (mevcut ? { ...mevcut } : yeniKdvDepartmani()))
  const guncelle = (k: Partial<KdvDepartmanSatiri>) => setD((o) => ({ ...o, ...k }))
  const yeni = !mevcut

  const aciklama = yeni ? t('Kdv.YeniAciklama') : d.kullanim > 0 ? t('Kdv.KullanimVar', kdvEtiketi(d), d.kullanim) : t('Kdv.KullanimYok', kdvEtiketi(d))

  const kaydet = () =>
    void (async () => {
      try {
        kdvGirdisi(d) // doğrulama: hata bantta görünür
      } catch (e) {
        p.bantGoster(e instanceof Error ? e.message : String(e), 'uyari')
        return
      }
      if (oranDegisiyor(d)) {
        const soru = d.kullanim > 0 ? t('Kdv.OranSoruKullanimli', d.ilkOran, d.oran, d.kullanim) : t('Kdv.OranSoru', d.ilkOran, d.oran)
        if (!(await sor(t('Kdv.OranBaslik'), soru, 'uyari'))) return
      }
      let kaydedilen: KdvDepartmanSatiri | null = null
      const tamam = await p.tekYazim(async () => {
        kaydedilen = await kdvKaydet(d)
      })
      await qc.invalidateQueries({ queryKey: kdvQk.kok })
      if (tamam && kaydedilen) kapat(kaydedilen)
    })()

  const satirlar: OzellikSatiri[] = [
    { anahtar: 'ad', kategori: 'Category.Kdv', ad: t('Kdv.Ad'), aciklama: t('Kdv.Ad.Aciklama'), denetim: <MetinDenetimi deger={d.ad} degisti={(ad) => guncelle({ ad })} ad={t('Kdv.Ad')} /> },
    { anahtar: 'kod', kategori: 'Category.Kdv', ad: t('Kdv.Kod'), aciklama: t('Kdv.Kod.Aciklama'), denetim: <MetinDenetimi deger={d.kod} degisti={(kod) => guncelle({ kod })} ad={t('Kdv.Kod')} esAralikli /> },
    { anahtar: 'oran', kategori: 'Category.Kdv', ad: t('Kdv.Oran'), aciklama: t('Kdv.Oran.Aciklama'), denetim: <SayiDenetimi deger={d.oran} degisti={(oran) => guncelle({ oran })} coz={kdvOranCoz} ad={t('Kdv.Oran')} /> },
  ]

  return (
    <AyarCercevesi baslik={t(yeni ? 'Kdv.YeniBaslik' : 'Kdv.DuzeltBaslik')} genislik={460} yukseklik={420} bant={p.bant} bantKapat={p.bantKapat} mesgul={p.mesgul} vazgec={() => kapat(null)} dugmeler={{}} altSerit={false} kaydir={false}>
      <Soluk style={{ marginBottom: 8 }}>{aciklama}</Soluk>
      <OzellikIzgarasi satirlar={satirlar} kategoriAdi={(k) => t(k as 'Category.Kdv')} />
      <AyarAltiTb vazgec={() => kapat(null)} kaydet={kaydet} kaydetMetni={t(yeni ? 'Kdv.Ekle' : 'tb.Common.Save')} kaydetEtkin={!p.mesgul} />
    </AyarCercevesi>
  )
}
