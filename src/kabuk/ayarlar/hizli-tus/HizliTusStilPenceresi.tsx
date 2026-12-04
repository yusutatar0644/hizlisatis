// Hızlı tuş stili (Hızlı Satış HizliTusStilDialog, 480×560): kategori ya da tuşun görünümü.
// Satırlar: Ad, Palet (Tuş); Yazı rengi, Zemin rengi, Yazı boyu, Kalın (Görünüm); tuşta ayrıca
// ikinci satır grubu (metin, renk, boy, kalın). Resim seçenekleri HizliPOS'ta yoktur (Y10): kayıtlı
// görsel yolu `resim` alanında aynen taşınır. Kaydet yalnız denetler; yazımı çağıran yapar.
import { useState } from 'react'
import { t } from '@/metin'
import { bosTusStili, kategoriGirdisi, tusBoyuCoz, tusGirdisi, type HizliTusStili } from '@/govde/ayar/hizli-tus'
import type { HizliTusPaleti } from '@/tel/api/ayar/hizli-tus'
import { AyarAltiTb, AyarCercevesi, OzellikIzgarasi, type OzellikSatiri } from '../ortak/AyarFormu'
import { useAyarPenceresi } from '../ortak/ayar-pencere'
import { EvetHayirDenetimi, MetinDenetimi, RenkDenetimi, SayiDenetimi, SecimDenetimi } from '../ozellik/denetimler'

export interface StilSonucu {
  stil: HizliTusStili
  paletUid: string
}

export default function HizliTusStilPenceresi({
  baslik,
  kategori,
  ilk,
  paletler,
  kapat,
}: {
  baslik: string
  kategori: boolean
  ilk: StilSonucu
  paletler: readonly HizliTusPaleti[]
  kapat: (sonuc: StilSonucu | null) => void
}) {
  const p = useAyarPenceresi()
  const [s, setS] = useState<HizliTusStili>({ ...bosTusStili(), ...ilk.stil })
  const [paletUid, setPaletUid] = useState(ilk.paletUid)
  const g = (k: Partial<HizliTusStili>) => setS((o) => ({ ...o, ...k }))

  const kaydet = () => {
    try {
      // Denetim tel girdisinin kurucusunda: ad, renk biçimi, boy aralığı.
      if (kategori) kategoriGirdisi(s, paletUid)
      else tusGirdisi(s, 'k', 'u')
    } catch (e) {
      p.bantGoster(e instanceof Error ? e.message : String(e), 'uyari')
      return
    }
    kapat({ stil: s, paletUid: paletUid.trim() })
  }

  const satirlar: OzellikSatiri[] = [
    { anahtar: 'ad', kategori: 'Category.Tus', ad: t('HizliTus.Ad'), denetim: <MetinDenetimi deger={s.ad} degisti={(ad) => g({ ad })} ad={t('HizliTus.Ad')} /> },
    {
      anahtar: 'palet',
      kategori: 'Category.Tus',
      ad: t('HizliTus.Palet'),
      denetim: <SecimDenetimi deger={paletUid} degisti={setPaletUid} secenekler={[{ deger: '', etiket: t('HizliTus.Genel') }, ...paletler.map((x) => ({ deger: x.uid, etiket: x.ad }))]} />,
    },
    { anahtar: 'yaziRengi', kategori: 'tb.Category.Appearance', ad: t('HizliTus.YaziRengi'), denetim: <RenkDenetimi deger={s.yaziRengi} degisti={(yaziRengi) => g({ yaziRengi })} ad={t('HizliTus.YaziRengi')} /> },
    { anahtar: 'zeminRengi', kategori: 'tb.Category.Appearance', ad: t('HizliTus.ZeminRengi'), denetim: <RenkDenetimi deger={s.zeminRengi} degisti={(zeminRengi) => g({ zeminRengi })} ad={t('HizliTus.ZeminRengi')} /> },
    { anahtar: 'yaziBoyu', kategori: 'tb.Category.Appearance', ad: t('HizliTus.YaziBoyu'), aciklama: t('HizliTus.YaziBoyu.Aciklama'), denetim: <SayiDenetimi deger={s.yaziBoyu} degisti={(yaziBoyu) => g({ yaziBoyu })} coz={tusBoyuCoz} ad={t('HizliTus.YaziBoyu')} /> },
    { anahtar: 'kalin', kategori: 'tb.Category.Appearance', ad: t('HizliTus.Kalin'), denetim: <EvetHayirDenetimi deger={s.kalin} degisti={(kalin) => g({ kalin })} ad={t('HizliTus.Kalin')} /> },
  ]
  if (!kategori) {
    satirlar.push(
      { anahtar: 'detayMetin', kategori: 'Category.Detay', ad: t('HizliTus.DetayMetin'), aciklama: t('HizliTus.DetayMetin.Aciklama'), denetim: <MetinDenetimi deger={s.detayMetin} degisti={(detayMetin) => g({ detayMetin })} ad={t('HizliTus.DetayMetin')} /> },
      { anahtar: 'detayRengi', kategori: 'Category.Detay', ad: t('HizliTus.DetayRengi'), denetim: <RenkDenetimi deger={s.detayRengi} degisti={(detayRengi) => g({ detayRengi })} ad={t('HizliTus.DetayRengi')} /> },
      { anahtar: 'detayBoyu', kategori: 'Category.Detay', ad: t('HizliTus.DetayBoyu'), denetim: <SayiDenetimi deger={s.detayBoyu} degisti={(detayBoyu) => g({ detayBoyu })} coz={tusBoyuCoz} ad={t('HizliTus.DetayBoyu')} /> },
      { anahtar: 'detayKalin', kategori: 'Category.Detay', ad: t('HizliTus.DetayKalin'), denetim: <EvetHayirDenetimi deger={s.detayKalin} degisti={(detayKalin) => g({ detayKalin })} ad={t('HizliTus.DetayKalin')} /> },
    )
  }

  return (
    <AyarCercevesi baslik={baslik} genislik={480} yukseklik={560} bant={p.bant} bantKapat={p.bantKapat} mesgul={false} vazgec={() => kapat(null)} dugmeler={{}} altSerit={false} kaydir={false}>
      <OzellikIzgarasi satirlar={satirlar} kategoriAdi={(k) => t(k as 'Category.Tus')} />
      <AyarAltiTb vazgec={() => kapat(null)} kaydet={kaydet} />
    </AyarCercevesi>
  )
}
