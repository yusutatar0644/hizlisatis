// Yazıcı Ayarları (Hızlı Satış YaziciAyarlariPenceresi aynası): tek "Fiş / Rulo yazıcısı"
// kartı; dil, bağlantı ve yalnız ilgili alanlar; Test bas, Durumu sına, Ayarları Kaydet (Ctrl+S).
// Profil kuralları gövdededir (Y3); ekran yalnız çizer ve depoya yazar.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { KasaSimgeleri } from '@/bilesen'
import { t } from '@/metin'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import type { SeriPortBilgisi, YaziciBilgisi } from '@/kopru-tipi'
import { CIHAZ_ONEKI } from '@/govde/donanim/donanim'
import {
  DPILER,
  FIS_PROFIL_ANAHTARI,
  VARSAYILAN_BAUD,
  VARSAYILAN_PORT,
  alanGorunurlugu,
  profilHatasi,
  profilOku,
  profilYaz,
  windowsYazicisiSecildi,
  yazdirma,
  type YaziciBaglantisi,
  type YaziciDili,
  type YaziciProfili,
} from '@/govde/yazdirma'
import { Soluk } from '../ayarlar/ortak/AyarFormu'
import { CihazKarti, CihazSayfasi, TbAlan, TbArac, TbKutu, TbSecim } from './CihazSayfasi'
import { useAyarPenceresi } from '../ayarlar/ortak/ayar-pencere'
import { useCtrlSKaydet } from './CihazKancalari'

const DILLER: readonly YaziciDili[] = ['EscPosMetin', 'EscPosGrafik', 'WindowsCizimi']
const BAGLANTILAR: readonly YaziciBaglantisi[] = ['KasaAyari', 'WindowsYazicisi', 'Ag', 'BluetoothCom']

function tamSayi(metin: string, varsayilan: number): number {
  return /^\d+$/.test(metin.trim()) ? Number(metin.trim()) : varsayilan
}

