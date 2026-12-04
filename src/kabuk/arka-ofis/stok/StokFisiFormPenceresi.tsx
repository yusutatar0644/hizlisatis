// STOK FİŞİ FORMU — yeni ya da düzeltilen giriş/çıkış fişi (Hızlı Satış `StokFisiFormDialog`, kasa-belge-formu
// düzeni). İki kart: "Fiş Bilgileri" (tür, tarih, stok yeri, not; düzeltmede tür kilitli) ve "Hareket" (alan
// seçimli okutma kutusu, Ürün Ara, Satırı kaldır, Seri No; satır ızgarası — miktar, fiyat ve satır notu hücrede
// düzenlenir). Altta kalem, toplam miktar, büyük genel toplam, Vazgeç ve Kaydet. Kutular 40, düğmeler 44.
// Stok yerleri ve katalog TanStack Query ile iner (G33); form yalnız düzenleme tamponudur. Kayıt tek yazımdır;
// seri takipli satırın eksik serisi kayıttan önce Cihaz Seri No formuyla sorulur.
import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { AlanSecimliKutu, EylemDugmesi, Izgara, KasaAlan, KasaSecim, KasaSimgeleri, TarihKutusu, type IzgaraSutunu } from '@/bilesen'
import { seriDurumSorgusu, SERI_SORGU_YETKISI, seriYontemiMi } from '@/govde/arka-ofis/stok/cihaz-seri-no'
import {
  barkodAdaylari,
  genelToplam,
  hucreSayisi,
  satirDegistir,
  satirKaldir,
  satirTutari,
  seriEksikMi,
  seriSayaciMetni,
  serisizSatirlar,
  StokFisAramaAlani,
  stokFisiDuzelt,
  stokFisiGirdisi,
  stokFisiKayitHatasi,
  stokYeriSecenekleri,
  stokYerleriSirala,
  toplamMiktar,
  urunBul,
  urunEkle,
  yeniStokFisi,
  type StokFisiFormu,
  type StokFisiSatiri,
  type StokFisiUrunu,
} from '@/govde/arka-ofis/stok/stok-fisi'
import { bugun, paraMetni, sayi } from '@/govde/ortak/bicim'
import { Para } from '@/govde/ortak/para'
import { ArkaOfisPenceresi, FormAlani, hataBandi, useArkaOfisIsi } from '@/kabuk/arka-ofis/ortak'
import { useOturum } from '@/kabuk/oturum/baglam'
import { t } from '@/metin'
import {
  qk,
  seriKaydiBul,
  stokFisiGetir,
  stokFisiGuncelle,
  stokFisiOlustur,
  stokFisiUrunleri,
  stokYerleri,
  urunBarkodlaBul,
  type StokFisiSonucu,
} from '@/tel/api/arka-ofis/stok/stok-fisi'
import { BolumKarti } from './BolumKarti'
import CihazSeriNoPenceresi, { type SeriDurumSorgusu } from './CihazSeriNoPenceresi'
import UrunAraPenceresi from './UrunAraPenceresi'

export interface StokFisiFormOzellikleri {
  /** Düzeltilen fiş; null = yeni fiş. */
  duzeltilecek: { uid: string; belgeNo: string } | null
  /** Kaydedilirse sunucunun sonucu, vazgeçilirse null. */
  kapat: (sonuc: StokFisiSonucu | null) => void
}

const DUGME = { height: 44, minWidth: 120 } as const

/** Hücrede sayı kutusu: Enter ya da odak çıkışı uygular; okunamayan metin eski değere döner. */
function SayiHucresi({ deger, hane, bosOlur, kaydet, etiket }: { deger: Para | null; hane: number; bosOlur: boolean; kaydet: (v: Para | null) => void; etiket: string }) {
  const goster = deger ? sayi(deger, hane) : ''
  const [metin, setMetin] = useState(goster)
  useEffect(() => setMetin(goster), [goster])
  const uygula = () => {
    const v = hucreSayisi(metin, bosOlur, hane)
    if (v === undefined) {
      setMetin(goster)
      return
    }
    if (v === null ? deger !== null : !deger || !v.esit(deger)) kaydet(v)
    else setMetin(goster)
  }
  return (
    <input
      aria-label={etiket}
      value={metin}
      inputMode="decimal"
      onChange={e => setMetin(e.target.value)}
      onBlur={uygula}
      onKeyDown={e => {
        e.stopPropagation()
        if (e.key === 'Enter') {
          e.preventDefault()
          uygula()
        } else if (e.key === 'Escape') setMetin(goster)
      }}
      style={{ width: '100%', textAlign: 'right', fontVariantNumeric: 'tabular-nums', background: 'transparent', border: 0, font: 'inherit', color: 'inherit' }}
    />
  )
}

