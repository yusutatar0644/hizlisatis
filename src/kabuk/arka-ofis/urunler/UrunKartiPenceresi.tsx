// ÜRÜN KARTI (Hızlı Satış `UrunKartiDialog`'unun alanları; HizliPOS yerleşimi 1000×720, en az 760) — yeni
// ürün ya da düzeltme. İki sütunlu başlıklı bölümler, satır satır: Kimlik (kod/barkod/ad/kategori) ·
// Birim ve vergi (birim/KDV/döviz/KDV durumu), Fiyat ve stok (alış/satış/kâr, kritik seviye, mevcut) ·
// Marka ve üretim, altta iki sütuna yayılan Açıklama. Bütün kutular 40'lık ve bölüm genişliğini doldurur; yan düğmesi
// olmayan satır aynı boşluğu bırakır, kutuların sağ kenarı hizalıdır. Alt şeritte Aktif · Tartılı · Eksi stok.
//
// - FİYAT KAPISI (G59/5): yeni kartın ilk fiyatı her pakette buradan girilir; açılmış kartın fiyatı yalnız
//   hızlı satış paketinde yazılır. Formüllü fiyatın sayısını sunucu hesaplar (G16): kutu kapalıdır.
// - KDV DEPARTMANSIZ KART KAYDEDİLMEZ (firmada departman varsa): departmansız ürün yazarkasada satılamaz.
// - YENİ KARTTA barkodda Enter önce barkodun başka üründe olup olmadığını sunucuya sorar, sonra barkod
//   havuzundan adı, markayı, birimi ve (oran birebir tutarsa) departmanı doldurur.
// - Kayıt TAM ÜZERİNE YAZMADIR: tel katmanı ürünü kayıt anında taze okur, formda olmayan alanlar korunur.
// Klavye: Enter sonraki alan, Shift+Enter önceki; son alandan sonra Kaydet düğmesi; F2 kaydeder; Esc kapatır.
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Anahtar, KasaAlan, KasaSecim, Simge, TAMAM_IPTAL, type SecimSecenegi } from '@/bilesen'
import { t } from '@/metin'
import { FormAlani, useAdKutusu, useAlanGezintisi, useArkaOfisIsi } from '@/kabuk/arka-ofis/ortak'
import { useOturum } from '@/kabuk/oturum/baglam'
import type { AdBicimiKipi } from '@/govde/arka-ofis/ortak/ad-bicimi'
import { kategoriTamAd } from '@/govde/arka-ofis/kategoriler/kategori'
import { kdvEtiketi } from '@/govde/ayar/kdv-departmani'
import {
  birimSecenekleri,
  dovizGorunur,
  dovizSecenekleri,
  fiyatGirilir,
  fiyatHanesi,
  fiyatNotu,
  havuzDepartmani,
  kartDepartmani,
  karYuzdesi,
  mevcutTonu,
  tanimSecenekleri,
  tanimSecili,
  type KdvDepartmanOzeti,
  type UrunKartFormu,
  type UrunKarti,
} from '@/govde/arka-ofis/urunler/kart'
import { formVarsayilaniUygula, type IlkOdak, type UrunFormVarsayilani } from '@/govde/arka-ofis/urunler/form-varsayilani'
import { TANIM_ANAHTARI, type TanimAnahtari } from '@/govde/arka-ofis/urunler/liste'
import { miktarMetni } from '@/govde/arka-ofis/urunler/birim-kurallari'
import { kategoriler as kategorileriOku, qk as kategoriQk } from '@/tel/api/arka-ofis/kategoriler/kategori'
import { kdvListele, kdvQk } from '@/tel/api/ayar/kdv'
import { dovizBirimleriniOku, dovizQk } from '@/tel/api/ayar/doviz'
import { barkodlaBul, barkodUret, firmaBirimleri, havuzSorgula, kodUret, sayaclar, stokBakiyesi, tanimListesi, urunKaydet } from '@/tel/api/arka-ofis/urunler/api'
import { qk } from '@/tel/api/arka-ofis/urunler/qk'
import type { HavuzSonucu } from '@/tel/api/arka-ofis/urunler/modeller'
import KategorilerPenceresi from '@/kabuk/arka-ofis/kategoriler/KategorilerPenceresi'
import KdvDepartmanlariPenceresi from '@/kabuk/ayarlar/KdvDepartmanlariPenceresi'
import TanimListesiPenceresi, { type TanimListesiSonucu } from './TanimListesiPenceresi'
import UrunFormAyarlariPenceresi from './UrunFormAyarlariPenceresi'
import { MONO, Pencere } from './parcalar'

const ETIKET = 120

export interface UrunKartiSonucu {
  uid: string
  ad: string
}

