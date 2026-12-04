// ÜRÜNLER (Hızlı Satış `UrunlerDialog`) — ana pencereyi kaplayan ürün listesi.
//
// - Kabuk `ListePenceresi`: rozet + "Ürünler" + "Ürün kartları · N kayıt", sağ üstte "Yeni Ürün" ve ×;
//   araç çubuğunda arama, Tümü/Aktif/Pasif, Filtre (aşağı açılan alan süzgeçleri — `UrunFiltrePaneli`),
//   kategori süzgeci, Listele.
// - Izgara `WebIzgara`: onay kutulu seçim; seçim varken "Sil (N)" ve tekte "Düzelt" (seçimde varyant
//   varsa ikisi de çıkmaz); sağda Dışa Aktar, sütun seçici; altta sayfa okları (sunucu sayfası 100).
// - SATIRA TIKLAMAK DETAYI AÇAR — pencere değil, listenin içinde (`UrunDetayPaneli`): araç çubuğu ve
//   "Yeni Ürün" gizlenir, başlık şeridine ürün adı ile Düzenle · Listeye Dön gelir; Esc listeye döner.
//
// Liste sunucudan gelir (Y1; pasif kartlar ve sayfanın stoğu dahil). Kategori, KDV departmanı ve döviz
// adları kendi sorgularının sözlüğüyle giydirilir: o tanımlar değişince liste yeniden okunmadan doğru adı
// gösterir. Düzenleme kartı sunucudan okur; güncelleme tam üzerine yazmadır (tel katmanı kayıtta taze okur).
// Arama 300 ms bekleyip arar, Enter beklemez; seçim kutuları anında arar. Kapalı firma modülünün sütunu
// ve süzgeci çizilmez (G69).
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { EylemDugmesi, HapSecici, KasaSecim, KasaSimgeleri, Simge, sor, type SecimSecenegi } from '@/bilesen'
import { t } from '@/metin'
import type { PencereOzellikleri } from '@/kabuk/diyalog-tipi'
import { ListePenceresi, SimgeliDugme, WebIzgara, hataBandi, useArkaOfisIsi, type WebIzgaraSutunu } from '@/kabuk/arka-ofis/ortak'
import { useOturum } from '@/kabuk/oturum/baglam'
import * as bicim from '@/govde/ortak/bicim'
import { posYalniz } from '@/govde/yetki/mod'
import { adBicimiKipi, type AdBicimiKipi } from '@/govde/arka-ofis/ortak/ad-bicimi'
import { kategoriTamAd, type KategoriOgesi } from '@/govde/arka-ofis/kategoriler/kategori'
import { kdvEtiketi } from '@/govde/ayar/kdv-departmani'
import { BOS_SUZGEC, SAYFA_BOYU, doluSayisi, duzenlenir, kartTipiAdi, kritikMiktar, type UrunDurumSuzgeci, type UrunListeSuzgeci } from '@/govde/arka-ofis/urunler/liste'
import { yeniKart, type KdvDepartmanOzeti, type UrunKarti } from '@/govde/arka-ofis/urunler/kart'
import { formVarsayilaniUygula, type IlkOdak } from '@/govde/arka-ofis/urunler/form-varsayilani'
import { kategoriler as kategorileriOku, qk as kategoriQk } from '@/tel/api/arka-ofis/kategoriler/kategori'
import { kdvListele, kdvQk } from '@/tel/api/ayar/kdv'
import { dovizBirimleriniOku, dovizQk } from '@/tel/api/ayar/doviz'
import { formVarsayilaniGetir, urunAra, urunGetir, urunSil } from '@/tel/api/arka-ofis/urunler/api'
import { sozlukUygula, type UrunListesiSozlugu } from '@/tel/api/arka-ofis/urunler/esleyici'
import { qk } from '@/tel/api/arka-ofis/urunler/qk'
import type { UrunListeSatiri } from '@/tel/api/arka-ofis/urunler/modeller'
import { UrunDetayBasligi, UrunDetayPaneli } from './UrunDetayPaneli'
import { UrunFiltrePaneli } from './UrunFiltrePaneli'
import UrunKartiPenceresi, { type UrunKartiSonucu } from './UrunKartiPenceresi'
import { AramaKutusu, Ton } from './parcalar'

