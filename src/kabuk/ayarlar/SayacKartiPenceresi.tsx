// Sayaç kartı (Hızlı Satış SayacKartiDialog, 440×380): Ad, Önek, Sıradaki numara, Dolgu (+açıklama),
// Aktif. Kaydet sunucuya yazar; girdiyi ve denetimi gövde kurar (Y3).
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { t } from '@/metin'
import { sayacGirdisi, sayacSayisi, yeniSayac, type SayacSatiri } from '@/govde/ayar/sayac'
import { sayacKaydet, sayacQk } from '@/tel/api/ayar/sayac'
import { AyarAltiTb, AyarCercevesi, OzellikIzgarasi, type OzellikSatiri } from './ortak/AyarFormu'
import { useAyarPenceresi } from './ortak/ayar-pencere'
import { EvetHayirDenetimi, MetinDenetimi, SayiDenetimi } from './ozellik/denetimler'

export default function SayacKartiPenceresi({ mevcut, kapat }: { mevcut: SayacSatiri | null; kapat: (kaydedildi: boolean) => void }) {
  const p = useAyarPenceresi()
  const qc = useQueryClient()
  const [s, setS] = useState<SayacSatiri>(() => (mevcut ? { ...mevcut } : yeniSayac()))
  const guncelle = (k: Partial<SayacSatiri>) => setS((o) => ({ ...o, ...k }))

  const kaydet = () =>
    void (async () => {
      const tamam = await p.tekYazim(async () => {
        sayacGirdisi(s) // doğrulama: hata bantta görünür
        await sayacKaydet(s)
      })
      await qc.invalidateQueries({ queryKey: sayacQk.kok })
      if (tamam) kapat(true)
    })()

  const satirlar: OzellikSatiri[] = [
    { anahtar: 'ad', kategori: '', ad: t('Ayar.SayacAd'), denetim: <MetinDenetimi deger={s.ad} degisti={(ad) => guncelle({ ad })} ad={t('Ayar.SayacAd')} /> },
    { anahtar: 'onek', kategori: '', ad: t('Ayar.SayacOnek'), denetim: <MetinDenetimi deger={s.onek} degisti={(onek) => guncelle({ onek })} ad={t('Ayar.SayacOnek')} esAralikli /> },
    { anahtar: 'sonraki', kategori: '', ad: t('Ayar.SayacSonraki'), denetim: <SayiDenetimi deger={s.sonraki} degisti={(sonraki) => guncelle({ sonraki })} coz={sayacSayisi} ad={t('Ayar.SayacSonraki')} /> },
    { anahtar: 'dolgu', kategori: '', ad: t('Ayar.SayacDolgu'), aciklama: t('Ayar.SayacDolgu.Aciklama'), denetim: <SayiDenetimi deger={s.dolgu} degisti={(dolgu) => guncelle({ dolgu })} coz={sayacSayisi} ad={t('Ayar.SayacDolgu')} /> },
    { anahtar: 'aktif', kategori: '', ad: t('Urun.Aktif'), denetim: <EvetHayirDenetimi deger={s.aktif} degisti={(aktif) => guncelle({ aktif })} ad={t('Urun.Aktif')} /> },
  ]

  return (
    <AyarCercevesi baslik={t(mevcut ? 'Sayac.Duzenle' : 'Sayac.Yeni')} genislik={440} yukseklik={380} bant={p.bant} bantKapat={p.bantKapat} mesgul={p.mesgul} vazgec={() => kapat(false)} dugmeler={{}} altSerit={false} kaydir={false}>
      <OzellikIzgarasi satirlar={satirlar} />
      <AyarAltiTb vazgec={() => kapat(false)} kaydet={kaydet} kaydetEtkin={!p.mesgul} />
    </AyarCercevesi>
  )
}