export interface UrunKartiPenceresiOzellikleri {
  /** Açılan kart (yeni kartta form varsayılanları uygulanmış). */
  kart: UrunKarti
  /** Ürün adının yazım biçimi. */
  adYazimi: AdBicimiKipi
  /** Yeni kartta imlecin başladığı alan (ayar okunamadıysa kod). */
  ilkOdak: IlkOdak
  /** Açılışta bantta görünecek uyarı (form ayarı okunamadı). */
  acilisUyarisi?: string
  /** Başarıda kaydedilen ürün; vazgeçince null. */
  kapat: (sonuc: UrunKartiSonucu | null) => void
}

type TanimAlani = 'marka' | 'model' | 'uretimYeri'
const TANIMLAR: Record<TanimAlani, { anahtar: TanimAnahtari; baslik: 'TanimListesi.Marka' | 'TanimListesi.Model' | 'TanimListesi.UretimYeri'; ipucu: 'UrunKarti.MarkaSec' | 'UrunKarti.ModelSec' | 'UrunKarti.UretimYeriSec' }> = {
  marka: { anahtar: TANIM_ANAHTARI.marka, baslik: 'TanimListesi.Marka', ipucu: 'UrunKarti.MarkaSec' },
  model: { anahtar: TANIM_ANAHTARI.model, baslik: 'TanimListesi.Model', ipucu: 'UrunKarti.ModelSec' },
  uretimYeri: { anahtar: TANIM_ANAHTARI.uretimYeri, baslik: 'TanimListesi.UretimYeri', ipucu: 'UrunKarti.UretimYeriSec' },
}

/** Kutunun yanındaki 40×40 simge düğmesi; girdiyle aynı boyda (Tab sırasında değildir). */
function YanDugme({ simge, ipucu, tik, disabled }: { simge: string; ipucu: string; tik: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      className="tb-dugme"
      tabIndex={-1}
      title={ipucu}
      aria-label={ipucu}
      disabled={disabled}
      onClick={tik}
      style={{ width: 40, height: 40, minWidth: 0, padding: 0, borderRadius: 8, display: 'grid', placeItems: 'center', flex: 'none' }}
    >
      <Simge ad={simge} boyut={18} />
    </button>
  )
}

