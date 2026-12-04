// YENİ ÜRÜN FORM AYARLARI (Hızlı Satış `UrunFormAyarlariDialog`, 560×580) — yeni ürün kartının firma
// geneli varsayılanları ve ad yazım biçimi. Ayar açılışta firma demetinden okunur; okunana kadar Kaydet
// kapalıdır. Kayıtta demet TAZE okunur, yalnız `urunFormVarsayilan` değişir, okunan görüntü beklenen
// değer olarak gider (Y4). Seçeneklerin başında "Dokunma" (boş) vardır; bilinmeyen değer Dokunma'ya düşer.
import { useEffect, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Anahtar, KasaSecim, TAMAM_IPTAL, type SecimSecenegi } from '@/bilesen'
import { t } from '@/metin'
import { useArkaOfisIsi } from '@/kabuk/arka-ofis/ortak'
import { AD_BICIMI_AYNEN, AD_BICIMI_BUYUK, AD_BICIMI_KELIME, adBicimiKipi } from '@/govde/arka-ofis/ortak/ad-bicimi'
import { BOS_FORM_VARSAYILANI, tekilSecenekler, type IlkOdak, type KdvDurumuVarsayilani, type UrunFormVarsayilani } from '@/govde/arka-ofis/urunler/form-varsayilani'
import type { KdvDepartmanOzeti } from '@/govde/arka-ofis/urunler/kart'
import { formVarsayilaniGetir, formVarsayilaniKaydet } from '@/tel/api/arka-ofis/urunler/api'
import { qk } from '@/tel/api/arka-ofis/urunler/qk'
import { Pencere, useSorguBandi } from './parcalar'

export interface UrunFormAyarlariPenceresiOzellikleri {
  departmanlar: readonly KdvDepartmanOzeti[]
  kategoriler: ReadonlyArray<{ uid: string; ad: string }>
  birimler: readonly string[]
  uretimYerleri: readonly string[]
  markalar: readonly string[]
  modeller: readonly string[]
  /** Kaydedilen ayar (null = vazgeçildi). */
  kapat: (sonuc: UrunFormVarsayilani | null) => void
}

function Alan({ etiket, children }: { etiket: string; children: ReactNode }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
      <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--tb-text-secondary)' }}>{etiket}</span>
      {children}
    </label>
  )
}

/** Değer seçeneklerde yoksa ilk seçenek (C# `Doldur`). */
function sec(secenekler: readonly SecimSecenegi<string>[], deger: string): string {
  return secenekler.some(s => s.deger === deger) ? deger : (secenekler[0]?.deger ?? '')
}

const dizi = (l: readonly string[], d: string): SecimSecenegi<string>[] => tekilSecenekler(l, d).map(x => ({ deger: x, etiket: x }))

