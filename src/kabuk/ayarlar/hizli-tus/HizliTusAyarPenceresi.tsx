// Hızlı tuş ayarı (Hızlı Satış HizliTusAyarDialog, 1040×680): palet → kategori → tuş. Palet kategori
// takımıdır (kahvaltı, akşam…); "Genel" paletsiz kategorilerin sanal paletidir. Üstte palet seçici ve
// Palet ekle / Adlandır / Sil / Varsayılan yap; solda kategoriler (Kategori ekle, Düzenle, Tuş Düzeni,
// Sil); sağda tuşlar, önizleme ve Tuş ekle / Düzenle / Yukarı / Aşağı / Sil. Her yazım anında
// sunucudadır; satış ekranı katalog yenilenince tuşları kendiliğinden kurar. Tuş resmi HizliPOS'ta
// yoktur (Y10).
import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Izgara, sor } from '@/bilesen'
import { paraBicimle } from '@/bilesen/para-metni'
import { t } from '@/metin'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import { bosTusStili, kategoriGirdisi, tusGirdisi, type HizliTusStili } from '@/govde/ayar/hizli-tus'
import { tusYerlesimiCoz, tusYerlesimiVarsayilanMi, tusYerlesimiYaz, type TusYerlesimi } from '@/govde/ayar/tus-yerlesimi'
import {
  hizliTusKategoriKaydet,
  hizliTusKategoriSil,
  hizliTusKategorileri,
  hizliTusKaydet,
  hizliTusPaletKaydet,
  hizliTusPaletSil,
  hizliTusPaletleri,
  hizliTusQk,
  hizliTusSil,
  hizliTusSirala,
  hizliTusVarsayilanPaletUid,
  hizliTusVarsayilanPaletYaz,
  hizliTuslariOku,
  type HizliTusKategorisi,
  type HizliTusOzeti,
} from '@/tel/api/ayar/hizli-tus'
import type { UrunItem } from '@/tel/api/urun'
import { AyarCercevesi, KucukEylem, Soluk } from '../ortak/AyarFormu'
import { TbSecim } from '../../cihaz/CihazSayfasi'
import { hataBandi, useAyarPenceresi } from '../ortak/ayar-pencere'
import HizliTusMetinPenceresi from './HizliTusMetinPenceresi'
import HizliTusStilPenceresi, { type StilSonucu } from './HizliTusStilPenceresi'
import HizliTusUrunSecPenceresi from './HizliTusUrunSecPenceresi'
import TusDuzeniPenceresi from './TusDuzeniPenceresi'
import { TusYuzu } from './TusYuzu'
import { VARSAYILAN_TUS_YERLESIMI } from '@/govde/ayar/tus-yerlesimi'

type Alt =
  | { tur: 'palet'; palet: { uid: string; ad: string } | null }
  | { tur: 'kategori'; kategori: HizliTusKategorisi | null }
  | { tur: 'tus'; tus: HizliTusOzeti }
  | { tur: 'urun-sec' }
  | { tur: 'duzen'; kategori: HizliTusKategorisi }

/** Kategorinin kayıtlı stili (resim yolu taşınır, düzenlenmez). */
const kategoriStili = (k: HizliTusKategorisi): HizliTusStili => ({ ...bosTusStili(k.ad), yaziRengi: k.yaziRengi, zeminRengi: k.zeminRengi, yaziBoyu: k.yaziBoyu, kalin: k.kalin, resim: k.resim })
const tusStili = (x: HizliTusOzeti): HizliTusStili => ({
  ad: x.ad,
  yaziRengi: x.yaziRengi,
  zeminRengi: x.zeminRengi,
  yaziBoyu: x.yaziBoyu,
  kalin: x.kalin,
  resim: x.resim,
  detayMetin: x.detayMetin,
  detayRengi: x.detayRengi,
  detayBoyu: x.detayBoyu,
  detayKalin: x.detayKalin,
})

