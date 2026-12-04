// MUHTELİF ÜRÜN FORM AYARI — Manuel Ürün Ekle penceresinin dişli düğmesinden açılır: imlecin
// başlayacağı alan (Ürün Adı / Fiyat), döviz, birim ve KDV departmanı (Hızlı Satış ManuelUrunAyarDialog).
// Firma geneli ayardır (`manuel-urun-form-ayari.ts`); KDV departmanı Genel Ayarlar'daki varsayılan
// departmanın kendisidir. Her açılışta sunucudan TAZE okunur; kayıtta demet yeniden okunur ve yalnız bu
// bölüm değişir (Y4/H4). Sunucu ister (Y1): okunana kadar ve okunamazsa Kaydet kapalıdır.
//
// Seçenek (ctor sırası): `dovizler` seçilebilecek yabancı dövizler (döviz modülü kapalıysa boş — yalnız TL),
// `birimler`, `departmanlar`. Sonuç: kaydedilen `ManuelUrunFormAyari`; vazgeçte null.
import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { Diyalog, KasaSecim, type SecimSecenegi } from '@/bilesen'
import { demetAc } from '@/govde/ayar/demet'
import type { KdvDepartmanSatiri } from '@/govde/ayar/kdv-departmani'
import { kdvDepartmanEtiketi } from '@/govde/ayar/genel-ayar'
import { FormAlani, MesajBandi } from '@/kabuk/arka-ofis/ortak'
import { firmaDemetiGuncelle, firmaDemetiOku } from '@/tel/api/ayar/demet'
import { t } from '@/metin'
import type { SatisDiyalogOzellikleri } from './diyalog-ac'
import {
  BOS_MANUEL_URUN_FORM_AYARI,
  MANUEL_URUN_IMLEC_AD,
  MANUEL_URUN_IMLEC_FIYAT,
  birimCoz,
  dovizCoz,
  manuelUrunFormAyariOku,
  manuelUrunFormAyariYaz,
  varsayilanDepartman,
  type ManuelUrunFormAyari,
} from './manuel-urun-form-ayari'
import { satisDiyalogQk } from './qk'

export interface ManuelUrunAyarDialogSecenek {
  dovizler: readonly string[]
  birimler: readonly string[]
  departmanlar: readonly Pick<KdvDepartmanSatiri, 'uid' | 'ad' | 'oran'>[]
}
export type ManuelUrunAyarDialogSonuc = ManuelUrunFormAyari