const ARAMA_GECIKMESI = 300

interface Girdi {
  arama: string
  suzgec: UrunListeSuzgeci
}

interface AcikKart {
  kart: UrunKarti
  adYazimi: AdBicimiKipi
  ilkOdak: IlkOdak
  uyari?: string
  /** Düzenlenen satır (yeni kartta null). */
  satir: UrunListeSatiri | null
}

const sayi3 = (p: Parameters<typeof bicim.sayi>[0] | null) => (p == null ? '' : bicim.sayi(p, 3))

function sutunlar(dovizAcik: boolean): WebIzgaraSutunu<UrunListeSatiri>[] {
  const k: WebIzgaraSutunu<UrunListeSatiri>[] = [
    { kimlik: 'kod', baslik: t('UrunListe.Kodu'), genislik: 88, deger: u => u.kod, metin: u => u.kod },
    { kimlik: 'kategori', baslik: t('UrunListe.Kategori'), genislik: 112, deger: u => u.kategori, metin: u => u.kategori },
    { kimlik: 'barkod', baslik: t('UrunListe.Barkod'), genislik: 124, deger: u => <Ton mono>{u.barkod}</Ton>, metin: u => u.barkod },
    { kimlik: 'ad', baslik: t('UrunListe.UrunAdi'), genislik: 168, deger: u => <Ton ton="birincil">{u.ad}</Ton>, metin: u => u.ad },
    { kimlik: 'marka', baslik: t('UrunListe.Marka'), genislik: 100, deger: u => u.marka, metin: u => u.marka },
    {
      kimlik: 'mevcut',
      baslik: t('UrunListe.Mevcut'),
      genislik: 102,
      para: true,
      deger: u =>
        u.mevcut?.negatifMi() ? (
          <Ton ton="tehlike" dolgu>
            {sayi3(u.mevcut)}
          </Ton>
        ) : (
          sayi3(u.mevcut)
        ),
      metin: u => sayi3(u.mevcut),
    },
    { kimlik: 'birim', baslik: t('UrunListe.Birim'), genislik: 90, deger: u => u.birim, metin: u => u.birim },
    {
      kimlik: 'kdvDep',
      baslik: t('UrunListe.KdvDep'),
      genislik: 116,
      deger: u => (u.kdvDepartmani ? u.kdvDepartmanAdi : <Ton ton="uyari">{u.kdvDepartmanAdi}</Ton>),
      metin: u => u.kdvDepartmanAdi,
    },
    { kimlik: 'satisFiyati', baslik: t('UrunListe.SatisFiyati'), genislik: 124, para: true, deger: u => bicim.sayi(u.satisFiyati, 2), metin: u => bicim.sayi(u.satisFiyati, 2) },
    { kimlik: 'doviz', baslik: t('UrunListe.Doviz'), genislik: 92, deger: u => u.doviz, metin: u => u.doviz },
    // Başlangıçta gizli (sütun seçiciden açılır).
    { kimlik: 'ureticiKodu', baslik: t('UrunListe.UreticiKodu'), genislik: 130, gizli: true, deger: u => u.ureticiKodu, metin: u => u.ureticiKodu },
    { kimlik: 'model', baslik: t('UrunListe.Model'), genislik: 120, gizli: true, deger: u => u.model, metin: u => u.model },
    {
      kimlik: 'durum',
      baslik: t('UrunListe.Durumu'),
      genislik: 86,
      gizli: true,
      deger: u => (u.aktif ? <Ton ton="birincil">{t('UrunListe.Aktif')}</Ton> : t('UrunListe.Pasif')),
      metin: u => t(u.aktif ? 'UrunListe.Aktif' : 'UrunListe.Pasif'),
    },
    {
      kimlik: 'kdvDurumu',
      baslik: t('UrunListe.KdvDurumu'),
      genislik: 96,
      gizli: true,
      deger: u => t(u.kdvDahil ? 'UrunDetay.KdvDahil' : 'UrunDetay.KdvHaric'),
      metin: u => t(u.kdvDahil ? 'UrunDetay.KdvDahil' : 'UrunDetay.KdvHaric'),
    },
    { kimlik: 'kartTipi', baslik: t('UrunListe.KartTipi'), genislik: 110, gizli: true, deger: u => kartTipiAdi(u.kartTipi), metin: u => kartTipiAdi(u.kartTipi) },
    {
      kimlik: 'kritikMiktar',
      baslik: t('UrunListe.KritikMiktar'),
      genislik: 100,
      gizli: true,
      para: true,
      deger: u => {
        const k = kritikMiktar(u.kritikSeviye, u.mevcut)
        return k ? (
          <Ton ton="tehlike" dolgu>
            {sayi3(k)}
          </Ton>
        ) : (
          ''
        )
      },
      metin: u => sayi3(kritikMiktar(u.kritikSeviye, u.mevcut)),
    },
    {
      kimlik: 'kritikSeviye',
      baslik: t('UrunListe.KritikSeviye'),
      genislik: 100,
      gizli: true,
      para: true,
      deger: u => (u.kritikSeviye.pozitifMi() ? sayi3(u.kritikSeviye) : ''),
      metin: u => (u.kritikSeviye.pozitifMi() ? sayi3(u.kritikSeviye) : ''),
    },
    { kimlik: 'alisFiyati', baslik: t('UrunListe.AlisFiyati'), genislik: 110, gizli: true, para: true, deger: u => bicim.sayi(u.alisFiyati, 2), metin: u => bicim.sayi(u.alisFiyati, 2) },
    // Stok TUTARI burada çarpılmaz (G41): değerin tek tanımı Stok Değerleme raporudur.
    { kimlik: 'olusturma', baslik: t('UrunListe.AcilisTarihi'), genislik: 130, gizli: true, deger: u => bicim.tarihSaat(u.olusturma), metin: u => bicim.tarihSaat(u.olusturma) },
    { kimlik: 'duzeltme', baslik: t('UrunListe.DuzeltmeTarihi'), genislik: 130, gizli: true, deger: u => bicim.tarihSaat(u.duzeltme), metin: u => bicim.tarihSaat(u.duzeltme) },
    { kimlik: 'uretimYeri', baslik: t('UrunListe.UretimYeri'), genislik: 130, gizli: true, deger: u => u.uretimYeri, metin: u => u.uretimYeri },
  ]
  return dovizAcik ? k : k.filter(s => s.kimlik !== 'doviz')
}


