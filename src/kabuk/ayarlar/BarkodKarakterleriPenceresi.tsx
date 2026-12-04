// Barkod karakterleri (Hızlı Satış BarkodKarakterleriDialog, 540×560): ekspres satış karakterleri,
// firma demetinin `posBarkodKarakterleri` kümesi. Kaydet demeti harmanlayarak yazar (Y4); kalan
// anahtarlar korunur. Karakter kuralları (tek karakter, çakışma yok) gövdededir.
import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { t } from '@/metin'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import type { EkspresKarakterleri } from '@/govde/satis/barkod-cozumleyici'
import { VARSAYILAN_EKSPRES } from '@/govde/satis/barkod-cozumleyici'
import { barkodKarakterleriYukle, barkodKarakterleriKaydet, barkodQk } from '@/tel/api/ayar/barkod'
import { AyarAltiTb, AyarCercevesi, OzellikIzgarasi, type OzellikSatiri } from './ortak/AyarFormu'
import { hataBandi, useAyarPenceresi } from './ortak/ayar-pencere'
import { EvetHayirDenetimi, MetinDenetimi } from './ozellik/denetimler'

type Ad = keyof EkspresKarakterleri

/** Ekrandaki sıra (HS Order 1–12): her işin karakteri ve ardından aktif kutusu. */
const ISLER: { ad: Ad; kategori: 'Category.Barkod' | 'Category.Onek' | 'Category.Aski'; etiket: 'Ayar.Carpim' | 'Ayar.MusteriCagir' | 'Ayar.UrunKoduCagir' | 'Ayar.AskiyaAl' | 'Ayar.AskidanCagir' | 'Ayar.FisCagir'; aciklama?: 'Ayar.Carpim.Aciklama' | 'Ayar.MusteriCagir.Aciklama' | 'Ayar.FisCagir.Aciklama' }[] = [
  { ad: 'carpim', kategori: 'Category.Barkod', etiket: 'Ayar.Carpim', aciklama: 'Ayar.Carpim.Aciklama' },
  { ad: 'musteriCagir', kategori: 'Category.Onek', etiket: 'Ayar.MusteriCagir', aciklama: 'Ayar.MusteriCagir.Aciklama' },
  { ad: 'urunKoduCagir', kategori: 'Category.Onek', etiket: 'Ayar.UrunKoduCagir' },
  { ad: 'askiyaAl', kategori: 'Category.Aski', etiket: 'Ayar.AskiyaAl' },
  { ad: 'askidanCagir', kategori: 'Category.Aski', etiket: 'Ayar.AskidanCagir' },
  { ad: 'fisCagir', kategori: 'Category.Onek', etiket: 'Ayar.FisCagir', aciklama: 'Ayar.FisCagir.Aciklama' },
]

export default function BarkodKarakterleriPenceresi({ kapat }: PencereOzellikleri) {
  const p = useAyarPenceresi()
  const qc = useQueryClient()
  const sorgu = useQuery({ queryKey: barkodQk.karakterler(), queryFn: barkodKarakterleriYukle, gcTime: 0 })
  const [a, setA] = useState<EkspresKarakterleri>({ ...VARSAYILAN_EKSPRES })

  useEffect(() => {
    if (sorgu.data) setA(sorgu.data)
  }, [sorgu.data])

  const guncelle = (ad: Ad, k: Partial<EkspresKarakterleri[Ad]>) => setA((o) => ({ ...o, [ad]: { ...o[ad], ...k } }))

  const kaydet = () =>
    void (async () => {
      const tamam = await p.tekYazim(() => barkodKarakterleriKaydet(a))
      await qc.invalidateQueries({ queryKey: barkodQk.kok })
      if (tamam) kapat()
    })()

  const satirlar: OzellikSatiri[] = ISLER.flatMap((i) => [
    {
      anahtar: i.ad,
      kategori: i.kategori,
      ad: t(i.etiket),
      aciklama: i.aciklama ? t(i.aciklama) : undefined,
      denetim: <MetinDenetimi deger={a[i.ad].karakter} degisti={(karakter) => guncelle(i.ad, { karakter })} ad={t(i.etiket)} esAralikli maxLength={4} />,
    },
    {
      anahtar: i.ad + 'Aktif',
      kategori: i.kategori,
      ad: t('Ayar.Aktif'),
      denetim: <EvetHayirDenetimi deger={a[i.ad].aktif} degisti={(aktif) => guncelle(i.ad, { aktif })} ad={`${t(i.etiket)} — ${t('Ayar.Aktif')}`} />,
    },
  ])

  // HS sırası kategori kategori (Barkod, Onek, Aski): Onek'te müşteri, ürün kodu ve fiş çağır birlikte durur.
  const sirali = [...satirlar].sort((x, y) => sira(x.kategori) - sira(y.kategori))
  const bant = p.bant ?? (sorgu.error ? hataBandi(sorgu.error) : null)

  return (
    <AyarCercevesi baslik={t('Ayar.BarkodKarakterleri')} genislik={540} yukseklik={560} bant={bant} bantKapat={p.bantKapat} mesgul={p.mesgul || sorgu.isPending} vazgec={kapat} dugmeler={{}} altSerit={false} kaydir={false}>
      <OzellikIzgarasi satirlar={sirali} kategoriAdi={(k) => t(k as 'Category.Barkod')} />
      <AyarAltiTb vazgec={kapat} kaydet={kaydet} kaydetEtkin={!sorgu.isPending && !sorgu.error && !p.mesgul} />
    </AyarCercevesi>
  )
}

function sira(kategori: string): number {
  return kategori === 'Category.Barkod' ? 0 : kategori === 'Category.Onek' ? 1 : 2
}
