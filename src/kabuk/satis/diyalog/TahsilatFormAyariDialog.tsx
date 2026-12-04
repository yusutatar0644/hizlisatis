// TAHSİLAT FORM AYARI — mağazanın tahsilat formunda HANGİ kasa ve bankaların çıkacağı (kısa liste) ve
// hangisinin ön seçili geleceği (yıldız) (Hızlı Satış TahsilatFormAyariDialog). Kurallar
// `tahsilat-form-ayari-kurali.ts`'tedir: yıldızlamak hesabı listeye de alır, listeden çıkan hesabın yıldızı
// düşer; hiçbir hesap işaretli değilse formda hesapların TAMAMI çıkar. Hesaplar tahsilat penceresiyle
// aynıdır: TL hesaplar, döviz modülü açıksa döviz hesapları da (G59/10, G69).
//
// MAĞAZA demetine (`TahsilatFormu` bölümü) HARMANLANARAK yazılır (Y4/H4): ayar her açılışta sunucudan TAZE
// okunur, kayıtta demet yeniden okunur ve yalnız bu bölüm değişir. Sunucu ister (Y1): okunamıyorsa Kaydet kapalıdır.
//
// Seçenek: yok (`{}`). Sonuç: kaydedilen `TahsilatFormAyari`; vazgeçte null.
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Diyalog, OnayKutusu, Simge } from '@/bilesen'
import { FIRMA_MODULU } from '@/govde/yetki/firma-modulu'
import { KurTanimi, tahsilatHesaplariKur, type HesapOzeti } from '@/govde/satis'
import { useOturum } from '@/kabuk/oturum/baglam'
import { t } from '@/metin'
import { MesajBandi } from '@/kabuk/arka-ofis/ortak'
import { magazaDemetiGuncelle, magazaDemetiOku } from '@/tel/api/ayar/demet'
import { tahsilatHesaplariOku } from '../tel/satis-tel'
import { BOS_TAHSILAT_FORM_AYARI, tahsilatFormAyariOku, type TahsilatFormAyari } from '../tahsilat/tahsilat-formu'
import type { SatisDiyalogOzellikleri } from './diyalog-ac'
import { satisDiyalogQk } from './qk'
import { listeyiDegistir, tahsilatFormAyariYaz, yildiziDegistir } from './tahsilat-form-ayari-kurali'

export type TahsilatFormAyariDialogSecenek = Record<string, never>
export type TahsilatFormAyariDialogSonuc = TahsilatFormAyari