export default function UrunFormAyarlariPenceresi({ departmanlar, kategoriler, birimler, uretimYerleri, markalar, modeller, kapat }: UrunFormAyarlariPenceresiOzellikleri) {
  const is0 = useArkaOfisIsi()
  const sorgu = useQuery({ queryKey: qk.formVarsayilani(), queryFn: formVarsayilaniGetir, staleTime: 0, gcTime: 0 })
  const is = useSorguBandi(is0, sorgu)
  const [v, setV] = useState<UrunFormVarsayilani>(BOS_FORM_VARSAYILANI)

  useEffect(() => {
    if (sorgu.data) setV(sorgu.data)
  }, [sorgu.data])

  const dokunma: SecimSecenegi<string> = { deger: '', etiket: t('UrunFormAyari.Dokunma') }
  const deptS = [dokunma, ...departmanlar.map(d => ({ deger: d.uid, etiket: d.etiket }))]
  const kdvS: SecimSecenegi<string>[] = [dokunma, { deger: 'dahil', etiket: t('UrunKarti.KdvDahilSecenek') }, { deger: 'haric', etiket: t('UrunKarti.KdvHaricSecenek') }]
  const birimS = [dokunma, ...dizi(birimler, v.birim)]
  const katS = [dokunma, ...kategoriler.map(k => ({ deger: k.uid, etiket: k.ad }))]
  const uyS = [dokunma, ...dizi(uretimYerleri, v.uretimYeri)]
  const odakS: SecimSecenegi<string>[] = [
    { deger: 'kod', etiket: t('UrunFormAyari.OdakKod') },
    { deger: 'barkod', etiket: t('UrunFormAyari.OdakBarkod') },
    { deger: 'ad', etiket: t('UrunFormAyari.OdakAd') },
  ]
  const markaS = [dokunma, ...dizi(markalar, v.marka)]
  const modelS = [dokunma, ...dizi(modeller, v.model)]
  const adS: SecimSecenegi<string>[] = [
    { deger: AD_BICIMI_KELIME, etiket: t('UrunFormAyari.AdKelime') },
    { deger: AD_BICIMI_BUYUK, etiket: t('UrunFormAyari.AdBuyuk') },
    { deger: AD_BICIMI_AYNEN, etiket: t('UrunFormAyari.AdAynen') },
  ]

  // Ekranda görünen seçim (bilinmeyen değer "Dokunma") kaydedilen değerdir (C# `Mevcut`).
  const mevcut = (): UrunFormVarsayilani => ({
    kdvDurumu: sec(kdvS, v.kdvDurumu) as KdvDurumuVarsayilani,
    kdvDepartmanUid: sec(deptS, v.kdvDepartmanUid),
    birim: sec(birimS, v.birim),
    kategoriUid: sec(katS, v.kategoriUid),
    uretimYeri: sec(uyS, v.uretimYeri),
    odak: (sec(odakS, v.odak) || 'ad') as IlkOdak,
    marka: sec(markaS, v.marka),
    model: sec(modelS, v.model),
    terazi: v.terazi,
    eksiStok: v.eksiStok,
    adYazimi: adBicimiKipi(v.adYazimi),
  })

  const kaydet = async () => {
    if (is.mesgul || !sorgu.isSuccess) return
    const yeni = mevcut()
    if (await is.tekYazim(() => formVarsayilaniKaydet(yeni))) kapat(yeni)
  }

  const kutu = (etiket: string, secenekler: SecimSecenegi<string>[], deger: string, degis: (d: string) => void) => (
    <Alan etiket={etiket}>
      <KasaSecim olcu="form" secenekler={secenekler} deger={sec(secenekler, deger)} degisti={degis} aria-label={etiket} />
    </Alan>
  )

  return (
    <Pencere
      baslik={t('UrunFormAyari.Baslik')}
      aciklama={t('UrunFormAyari.Aciklama')}
      kapat={() => kapat(null)}
      is={is}
      genislik={560}
      yukseklik={580}
      dugmeler={TAMAM_IPTAL}
      tamamMetni={t('tb.Common.Save')}
      tamamEtkin={sorgu.isSuccess}
      kabul={() => void kaydet()}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 16, rowGap: 12 }}>
          {kutu(t('UrunFormAyari.KdvDepartmani'), deptS, v.kdvDepartmanUid, d => setV({ ...v, kdvDepartmanUid: d }))}
          {kutu(t('UrunKarti.KdvDurumu'), kdvS, v.kdvDurumu, d => setV({ ...v, kdvDurumu: d as KdvDurumuVarsayilani }))}
          {kutu(t('Urun.Birim'), birimS, v.birim, d => setV({ ...v, birim: d }))}
          {kutu(t('UrunKarti.Kategori'), katS, v.kategoriUid, d => setV({ ...v, kategoriUid: d }))}
          {kutu(t('UrunKarti.UretimYeri'), uyS, v.uretimYeri, d => setV({ ...v, uretimYeri: d }))}
          {kutu(t('UrunFormAyari.ImlecBaslangici'), odakS, v.odak, d => setV({ ...v, odak: d as IlkOdak }))}
          {kutu(t('UrunKarti.Marka'), markaS, v.marka, d => setV({ ...v, marka: d }))}
          {kutu(t('UrunKarti.Model'), modelS, v.model, d => setV({ ...v, model: d }))}
          {kutu(t('UrunFormAyari.AdBicimi'), adS, v.adYazimi, d => setV({ ...v, adYazimi: adBicimiKipi(d) }))}
        </div>
        <div style={{ height: 1, marginTop: 4, background: 'var(--tb-border)' }} />
        <div style={{ display: 'flex', gap: 24 }}>
          <Anahtar acik={v.terazi} degisti={x => setV({ ...v, terazi: x })} acikMetni={t('UrunFormAyari.TeraziUrunu')} kapaliMetni={t('UrunFormAyari.TeraziUrunu')} />
          <Anahtar acik={v.eksiStok} degisti={x => setV({ ...v, eksiStok: x })} acikMetni={t('UrunFormAyari.EksiStok')} kapaliMetni={t('UrunFormAyari.EksiStok')} />
        </div>
        <div style={{ fontSize: 12, opacity: 0.7 }}>{t('UrunFormAyari.Not')}</div>
      </div>
    </Pencere>
  )
}
