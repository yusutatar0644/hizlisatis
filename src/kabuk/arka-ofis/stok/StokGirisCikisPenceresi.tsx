// STOK GİRİŞ-ÇIKIŞ — fiş listesi (Hızlı Satış `StokGirisCikisDialog`). Üstte tarih aralığı ve Listele, sağda
// Yeni Fiş; ortada fiş ızgarası; altta Düzelt · Fişi Sil · sayaç · Kapat. Enter ya da çift tık düzeltir, Esc
// kapatır. Liste açılışta ve aralık değişince sunucudan iner (G33); yazımdan sonra kök tazelenir.
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { BosDurum, EylemDugmesi, Izgara, KasaSimgeleri, Rozet, Simge, sor, type IzgaraSutunu } from '@/bilesen'
import { onAyar, bugunYerel } from '@/govde/arka-ofis/ortak/tarih-araligi'
import { StokFisTuru } from '@/govde/arka-ofis/stok/stok-fisi'
import { tarih as tarihMetni } from '@/govde/ortak/bicim'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import { ArkaOfisPenceresi, TarihAraligiKutusu, hataBandi, useArkaOfisIsi, type TarihAraligi } from '@/kabuk/arka-ofis/ortak'
import { t } from '@/metin'
import { qk, stokFisiSil, stokFisleriListele, type StokFisiListeSatiri, type StokFisiSonucu } from '@/tel/api/arka-ofis/stok/stok-fisi'
import StokFisiFormPenceresi from './StokFisiFormPenceresi'