export default function ManuelUrunAyarDialog({ secenek, bitir }: SatisDiyalogOzellikleri<ManuelUrunAyarDialogSecenek, ManuelUrunAyarDialogSonuc>) {
  const birimler = useMemo(() => (secenek.birimler.length > 0 ? secenek.birimler : ['Adet']), [secenek.birimler])
  const [ayar, setAyar] = useState<ManuelUrunFormAyari>(BOS_MANUEL_URUN_FORM_AYARI)
  const [yuklendi, setYuklendi] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [kaydediliyor, setKaydediliyor] = useState(false)

  const sorgu = useQuery({
    queryKey: satisDiyalogQk.ayar('manuel-urun-form'),
    queryFn: async () => manuelUrunFormAyariOku(demetAc(await firmaDemetiOku())),
    gcTime: 0,
  })

  // Listede olmayan kayıtlı değer varsayılana düşer (TL, Adet, %20 departmanı); ayar kendiliğinden silinmez.
  useEffect(() => {
    if (!sorgu.data || yuklendi) return
    const v = sorgu.data
    const dept = varsayilanDepartman(secenek.departmanlar, v.kdvDepartmanUid) ?? secenek.departmanlar[0]
    setAyar({ imlec: v.imlec, doviz: dovizCoz(secenek.dovizler, v.doviz), birim: birimCoz(birimler, v.birim), kdvDepartmanUid: dept?.uid ?? '' })
    setYuklendi(true)
  }, [sorgu.data, yuklendi, secenek.departmanlar, secenek.dovizler, birimler])
  useEffect(() => {
    if (sorgu.error) setHata((sorgu.error as Error).message)
  }, [sorgu.error])

  const imlecSecenekleri: SecimSecenegi<string>[] = [
    { deger: MANUEL_URUN_IMLEC_AD, etiket: t('ManuelUrun.Ad') },
    { deger: MANUEL_URUN_IMLEC_FIYAT, etiket: t('ManuelUrunAyari.ImlecFiyat') },
  ]
  const dovizSecenekleri: SecimSecenegi<string>[] = [{ deger: '', etiket: 'TL' }, ...secenek.dovizler.map((k) => ({ deger: k, etiket: k }))]
  const birimSecenekleri: SecimSecenegi<string>[] = birimler.map((b) => ({ deger: b, etiket: b }))
  const kdvSecenekleri: SecimSecenegi<string>[] = secenek.departmanlar.map((d) => ({ deger: d.uid, etiket: kdvDepartmanEtiketi({ ad: d.ad, oran: d.oran }) }))

  const kaydet = async () => {
    if (!yuklendi || kaydediliyor) return
    setKaydediliyor(true)
    try {
      // Demet TAZE okunur ve yalnız bu bölüm değişir; okunan demet beklenen değerdir.
      await firmaDemetiGuncelle((kok) => manuelUrunFormAyariYaz(kok, ayar))
      bitir(ayar)
    } catch (e) {
      setHata((e as Error).message)
      setKaydediliyor(false)
    }
  }

  return (
    <Diyalog
      acik
      cerceve="pencere"
      baslik={t('ManuelUrunAyari.Baslik')}
      aciklama={t('ManuelUrunAyari.Aciklama')}
      genislik={560}
      tamamMetni={t('tb.Common.Save')}
      tamamEtkin={yuklendi && !kaydediliyor}
      kabul={() => void kaydet()}
      vazgec={() => bitir(null)}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <MesajBandi bant={hata ? { mesaj: hata, onem: 'hata' } : null} kapat={() => setHata(null)} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 16, rowGap: 12 }}>
          <FormAlani etiket={t('ManuelUrunAyari.Imlec')}>
            <KasaSecim olcu="form" secenekler={imlecSecenekleri} deger={ayar.imlec} degisti={(d) => setAyar((a) => ({ ...a, imlec: d === MANUEL_URUN_IMLEC_FIYAT ? MANUEL_URUN_IMLEC_FIYAT : MANUEL_URUN_IMLEC_AD }))} aria-label={t('ManuelUrunAyari.Imlec')} />
          </FormAlani>
          <FormAlani etiket={t('ManuelUrun.Doviz')}>
            <KasaSecim olcu="form" secenekler={dovizSecenekleri} deger={ayar.doviz} degisti={(d) => setAyar((a) => ({ ...a, doviz: d }))} disabled={secenek.dovizler.length === 0} aria-label={t('ManuelUrun.Doviz')} />
          </FormAlani>
          <FormAlani etiket={t('Urun.Birim')}>
            <KasaSecim olcu="form" secenekler={birimSecenekleri} deger={ayar.birim || null} degisti={(d) => setAyar((a) => ({ ...a, birim: d }))} aria-label={t('Urun.Birim')} />
          </FormAlani>
          <FormAlani etiket={t('ManuelUrun.Kdv')}>
            <KasaSecim
              olcu="form"
              secenekler={kdvSecenekleri}
              deger={ayar.kdvDepartmanUid || null}
              degisti={(d) => setAyar((a) => ({ ...a, kdvDepartmanUid: d }))}
              ipucu={t('ManuelUrun.DepartmanYok')}
              aria-label={t('ManuelUrun.Kdv')}
            />
          </FormAlani>
        </div>
      </div>
    </Diyalog>
  )
}