const hucreTusu = (e: KeyboardEvent) => e.stopPropagation()

export default function StokFisiFormPenceresi({ duzeltilecek, kapat }: StokFisiFormOzellikleri) {
  const is = useArkaOfisIsi()
  const oturum = useOturum()
  const magazaUid = oturum.kullanici.magazaUid
  const duzeltme = duzeltilecek !== null
  const [form, setFormDurumu] = useState<StokFisiFormu>(() => yeniStokFisi(bugun()))
  const formRef = useRef(form)
  const setForm = (f: StokFisiFormu) => {
    formRef.current = f
    setFormDurumu(f)
  }
  const [yuklendi, setYuklendi] = useState(false)
  const doldu = useRef(false)
  const [secili, setSecili] = useState<string | null>(null)
  const [aramaAlani, setAramaAlani] = useState<number>(StokFisAramaAlani.Barkod)
  const [okutma, setOkutma] = useState('')
  const [urunAraAcik, setUrunAraAcik] = useState(false)
  const [seriIstegi, setSeriIstegi] = useState<{ satir: StokFisiSatiri; sorgu: SeriDurumSorgusu | null; coz: (s: string[] | null) => void } | null>(null)
  const kaydedildi = useRef(false)
  const kutu = useRef<HTMLInputElement>(null)

  const katalogSorgusu = useQuery({
    queryKey: qk.katalog(),
    retry: false,
    queryFn: async () => {
      try {
        const [yerler, urunler] = await Promise.all([stokYerleri(), stokFisiUrunleri()])
        return { yerler, urunler }
      } catch (e) {
        throw new Error(t('StokFis.KatalogYuklenemedi', hataBandi(e).mesaj))
      }
    },
  })
  const fisSorgusu = useQuery({
    queryKey: qk.form(duzeltilecek?.uid ?? ''),
    enabled: duzeltme,
    retry: false,
    queryFn: async () => {
      let tam
      try {
        tam = await stokFisiGetir(duzeltilecek!.uid)
      } catch (e) {
        throw new Error(t('StokFis.SatirlarYuklenemedi', hataBandi(e).mesaj))
      }
      if (!tam) throw new Error(t('StokFis.FisOkunamadi'))
      return tam
    },
  })

  const katalog = useMemo(() => katalogSorgusu.data?.urunler ?? [], [katalogSorgusu.data])
  const yerler = useMemo(() => stokYerleriSirala(katalogSorgusu.data?.yerler ?? [], magazaUid), [katalogSorgusu.data, magazaUid])
  const yerSecimi = stokYeriSecenekleri(yerler, form.stokYeriUid, t('StokFis.MagazaninKendisi'))

  // Form bir kez dolar: yeni fiş bugünle ve mağazanın kendisiyle, düzeltme okunan fişle (C# `YukleAsync`).
  useEffect(() => {
    if (doldu.current || !katalogSorgusu.data || (duzeltme && !fisSorgusu.data)) return
    doldu.current = true
    const urunler = katalogSorgusu.data.urunler
    const ilk = duzeltme && fisSorgusu.data ? stokFisiDuzelt(fisSorgusu.data, urunler, bugun()) : yeniStokFisi(bugun())
    const sirali = stokYerleriSirala(katalogSorgusu.data.yerler, magazaUid)
    const f = { ...ilk, stokYeriUid: stokYeriSecenekleri(sirali, ilk.stokYeriUid, '').stokYeriUid }
    formRef.current = f
    setFormDurumu(f)
    setYuklendi(true)
  }, [katalogSorgusu.data, fisSorgusu.data, duzeltme, magazaUid])

  const { bantGoster } = is
  const yuklemeHatasi = katalogSorgusu.error ?? fisSorgusu.error
  useEffect(() => {
    if (yuklemeHatasi) bantGoster(hataBandi(yuklemeHatasi).mesaj, 'hata')
  }, [yuklemeHatasi, bantGoster])

  useEffect(() => kutu.current?.focus(), [])

  const alanAdlari = [t('StokFis.Alan.Barkod'), t('StokFis.Alan.UrunKodu'), t('StokFis.Alan.UreticiKodu')]

  const ekle = (u: StokFisiUrunu, miktar?: Para) => {
    const { form: yeni, satir } = urunEkle(formRef.current, u, miktar)
    setForm(yeni)
    setSecili(satir.anahtar)
    is.bantKapat()
  }

  /** Okutma: barkod sunucunun BarkodlaBul ucuna (GS1 adaylarıyla), kod alanları kataloğa gider. */
  const okut = async (metin: string) => {
    const q = metin.trim()
    if (q.length === 0) return
    let u: StokFisiUrunu | null = null
    let carpan: Para | undefined
    if (aramaAlani === StokFisAramaAlani.Barkod) {
      let sonuc: Awaited<ReturnType<typeof urunBarkodlaBul>> = null
      try {
        for (const aday of barkodAdaylari(q)) {
          sonuc = await urunBarkodlaBul(aday)
          if (sonuc) break
        }
      } catch (e) {
        bantGoster(hataBandi(e).mesaj, 'hata')
        return
      }
      if (sonuc && !sonuc.urun.aktif) {
        bantGoster(t('UrunListe.Filtre.Pasif', sonuc.urun.ad), 'hata')
        return
      }
      if (sonuc) {
        u = katalog.find(k => k.uid === sonuc.urun.uid) ?? sonuc.urun
        carpan = sonuc.carpan
      }
    } else {
      u = urunBul(katalog, aramaAlani as StokFisAramaAlani, q)
    }
    if (!u) {
      bantGoster(t('StokFis.Eslesmedi', q, alanAdlari[aramaAlani] ?? ''), 'hata')
      return
    }
    ekle(u, carpan)
    setOkutma('')
    kutu.current?.focus()
  }

  const satirKaldirIslemi = () => {
    if (!is.secimVarMi(secili) || !secili) return
    setForm(satirKaldir(formRef.current, secili))
    setSecili(null)
  }

  /** Cihaz Seri No formu: onaylanırsa seriler satıra yazılır; vazgeçilirse false. */
  const seriFormu = (satir: StokFisiSatiri) =>
    new Promise<boolean>(coz => {
      const f = formRef.current
      const sorgu = seriDurumSorgusu(seriKaydiBul, oturum.yetkili(SERI_SORGU_YETKISI), satir.urunUid, f.giris, f.stokYeriUid, magazaUid)
      setSeriIstegi({
        satir,
        sorgu,
        coz: seriler => {
          setSeriIstegi(null)
          if (seriler) setForm(satirDegistir(formRef.current, satir.anahtar, { seriler }))
          coz(seriler !== null)
        },
      })
    })

  const seciliSatir = form.satirlar.find(s => s.anahtar === secili) ?? null

  const kaydet = async () => {
    if (kaydedildi.current || !yuklendi || is.yaziyor) return
    for (const s of serisizSatirlar(formRef.current)) {
      const guncel = formRef.current.satirlar.find(x => x.anahtar === s.anahtar)
      if (guncel && !(await seriFormu(guncel))) return
    }
    const f = formRef.current
    const hata = stokFisiKayitHatasi(f)
    if (hata) {
      bantGoster(hata, 'hata')
      return
    }
    const girdi = stokFisiGirdisi(f)
    let sonuc: StokFisiSonucu | null = null
    const ok = await is.tekYazim(async () => {
      sonuc = f.duzeltilenUid ? await stokFisiGuncelle(f.duzeltilenUid, girdi, f.giris) : await stokFisiOlustur(f.giris, girdi)
    })
    if (!ok || !sonuc) return
    kaydedildi.current = true
    kapat(sonuc)
  }

  const n = form.satirlar.length
  const kaydetEtkin = yuklendi && n > 0

  const sutunlar: IzgaraSutunu<StokFisiSatiri>[] = [
    { kimlik: 'barkod', baslik: t('StokFis.Sutun.Barkod'), deger: s => (s.barkod.length > 0 ? s.barkod : '—'), genislik: 150 },
    { kimlik: 'kod', baslik: t('StokFis.Sutun.UrunKodu'), deger: s => s.urunKod, genislik: 120 },
    { kimlik: 'ad', baslik: t('StokFis.Sutun.UrunAdi'), deger: s => s.urunAd, genislik: 260 },
    {
      kimlik: 'miktar',
      baslik: t('StokFis.Sutun.Miktar'),
      genislik: 100,
      hiza: 'sag',
      deger: s => (
        <SayiHucresi
          etiket={t('StokFis.Sutun.Miktar')}
          deger={s.miktar}
          hane={3}
          bosOlur={false}
          kaydet={v => v && setForm(satirDegistir(formRef.current, s.anahtar, { miktar: v }))}
        />
      ),
    },
    { kimlik: 'birim', baslik: t('StokFis.Sutun.Birim'), deger: s => (s.birim.length > 0 ? s.birim : '—'), genislik: 80 },
    {
      kimlik: 'seri',
      baslik: t('StokFis.Sutun.Seri'),
      genislik: 90,
      deger: s => {
        const m = seriSayaciMetni(s)
        return seriEksikMi(s) ? <span style={{ color: 'var(--tb-danger)', fontWeight: 700 }}>{m}</span> : m
      },
    },
    {
      kimlik: 'fiyat',
      baslik: t('StokFis.Sutun.Fiyat'),
      genislik: 110,
      hiza: 'sag',
      deger: s => (
        <SayiHucresi etiket={t('StokFis.Sutun.Fiyat')} deger={s.fiyat} hane={4} bosOlur kaydet={v => setForm(satirDegistir(formRef.current, s.anahtar, { fiyat: v }))} />
      ),
    },
    { kimlik: 'tutar', baslik: t('StokFis.Sutun.Tutar'), deger: s => <b>{paraMetni(satirTutari(s), 2)}</b>, genislik: 120, para: true },
    {
      kimlik: 'not',
      baslik: t('StokFis.Sutun.SatirNotu'),
      genislik: 180,
      deger: s => (
        <input
          aria-label={t('StokFis.Sutun.SatirNotu')}
          value={s.satirNotu}
          onChange={e => setForm(satirDegistir(formRef.current, s.anahtar, { satirNotu: e.target.value }))}
          onKeyDown={hucreTusu}
          style={{ width: '100%', background: 'transparent', border: 0, font: 'inherit', color: 'inherit' }}
        />
      ),
    },
  ]

  const baslik = duzeltme ? t('StokFis.Form.DuzeltBaslik', duzeltilecek.belgeNo) : t('StokFis.Form.Baslik')
  const ozetSayi = { fontSize: 15, fontWeight: 700, fontFamily: 'var(--font-mono)' } as const

  return (
    <ArkaOfisPenceresi
      baslik={baslik}
      kapat={() => kapat(null)}
      is={is}
      genislik={1200}
      yukseklik={720}
      enAzGenislik={960}
      enAzYukseklik={600}
      altSerit={false}
      kaydir={false}
    >
      <BolumKarti simge={KasaSimgeleri.StokGirisCikis} baslik={t('StokFis.FisBilgileri')} style={{ marginBottom: 16, flex: 'none' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', columnGap: 16 }}>
          <FormAlani etiket={t('StokFis.FisTuru')} zorunlu>
            <KasaSecim
              olcu="form"
              aria-label={t('StokFis.FisTuru')}
              disabled={duzeltme}
              secenekler={[
                { deger: true, etiket: t('StokFis.Tur.Giris'), metin: t('StokFis.Tur.Giris') },
                { deger: false, etiket: t('StokFis.Tur.Cikis'), metin: t('StokFis.Tur.Cikis') },
              ]}
              deger={form.giris}
              degisti={g => setForm({ ...formRef.current, giris: g })}
            />
          </FormAlani>
          <FormAlani etiket={t('StokFis.Tarih')}>
            <TarihKutusu aria-label={t('StokFis.Tarih')} deger={form.tarih} degisti={d => d && setForm({ ...formRef.current, tarih: d })} />
          </FormAlani>
          <FormAlani etiket={t('StokFis.StokYeri')}>
            <KasaSecim
              olcu="form"
              aria-label={t('StokFis.StokYeri')}
              secenekler={yerSecimi.secenekler.map(s => ({ deger: s.uid, etiket: s.etiket, metin: s.etiket }))}
              deger={yerSecimi.stokYeriUid}
              degisti={uid => setForm({ ...formRef.current, stokYeriUid: uid })}
            />
          </FormAlani>
          <FormAlani etiket={t('StokFis.FisNotu')}>
            <KasaAlan olcu="form" aria-label={t('StokFis.FisNotu')} value={form.not} onChange={e => setForm({ ...formRef.current, not: e.target.value })} />
          </FormAlani>
        </div>
      </BolumKarti>
      <BolumKarti
        simge="PackageVariantClosed"
        baslik={t('StokFis.Hareket')}
        altBaslik={t('StokFis.KalemSayisi', n)}
        dolgu="0"
        style={{ flex: '1 1 auto', overflow: 'hidden' }}
        araclar={
          <>
            <AlanSecimliKutu
              ref={kutu}
              aria-label={t('StokFis.OkutIpucu')}
              secenekler={alanAdlari}
              seciliSira={aramaAlani}
              seciliDegisti={setAramaAlani}
              ipucu={t('StokFis.OkutIpucu')}
              value={okutma}
              onChange={e => setOkutma(e.target.value)}
              okutuldu={m => void okut(m)}
              style={{ width: 380 }}
            />
            <EylemDugmesi simge={KasaSimgeleri.Ara} metin={t('StokFis.UrunAra')} style={DUGME} onClick={() => setUrunAraAcik(true)} />
            <EylemDugmesi simge={KasaSimgeleri.Kapat} metin={t('StokFis.SatiriKaldir')} style={DUGME} onClick={satirKaldirIslemi} />
            <EylemDugmesi
              simge={KasaSimgeleri.Barkod}
              metin={t('StokFis.SeriNo')}
              style={DUGME}
              disabled={!seciliSatir || !seriYontemiMi(seciliSatir.takipYontemi)}
              onClick={() => seciliSatir && void seriFormu(seciliSatir)}
            />
          </>
        }
      >
        {n === 0 ? (
          <div style={{ display: 'grid', placeItems: 'center', flex: '1 1 auto', padding: 24, textAlign: 'center', fontSize: 14, opacity: 0.7 }}>{t('StokFis.BosSatir')}</div>
        ) : (
          <Izgara
            veri={form.satirlar}
            sutunlar={sutunlar}
            satirKimligi={s => s.anahtar}
            secili={secili}
            seciliDegisti={k => setSecili(k)}
            yogunluk="normal"
            yaziBoyu={14}
            aria-label={t('StokFis.Hareket')}
            style={{ flex: '1 1 auto' }}
          />
        )}
      </BolumKarti>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto auto auto', columnGap: 12, alignItems: 'center', marginTop: 16, flex: 'none' }}>
        <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
          <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <span style={{ fontSize: 14, opacity: 0.7 }}>{t('StokFis.OzetKalem')}</span>
            <span data-ozet="kalem" style={ozetSayi}>
              {n}
            </span>
          </span>
          <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <span style={{ fontSize: 14, opacity: 0.7 }}>{t('StokFis.OzetToplamMiktar')}</span>
            <span data-ozet="miktar" style={ozetSayi}>
              {sayi(toplamMiktar(form), 3).replace(/,?0+$/, '')}
            </span>
          </span>
        </div>
        <span style={{ fontSize: 14, opacity: 0.7, marginRight: 4 }}>{t('StokFis.OzetGenelToplam')}</span>
        <span data-ozet="genel" style={{ fontSize: 26, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
          {paraMetni(genelToplam(form), 2)}
        </span>
        <EylemDugmesi simge={KasaSimgeleri.Kapat} metin={t('StokFis.Vazgec')} style={DUGME} onClick={() => !is.mesgul && kapat(null)} />
        <EylemDugmesi simge={KasaSimgeleri.Arti} metin={t(duzeltme ? 'StokFis.Guncelle' : 'StokFis.Kaydet')} tur="onay" style={DUGME} disabled={!kaydetEtkin} onClick={() => void kaydet()} />
      </div>
      {urunAraAcik && (
        <UrunAraPenceresi
          katalog={katalog}
          arama={okutma}
          kapat={u => {
            setUrunAraAcik(false)
            if (u) {
              const k = katalog.find(x => x.uid === u.uid)
              if (k) {
                ekle(k)
                setOkutma('')
              } else bantGoster(t('StokFis.KatalogdaYok'), 'hata')
            }
            kutu.current?.focus()
          }}
        />
      )}
      {seriIstegi && (
        <CihazSeriNoPenceresi
          urunAd={seriIstegi.satir.urunAd}
          miktar={seriIstegi.satir.miktar}
          seriler={seriIstegi.satir.seriler}
          durumSorgusu={seriIstegi.sorgu}
          kapat={seriIstegi.coz}
        />
      )}
    </ArkaOfisPenceresi>
  )
}