/** Araç çubuğu ve başlık düğmelerinin boyu: arka ofis formlarının 40'lık kutusu (kasaFormAlan). */
const KUTU = 40

export default function UrunlerPenceresi({ kapat }: PencereOzellikleri) {
  const qc = useQueryClient()
  const oturum = useOturum()
  const is = useArkaOfisIsi()
  const fiyatYazilir = posYalniz(oturum.hak.programlar)
  const dovizAcik = oturum.modulAcik('foreign_currency')

  // Girdi (kutularda yazılan) ve etkin (sorguya giden) süzgeç ayrıdır: yazarken 300 ms beklenir.
  const [girdi, setGirdi] = useState<Girdi>({ arama: '', suzgec: BOS_SUZGEC })
  const [etkin, setEtkin] = useState<Girdi>(girdi)
  const [durum, setDurum] = useState<UrunDurumSuzgeci>(0)
  const [kategoriUid, setKategoriUid] = useState('')
  const [sayfa, setSayfa] = useState(1)
  const [filtreAcik, setFiltreAcik] = useState(false)
  const [seciliUid, setSeciliUid] = useState<string | null>(null)
  const [coklu, setCoklu] = useState<Set<string>>(new Set())
  const [detay, setDetay] = useState<UrunListeSatiri | null>(null)
  const [kart, setKart] = useState<AcikKart | null>(null)
  const zamanlayici = useRef<ReturnType<typeof setTimeout> | null>(null)
  const sonSecilen = useRef<UrunListeSatiri | null>(null)
  const aramaRef = useRef<HTMLInputElement>(null)
  const kodRef = useRef<HTMLInputElement>(null)
  const detayRef = useRef<HTMLDivElement>(null)
  const ilkAcilis = useRef(true)

  const kategoriSorgusu = useQuery({ queryKey: kategoriQk.liste(), queryFn: kategorileriOku })
  const kdvSorgusu = useQuery({ queryKey: kdvQk.liste(), queryFn: kdvListele })
  const dovizSorgusu = useQuery({ queryKey: dovizQk.birimler(), queryFn: dovizBirimleriniOku })
  const parametre = { arama: etkin.arama, durum, kategoriUid, sayfa, suzgec: etkin.suzgec }
  const sorgu = useQuery({ queryKey: qk.liste(parametre), queryFn: () => urunAra(parametre), placeholderData: keepPreviousData })

  // Sorgu hatası banda; ilk yüklemede ve sayfa değişiminde meşgul örtüsü.
  useEffect(() => {
    if (!sorgu.error) return
    const h = hataBandi(sorgu.error)
    is.bantGoster(h.mesaj, h.onem)
  }, [sorgu.error, is.bantGoster])
  const gorunenIs = useMemo(() => (sorgu.isFetching && !is.mesgul ? { ...is, mesgul: true } : is), [is, sorgu.isFetching])

  const sozluk: UrunListesiSozlugu = useMemo(
    () => ({
      kategoriler: new Map((kategoriSorgusu.data ?? []).map(k => [k.uid, kategoriTamAd(k)])),
      departmanlar: new Map((kdvSorgusu.data ?? []).map(d => [d.uid, kdvEtiketi(d)])),
      dovizler: (dovizSorgusu.data ?? []).map(d => ({ kurKodu: d.kod, kod: d.kodAdi })),
    }),
    [kategoriSorgusu.data, kdvSorgusu.data, dovizSorgusu.data],
  )
  const satirlar = useMemo(() => sozlukUygula(sorgu.data?.satirlar ?? [], sozluk), [sorgu.data, sozluk])
  const toplam = sorgu.data?.toplam ?? null
  const sutunListesi = useMemo(() => sutunlar(dovizAcik), [dovizAcik])

  // Süzgeç daraldı ve sayfa boşaldıysa başa dön: kullanıcı 7. sayfada boş ızgara görmesin.
  useEffect(() => {
    if (sorgu.data && !sorgu.isPlaceholderData && sorgu.data.satirlar.length === 0 && sorgu.data.toplam > 0 && sayfa > 1) setSayfa(1)
  }, [sorgu.data, sorgu.isPlaceholderData, sayfa])

  useEffect(
    () => () => {
      if (zamanlayici.current) clearTimeout(zamanlayici.current)
    },
    [],
  )

  // Açılışta imleç aramada; filtre paneli açılınca Ürün Kodu'nda, kapanınca yine aramada.
  useEffect(() => {
    if (ilkAcilis.current) {
      ilkAcilis.current = false
      aramaRef.current?.focus()
      return
    }
    if (filtreAcik) kodRef.current?.focus()
    else aramaRef.current?.focus()
  }, [filtreAcik])

  // Detay açılınca odak detayda (Esc listeye dönebilsin).
  const detayUid = detay?.uid ?? null
  useEffect(() => {
    if (detayUid) detayRef.current?.focus()
  }, [detayUid])

  const bastanUygula = (g: Girdi) => {
    setEtkin(g)
    setSayfa(1)
  }
  const girdiDegisti = (g: Girdi, hemen: boolean) => {
    setGirdi(g)
    if (zamanlayici.current) clearTimeout(zamanlayici.current)
    zamanlayici.current = null
    if (hemen) bastanUygula(g)
    else zamanlayici.current = setTimeout(() => bastanUygula(g), ARAMA_GECIKMESI)
  }
  const listele = () => {
    if (zamanlayici.current) clearTimeout(zamanlayici.current)
    zamanlayici.current = null
    setEtkin(girdi)
    void qc.invalidateQueries({ queryKey: [...qk.kok, 'liste'] })
  }

  const kategoriSecenekleri: SecimSecenegi<string>[] = [
    { deger: '', etiket: t('UrunListe.TumKategoriler') },
    ...(kategoriSorgusu.data ?? []).map((k: KategoriOgesi) => ({ deger: k.uid, etiket: kategoriTamAd(k) })),
  ]

  // Seçili satırlar: kutular, kutu yoksa tıklanan satır (WebIzgara sayımıyla aynı).
  const secililer = coklu.size > 0 ? satirlar.filter(s => coklu.has(s.uid)) : satirlar.filter(s => s.uid === seciliUid)
  const secimDuzenlenir = secililer.length > 0 && secililer.every(s => duzenlenir(s.kartTipi))

  // ── Detay (liste içinde) ────────────────────────────────────────────

  const detayAc = (s: UrunListeSatiri | null) => {
    if (!s) return
    if (!duzenlenir(s.kartTipi)) {
      // Varyant burada açılmaz: detay ve kart sunucunun ürün yolundan okunur, o yol varyantı tanımaz.
      is.bantGoster(t('UrunListe.VaryantTicaride'), 'bilgi')
      return
    }
    setDetay(s)
  }
  const listeyeDon = () => {
    setDetay(null)
    is.bantKapat()
    setTimeout(() => aramaRef.current?.focus(), 0)
  }
  // Kayıttan sonra yeniden okunan liste detayın başlığını da tazeler.
  const acikDetay = detay ? (satirlar.find(s => s.uid === detay.uid) ?? detay) : null

  /** Satıra tıklamak detayı açar (onay kutusuna ve başlığa tıklamak açmaz). */
  const izgaraTiklandi = (e: MouseEvent<HTMLDivElement>) => {
    const hedef = e.target as HTMLElement
    if (hedef.closest('input, button, [role="columnheader"]')) return
    const satir = hedef.closest('[role="row"]')
    if (!satir || !satir.hasAttribute('aria-selected')) return
    detayAc(sonSecilen.current)
  }

  /** Esc: detay açıkken listeye döner; liste açıkken pencereyi kapatır (Diyalog). */
  const detayTusu = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !detay || gorunenIs.mesgul) return
    e.preventDefault()
    listeyeDon()
  }

  // ── Silme ve kart ───────────────────────────────────────────────────

  /** Seçili kartları SIRAYLA siler; hareketi olan kart reddedilir, kalanlar sürer, son neden bantta. */
  const sil = async () => {
    const secili = secililer
    if (secili.length === 0 || !secili.every(s => duzenlenir(s.kartTipi))) return
    const soru = secili.length === 1 ? t('UrunListe.SilSoruTekil', secili[0]!.ad) : t('UrunListe.SilSoruCoklu', secili.length)
    if (!(await sor(t('UrunListe.SilBaslik'), soru, 'uyari'))) return
    let hata: string | null = null
    await is.tekYazim(async () => {
      for (const s of secili) {
        try {
          await urunSil(s.uid)
        } catch (e) {
          hata = hataBandi(e).mesaj
        }
      }
    })
    if (hata !== null) is.bantGoster(t('UrunListe.SilinemediBazi', hata), 'hata')
    else is.bantGoster(t('UrunListe.Silindi', secili.length), 'basari')
    setCoklu(new Set())
    setSeciliUid(null)
    await qc.invalidateQueries({ queryKey: qk.kok })
  }

  const kartAc = async (satir: UrunListeSatiri | null) => {
    if (satir && !duzenlenir(satir.kartTipi)) return
    if (is.mesgul) return
    if (satir === null) {
      // Yeni kartın ilk fiyatı her pakette buradan girilir (G59/5). Form ayarı okunamazsa kart boş açılır
      // ve bantta söylenir — ayar arızası ürün eklemeyi durdurmaz.
      const katListesi = await qc.ensureQueryData({ queryKey: kategoriQk.liste(), queryFn: kategorileriOku }).catch(() => [] as KategoriOgesi[])
      let k = yeniKart(katListesi[0]?.uid ?? '', fiyatYazilir)
      try {
        const v = await formVarsayilaniGetir()
        const kdv = await qc.ensureQueryData({ queryKey: kdvQk.liste(), queryFn: kdvListele }).catch(() => [])
        const deptler: KdvDepartmanOzeti[] = kdv.map(d => ({ uid: d.uid, oran: d.oran, etiket: kdvEtiketi(d) }))
        k = formVarsayilaniUygula(v, k, deptler, katListesi.map(x => x.uid))
        setKart({ kart: k, adYazimi: adBicimiKipi(v.adYazimi), ilkOdak: v.odak, satir: null })
      } catch {
        setKart({ kart: k, adYazimi: adBicimiKipi(null), ilkOdak: 'kod', uyari: t('UrunFormAyari.Okunamadi'), satir: null })
      }
      return
    }
    let okunan: UrunKarti | null = null
    if (!(await is.calistir(async () => void (okunan = await urunGetir(satir.uid, fiyatYazilir))))) return
    if (!okunan) {
      is.bantGoster(t('Urunler.Bulunamadi'), 'hata')
      return
    }
    // Ad yazım biçimi düzenlenen kartta da geçerlidir; okunamazsa varsayılanla açılır.
    let adYazimi = adBicimiKipi(null)
    try {
      adYazimi = adBicimiKipi((await formVarsayilaniGetir()).adYazimi)
    } catch {
      // ayar arızası kartı düzenlemeyi durdurmaz
    }
    setKart({ kart: okunan, adYazimi, ilkOdak: 'ad', satir })
  }

  const kartKapandi = async (sonuc: UrunKartiSonucu | null) => {
    setKart(null)
    if (!sonuc) return
    is.bantGoster(t('Urunler.Kaydedildi', sonuc.ad), 'basari')
    // Açık detay bayat kalmasın: liste ve detay sorguları yeniden okunur.
    await qc.invalidateQueries({ queryKey: qk.kok })
  }

  // ── Çizim ───────────────────────────────────────────────────────────

  const n = doluSayisi(girdi.suzgec)
  const filtreDugmesi = (
    <EylemDugmesi
      simge="FilterVariant"
      aria-label={t('UrunListe.Filtre')}
      aria-expanded={filtreAcik}
      onClick={() => setFiltreAcik(a => !a)}
      style={{ minWidth: 0, height: KUTU }}
      metin={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          {t('UrunListe.Filtre')}
          {n > 0 && (
            <span
              data-filtre-rozeti=""
              style={{
                minWidth: 22,
                height: 22,
                borderRadius: 11,
                padding: '0 6px',
                boxSizing: 'border-box',
                display: 'inline-grid',
                placeItems: 'center',
                fontSize: 12,
                fontWeight: 700,
                background: 'var(--color-kasa-mavi)',
                color: 'var(--color-kasa-beyaz)',
              }}
            >
              {n}
            </span>
          )}
          <Simge ad={filtreAcik ? 'ChevronUp' : 'ChevronDown'} boyut={16} style={{ opacity: 0.7 }} />
        </span>
      }
    />
  )

  const aracCubugu = (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto auto auto', columnGap: 8, alignItems: 'center' }}>
        <AramaKutusu
          ref={aramaRef}
          olcu="form"
          value={girdi.arama}
          ipucu={t('UrunListe.Ara')}
          aria-label={t('UrunListe.Ara')}
          onChange={e => girdiDegisti({ ...girdi, arama: e.target.value }, false)}
          onKeyDown={e => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            e.stopPropagation()
            girdiDegisti(girdi, true)
          }}
        />
        <HapSecici
          buyuk
          style={{ height: KUTU }}
          secenekler={[t('UrunListe.Tumu'), t('UrunListe.Aktif'), t('UrunListe.Pasif')]}
          secili={durum}
          degisti={i => {
            setDurum(i as UrunDurumSuzgeci)
            setSayfa(1)
          }}
        />
        {filtreDugmesi}
        <KasaSecim<string>
          secenekler={kategoriSecenekleri}
          deger={kategoriUid}
          degisti={d => {
            setKategoriUid(d)
            setSayfa(1)
          }}
          aria-label={t('UrunListe.Kategori')}
          olcu="form"
          style={{ width: 240 }}
        />
        <EylemDugmesi tur="secili" simge={KasaSimgeleri.Ara} metin={t('UrunListe.Listele')} onClick={listele} style={{ height: KUTU, minWidth: 120 }} />
      </div>
      {filtreAcik && (
        <UrunFiltrePaneli
          suzgec={girdi.suzgec}
          kodRef={kodRef}
          degisti={(s, hemen) => girdiDegisti({ ...girdi, suzgec: s }, hemen)}
          temizle={() => girdiDegisti({ ...girdi, suzgec: BOS_SUZGEC }, true)}
        />
      )}
    </div>
  )

  const secimEylemleri =
    secililer.length === 0 ? null : (
      <>
        {secimDuzenlenir && <SimgeliDugme simge={KasaSimgeleri.Cop} metin={t('UrunListe.SilSayili', secililer.length)} tur="tehlike" tik={() => void sil()} />}
        {secililer.length === 1 && secimDuzenlenir && <SimgeliDugme simge="PencilOutline" metin={t('UrunListe.Duzelt')} tik={() => void kartAc(secililer[0]!)} />}
      </>
    )

  const eylemler = acikDetay ? (
    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }} onKeyDown={detayTusu}>
      <EylemDugmesi tur="onay" simge="PencilOutline" metin={t('UrunDetayPaneli.Duzenle')} title={t('UrunDetayPaneli.DuzenleIpucu')} onClick={() => void kartAc(acikDetay)} style={{ height: KUTU, minWidth: 120 }} />
      <EylemDugmesi simge={KasaSimgeleri.SolOk} metin={t('UrunDetayPaneli.ListeyeDon')} title={t('UrunDetayPaneli.ListeyeDonIpucu')} onClick={listeyeDon} style={{ height: KUTU, minWidth: 120 }} />
    </span>
  ) : (
    <EylemDugmesi tur="onay" simge={KasaSimgeleri.Arti} metin={t('UrunListe.Yeni')} onClick={() => void kartAc(null)} style={{ height: KUTU, minWidth: 130 }} />
  )

  return (
    <>
      <ListePenceresi
        baslik={t('Urunler.Baslik')}
        simge={KasaSimgeleri.Urunler}
        altBaslik={t('UrunListe.AltBaslikMetni')}
        kayitSayisi={toplam}
        ozelBaslik={acikDetay ? <UrunDetayBasligi urun={acikDetay} /> : undefined}
        eylemler={eylemler}
        aracCubugu={acikDetay ? undefined : aracCubugu}
        kapat={kapat}
        is={gorunenIs}
      >
        {acikDetay ? (
          <div ref={detayRef} data-urun-detayi="" tabIndex={-1} onKeyDown={detayTusu} style={{ flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column', outline: 'none' }}>
            <UrunDetayPaneli
              urun={acikDetay}
              kategoriAdi={acikDetay.kategori}
              dovizler={sozluk.dovizler}
              is={is}
              degisti={() => void qc.invalidateQueries({ queryKey: [...qk.kok, 'liste'] })}
            />
          </div>
        ) : (
          <div data-urun-izgarasi="" onClick={izgaraTiklandi} style={{ flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <WebIzgara
              veri={satirlar}
              sutunlar={sutunListesi}
              satirKimligi={s => s.uid}
              secili={seciliUid}
              seciliDegisti={(uid, s) => {
                setSeciliUid(uid)
                sonSecilen.current = s
              }}
              etkinlestir={detayAc}
              coklu={coklu}
              cokluDegisti={setCoklu}
              secimEylemleri={secimEylemleri}
              dosyaAdi="urunler"
              sayfalama={{ sayfa, toplam: toplam ?? 0, sayfaBoyu: SAYFA_BOYU, sayfaIstendi: setSayfa }}
              aria-label={t('Urunler.Baslik')}
            />
          </div>
        )}
      </ListePenceresi>
      {kart && (
        <UrunKartiPenceresi
          kart={kart.kart}
          adYazimi={kart.adYazimi}
          ilkOdak={kart.ilkOdak}
          acilisUyarisi={kart.uyari}
          kapat={s => void kartKapandi(s)}
        />
      )}
    </>
  )
}

