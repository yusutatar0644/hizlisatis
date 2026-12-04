// Yerel Ayarlar (Hızlı Satış YerelAyarlarDialog, 540×560): bu kasanın sunucuya gitmeyen ayarları.
// HizliPOS'ta görünüm, renk paleti ve cari seçiminde tedarikçiler kalır; çalışma modu, fiş yazıcısı
// ve eşitleme aralıkları kapsam dışıdır. Kaydet yerel depoya yazar ve görünümü anında uygular.
import { useEffect, useState } from 'react'
import { gorunumAyarla, paletAyarla, VARSAYILAN_PALET } from '@/bilesen'
import { t } from '@/metin'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import {
  YEREL_ANAHTARLAR,
  VARSAYILAN_YEREL,
  gorunumKipi,
  paletSecenekleri,
  yerelAyarKayitlari,
  yerelAyarOku,
  type YerelAyarlar,
  type YerelGorunum,
} from '@/govde/ayar/yerel-ayar'
import { AyarAltiTb, AyarCercevesi, OzellikIzgarasi, type OzellikSatiri } from './ortak/AyarFormu'
import { useAyarPenceresi } from './ortak/ayar-pencere'
import { EvetHayirDenetimi, SecimDenetimi } from './ozellik/denetimler'

const GORUNUMLER: { deger: YerelGorunum; etiket: 'Enum.Mod.Sistem' | 'Enum.Mod.Aydinlik' | 'Enum.Mod.Karanlik' }[] = [
  { deger: 'sistem', etiket: 'Enum.Mod.Sistem' },
  { deger: 'aydinlik', etiket: 'Enum.Mod.Aydinlik' },
  { deger: 'karanlik', etiket: 'Enum.Mod.Karanlik' },
]

export default function YerelAyarlarPenceresi({ kapat }: PencereOzellikleri) {
  const p = useAyarPenceresi()
  const [a, setA] = useState<YerelAyarlar>({ ...VARSAYILAN_YEREL })
  const [yuklendi, setYuklendi] = useState(false)

  useEffect(() => {
    let iptal = false
    void (async () => {
      try {
        const kayit: Record<string, string | null> = {}
        for (const anahtar of Object.values(YEREL_ANAHTARLAR)) kayit[anahtar] = await window.hizlipos.depo.ayarOku(anahtar)
        if (!iptal) setA(yerelAyarOku(kayit))
      } catch (e) {
        if (!iptal) p.bantGoster(t('Ayar.Kaydedilemedi', e instanceof Error ? e.message : String(e)), 'hata')
      }
      if (!iptal) setYuklendi(true)
    })()
    return () => {
      iptal = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const guncelle = (k: Partial<YerelAyarlar>) => setA((o) => ({ ...o, ...k }))

  const kaydet = () =>
    void (async () => {
      const tamam = await p.tekYazim(async () => {
        for (const [anahtar, deger] of Object.entries(yerelAyarKayitlari(a))) await window.hizlipos.depo.ayarYaz(anahtar, deger)
        // Görünüm değişikliği anında uygulanır (Kabuk.TemayiUygula).
        gorunumAyarla(gorunumKipi(a.gorunum))
        paletAyarla(a.palet || VARSAYILAN_PALET)
      })
      if (tamam) kapat()
    })()

  const satirlar: OzellikSatiri[] = [
    {
      anahtar: 'Gorunum',
      kategori: 'tb.Category.Appearance',
      ad: t('Ayar.Gorunum'),
      denetim: <SecimDenetimi deger={a.gorunum} degisti={(gorunum) => guncelle({ gorunum })} secenekler={GORUNUMLER.map((g) => ({ deger: g.deger, etiket: t(g.etiket) }))} />,
    },
    {
      anahtar: 'Palet',
      kategori: 'tb.Category.Appearance',
      ad: t('Ayar.Palet'),
      denetim: (
        <SecimDenetimi
          deger={a.palet}
          degisti={(palet) => guncelle({ palet })}
          secenekler={[{ deger: '', etiket: t('Ayar.PaletMarka') }, ...paletSecenekleri().map((s) => ({ deger: s.kod, etiket: s.etiket }))]}
        />
      ),
    },
    {
      anahtar: 'TedarikcileriGoster',
      kategori: 'Category.Kasa',
      ad: t('Ayar.TedarikcileriGoster'),
      aciklama: t('Ayar.TedarikcileriGoster.Aciklama'),
      denetim: <EvetHayirDenetimi deger={a.tedarikcileriGoster} degisti={(tedarikcileriGoster) => guncelle({ tedarikcileriGoster })} ad={t('Ayar.TedarikcileriGoster')} />,
    },
  ]

  return (
    <AyarCercevesi baslik={t('Ayar.Yerel')} genislik={540} yukseklik={560} bant={p.bant} bantKapat={p.bantKapat} mesgul={p.mesgul} vazgec={kapat} dugmeler={{}} altSerit={false} kaydir={false}>
      <OzellikIzgarasi baslik={t('Ayar.Yerel')} satirlar={satirlar} kategoriAdi={(k) => t(k as 'tb.Category.Appearance' | 'Category.Kasa')} />
      <AyarAltiTb vazgec={kapat} kaydet={kaydet} kaydetEtkin={yuklendi && !p.mesgul} />
    </AyarCercevesi>
  )
}
