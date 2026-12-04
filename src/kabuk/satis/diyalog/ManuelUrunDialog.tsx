// MUHTELİF / AÇIK ÜRÜN — kartı olmayan malı sepete ad, fiyat, miktar, birim ve KDV departmanıyla ekler
// (Hızlı Satış ManuelUrunDialog). Satır ürün kimliği taşımaz; belgeye adıyla gider, stok hareketi yazmaz.
//
// Seçenek (ctor sırası, `kabuk` düşer): `baslangicAd` adın ön değeri; `dovizKodlari` seçilebilecek yabancı
// dövizler (verilmezse döviz modülü açıksa seçili dövizler, kapalıysa yok); `kurlar` Döviz Kurları tanımı
// (verilmezse sunucudan). KDV departmanları, birimler ve form ayarı pencere açılırken sunucudan okunur.
// Sonuç: sepete eklenecek `SepetSatiri` (ürün kimliksiz, dövizliyse TL'ye çevrilmiş); vazgeçte null.
//
// Kasiyer oran değil DEPARTMAN seçer (oran hesabın, departman yazarkasanın girdisidir); departman yoksa
// satır eklenmez. Akış klavyededir: ad'da Enter fiyata geçer, boş ad'da boşluk "Muhtelif Ürün" yazıp fiyata
// geçer, fiyatta Enter sepete ekler. Dişli düğmesi form ayarını açar (imleç, döviz, birim, departman).
import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Diyalog, EylemDugmesi, KasaAlan, KasaSecim, Simge, type SecimSecenegi } from '@/bilesen'
import { demetAc } from '@/govde/ayar/demet'
import { kdvDepartmanEtiketi } from '@/govde/ayar/genel-ayar'
import type { KdvDepartmanSatiri } from '@/govde/ayar/kdv-departmani'
import { birimSecenekleri } from '@/govde/arka-ofis/urunler/kart'
import { Para } from '@/govde/ortak/para'
import { KurTanimi, muhtelifDovizUygula, satirKur, type SepetSatiri } from '@/govde/satis'
import { FIRMA_MODULU } from '@/govde/yetki/firma-modulu'
import { FormAlani, MesajBandi, type BantDurumu } from '@/kabuk/arka-ofis/ortak'
import { useOturum } from '@/kabuk/oturum/baglam'
import { t } from '@/metin'
import { firmaBirimleri } from '@/tel/api/arka-ofis/urunler/api'
import { firmaDemetiOku } from '@/tel/api/ayar/demet'
import { kdvListele } from '@/tel/api/ayar/kdv'
import { satisKurlariOku } from '../tel/satis-tel'
import { diyalogAc, type SatisDiyalogOzellikleri } from './diyalog-ac'
import { EkranKlavyesiDugmesi } from './EkranKlavyesi'
import { kutuParasi } from './ortak'
import ManuelUrunAyarDialog from './ManuelUrunAyarDialog'
import {
  MANUEL_URUN_IMLEC_FIYAT,
  birimCoz,
  dovizCoz,
  manuelUrunFormAyariOku,
  varsayilanDepartman,
  type ManuelUrunFormAyari,
} from './manuel-urun-form-ayari'
import { satisDiyalogQk } from './qk'

/** Adı olmayan açık ürünün varsayılan adı. */
export const MuhtelifUrun = 'Muhtelif Ürün'

export interface ManuelUrunDialogSecenek {
  baslangicAd: string
  dovizKodlari?: readonly string[]
  kurlar?: KurTanimi
}
export type ManuelUrunDialogSonuc = SepetSatiri

const VARSAYILAN_BIRIM = 'Adet'

type Departman = Pick<KdvDepartmanSatiri, 'uid' | 'ad' | 'oran'>

interface Yuklenen {
  departmanlar: readonly Departman[]
  birimler: readonly string[]
  ayar: ManuelUrunFormAyari
  dovizler: readonly string[]
  kurlar: KurTanimi
}

