// FİYAT LİSTESİ AYARI — satış ekranındaki Fiyat Listesi panelinin dişlisinden açılır: satış bitince
// (ve yeni sepette) fiyat listesinin ne olacağı (Hızlı Satış FiyatListesiAyarDialog). Üç seçenek:
// Satış Fiyatı'na dön · Seçili listede kal · Şu listeyle başla. Kasa ayarıdır, bu bilgisayara yazılır
// (`fiyatListesiBaslangiciYaz`, depo anahtarı `FIYAT_LISTESI_BASLANGICI_ANAHTARI`); sunucu istemez.
// Liste kutusunda yalnız bu oturumun seçebildiği listeler vardır.
//
// Seçenek: `mevcut` kayıtlı ayar, `listeler` panelin listeleri. Sonuç: yeni `FiyatListesiBaslangici`
// (yazımı çağıran yapar — iletişim kutusu yalnız seçtirir); "şu listeyle başla" seçilip liste
// seçilmediyse Kaydet reddedilir ve nedeni söyler.
import { useState } from 'react'
import { Diyalog, KasaSecim, type SecimSecenegi } from '@/bilesen'
import { FiyatListesiBaslangicKipi, type FiyatListesiBaslangici, type FiyatListesiSecenegi } from '@/govde/satis'
import { t } from '@/metin'
import { MesajBandi } from '@/kabuk/arka-ofis/ortak'
import type { SatisDiyalogOzellikleri } from './diyalog-ac'

export interface FiyatListesiAyarDialogSecenek {
  mevcut: FiyatListesiBaslangici
  listeler: readonly FiyatListesiSecenegi[]
}
export type FiyatListesiAyarDialogSonuc = FiyatListesiBaslangici

export default function FiyatListesiAyarDialog({ secenek, bitir }: SatisDiyalogOzellikleri<FiyatListesiAyarDialogSecenek, FiyatListesiAyarDialogSonuc>) {
  const { mevcut } = secenek
  const [kip, setKip] = useState<FiyatListesiBaslangicKipi>(mevcut.kip)
  const [listeUid, setListeUid] = useState<string | null>(mevcut.sabitListeUid.length > 0 ? mevcut.sabitListeUid : null)
  const [uyari, setUyari] = useState<string | null>(null)

  // Kayıtlı sabit liste artık panelde yoksa da kutuda kalır — kasiyer ne seçildiğini görür.
  const adlar = secenek.listeler.map<{ uid: string; ad: string; gosterim: string }>((l) => ({ uid: l.uid, ad: l.ad, gosterim: l.ad }))
  if (mevcut.sabitListeUid.length > 0 && adlar.every((a) => a.uid !== mevcut.sabitListeUid)) {
    const eskiAd = mevcut.sabitListeAdi.length > 0 ? mevcut.sabitListeAdi : mevcut.sabitListeUid
    adlar.push({ uid: mevcut.sabitListeUid, ad: eskiAd, gosterim: t('FiyatListesiAyari.PaneldeYok', eskiAd) })
  }
  const secenekler: SecimSecenegi<string>[] = adlar.map((a) => ({ deger: a.uid, etiket: a.gosterim, metin: a.gosterim }))

  const kabul = () => {
    if (kip === FiyatListesiBaslangicKipi.SonSecilen) return bitir({ kip, sabitListeUid: '', sabitListeAdi: '' })
    if (kip !== FiyatListesiBaslangicKipi.SabitListe) return bitir({ kip: FiyatListesiBaslangicKipi.SatisFiyati, sabitListeUid: '', sabitListeAdi: '' })
    const liste = adlar.find((a) => a.uid === listeUid)
    if (!liste) {
      setUyari(t('FiyatListesiAyari.ListeSecilmedi'))
      return
    }
    bitir({ kip, sabitListeUid: liste.uid, sabitListeAdi: liste.ad })
  }

  const radyo = (deger: FiyatListesiBaslangicKipi, etiket: string) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <input type="radio" name="fiyat-listesi-baslangici" checked={kip === deger} onChange={() => setKip(deger)} style={{ accentColor: 'var(--tb-accent)' }} />
      {etiket}
    </label>
  )

  return (
    <Diyalog
      acik
      cerceve="pencere"
      baslik={t('FiyatListesiAyari.Baslik')}
      aciklama={t('FiyatListesiAyari.Aciklama')}
      genislik={520}
      tamamMetni={t('tb.Common.Save')}
      kabul={kabul}
      vazgec={() => bitir(null)}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, margin: '4px 0 8px' }}>
        <MesajBandi bant={uyari ? { mesaj: uyari, onem: 'uyari' } : null} kapat={() => setUyari(null)} />
        {radyo(FiyatListesiBaslangicKipi.SatisFiyati, t('FiyatListesiAyari.SatisFiyati'))}
        {radyo(FiyatListesiBaslangicKipi.SonSecilen, t('FiyatListesiAyari.SonSecilen'))}
        {radyo(FiyatListesiBaslangicKipi.SabitListe, t('FiyatListesiAyari.Sabit'))}
        <div style={{ paddingLeft: 28 }}>
          <KasaSecim
            olcu="form"
            secenekler={secenekler}
            deger={listeUid}
            degisti={(u) => {
              setListeUid(u)
              setKip(FiyatListesiBaslangicKipi.SabitListe)
              setUyari(null)
            }}
            ipucu={t('FiyatListesiAyari.ListeSec')}
            aria-label={t('FiyatListesiAyari.ListeSec')}
            style={{ minWidth: 260 }}
          />
        </div>
        <div style={{ fontSize: 12, opacity: 0.7 }}>{t('FiyatListesiAyari.Not')}</div>
      </div>
    </Diyalog>
  )
}