function Sutun({ baslik, hesaplar, secili, yildizli, nakit, degistir, yildizla }: {
  baslik: string
  hesaplar: readonly HesapOzeti[]
  secili: readonly string[]
  yildizli: string
  nakit: boolean
  degistir: (nakit: boolean, uid: string) => void
  yildizla: (nakit: boolean, uid: string) => void
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, minHeight: 0 }}>
      <div style={{ fontWeight: 600 }}>{baslik}</div>
      <div style={{ overflow: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
        {hesaplar.length === 0 && <div style={{ opacity: 0.7, margin: '12px 0' }}>{t('TahsilatFormAyari.HesapYok')}</div>}
        {hesaplar.map((h) => {
          const yildiz = yildizli === h.uid
          const ad = h.kod.length > 0 ? `${h.ad}  (${h.kod})` : h.ad
          return (
            <div key={h.uid} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <OnayKutusu isaretli={secili.includes(h.uid)} degisti={() => degistir(nakit, h.uid)}>
                  {ad}
                </OnayKutusu>
              </div>
              <button
                type="button"
                data-yildiz={yildiz ? 'true' : undefined}
                title={t(yildiz ? 'TahsilatFormAyari.YildiziKaldir' : 'TahsilatFormAyari.OnSeciliYap')}
                aria-label={t(yildiz ? 'TahsilatFormAyari.YildiziKaldir' : 'TahsilatFormAyari.OnSeciliYap')}
                onClick={() => yildizla(nakit, h.uid)}
                style={{ background: 'transparent', border: 0, padding: 6, color: 'inherit', cursor: 'pointer', display: 'flex' }}
              >
                <Simge ad={yildiz ? 'Star' : 'StarOutline'} boyut={18} />
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function TahsilatFormAyariDialog({ bitir }: SatisDiyalogOzellikleri<TahsilatFormAyariDialogSecenek, TahsilatFormAyariDialogSonuc>) {
  const oturum = useOturum()
  const dovizAcik = oturum.modulAcik(FIRMA_MODULU.Doviz)
  const [ayar, setAyar] = useState<TahsilatFormAyari>(BOS_TAHSILAT_FORM_AYARI)
  const [yuklendi, setYuklendi] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [kaydediliyor, setKaydediliyor] = useState(false)

  const hesapSorgusu = useQuery({
    queryKey: satisDiyalogQk.hesaplar('tahsilat-form-ayari'),
    queryFn: tahsilatHesaplariOku,
    gcTime: 0,
  })
  const ayarSorgusu = useQuery({
    queryKey: satisDiyalogQk.ayar('tahsilat-formu'),
    queryFn: async () => tahsilatFormAyariOku(await magazaDemetiOku()),
    gcTime: 0,
  })

  // Ayar her açılışta sunucudan taze okunur; okunana kadar Kaydet kapalıdır (yarım ayarla üstüne yazılmaz).
  useEffect(() => {
    if (ayarSorgusu.data && !yuklendi) {
      setAyar(ayarSorgusu.data)
      setYuklendi(true)
    }
  }, [ayarSorgusu.data, yuklendi])
  useEffect(() => {
    if (ayarSorgusu.error) setHata((ayarSorgusu.error as Error).message)
    else if (hesapSorgusu.error) setHata((hesapSorgusu.error as Error).message)
  }, [ayarSorgusu.error, hesapSorgusu.error])

  const hesaplar = tahsilatHesaplariKur(hesapSorgusu.data ?? [], dovizAcik, KurTanimi.Bos)

  const kaydet = async () => {
    if (!yuklendi || kaydediliyor) return
    setKaydediliyor(true)
    try {
      // Demet TAZE okunur ve yalnız bu bölüm değişir: başka ekranın (terazi tanımları) ayarı silinmesin.
      await magazaDemetiGuncelle((kok) => tahsilatFormAyariYaz(kok, ayar))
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
      baslik={t('TahsilatFormAyari.Baslik')}
      aciklama={t('TahsilatFormAyari.Aciklama')}
      genislik={720}
      yukseklik={520}
      kaydir={false}
      tamamMetni={t('tb.Common.Save')}
      tamamEtkin={yuklendi && !kaydediliyor}
      kabul={() => void kaydet()}
      vazgec={() => bitir(null)}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minHeight: 0 }}>
        <MesajBandi bant={hata ? { mesaj: hata, onem: 'hata' } : null} kapat={() => setHata(null)} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, flex: 1, minHeight: 0 }}>
          <Sutun
            baslik={t('TahsilatFormAyari.Kasalar')}
            hesaplar={hesaplar.kasalar}
            secili={ayar.nakitHesaplar}
            yildizli={ayar.varsayilanNakit}
            nakit
            degistir={(n, u) => setAyar((a) => listeyiDegistir(a, n, u))}
            yildizla={(n, u) => setAyar((a) => yildiziDegistir(a, n, u))}
          />
          <Sutun
            baslik={t('TahsilatFormAyari.Bankalar')}
            hesaplar={hesaplar.bankalar}
            secili={ayar.bankaHesaplar}
            yildizli={ayar.varsayilanBanka}
            nakit={false}
            degistir={(n, u) => setAyar((a) => listeyiDegistir(a, n, u))}
            yildizla={(n, u) => setAyar((a) => yildiziDegistir(a, n, u))}
          />
        </div>
      </div>
    </Diyalog>
  )
}