/** Formun bölümü: başlık şeridi (simge + ad) ve altında aynı aralıklı alanlar. */
function Bolum({ baslik, simge, alan, children }: { baslik: string; simge: string; alan: string; children: ReactNode }) {
  return (
    <section
      data-bolum={alan}
      style={{
        gridArea: alan,
        alignSelf: 'start',
        minWidth: 0,
        border: '1px solid var(--tb-border)',
        borderRadius: 10,
        background: 'var(--tb-surface-raised)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '7px 14px',
          borderBottom: '1px solid var(--tb-divider)',
          background: 'var(--tb-surface-sunken)',
          fontSize: 13,
          fontWeight: 600,
          color: 'var(--tb-text-secondary)',
        }}
      >
        <Simge ad={simge} boyut={16} style={{ color: 'var(--tb-accent)' }} />
        <span>{baslik}</span>
      </div>
      <div style={{ padding: '10px 14px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>{children}</div>
    </section>
  )
}

const yatay: CSSProperties = { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }
const doldur: CSSProperties = { flex: '1 1 auto', minWidth: 0 }
const METIN_ALANI: CSSProperties = { padding: '8px 12px', borderRadius: 8, fontSize: 15, resize: 'none', width: '100%', boxSizing: 'border-box', font: 'inherit', display: 'block' }

/** Yan düğmesi olmayan satırın boşluğu: kutuların sağ kenarı bölüm boyunca hizalı kalır. */
function BosYan() {
  return <span aria-hidden style={{ width: 40, flex: 'none' }} />
}


export default function UrunKartiPenceresi({ kart, adYazimi: ilkAdYazimi, ilkOdak: ilkOdak0, acilisUyarisi, kapat }: UrunKartiPenceresiOzellikleri) {
  const qc = useQueryClient()
  const oturum = useOturum()
  const is = useArkaOfisIsi()
  const yeni = kart.uid === ''
  const kap = useRef<HTMLDivElement>(null)

  // Form: durum + eşzamanlı ref (para kutuları blur'da yazar; kayıt aynı çizimde ref'i okur).
  const [form, setFormDurumu] = useState<UrunKartFormu>(kart.form)
  const formRef = useRef(form)
  const setForm = (degis: (f: UrunKartFormu) => UrunKartFormu) => {
    formRef.current = degis(formRef.current)
    setFormDurumu(formRef.current)
  }
  const yaz = <K extends keyof UrunKartFormu>(alan: K, deger: UrunKartFormu[K]) => {
    setForm(f => ({ ...f, [alan]: deger }))
    is.alanDegisti(alan)
  }

  const [adYazimi, setAdYazimi] = useState<AdBicimiKipi>(ilkAdYazimi)
  const [ilkOdak, setIlkOdak] = useState<IlkOdak>(ilkOdak0)
  const adKutusu = useAdKutusu(form.ad, v => yaz('ad', v), adYazimi)
  const [sayacUid, setSayacUid] = useState<string | null>(null)
  const [altPencere, setAltPencere] = useState<null | 'kategori' | 'kdv' | 'formAyari' | TanimAlani>(null)

  // ── Sunucu verisi ────────────────────────────────────────────────────
  const kategoriSorgusu = useQuery({ queryKey: kategoriQk.liste(), queryFn: kategorileriOku })
  const kdvSorgusu = useQuery({ queryKey: kdvQk.liste(), queryFn: kdvListele })
  const dovizSorgusu = useQuery({ queryKey: dovizQk.birimler(), queryFn: dovizBirimleriniOku })
  const birimSorgusu = useQuery({ queryKey: qk.firmaBirimleri(), queryFn: firmaBirimleri })
  const markaSorgusu = useQuery({ queryKey: qk.tanim(TANIM_ANAHTARI.marka), queryFn: () => tanimListesi(TANIM_ANAHTARI.marka) })
  const modelSorgusu = useQuery({ queryKey: qk.tanim(TANIM_ANAHTARI.model), queryFn: () => tanimListesi(TANIM_ANAHTARI.model) })
  const uySorgusu = useQuery({ queryKey: qk.tanim(TANIM_ANAHTARI.uretimYeri), queryFn: () => tanimListesi(TANIM_ANAHTARI.uretimYeri) })
  const sayacSorgusu = useQuery({ queryKey: qk.sayaclar(), queryFn: sayaclar, enabled: yeni })
  // Mevcut stok yalnız düzenlemede sorulur (yeni kartın stoğu yoktur).
  const stokSorgusu = useQuery({ queryKey: qk.stok(kart.uid), queryFn: () => stokBakiyesi(kart.uid), enabled: !yeni, staleTime: 0 })

  const kategoriListesi = kategoriSorgusu.data ?? []
  const deptler: KdvDepartmanOzeti[] = (kdvSorgusu.data ?? []).map(d => ({ uid: d.uid, oran: d.oran, etiket: kdvEtiketi(d) }))
  const dovizler = (dovizSorgusu.data ?? []).map(d => ({ kurKodu: d.kod, kod: d.kodAdi, ad: d.ad, secili: d.secili }))
  const tanimListeleri: Record<TanimAlani, string[]> = { marka: markaSorgusu.data ?? [], model: modelSorgusu.data ?? [], uretimYeri: uySorgusu.data ?? [] }
  const sayacListesi = sayacSorgusu.data ?? []

  // Açılış bandı.
  useEffect(() => {
    if (acilisUyarisi) is.bantGoster(acilisUyarisi, 'uyari')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Kategori listesi gelince: kayıtlı kategori yoksa ilk kategori (C# ile aynı).
  useEffect(() => {
    if (kategoriListesi.length === 0) return
    if (!kategoriListesi.some(k => k.uid === formRef.current.kategoriUid)) setForm(f => ({ ...f, kategoriUid: kategoriListesi[0]!.uid }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kategoriSorgusu.data])

  // Departmanlar gelince açılış seçimi: uid'den, yoksa oranı tutan ilk departman (yalnız bir kez).
  const deptKuruldu = useRef(false)
  useEffect(() => {
    if (deptKuruldu.current || !kdvSorgusu.data) return
    deptKuruldu.current = true
    const d = kartDepartmani(deptler, formRef.current.kdvDepartmani, formRef.current.kdvOrani)
    setForm(f => ({ ...f, kdvDepartmani: d?.uid ?? '', kdvOrani: d?.oran ?? f.kdvOrani }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kdvSorgusu.data])

  useEffect(() => {
    if (sayacUid === null && sayacListesi.length > 0) setSayacUid(sayacListesi[0]!.uid)
  }, [sayacListesi, sayacUid])

  // ── Odak ve gezinti ─────────────────────────────────────────────────
  const alanOgesi = (ad: string) => kap.current?.querySelector<HTMLElement>(`[data-gezinti="${ad}"]`) ?? null
  const odakla = (ad: string) => {
    const a = alanOgesi(ad)
    const h = a?.matches('input,textarea,button') ? a : a?.querySelector<HTMLElement>('input,textarea,button')
    h?.focus()
    return h ?? null
  }
  const kaydetDugmesi = () => kap.current?.closest('[role="dialog"]')?.querySelector<HTMLElement>('button[data-tur="vurgu"]') ?? null

  const gezinti = useAlanGezintisi(kap, {
    sonHedef: kaydetDugmesi,
    ozelEnter: alan => {
      if (alan.getAttribute('data-gezinti') !== 'barkod' || !yeni) return false
      void barkodEnter()
      return true
    },
  })

  useEffect(() => {
    // Açılışta: yeni kartta ayarın alanı, düzeltmede ad.
    const id = requestAnimationFrame(() => odakla(yeni ? ilkOdak : 'ad'))
    return () => cancelAnimationFrame(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Ad iki satırlıktır ama satır sonu girmez: Enter sonraki, Shift+Enter önceki alana geçer. */
  const adTusu = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.altKey || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    e.stopPropagation()
    const a = alanOgesi('ad')
    if (a) gezinti.ilerle(a, e.shiftKey ? -1 : 1)
  }

  // ── Eylemler ────────────────────────────────────────────────────────
  const kodUretTik = async () => {
    let kod = ''
    if (!(await is.calistir(async () => (kod = await kodUret(sayacUid ?? ''))))) return
    yaz('kod', kod)
    is.bantGoster(t('UrunKarti.KodUretildi', kod), 'basari')
  }

  const barkodUretTik = async () => {
    let b = ''
    if (!(await is.calistir(async () => (b = await barkodUret(formRef.current.tartili))))) return
    yaz('barkod', b)
    is.bantGoster(t('UrunKarti.BarkodUretildi', b), 'basari')
  }

  /** Yeni kartta barkod Enter'ı (C# `BarkodEnterAsync`). */
  const barkodEnter = async () => {
    const barkod = formRef.current.barkod.trim()
    const alan = alanOgesi('barkod')
    if (!barkod) {
      if (alan) gezinti.ilerle(alan, 1)
      return
    }
    let baska: { uid: string; ad: string } | null = null
    if (!(await is.calistir(async () => (baska = await barkodlaBul(barkod))))) return
    const b = baska as { uid: string; ad: string } | null
    if (b && b.uid !== kart.uid) {
      is.bantGoster(t('UrunKarti.BarkodBaskaUrunde', b.ad), 'uyari')
      const h = odakla('barkod')
      if (h instanceof HTMLInputElement) h.select()
      return
    }
    let havuz: HavuzSonucu | null = null
    const okundu = await is.calistir(async () => (havuz = await havuzSorgula(barkod)))
    const h = havuz as HavuzSonucu | null
    let hedef = 'ad'
    if (okundu && h) {
      if (!h.bulundu) {
        is.bantGoster(h.sorgulanamadi ? t('UrunKarti.HavuzSorgulanamadi') : t('UrunKarti.HavuzdaYok', barkod), 'uyari')
      } else {
        // Havuz adı yapıştırma sayılmaz: ad yazım biçimiyle yazılır.
        if (h.urunAdi) adKutusu.disaridanYaz(h.urunAdi)
        const dep = havuzDepartmani(deptler, h.kdvOrani)
        setForm(f => ({
          ...f,
          marka: h.marka || f.marka,
          birim: h.birim || f.birim,
          ...(dep ? { kdvDepartmani: dep.uid, kdvOrani: dep.oran } : {}),
        }))
        is.bantGoster(t('UrunKarti.HavuzdanDolduruldu'), 'basari')
        hedef = !dep && deptler.length > 0 ? 'kdv' : 'alis'
      }
    }
    // Hedef kapalıysa (fiyat kapısı) bir sonrakine geçilir.
    requestAnimationFrame(() => {
      const a = alanOgesi(hedef)
      const g = a?.querySelector<HTMLElement>('input,textarea,button')
      if (g && !(g as HTMLInputElement).disabled) g.focus()
      else if (a) gezinti.ilerle(a, 1)
    })
  }

  const kaydet = async () => {
    if (is.mesgul) return
    // Para kutuları ve ad kutusu odaktan çıkınca yazar.
    const aktif = document.activeElement
    if (aktif instanceof HTMLElement && kap.current?.contains(aktif)) aktif.blur()
    if (deptler.length > 0 && !formRef.current.kdvDepartmani) {
      is.alanUyarisi(t('UrunKarti.DepartmanSecin'), 'kdvDepartmani')
      odakla('kdv')
      return
    }
    const ad = adKutusu.bicimle()
    let sonuc: UrunKartiSonucu | null = null
    const tamam = await is.tekYazim(async () => {
      sonuc = await urunKaydet({ ...kart, form: { ...formRef.current, ad } })
    })
    if (tamam && sonuc) kapat(sonuc)
  }

  const f2 = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'F2' || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    e.stopPropagation()
    void kaydet()
  }

  // ── Alt pencere dönüşleri ────────────────────────────────────────────
  const tanimDondu = (alan: TanimAlani, s: TanimListesiSonucu) => {
    setAltPencere(null)
    if (!s.degisti) return
    qc.setQueryData(qk.tanim(TANIMLAR[alan].anahtar), s.liste)
    if (s.eklenen) yaz(alan, s.eklenen)
  }

  const formAyariDondu = (v: UrunFormVarsayilani | null) => {
    setAltPencere(null)
    if (!v || !yeni) return
    const k = formVarsayilaniUygula(v, { ...kart, form: formRef.current }, deptler, kategoriListesi.map(c => c.uid))
    setForm(() => k.form)
    setIlkOdak(v.odak)
    setAdYazimi(v.adYazimi)
    is.bantGoster(t('UrunFormAyari.Kaydedildi'), 'basari')
    requestAnimationFrame(() => odakla(v.odak))
  }

  // ── Seçenekler ───────────────────────────────────────────────────────
  const kategoriSecenekleri: SecimSecenegi<string>[] = kategoriListesi.map(k => ({ deger: k.uid, etiket: kategoriTamAd(k) }))
  const birimler = birimSecenekleri(birimSorgusu.data ?? [], kart.form.birim, form.birim)
  const kdvSecenekleri: SecimSecenegi<string>[] = deptler.map(d => ({ deger: d.uid, etiket: d.etiket }))
  const dovizGoster = dovizGorunur(oturum.modulAcik('foreign_currency'), kart.form.dovizKodu)
  const dovizSecenekleri_ = dovizSecenekleri(dovizler, kart.form.dovizKodu).map(d => ({ deger: d.kod, etiket: d.ad }))
  const kdvDurumuSecenekleri: SecimSecenegi<boolean>[] = [
    { deger: true, etiket: t('UrunKarti.KdvDahilSecenek') },
    { deger: false, etiket: t('UrunKarti.KdvHaricSecenek') },
  ]
  const sayacSecenekleri: SecimSecenegi<string>[] = sayacListesi.map(s => ({ deger: s.uid, etiket: s.onek || t('UrunKarti.Oneksiz') }))
  const fiyatAcik = fiyatGirilir(kart)

  const tanimKutusu = (alan: TanimAlani) => {
    const secenekler = tanimSecenekleri(tanimListeleri[alan], form[alan])
    const tanim = TANIMLAR[alan]
    return (
      <div style={yatay}>
        <div style={doldur} data-gezinti={alan}>
          <KasaSecim
            olcu="form"
            secenekler={secenekler.map(s => ({ deger: s.deger, etiket: s.ad }))}
            deger={tanimSecili(secenekler, form[alan])}
            degisti={d => yaz(alan, d)}
            ipucu={t(tanim.ipucu)}
            aria-label={t(tanim.baslik)}
          />
        </div>
        <YanDugme simge="PlaylistPlus" ipucu={t('TanimListesi.Ipucu', t(tanim.baslik))} tik={() => setAltPencere(alan)} />
      </div>
    )
  }

  const mevcut = () => {
    if (stokSorgusu.isError) return <span style={{ fontWeight: 600 }}>{t('UrunKarti.MevcutOkunamadi')}</span>
    if (!stokSorgusu.data) return <span style={{ fontWeight: 600 }}>{t('tb.Common.Loading')}</span>
    const ton = mevcutTonu(stokSorgusu.data, form.kritikSeviye)
    const renk = ton === 'tehlike' ? 'var(--tb-danger)' : ton === 'uyari' ? 'var(--tb-warning)' : 'var(--tb-text-primary)'
    return (
      <span data-mevcut="" style={{ fontWeight: 600, color: renk }}>
        {miktarMetni(stokSorgusu.data)} {form.birim}
      </span>
    )
  }

  const bilgi = yeni ? t('UrunKarti.YeniBilgi') : [kart.form.kod, kart.form.ad].filter(s => s.trim().length > 0).join(' · ')

  return (
    <>
      <Pencere
        baslik={t(yeni ? 'UrunKarti.Yeni' : 'UrunKarti.Duzenle')}
        kapat={() => kapat(null)}
        is={is}
        genislik={1000}
        yukseklik={720}
        enAzGenislik={760}
        dugmeler={TAMAM_IPTAL}
        tamamMetni={t('UrunKarti.KaydetF2')}
        kabul={() => void kaydet()}
        altIcerik={
          <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
            <Anahtar acik={form.aktif} degisti={v => yaz('aktif', v)} acikMetni={t('UrunKarti.DurumAktif')} kapaliMetni={t('UrunKarti.DurumPasif')} />
            <Anahtar acik={form.tartili} degisti={v => yaz('tartili', v)} acikMetni={t('UrunKarti.Tartili')} kapaliMetni={t('UrunKarti.Tartili')} />
            <Anahtar acik={form.eksiStokMuaf} degisti={v => yaz('eksiStokMuaf', v)} acikMetni={t('UrunKarti.EksiStokAcik')} kapaliMetni={t('UrunKarti.EksiStok')} />
          </div>
        }
      >
        <div ref={kap} onKeyDownCapture={gezinti.onKeyDownCapture} onKeyDown={f2} style={{ display: 'flex', flexDirection: 'column', gap: 12, marginRight: 4 }}>
          {/* Başlık şeridi */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: 9, background: 'var(--tb-accent-subtle)', display: 'grid', placeItems: 'center', flex: 'none' }}>
              <Simge ad="PackageVariantClosed" boyut={20} style={{ color: 'var(--tb-accent)' }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0, flex: '1 1 auto' }}>
              <span style={{ fontSize: 16, fontWeight: 600 }}>{t(yeni ? 'UrunKarti.YeniBaslik' : 'UrunKarti.Duzenle')}</span>
              <span data-kart-bilgi="" style={{ fontSize: 12, color: 'var(--tb-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {bilgi}
              </span>
            </div>
            {yeni && (
              <button
                type="button"
                className="tb-dugme"
                data-tur="sade"
                tabIndex={-1}
                title={t('UrunKarti.FormAyarlari')}
                aria-label={t('UrunKarti.FormAyarlari')}
                onClick={() => setAltPencere('formAyari')}
                style={{ padding: 6, minWidth: 0, display: 'grid', placeItems: 'center' }}
              >
                <Simge ad="Tune" boyut={18} />
              </button>
            )}
          </div>

          <div
            data-kart-govdesi=""
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
              gridTemplateAreas: "'kimlik vergi' 'fiyat marka' 'not not'",
              gap: 12,
              alignItems: 'start',
            }}
          >
            {/* Belge sırası Enter sırasıdır: kimlik → birim ve vergi → fiyat ve stok → marka → not. */}
            <Bolum alan="kimlik" simge="Barcode" baslik={t('UrunKarti.Bolum.Kimlik')}>
              <FormAlani etiket={t('Urun.Kod')} zorunlu etiketGenisligi={ETIKET} alan="kod">
                <div style={yatay}>
                  <div style={{ width: 112, flex: 'none' }} data-gezinti="kodOneki">
                    <KasaSecim olcu="form" secenekler={sayacSecenekleri} deger={sayacUid} degisti={setSayacUid} ipucu={t('UrunKarti.OnekYok')} aria-label={t('UrunKarti.OnekIpucu')} />
                  </div>
                  <div style={doldur} data-gezinti="kod">
                    <KasaAlan olcu="form" value={form.kod} onChange={e => yaz('kod', e.target.value)} aria-label={t('Urun.Kod')} />
                  </div>
                  <YanDugme simge="AutoFix" ipucu={t('UrunKarti.KodUret')} tik={() => void kodUretTik()} />
                </div>
              </FormAlani>
              <FormAlani etiket={t('Urun.Barkod')} etiketGenisligi={ETIKET} alan="barkod">
                <div style={yatay}>
                  <div style={doldur} data-gezinti="barkod">
                    <KasaAlan
                      olcu="form"
                      value={form.barkod}
                      ipucu={yeni ? t('UrunKarti.BarkodIpucu') : undefined}
                      title={yeni ? t('UrunKarti.HavuzIpucu') : undefined}
                      onChange={e => yaz('barkod', e.target.value)}
                      // Eş aralıklı yazı yalnız barkodun kendisinde; ipucu formun yazısıyla görünür.
                      style={form.barkod ? { fontFamily: MONO } : undefined}
                      aria-label={t('Urun.Barkod')}
                    />
                  </div>
                  <YanDugme simge="AutoFix" ipucu={`${t('UrunKarti.BarkodUret')} — ${t('UrunKarti.BarkodUret.Ipucu')}`} tik={() => void barkodUretTik()} />
                </div>
              </FormAlani>
              <FormAlani etiket={t('Urun.Ad')} zorunlu etiketGenisligi={ETIKET} alan="ad">
                <div data-gezinti="ad">
                  <textarea
                    className="kasa-kutu"
                    rows={2}
                    value={form.ad}
                    placeholder={t('UrunKarti.AdIpucu')}
                    onChange={e => adKutusu.girdi.onChange(e as unknown as Parameters<typeof adKutusu.girdi.onChange>[0])}
                    onPaste={e => adKutusu.girdi.onPaste(e as unknown as Parameters<typeof adKutusu.girdi.onPaste>[0])}
                    onBlur={adKutusu.girdi.onBlur}
                    onKeyDown={adTusu}
                    aria-label={t('Urun.Ad')}
                    style={{ ...METIN_ALANI, height: 58 }}
                  />
                </div>
              </FormAlani>
              <FormAlani etiket={t('UrunKarti.Kategori')} zorunlu etiketGenisligi={ETIKET} alan="kategoriUid">
                <div style={yatay}>
                  <div style={doldur} data-gezinti="kategori">
                    <KasaSecim olcu="form" secenekler={kategoriSecenekleri} deger={form.kategoriUid || null} degisti={d => yaz('kategoriUid', d)} aria-label={t('UrunKarti.Kategori')} />
                  </div>
                  <YanDugme simge="PlaylistPlus" ipucu={t('UrunKarti.KategoriListesi')} tik={() => setAltPencere('kategori')} />
                </div>
              </FormAlani>
            </Bolum>

            <Bolum alan="vergi" simge="Percent" baslik={t('UrunKarti.Bolum.Vergi')}>
              <FormAlani etiket={t('Urun.Birim')} etiketGenisligi={ETIKET} alan="birim">
                <div style={yatay}>
                  <div style={doldur} data-gezinti="birim">
                    <KasaSecim olcu="form" secenekler={birimler.map(b => ({ deger: b, etiket: b }))} deger={birimler.find(b => b.toLocaleLowerCase('tr-TR') === form.birim.toLocaleLowerCase('tr-TR')) ?? null} degisti={d => yaz('birim', d)} aria-label={t('Urun.Birim')} />
                  </div>
                  <BosYan />
                </div>
              </FormAlani>
              <FormAlani etiket={t('UrunKarti.KdvDepartmani')} zorunlu etiketGenisligi={ETIKET} alan="kdvDepartmani">
                <div style={yatay}>
                  <div style={doldur} data-gezinti="kdv">
                    <KasaSecim
                      olcu="form"
                      secenekler={kdvSecenekleri}
                      deger={form.kdvDepartmani || null}
                      degisti={uid => {
                        const d = deptler.find(x => x.uid === uid)
                        setForm(f => ({ ...f, kdvDepartmani: uid, kdvOrani: d?.oran ?? f.kdvOrani }))
                        is.alanDegisti('kdvDepartmani')
                      }}
                      ipucu={t('UrunKarti.DepartmanSec')}
                      aria-label={t('UrunKarti.KdvDepartmani')}
                    />
                  </div>
                  <YanDugme simge="PlaylistPlus" ipucu={t('UrunKarti.KdvListesi')} tik={() => setAltPencere('kdv')} />
                </div>
              </FormAlani>
              {dovizGoster && (
                <FormAlani etiket={t('UrunKarti.Doviz')} etiketGenisligi={ETIKET}>
                  <div style={yatay}>
                    <div style={doldur} data-gezinti="doviz">
                      <KasaSecim olcu="form" secenekler={dovizSecenekleri_} deger={form.dovizKodu} degisti={d => yaz('dovizKodu', d)} aria-label={t('UrunKarti.Doviz')} />
                    </div>
                    <BosYan />
                  </div>
                </FormAlani>
              )}
              <FormAlani etiket={t('UrunKarti.KdvDurumu')} etiketGenisligi={ETIKET}>
                <div style={yatay}>
                  <div style={doldur} data-gezinti="kdvDurumu">
                    <KasaSecim olcu="form" secenekler={kdvDurumuSecenekleri} deger={form.fiyatKdvDahil} degisti={d => yaz('fiyatKdvDahil', d)} aria-label={t('UrunKarti.KdvDurumu')} />
                  </div>
                  <BosYan />
                </div>
              </FormAlani>
            </Bolum>

            <Bolum alan="fiyat" simge="CashMultiple" baslik={t('UrunKarti.Bolum.Fiyat')}>
              <FormAlani etiket={t('UrunKarti.AlisFiyati')} etiketGenisligi={ETIKET}>
                <div style={yatay}>
                  <div style={doldur} data-gezinti="alis">
                    <KasaAlan
                      olcu="form"
                      disabled={!fiyatAcik || kart.alisFormulu.length > 0}
                      para={{ deger: form.alis, degerDegisti: d => yaz('alis', d), hane: 4 }}
                      aria-label={t('UrunKarti.AlisFiyati')}
                    />
                  </div>
                  <div style={{ width: 92, flex: 'none' }} />
                </div>
              </FormAlani>
              <FormAlani etiket={t('Urun.SatisFiyati')} zorunlu etiketGenisligi={ETIKET}>
                <div style={yatay}>
                  <div style={doldur} data-gezinti="satis">
                    <KasaAlan
                      olcu="form"
                      disabled={!fiyatAcik || kart.satisFormulu.length > 0}
                      para={{ deger: form.satis, degerDegisti: d => yaz('satis', d), hane: fiyatHanesi(kart.form.satis) }}
                      aria-label={t('Urun.SatisFiyati')}
                    />
                  </div>
                  <div style={{ width: 92, flex: 'none' }}>
                    <KasaAlan
                      olcu="form"
                      readOnly
                      tabIndex={-1}
                      value={karYuzdesi(form.alis, form.satis)}
                      ipucu={t('UrunKarti.KarYuzde')}
                      title={t('UrunKarti.KarYuzde')}
                      style={{ textAlign: 'right' }}
                      kutuStili={{ background: 'var(--tb-surface-sunken)' }}
                      aria-label={t('UrunKarti.KarYuzde')}
                    />
                  </div>
                </div>
              </FormAlani>
              <FormAlani etiket={t('UrunKarti.KritikSeviye')} etiketGenisligi={ETIKET}>
                <div style={yatay}>
                  <div style={doldur} data-gezinti="kritikSeviye">
                    <KasaAlan olcu="form" para={{ deger: form.kritikSeviye, degerDegisti: d => yaz('kritikSeviye', d) }} aria-label={t('UrunKarti.KritikSeviye')} />
                  </div>
                  <span style={{ width: 92, flex: 'none', color: 'var(--tb-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{form.birim}</span>
                </div>
              </FormAlani>
              {!yeni && (
                <FormAlani etiket={t('UrunKarti.MevcutStok')} etiketGenisligi={ETIKET}>
                  <div style={{ minHeight: 24, display: 'flex', alignItems: 'center' }}>{mevcut()}</div>
                </FormAlani>
              )}
              <div data-fiyat-notu="" style={{ fontSize: 12, color: 'var(--tb-text-secondary)', paddingLeft: ETIKET + 12 }}>
                {fiyatNotu(kart)}
              </div>
            </Bolum>

            <Bolum alan="marka" simge="Factory" baslik={t('UrunKarti.Bolum.Siniflandirma')}>
              <FormAlani etiket={t('UrunKarti.Marka')} etiketGenisligi={ETIKET}>
                {tanimKutusu('marka')}
              </FormAlani>
              <FormAlani etiket={t('UrunKarti.Model')} etiketGenisligi={ETIKET}>
                {tanimKutusu('model')}
              </FormAlani>
              <FormAlani etiket={t('UrunKarti.UreticiKodu')} etiketGenisligi={ETIKET}>
                <div style={yatay}>
                  <div style={doldur} data-gezinti="ureticiKodu">
                    <KasaAlan olcu="form" value={form.ureticiKodu} onChange={e => yaz('ureticiKodu', e.target.value)} aria-label={t('UrunKarti.UreticiKodu')} />
                  </div>
                  <BosYan />
                </div>
              </FormAlani>
              <FormAlani etiket={t('UrunKarti.UretimYeri')} etiketGenisligi={ETIKET}>
                {tanimKutusu('uretimYeri')}
              </FormAlani>
            </Bolum>

            <Bolum alan="not" simge="TextBoxOutline" baslik={t('UrunKarti.Aciklama')}>
              <div data-gezinti="aciklama">
                <textarea
                  className="kasa-kutu"
                  value={form.aciklama}
                  placeholder={t('UrunKarti.AciklamaIpucu')}
                  onChange={e => yaz('aciklama', e.target.value)}
                  aria-label={t('UrunKarti.Aciklama')}
                  style={{ ...METIN_ALANI, height: 48 }}
                />
              </div>
            </Bolum>
          </div>
        </div>
      </Pencere>

      {altPencere === 'kategori' && (
        <KategorilerPenceresi
          kapat={() => setAltPencere(null)}
          sonuc={s => {
            if (!s.degisti) return
            const hedef = s.eklenen?.uid ?? formRef.current.kategoriUid
            if (s.kategoriler.some(k => k.uid === hedef)) yaz('kategoriUid', hedef)
          }}
        />
      )}
      {altPencere === 'kdv' && (
        <KdvDepartmanlariPenceresi
          secenek={undefined}
          kapat={() => {
            setAltPencere(null)
            void qc.invalidateQueries({ queryKey: kdvQk.kok })
          }}
        />
      )}
      {altPencere === 'formAyari' && (
        <UrunFormAyarlariPenceresi
          departmanlar={deptler}
          kategoriler={kategoriListesi.map(k => ({ uid: k.uid, ad: kategoriTamAd(k) }))}
          birimler={birimSecenekleri(birimSorgusu.data ?? [], form.birim)}
          uretimYerleri={tanimListeleri.uretimYeri}
          markalar={tanimListeleri.marka}
          modeller={tanimListeleri.model}
          kapat={formAyariDondu}
        />
      )}
      {(altPencere === 'marka' || altPencere === 'model' || altPencere === 'uretimYeri') && (
        <TanimListesiPenceresi
          anahtar={TANIMLAR[altPencere].anahtar}
          baslik={TANIMLAR[altPencere].baslik}
          liste={tanimListeleri[altPencere]}
          adYazimi={adYazimi}
          kapat={s => tanimDondu(altPencere, s)}
        />
      )}
    </>
  )
}