const miktarMetni = (s: StokFisiListeSatiri) =>
  s.toplamMiktar.sayi().toLocaleString('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })

export default function StokGirisCikisPenceresi({ kapat }: PencereOzellikleri) {
  const is = useArkaOfisIsi()
  const sorgu = useQueryClient()
  const [aralik, setAralik] = useState<TarihAraligi>(() => onAyar('buYil', bugunYerel()))
  const [secili, setSecili] = useState<string | null>(null)
  const [form, setForm] = useState<{ uid: string | null; belgeNo: string } | null>(null)

  const liste = useQuery({ queryKey: qk.liste(aralik.baslangic, aralik.bitis), queryFn: () => stokFisleriListele(aralik.baslangic, aralik.bitis) })
  const satirlar = useMemo(() => liste.data ?? [], [liste.data])
  const { bantGoster } = is
  useEffect(() => {
    if (liste.error) bantGoster(t('StokFis.ListeYuklenemedi', hataBandi(liste.error).mesaj), 'hata')
  }, [liste.error, bantGoster])

  const seciliSatir = satirlar.find(s => s.uid === secili) ?? null

  const duzelt = (s: StokFisiListeSatiri | null = seciliSatir) => {
    if (!is.secimVarMi(s) || !s) return
    setForm({ uid: s.uid, belgeNo: s.belgeNo })
  }

  const sil = async () => {
    const s = seciliSatir
    if (!is.secimVarMi(s) || !s) return
    if (!(await sor(t('StokFis.Sil'), t('StokFis.SilSoru', s.belgeNo)))) return
    const giris = s.islemTuru === StokFisTuru.Giris
    if (await is.tekYazim(() => stokFisiSil(s.uid, giris), t('StokFis.Silindi', s.belgeNo))) {
      setSecili(null)
      await sorgu.invalidateQueries({ queryKey: qk.kok })
    }
  }

  const formKapandi = async (sonuc: StokFisiSonucu | null, duzeltme: boolean) => {
    setForm(null)
    if (!sonuc) return
    await sorgu.invalidateQueries({ queryKey: qk.kok })
    const mesaj = t(duzeltme ? 'StokFis.Guncellendi' : 'StokFis.Kesildi', sonuc.belgeNo)
    if (sonuc.uyarilar.length > 0) bantGoster([mesaj, ...sonuc.uyarilar].join('\n'), 'uyari')
    else bantGoster(mesaj, 'basari')
  }

  const sutunlar: IzgaraSutunu<StokFisiListeSatiri>[] = [
    { kimlik: 'no', baslik: t('StokFis.Sutun.FisNo'), deger: s => s.belgeNo, genislik: 220 },
    {
      kimlik: 'tur',
      baslik: t('StokFis.Sutun.Tur'),
      genislik: 160,
      deger: s => <Rozet onem={s.islemTuru === StokFisTuru.Giris ? 'basari' : 'hata'}>{s.turAdi}</Rozet>,
    },
    { kimlik: 'tarih', baslik: t('StokFis.Sutun.Tarih'), deger: s => tarihMetni(s.tarih), genislik: 120 },
    { kimlik: 'satir', baslik: t('StokFis.Sutun.Satir'), deger: s => s.satirSayisi.toLocaleString('tr-TR'), genislik: 80, para: true },
    { kimlik: 'miktar', baslik: t('StokFis.Sutun.ToplamMiktar'), deger: miktarMetni, genislik: 140, para: true },
    { kimlik: 'not', baslik: t('StokFis.Sutun.Not'), deger: s => s.not, genislik: 280 },
  ]

  return (
    <ArkaOfisPenceresi baslik={t('StokFis.Baslik')} kapat={kapat} is={is} kapla genislik={1200} yukseklik={720} enAzGenislik={900} enAzYukseklik={520} altSerit={false} kaydir={false}>
      <div style={{ fontSize: 13, color: 'var(--tb-text-secondary)', marginBottom: 8 }}>{t('StokFis.AltBaslik')}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <TarihAraligiKutusu deger={aralik} degisti={setAralik} buyuk style={{ width: 320 }} yerTutucu={t('TarihAraligi.Aralik')} />
        <EylemDugmesi simge={KasaSimgeleri.Ara} metin={t('StokFis.Listele')} tur="secili" onClick={() => void liste.refetch()} />
        <div style={{ flex: '1 1 auto' }} />
        <EylemDugmesi simge={KasaSimgeleri.Arti} metin={t('StokFis.YeniFis')} tur="onay" onClick={() => setForm({ uid: null, belgeNo: '' })} />
      </div>
      <div style={{ flex: '1 1 auto', minHeight: 0, borderRadius: 10, border: '1px solid var(--tb-border)', background: 'var(--tb-grid-surface)', overflow: 'hidden', display: 'flex' }}>
        <Izgara
          veri={satirlar}
          sutunlar={sutunlar}
          satirKimligi={s => s.uid}
          secili={secili}
          seciliDegisti={k => setSecili(k)}
          etkinlestir={s => duzelt(s)}
          yogunluk="rahat"
          yaziBoyu={15}
          aria-label={t('StokFis.Baslik')}
          style={{ flex: '1 1 auto' }}
          bos={
            <div style={{ display: 'grid', placeItems: 'center', gap: 8, padding: 24 }}>
              <Simge ad={KasaSimgeleri.StokGirisCikis} boyut={40} style={{ opacity: 0.5 }} />
              <BosDurum baslik={t('StokFis.Bos')} />
            </div>
          }
        />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14 }}>
        <EylemDugmesi simge="PencilOutline" metin={t('StokFis.Duzelt')} onClick={() => duzelt()} />
        <EylemDugmesi simge={KasaSimgeleri.Cop} metin={t('StokFis.Sil')} tur="silme" title={t('StokFis.SilIpucu')} onClick={() => void sil()} />
        <div style={{ flex: '1 1 auto' }} />
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 13, opacity: 0.7 }}>{t('StokFis.Sayac', satirlar.length)}</div>
          <div style={{ fontSize: 12, opacity: 0.6 }}>{t('StokFis.KlavyeIpucu')}</div>
        </div>
        <EylemDugmesi simge={KasaSimgeleri.Kapat} metin={t('tb.Common.Close')} onClick={() => !is.mesgul && kapat()} />
      </div>
      {form && <StokFisiFormPenceresi duzeltilecek={form.uid ? { uid: form.uid, belgeNo: form.belgeNo } : null} kapat={sonuc => void formKapandi(sonuc, form.uid !== null)} />}
    </ArkaOfisPenceresi>
  )
}