export default function YaziciAyarlariPenceresi({ kapat }: PencereOzellikleri) {
  const p = useAyarPenceresi()
  const [profil, setProfil] = useState<YaziciProfili>(() => profilOku(null))
  const [yaziciListesi, setYaziciListesi] = useState<YaziciBilgisi[]>([])
  const [portlar, setPortlar] = useState<SeriPortBilgisi[]>([])
  const [yuklendi, setYuklendi] = useState(false)

  useEffect(() => {
    let iptal = false
    void (async () => {
      const kopru = window.hizlipos
      try {
        const ham = await kopru.depo.ayarOku(CIHAZ_ONEKI + FIS_PROFIL_ANAHTARI)
        if (!iptal) setProfil(profilOku(ham))
      } catch (e) {
        if (!iptal) p.bantGoster(t('Ayar.Kaydedilemedi', e instanceof Error ? e.message : String(e)), 'hata')
      }
      // Listeler yardımcıdır: okunamazsa alanlar elle yazılır, pencere açılır.
      try {
        const l = await kopru.yazici.listele()
        if (!iptal) setYaziciListesi(l)
      } catch {
        /* yazıcı listesi yok */
      }
      try {
        const s = await kopru.seri.listele()
        if (!iptal) setPortlar(s)
      } catch {
        /* seri port listesi yok */
      }
      if (!iptal) setYuklendi(true)
    })()
    return () => {
      iptal = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const gor = useMemo(() => alanGorunurlugu(profil, yaziciListesi.length > 0), [profil, yaziciListesi.length])
  const guncelle = (k: Partial<YaziciProfili>) => setProfil((o) => ({ ...o, ...k }))

  const kaydet = () => {
    const hata = profilHatasi(profil)
    if (hata) {
      p.bantGoster(t('Yazici.ProfilHatasi', t('Yazici.FisBaslik'), hata), 'uyari')
      return
    }
    void p.tekYazim(async () => {
      await window.hizlipos.depo.ayarYaz(CIHAZ_ONEKI + FIS_PROFIL_ANAHTARI, profilYaz(profil) || null)
    }, t('Ayar.Kaydedildi'))
  }
  useCtrlSKaydet(kaydet)

  const testBas = () =>
    void p.calistir(async () => {
      const s = await yazdirma().denemeBas(profil)
      if (s.tur === 'tamam') p.bantGoster(t('Yazici.TestGonderildi', s.yaziciAdi), 'basari')
      else p.bantGoster(t('Yazici.TestBasilamadi', s.mesaj), 'uyari')
    })

  // Köprü yazıcı durumunu bildirmez; dürüstçe "okunamadı" gösterilir.
  const durumSina = () => p.bantGoster(t('Yazici.DurumSonucu', t('Yazici.FisBaslik'), t('Yazici.Durum.Bilinmiyor')), 'bilgi')

  const portSecenekleri = portlar.map((s) => ({ deger: s.yol, etiket: s.aciklama ? `${s.yol} — ${s.aciklama}` : s.yol }))
  const windowsSecenekleri = yaziciListesi.map((y) => ({ deger: y.ad, etiket: y.varsayilan ? `${y.ad} ★` : y.ad }))

  const alan = (etiket: string, genislik: number, kutu: ReactNode) => <TbAlan etiket={etiket} genislik={genislik}>{kutu}</TbAlan>

  return (
    <CihazSayfasi
      baslik={t('Yazici.Pencere.Baslik')}
      simge={KasaSimgeleri.Yazici}
      genislik={1040}
      yukseklik={720}
      enAzGenislik={720}
      enAzYukseklik={480}
      bant={p.bant}
      bantKapat={p.bantKapat}
      mesgul={p.mesgul}
      kapat={kapat}
      kaydet={kaydet}
      kaydetEtkin={yuklendi}
    >
      <CihazKarti baslik={t('Yazici.FisBaslik')} simge={KasaSimgeleri.Yazici} aria-label={t('Yazici.FisBaslik')}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end' }}>
          {alan(t('Yazici.Alan.Dil'), 170, <TbSecim<YaziciDili> deger={profil.dil} degisti={(dil) => guncelle({ dil })} secenekler={DILLER.map((d) => ({ deger: d, etiket: t(`Yazici.Dil.${d}` as const) }))} />)}
          {alan(t('Yazici.Alan.Baglanti'), 200, <TbSecim<YaziciBaglantisi> deger={profil.baglanti} degisti={(baglanti) => guncelle({ baglanti })} secenekler={BAGLANTILAR.map((b) => ({ deger: b, etiket: t(`Yazici.Baglanti.${b}` as const) }))} />)}
          {gor.windows && alan(t('Yazici.Alan.WindowsAdi'), 260, <TbSecim<string> deger={profil.windowsAdi || null} degisti={(ad) => setProfil((o) => windowsYazicisiSecildi(o, ad))} secenekler={windowsSecenekleri} />)}
          {gor.adres && alan(t('Yazici.Alan.Adres'), 180, <TbKutu deger={profil.adres} degisti={(adres) => guncelle({ adres })} mono data-ilk-odak="1" />)}
          {gor.port && alan(t('Yazici.Alan.Port'), 110, <TbKutu deger={String(profil.port)} degisti={(m) => guncelle({ port: tamSayi(m, VARSAYILAN_PORT) })} inputMode="numeric" mono />)}
          {gor.com &&
            alan(
              t('Yazici.Alan.Com'),
              140,
              portSecenekleri.length > 0 ? (
                <TbSecim<string> deger={profil.comPort || null} degisti={(comPort) => guncelle({ comPort })} secenekler={portSecenekleri} />
              ) : (
                <TbKutu deger={profil.comPort} degisti={(comPort) => guncelle({ comPort })} mono />
              ),
            )}
          {gor.baud && alan(t('Yazici.Alan.Baud'), 120, <TbKutu deger={String(profil.baud)} degisti={(m) => guncelle({ baud: tamSayi(m, VARSAYILAN_BAUD) })} inputMode="numeric" mono />)}
          {gor.dpi && alan(t('Yazici.Alan.Dpi'), 110, <TbSecim<number> deger={profil.dpi} degisti={(dpi) => guncelle({ dpi })} secenekler={DPILER.map((d) => ({ deger: d, etiket: `${d} dpi` }))} />)}
          {gor.genislik && alan(t('Yazici.Alan.Genislik'), 150, <TbKutu deger={String(profil.genislikNokta)} degisti={(m) => guncelle({ genislikNokta: tamSayi(m, 0) })} inputMode="numeric" mono title={t('Yazici.Alan.Genislik.Ipucu')} />)}
          <TbArac simge={KasaSimgeleri.Yazici} metin={t('Cmd.Yazici.FisTest')} title={t('Cmd.Yazici.FisTest.Aciklama')} onClick={testBas} disabled={!yuklendi} />
          <TbArac simge="InformationOutline" metin={t('Cmd.Yazici.FisDurum')} title={t('Cmd.Yazici.FisDurum.Aciklama')} onClick={durumSina} disabled={!yuklendi} />
        </div>
        {gor.dpi && <Soluk punto={12} style={{ marginTop: 6 }}>{t('Yazici.Alan.Genislik.Ipucu')}</Soluk>}
        {gor.not && <Soluk punto={12} style={{ marginTop: 6 }}>{t(gor.not)}</Soluk>}
      </CihazKarti>
    </CihazSayfasi>
  )
}