export default function ManuelUrunDialog({ secenek, bitir }: SatisDiyalogOzellikleri<ManuelUrunDialogSecenek, ManuelUrunDialogSonuc>) {
  const oturum = useOturum()
  const dovizAcik = oturum.modulAcik(FIRMA_MODULU.Doviz)
  const sorgu = useQuery({
    queryKey: [...satisDiyalogQk.ayar('manuel-urun'), dovizAcik, secenek.dovizKodlari ?? null],
    gcTime: 0,
    queryFn: async (): Promise<Yuklenen> => {
      const kurGerekli = secenek.kurlar === undefined || (secenek.dovizKodlari === undefined && dovizAcik)
      const [departmanlar, birimListesi, demet, kurSonucu] = await Promise.all([
        kdvListele(),
        firmaBirimleri(),
        firmaDemetiOku(),
        kurGerekli ? satisKurlariOku() : Promise.resolve(null),
      ])
      const kodlar = secenek.dovizKodlari ?? (dovizAcik ? (kurSonucu?.kodlar ?? []) : [])
      const dovizler = [...new Set(kodlar.filter((k) => k.length > 0 && k.toUpperCase() !== 'TL' && k.toUpperCase() !== 'TRY').map((k) => k.toUpperCase()))]
      return {
        departmanlar,
        birimler: birimSecenekleri(birimListesi, VARSAYILAN_BIRIM),
        ayar: manuelUrunFormAyariOku(demetAc(demet)),
        dovizler,
        kurlar: secenek.kurlar ?? kurSonucu?.tanim ?? KurTanimi.Bos,
      }
    },
  })

  return (
    <Diyalog acik cerceve="pencere" baslik={t('ManuelUrun.Baslik')} genislik={760} vazgec={() => bitir(null)} altSerit={false}>
      {sorgu.data ? (
        <Form yuklenen={sorgu.data} baslangicAd={secenek.baslangicAd} bitir={bitir} />
      ) : (
        <div style={{ minHeight: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--tb-text-secondary)' }}>
          {sorgu.error ? (
            <span role="alert" style={{ color: 'var(--tb-danger)' }}>
              {(sorgu.error as Error).message}
            </span>
          ) : (
            t('Aski.Yukleniyor')
          )}
        </div>
      )}
    </Diyalog>
  )
}

function Form({ yuklenen, baslangicAd, bitir }: { yuklenen: Yuklenen; baslangicAd: string; bitir: (s: ManuelUrunDialogSonuc | null) => void }) {
  const { departmanlar, birimler, dovizler, kurlar } = yuklenen
  const dovizli = dovizler.length > 0
  const [ad, setAd] = useState(baslangicAd)
  const [fiyat, setFiyat] = useState<string | null>(null)
  const [miktar, setMiktar] = useState<string | null>('1')
  const [doviz, setDoviz] = useState(() => dovizCoz(dovizler, yuklenen.ayar.doviz))
  const [birim, setBirim] = useState(() => birimCoz(birimler, yuklenen.ayar.birim))
  const [kdvUid, setKdvUid] = useState(() => varsayilanDepartman(departmanlar, yuklenen.ayar.kdvDepartmanUid)?.uid ?? '')
  const [bant, setBant] = useState<BantDurumu | null>(null)
  const fiyatSonra = useRef(yuklenen.ayar.imlec === MANUEL_URUN_IMLEC_FIYAT)
  const adKutu = useRef<HTMLInputElement>(null)
  const fiyatKutu = useRef<HTMLInputElement>(null)
  const miktarKutu = useRef<HTMLInputElement>(null)

  const fiyataGec = () => {
    fiyatKutu.current?.focus()
    fiyatKutu.current?.select()
  }
  /** İmleci ayarın alanına koyar: fiyatta başlıyorsa boş ad "Muhtelif Ürün" olur. */
  const imleciKoy = (fiyattaBaslar: boolean) => {
    if (fiyattaBaslar) {
      setAd((a) => (a.trim().length === 0 ? MuhtelifUrun : a))
      fiyataGec()
      return
    }
    adKutu.current?.focus()
    adKutu.current?.select()
  }
  useEffect(() => {
    imleciKoy(fiyatSonra.current)
    // yalnız açılışta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const kdvSecenekleri = useMemo<SecimSecenegi<string>[]>(() => departmanlar.map((d) => ({ deger: d.uid, etiket: kdvDepartmanEtiketi({ ad: d.ad, oran: d.oran }) })), [departmanlar])
  const birimSec = useMemo<SecimSecenegi<string>[]>(() => birimler.map((b) => ({ deger: b, etiket: b })), [birimler])
  const dovizSec = useMemo<SecimSecenegi<string>[]>(() => [{ deger: '', etiket: 'TL' }, ...dovizler.map((k) => ({ deger: k, etiket: k }))], [dovizler])

  const ekle = () => {
    const adTemiz = ad.trim()
    if (adTemiz.length === 0) return uyar(t('ManuelUrun.AdYok'))
    const f = kutuParasi(fiyatKutu.current, 2)
    if (f === null || !Para.oku(f).pozitifMi()) return uyar(t('ManuelUrun.FiyatYok'))
    const m = kutuParasi(miktarKutu.current, 3, true)
    const miktarPara = m !== null && Para.oku(m).pozitifMi() ? Para.oku(m) : Para.oku('1')
    // Departmansız manuel satır yazarkasadan satılamazdı — departman yoksa eklenmez.
    const dept = departmanlar.find((d) => d.uid === kdvUid)
    if (!dept) return uyar(t('ManuelUrun.DepartmanYok'))
    bitir(
      muhtelifDovizUygula(
        satirKur({ ad: adTemiz, fiyat: Para.oku(f), miktar: miktarPara, birim, kdvOrani: dept.oran, kdvDepartmani: dept.uid }),
        doviz,
        kurlar,
      ),
    )
  }
  const uyar = (mesaj: string) => setBant({ mesaj, onem: 'uyari' })

  const formAyari = async () => {
    const v = await diyalogAc(ManuelUrunAyarDialog, { dovizler, birimler, departmanlar })
    if (!v) return
    // Açık forma hemen uygulanır; kasiyerin yazdığı ad ve fiyat korunur.
    setDoviz(dovizCoz(dovizler, v.doviz))
    setBirim(birimCoz(birimler, v.birim))
    const dept = varsayilanDepartman(departmanlar, v.kdvDepartmanUid)
    if (dept) setKdvUid(dept.uid)
    fiyatSonra.current = v.imlec === MANUEL_URUN_IMLEC_FIYAT
    setBant({ mesaj: t('ManuelUrunAyari.Kaydedildi'), onem: 'basari' })
    // Pencere kapanıp odak geri geldikten sonra.
    setTimeout(() => imleciKoy(fiyatSonra.current), 0)
  }

  const adTusu = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      e.stopPropagation()
      fiyataGec()
    } else if (e.key === ' ' && ad.length === 0) {
      // Boş adda BOŞLUK adı doldurur ve fiyata geçer: açık üründe yazılacak tek şey fiyattır.
      e.preventDefault()
      setAd(MuhtelifUrun)
      fiyataGec()
    }
  }

  const ayarDugmesi = (
    <button
      type="button"
      className="tb-ikon-dugme"
      title={t('ManuelUrunAyari.Baslik')}
      aria-label={t('ManuelUrunAyari.Baslik')}
      onClick={() => void formAyari()}
      style={{ alignSelf: 'flex-end', height: 48, width: 48, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: 0, borderRadius: 10, cursor: 'pointer', color: 'var(--tb-text-secondary)' }}
    >
      <Simge ad="Tune" boyut={22} />
    </button>
  )

  return (
    <FormIskeleti
      bant={bant}
      bantKapat={() => setBant(null)}
      ekle={ekle}
      iptal={() => bitir(null)}
      klavyeUyari={uyar}
      ad={
        <div style={{ display: 'flex', gap: 8 }}>
          <FormAlani etiket={t('ManuelUrun.Ad')} zorunlu style={{ flex: 1 }}>
            <KasaAlan
              ref={adKutu}
              olcu="alan"
              aria-label={t('ManuelUrun.Ad')}
              ipucu={t('ManuelUrun.AdIpucu')}
              value={ad}
              onChange={(e) => setAd(e.target.value)}
              onKeyDown={adTusu}
              onFocus={(e) => e.currentTarget.select()}
            />
          </FormAlani>
          {ayarDugmesi}
        </div>
      }
      satir={
        <div style={{ display: 'grid', gridTemplateColumns: dovizli ? '1fr 96px 1fr 1fr 1fr' : '1fr 1fr 1fr 1fr', columnGap: 8 }}>
          <FormAlani etiket={t('ManuelUrun.Fiyat')} zorunlu>
            <KasaAlan ref={fiyatKutu} olcu="alan" aria-label={t('ManuelUrun.Fiyat')} onFocus={(e) => e.currentTarget.select()} para={{ deger: fiyat, hane: 2, yalnizSayi: true, degerDegisti: setFiyat }} />
          </FormAlani>
          {dovizli && (
            <FormAlani etiket={t('ManuelUrun.Doviz')}>
              <KasaSecim olcu="alan" secenekler={dovizSec} deger={doviz} degisti={setDoviz} aria-label={t('ManuelUrun.Doviz')} />
            </FormAlani>
          )}
          <FormAlani etiket={t('Satis.Sutun.Miktar')}>
            <KasaAlan
              ref={miktarKutu}
              olcu="alan"
              aria-label={t('Satis.Sutun.Miktar')}
              onFocus={(e) => e.currentTarget.select()}
              para={{ deger: miktar, hane: 3, sifirlariAt: true, yalnizSayi: true, degerDegisti: setMiktar }}
            />
          </FormAlani>
          <FormAlani etiket={t('Urun.Birim')}>
            <KasaSecim olcu="alan" secenekler={birimSec} deger={birim} degisti={setBirim} aria-label={t('Urun.Birim')} />
          </FormAlani>
          <FormAlani etiket={t('ManuelUrun.Kdv')}>
            <KasaSecim olcu="alan" secenekler={kdvSecenekleri} deger={kdvUid || null} degisti={setKdvUid} ipucu={t('ManuelUrun.DepartmanYok')} aria-label={t('ManuelUrun.Kdv')} />
          </FormAlani>
        </div>
      }
    />
  )
}

/** İçerik iskeleti: bant, ad satırı, dört/beş alanlı satır, düğme sırası (ekran klavyesi solda). */
function FormIskeleti({
  bant,
  bantKapat,
  ad,
  satir,
  ekle,
  iptal,
  klavyeUyari,
}: {
  bant: BantDurumu | null
  bantKapat: () => void
  ad: React.ReactNode
  satir: React.ReactNode
  ekle: () => void
  iptal: () => void
  klavyeUyari: (n: string) => void
}) {
  return (
    <div
      onKeyDownCapture={(e) => {
        // Fiyat/miktar kutusunda Enter: kutu önce değerini çözer (kendi onKeyDown), sonra ekleme.
        if (e.key !== 'Enter' || e.defaultPrevented) return
        const hedef = e.target as HTMLElement
        if (hedef.tagName === 'INPUT' && hedef.getAttribute('aria-label') === t('ManuelUrun.Fiyat')) {
          e.preventDefault()
          e.stopPropagation()
          ekle()
        }
      }}
      style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 4 }}
    >
      <MesajBandi bant={bant} kapat={bantKapat} />
      {ad}
      {satir}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <EkranKlavyesiDugmesi uyar={klavyeUyari} />
        <div style={{ flex: 1 }} />
        <EylemDugmesi simge="Close" metin={t('Musteri.Iptal')} onClick={iptal} />
        <EylemDugmesi simge="Check" metin={t('UrunAra.SepeteEkle')} tur="onay" onClick={ekle} />
      </div>
    </div>
  )
}