export default function HizliTusAyarPenceresi({ kapat }: PencereOzellikleri) {
  const p = useAyarPenceresi()
  const qc = useQueryClient()
  const paletler = useQuery({ queryKey: hizliTusQk.paletler(), queryFn: hizliTusPaletleri })
  const varsayilan = useQuery({ queryKey: hizliTusQk.varsayilanPalet(), queryFn: hizliTusVarsayilanPaletUid })
  const kategoriler = useQuery({ queryKey: hizliTusQk.kategoriler(), queryFn: hizliTusKategorileri })
  const tuslar = useQuery({ queryKey: hizliTusQk.tuslar(), queryFn: hizliTuslariOku })

  const [paletUid, setPaletUid] = useState<string | null>(null)
  const [kategoriUid, setKategoriUid] = useState<string | null>(null)
  const [tusUid, setTusUid] = useState<string | null>(null)
  const [alt, setAlt] = useState<Alt | null>(null)

  const paletListesi = paletler.data ?? []
  // Açılışta satış ekranı paleti seçilir; yoksa Genel.
  useEffect(() => {
    if (paletUid !== null || !paletler.data || varsayilan.data === undefined) return
    setPaletUid(paletler.data.some((x) => x.uid === varsayilan.data) ? varsayilan.data : '')
  }, [paletUid, paletler.data, varsayilan.data])
  const seciliPalet = paletUid ?? ''
  const paletVar = paletListesi.find((x) => x.uid === seciliPalet) ?? null

  const kategoriListesi = (kategoriler.data ?? []).filter((k) => k.paletUid === seciliPalet)
  // Kategori seçimi geçersizse ilkine düşer (HS: seçili kategori korunur, yoksa ilk).
  useEffect(() => {
    if (kategoriListesi.length === 0) {
      if (kategoriUid !== null) setKategoriUid(null)
    } else if (!kategoriListesi.some((k) => k.uid === kategoriUid)) setKategoriUid(kategoriListesi[0].uid)
  })
  const seciliKategori = kategoriListesi.find((k) => k.uid === kategoriUid) ?? null
  const tusListesi = seciliKategori ? (tuslar.data ?? []).filter((x) => x.kategoriUid === seciliKategori.uid).sort((a, b) => a.sira - b.sira) : []
  const seciliTus = tusListesi.find((x) => x.uid === tusUid) ?? null
  const tusAdedi = (kUid: string) => (tuslar.data ?? []).filter((x) => x.kategoriUid === kUid).length
  const varsayilanAd = paletListesi.find((x) => x.uid === varsayilan.data)?.ad ?? t('HizliTus.Genel')
  const yerlesim: TusYerlesimi = seciliKategori ? tusYerlesimiCoz(seciliKategori.layoutJson) : VARSAYILAN_TUS_YERLESIMI

  /** Sunucu yazımı + sorguları yenileme (satış ekranı katalog yenilenince kendiliğinden kurar). */
  const yaz = async (is: () => Promise<void>, basari: string): Promise<boolean> => {
    const tamam = await p.tekYazim(is, basari)
    await qc.invalidateQueries({ queryKey: hizliTusQk.kok })
    return tamam
  }

  // ── Palet ──
  const paletAdSonucu = async (palet: { uid: string; ad: string } | null, ad: string | null) => {
    setAlt(null)
    if (ad) await yaz(() => hizliTusPaletKaydet(palet?.uid ?? '', ad), t('Ayar.Kaydedildi'))
  }
  const paletSil = async () => {
    if (!paletVar) return
    if (!(await sor(t('HizliTus.PaletSil'), t('HizliTus.PaletSilSoru', paletVar.ad), 'uyari'))) return
    if (await yaz(() => hizliTusPaletSil(paletVar.uid), t('Ayar.Kaydedildi'))) setPaletUid('')
  }
  const varsayilanYap = () => void yaz(() => hizliTusVarsayilanPaletYaz(seciliPalet), t('Ayar.Kaydedildi'))

  // ── Kategori ──
  const kategoriSonucu = async (k: HizliTusKategorisi | null, s: StilSonucu | null) => {
    setAlt(null)
    if (!s) return
    await yaz(() => hizliTusKategoriKaydet(k?.uid ?? '', kategoriGirdisi(s.stil, s.paletUid, k?.layoutJson ?? '')), t('Ayar.Kaydedildi'))
  }
  const kategoriSil = async () => {
    if (!seciliKategori) return
    if (!(await sor(t('HizliTus.KategoriSil'), t('HizliTus.KategoriSilSoru', seciliKategori.ad), 'uyari'))) return
    await yaz(() => hizliTusKategoriSil(seciliKategori.uid), t('Ayar.Kaydedildi'))
  }
  /** Varsayılana eşit düzen sunucuya BOŞ yazılır: "varsayılanı kullanıyor" ayrı anahtar değildir. */
  const duzenSonucu = async (k: HizliTusKategorisi, y: TusYerlesimi | null) => {
    setAlt(null)
    if (!y) return
    const girdi = kategoriGirdisi(kategoriStili(k), k.paletUid, tusYerlesimiVarsayilanMi(y) ? '' : tusYerlesimiYaz(y))
    await yaz(() => hizliTusKategoriKaydet(k.uid, girdi), t('HizliTus.Kaydedildi'))
  }

  // ── Tuş ──
  const urunSecildi = async (u: UrunItem | null) => {
    setAlt(null)
    if (!u || !seciliKategori) return
    const k = seciliKategori
    await yaz(() => hizliTusKaydet('', tusGirdisi(bosTusStili(u.name), k.uid, u.uid)), t('HizliTus.TusEklendi', u.name))
  }
  const tusSonucu = async (x: HizliTusOzeti, s: StilSonucu | null) => {
    setAlt(null)
    if (s) await yaz(() => hizliTusKaydet(x.uid, tusGirdisi(s.stil, x.kategoriUid, x.urunUid)), t('Ayar.Kaydedildi'))
  }
  /** Sıra SUNUCUDADIR: ortadaki tuş silinince sonrakiler kaymasın diye yer değişimi sunucuya yazılır. */
  const tusTasi = async (yon: -1 | 1) => {
    if (!seciliKategori || !seciliTus) return
    const sirali = tusListesi.map((x) => x.uid)
    const i = sirali.indexOf(seciliTus.uid)
    const j = i + yon
    if (i < 0 || j < 0 || j >= sirali.length) return
    ;[sirali[i], sirali[j]] = [sirali[j], sirali[i]]
    await yaz(() => hizliTusSirala(seciliKategori.uid, sirali), t('HizliTus.Kaydedildi'))
  }
  const tusSil = () => {
    if (seciliTus) void yaz(() => hizliTusSil(seciliTus.uid), t('Ayar.Kaydedildi'))
  }

  const hata = [paletler.error, varsayilan.error, kategoriler.error, tuslar.error].find((e) => e != null)
  const bant = p.bant ?? (hata ? hataBandi(hata) : null)
  const yukleniyor = paletler.isPending || kategoriler.isPending || tuslar.isPending
  const mesgul = p.mesgul || yukleniyor
  const tusFiyati = (x: HizliTusOzeti) => (x.fiyat ? paraBicimle(x.fiyat) : '')
  const tusAdi = (x: HizliTusOzeti) => (x.ad.length > 0 ? x.ad : x.urunAdi)

  return (
    <>
      <AyarCercevesi baslik={t('HizliTus.Baslik')} genislik={1040} yukseklik={680} bant={bant} bantKapat={p.bantKapat} mesgul={mesgul} vazgec={kapat} dugmeler={{ iptal: true }} iptalMetni={t('tb.Common.Close')} kaydir={false}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, marginBottom: 8, flex: 'none' }}>
          <div style={{ minWidth: 200 }}>
            <div style={{ fontSize: 12, color: 'var(--tb-text-secondary)', marginBottom: 2 }}>{t('HizliTus.Palet')}</div>
            <TbSecim deger={seciliPalet} degisti={(u) => { setPaletUid(u); setKategoriUid(null); setTusUid(null) }} secenekler={[{ deger: '', etiket: t('HizliTus.Genel') }, ...paletListesi.map((x) => ({ deger: x.uid, etiket: x.ad }))]} />
          </div>
          <KucukEylem metin={t('HizliTus.PaletEkle')} onClick={() => setAlt({ tur: 'palet', palet: null })} />
          <KucukEylem metin={t('HizliTus.PaletAdlandir')} disabled={!paletVar} onClick={() => paletVar && setAlt({ tur: 'palet', palet: paletVar })} />
          <KucukEylem metin={t('HizliTus.PaletSil')} tur="silme" disabled={!paletVar || p.mesgul} onClick={() => void paletSil()} />
          <KucukEylem metin={t('HizliTus.VarsayilanYap')} disabled={p.mesgul} onClick={varsayilanYap} />
          <Soluk style={{ alignSelf: 'center' }}>{t('HizliTus.VarsayilanPalet', varsayilanAd)}</Soluk>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', columnGap: 8, flex: 1, minHeight: 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0 }}>
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
              <Izgara
                veri={kategoriListesi}
                satirKimligi={(k) => k.uid}
                secili={kategoriUid}
                seciliDegisti={(uid) => { setKategoriUid(uid); setTusUid(null) }}
                etkinlestir={(k) => setAlt({ tur: 'kategori', kategori: k })}
                sutunlar={[
                  { kimlik: 'ad', baslik: t('HizliTus.Kategori'), deger: (k) => k.ad, genislik: 230 },
                  { kimlik: 'adet', baslik: t('HizliTus.TusAdedi'), deger: (k) => String(tusAdedi(k.uid)), genislik: 60, para: true },
                ]}
                aria-label={t('HizliTus.Kategori')}
              />
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              <KucukEylem metin={t('HizliTus.KategoriEkle')} tur="onay" onClick={() => setAlt({ tur: 'kategori', kategori: null })} />
              <KucukEylem metin={t('Urunler.Duzenle')} disabled={!seciliKategori} onClick={() => seciliKategori && setAlt({ tur: 'kategori', kategori: seciliKategori })} />
              <KucukEylem metin={t('HizliTus.TusDuzeni')} disabled={!seciliKategori} onClick={() => seciliKategori && setAlt({ tur: 'duzen', kategori: seciliKategori })} />
              <KucukEylem metin={t('Terazi.Sil')} tur="silme" disabled={!seciliKategori || p.mesgul} onClick={() => void kategoriSil()} />
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0 }}>
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
              <Izgara
                veri={tusListesi}
                satirKimligi={(x) => x.uid}
                secili={tusUid}
                seciliDegisti={setTusUid}
                etkinlestir={(x) => setAlt({ tur: 'tus', tus: x })}
                sutunlar={[
                  { kimlik: 'sira', baslik: '#', deger: (x) => String(x.sira + 1), genislik: 44, para: true },
                  { kimlik: 'ad', baslik: t('HizliTus.Ad'), deger: (x) => x.ad, genislik: 200 },
                  { kimlik: 'urun', baslik: t('Satis.Sutun.Urun'), deger: (x) => x.urunAdi, genislik: 220 },
                  { kimlik: 'fiyat', baslik: t('Urun.SatisFiyati'), deger: tusFiyati, genislik: 90, para: true },
                  { kimlik: 'zemin', baslik: t('HizliTus.ZeminRengi'), deger: (x) => x.zeminRengi, genislik: 90 },
                ]}
                aria-label={t('HizliTus.Baslik')}
              />
            </div>
            <div
              data-onizleme="tuslar"
              style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gridTemplateRows: 'repeat(5, 1fr)', gap: 6, height: 260, padding: 6, margin: '8px 0', flex: 'none', overflow: 'hidden', background: 'var(--tb-surface-sunken)', boxSizing: 'border-box' }}
            >
              {Array.from({ length: 30 }, (_, i) => tusListesi[i]).map((x, i) =>
                x ? (
                  <div
                    key={x.uid}
                    title={tusAdi(x)}
                    style={{ borderRadius: 6, padding: 4, background: x.zeminRengi || '#3B82F6', overflow: 'hidden', minHeight: 0, minWidth: 0, height: '100%', boxSizing: 'border-box' }}
                  >
                    <TusYuzu
                      girdi={{ etiket: tusAdi(x), detay: x.detayMetin, fiyat: tusFiyati(x), yaziRengi: x.yaziRengi, detayRengi: x.detayRengi, yaziBoyu: x.yaziBoyu, detayBoyu: x.detayBoyu, kalin: x.kalin, detayKalin: x.detayKalin }}
                      yerlesim={yerlesim}
                    />
                  </div>
                ) : (
                  <div key={`bos-${i}`} style={{ border: '1px dashed var(--tb-border)', borderRadius: 6, display: 'grid', placeItems: 'center', fontSize: 11, color: 'var(--tb-text-secondary)', background: 'var(--tb-surface)' }}>
                    {t('tb.QuickKey.Empty')}
                  </div>
                ),
              )}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, flex: 'none' }}>
              <KucukEylem metin={t('HizliTus.TusEkle')} tur="onay" disabled={!seciliKategori} onClick={() => setAlt({ tur: 'urun-sec' })} />
              <KucukEylem metin={t('Urunler.Duzenle')} disabled={!seciliTus} onClick={() => seciliTus && setAlt({ tur: 'tus', tus: seciliTus })} />
              <KucukEylem metin={t('HizliTus.Yukari')} disabled={!seciliTus || p.mesgul} onClick={() => void tusTasi(-1)} />
              <KucukEylem metin={t('HizliTus.Asagi')} disabled={!seciliTus || p.mesgul} onClick={() => void tusTasi(1)} />
              <KucukEylem metin={t('Terazi.Sil')} tur="silme" disabled={!seciliTus || p.mesgul} onClick={tusSil} />
            </div>
          </div>
        </div>
      </AyarCercevesi>

      {alt?.tur === 'palet' && (
        <HizliTusMetinPenceresi baslik={t(alt.palet ? 'HizliTus.PaletAdlandir' : 'HizliTus.PaletEkle')} etiket={t('HizliTus.PaletAdi')} ilk={alt.palet?.ad ?? ''} kapat={(ad) => void paletAdSonucu(alt.palet, ad)} />
      )}
      {alt?.tur === 'kategori' && (
        <HizliTusStilPenceresi
          baslik={t(alt.kategori ? 'HizliTus.KategoriDuzenle' : 'HizliTus.KategoriEkle')}
          kategori
          ilk={{ stil: alt.kategori ? kategoriStili(alt.kategori) : bosTusStili(), paletUid: alt.kategori?.paletUid ?? seciliPalet }}
          paletler={paletListesi}
          kapat={(s) => void kategoriSonucu(alt.kategori, s)}
        />
      )}
      {alt?.tur === 'tus' && <HizliTusStilPenceresi baslik={t('HizliTus.TusDuzenle')} kategori={false} ilk={{ stil: tusStili(alt.tus), paletUid: '' }} paletler={paletListesi} kapat={(s) => void tusSonucu(alt.tus, s)} />}
      {alt?.tur === 'urun-sec' && <HizliTusUrunSecPenceresi kapat={(u) => void urunSecildi(u)} />}
      {alt?.tur === 'duzen' && <TusDuzeniPenceresi kategoriAdi={alt.kategori.ad} yerlesim={tusYerlesimiCoz(alt.kategori.layoutJson)} kapat={(y) => void duzenSonucu(alt.kategori, y)} />}
    </>
  )
}
