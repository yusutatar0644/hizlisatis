// EVRAK TASARIMCISI (Hızlı Satış `EvrakTasarimcisiDialog`; makbuz tasarımcıları aynı pencerenin türe
// kilitli kopyasıdır) — bantlı A4/A5 evrak şablonu: üstte tür, şablon, ad, Kaydet / Varsayılan / Sil /
// Merkezden al, geri al/yinele ve yakınlık; solda araç kutusu, ortada bantlı kâğıt, sağda seçime uyan
// özellikler. Sayfa Boyutu Rulo 58/80 mm seçilince düzen DÖNÜŞTÜRÜLMEZ: onayla türün varsayılan rulo
// düzeniyle yeni şablon açılır ve pencere satır tabanlı rulo düzenleyicisine geçer (tersi de aynı).
// Ekstre kipinde tür Cari Ekstresi'ne kilitlidir; eski HTML ekstre şablonu salt okunur açılır ve
// önizlemesi eski şablonu örnek ekstreyle gösterir. Makbuz kiplerinde tür tahsilat/ödeme makbuzudur.
import { sor } from '@/bilesen'
import {
  EVRAK_ARACLARI,
  EvrakTasarimcisi as EvrakTasarimGovdesi,
  evrakKayitGirdisi,
  evrakOzeti,
  evrakSablonEtiketi,
  evrakTipAdi,
  evrakTuvalOrnegi,
  ruloKayitGirdisi,
  SablonAdiGerekliHatasi,
  type EvrakAraci,
  type EvrakTusu,
} from '@/govde/dizayn/evrak-tasarimcisi'
import { EVRAK_EN_YUKSEK, evrakMerkezOku } from '@/govde/dizayn/merkez-denetimi'
import { ruloOrnekVerisi } from '@/govde/dizayn/rulo-ornek'
import { SatirTasarimcisi } from '@/govde/dizayn/satir-tasarimcisi'
import { EVRAK_RULO_TURU, evrakSablonuRuloMu, ruloDestekleniyorMu } from '@/govde/evrak/rulo'
import { evrakSayfalariHtml } from '@/govde/evrak/render'
import { EVRAK_SAYFALARI, EVRAK_TIPLERI, evrakTasarimCoz, varsayilanEvrakTasarim, type EvrakTasarim, type EvrakTip } from '@/govde/evrak/tasarim'
import { fisSablonYaz } from '@/govde/fis/cizim/fis-sablon'
import { RuloBelgeHatasi, ruloBelgeCiz, ruloBelgeOku, ruloBelgeYaz, ruloOkumaGecerli, varsayilanRuloSablonu, type RuloBelgeSablonu } from '@/govde/fis/cizim/rulo-belge'
import { ResimHatasi } from '@/govde/ortak/sablon-resim'
import { SablonSurumHatasi, YENI_SURUM_MESAJI } from '@/govde/ortak/sablon-surumu'
import { ArkaOfisPenceresi, hataBandi, useArkaOfisIsi } from '@/kabuk/arka-ofis/ortak'
import { t } from '@/metin'
import {
  evrakSablonKaydet,
  evrakSablonlari,
  evrakSablonSil,
  evrakSablonVarsayilanYap,
  qk,
  sablonYeniSurumHatasiMi,
  type MerkezTasarimi,
  type TasarimKaydi,
} from '@/tel/api/dizayn/sablon'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useReducer, useRef, useState, type KeyboardEvent } from 'react'
import { kaydedilmemisIseSor, useKaydedilmemisSorusu } from '../ortak/kaydedilmemis'
import { AracDugmesi, Ayrac, BolumBasligi, Dugme, Kutu, Kutucuk, Secim, type Secenek } from '../ortak/kontroller'
import { MerkezdenAlPenceresi } from '../ortak/MerkezdenAlPenceresi'
import { buyuk, td } from '../ortak/metin'
import { dizaynPlatformunuKur } from '../ortak/platform'
import { resimDosyasiSec, resimKodla } from '../ortak/resim-dosyasi'
import { RuloOnizleme } from '../ortak/RuloOnizleme'
import { useTasarimci } from '../ortak/tasarimci-kancasi'
import { EskiEkstrePenceresi, EvrakOnizlemePenceresi } from './EvrakOnizleme'
import { EvrakOzellikPaneli, ruloSayfaMetni, type RuloSayfasi } from './EvrakOzellikPaneli'
import { EvrakTuvali, PX_MM } from './EvrakTuvali'
import { RuloBelgeKipi } from './RuloBelgeKipi'

/** Pencerenin kipi: genel evrak (tür seçilir), cari ekstresi ya da makbuz. */
export type EvrakTasarimKipi = 'evrak' | 'ekstre' | 'tahsilat' | 'odeme'

const YENI = '__yeni__'
const ORNEK_DPI = 203
const YAKINLIK_ILK = 1.2
const YAKINLIK_EN_AZ = 0.6
const YAKINLIK_EN_COK = 3
const YAKINLIK_ADIMI = 0.2
const MERKEZ_OLCEK = 0.5

const BASLANGIC_TIPI: Record<EvrakTasarimKipi, EvrakTip> = {
  evrak: 'invoice',
  ekstre: 'partner_statement',
  tahsilat: 'collection_receipt',
  odeme: 'payment_receipt',
}

const BASLIK: Record<EvrakTasarimKipi, string> = {
  evrak: 'EvrakTasarim.Baslik',
  ekstre: 'Cmd.Ayar.EkstreSablonlari',
  tahsilat: 'Cmd.Ayar.TahsilatMakbuzuTasarim',
  odeme: 'Cmd.Ayar.OdemeMakbuzuTasarim',
}

/** Genel evrak kipinin tür seçicisi: makbuzların ve ekstrenin kendi pencereleri vardır. */
const EVRAK_KIPI_TIPLERI: readonly Secenek<EvrakTip>[] = EVRAK_TIPLERI.filter((x) =>
  (['invoice', 'despatch', 'order', 'offer'] as EvrakTip[]).includes(x.tip),
).map((x) => ({ deger: x.tip, metin: x.ad }))

const ARAC_SIMGESI: Record<EvrakAraci, string> = { alan: 'FormatAlignLeft', metin: 'FormatText', kutu: 'SquareOutline', cizgi: 'Minus' }

/** Rulo kipinin durumu. */
interface RuloDurumu {
  m: SatirTasarimcisi
  saltOkunur: boolean
  gerekce: string | null
  sayfa: RuloSayfasi | null
}

interface Durum {
  sablonlar: TasarimKaydi[]
  uid: string | null
  ad: string
  saltOkunur: boolean
  eskiHtml: string | null
  merkezTaslagi: boolean
  taban: string
  rulo: RuloDurumu | null
}

function ruloSayfasiOku(json: string): RuloSayfasi | null {
  try {
    const s = (JSON.parse(json) as { sayfaTipi?: unknown }).sayfaTipi
    return s === 'rulo58' || s === 'rulo80' ? s : null
  } catch {
    return null
  }
}

function tusKarsiligi(e: KeyboardEvent): EvrakTusu | null {
  switch (e.key) {
    case 'z':
    case 'Z':
      return 'Z'
    case 'y':
    case 'Y':
      return 'Y'
    case 'd':
    case 'D':
      return 'D'
    case 'Delete':
    case 'Backspace':
      return 'Sil'
    case 'Escape':
      return 'Esc'
    case 'ArrowLeft':
      return 'Sol'
    case 'ArrowRight':
      return 'Sag'
    case 'ArrowUp':
      return 'Yukari'
    case 'ArrowDown':
      return 'Asagi'
    default:
      return null
  }
}

export interface EvrakTasarimcisiOzellikleri {
  kip: EvrakTasarimKipi
  kapat: () => void
  /** Resim dosyası kaynağı (test); verilmezse sistemin dosya seçicisi açılır. */
  resimDosyasi?: () => Promise<Blob | null>
}

export function EvrakTasarimcisi({ kip, kapat, resimDosyasi }: EvrakTasarimcisiOzellikleri) {
  const is = useArkaOfisIsi()
  const qc = useQueryClient()
  const ilkTip = BASLANGIC_TIPI[kip]
  const m = useMemo(() => new EvrakTasarimGovdesi(ilkTip, varsayilanEvrakTasarim(ilkTip)), [ilkTip])
  useTasarimci(m)
  const [, ciz] = useReducer((x: number) => x + 1, 0)
  const d = useRef<Durum>({ sablonlar: [], uid: null, ad: t('EvrakTasarim.YeniSablonAdi'), saltOkunur: false, eskiHtml: null, merkezTaslagi: false, taban: '', rulo: null }).current
  const [yakinlik, setYakinlik] = useState(YAKINLIK_ILK)
  const [onizleme, setOnizleme] = useState(false)
  const [merkezAcik, setMerkezAcik] = useState(false)
  const soru = useKaydedilmemisSorusu()
  const sarmal = useRef<HTMLDivElement>(null)
  const makbuz = kip === 'tahsilat' || kip === 'odeme'
  const tip = m.tip
  const ornek = useMemo(() => evrakTuvalOrnegi(tip), [tip])

  useEffect(() => {
    m.uyari = (mesaj) => is.bantGoster(mesaj, 'uyari')
    return () => {
      m.uyari = null
    }
  }, [m, is])

  // ── İmza ve taban ──
  const imza = (): string => {
    const r = d.rulo
    return d.ad.trim() + '\n' + (r ? 'rulo:' + (r.m.sablon ? fisSablonYaz(r.m.sablon) : '') : JSON.stringify(m.tasarim))
  }
  const tabanAl = () => {
    d.taban = imza()
    d.merkezTaslagi = false
  }
  const kaydedilmemis = (): boolean => d.merkezTaslagi || imza() !== d.taban
  const saltOkunurMesaji = (): string => (d.eskiHtml !== null ? t('EkstreTasarim.EskiSablonNotu') : YENI_SURUM_MESAJI)

  /** Sunucu işi: örtüyle; hata "… : {0}" önekiyle; Core'un "daha yeni sürüm" reddi pencereyi salt okunur yapar. */
  const sunucu = async <T,>(f: () => Promise<T>, hataAnahtari: string): Promise<{ tamam: true; deger: T } | { tamam: false }> => {
    let deger: T | undefined
    let yeniSurum = false
    const ok = await is.calistir(async () => {
      try {
        deger = await f()
      } catch (e) {
        if (sablonYeniSurumHatasiMi(e)) {
          yeniSurum = true
          throw new Error(YENI_SURUM_MESAJI)
        }
        throw new Error(td(hataAnahtari, hataBandi(e).mesaj))
      }
    })
    if (yeniSurum) {
      d.saltOkunur = true
      if (d.rulo) d.rulo.saltOkunur = true
      ciz()
      is.bantGoster(YENI_SURUM_MESAJI, 'uyari')
    }
    return ok ? { tamam: true, deger: deger as T } : { tamam: false }
  }

  const yazildi = () => qc.invalidateQueries({ queryKey: qk.kok })

  // ── Kip ──
  const ruloKur = (): SatirTasarimcisi => new SatirTasarimcisi({ rulo: EVRAK_RULO_TURU[tip as keyof typeof EVRAK_RULO_TURU] })

  const ruloAc = (json: string) => {
    const o = ruloBelgeOku(json)
    const rm = ruloKur()
    if (ruloOkumaGecerli(o)) {
      rm.ruloYukle(o.sablon)
      d.saltOkunur = false
      d.eskiHtml = null
      d.rulo = { m: rm, saltOkunur: false, gerekce: null, sayfa: o.sablon.sayfaTipi }
      return
    }
    const gerekce = o.yeniSurum ? YENI_SURUM_MESAJI : t('EvrakTasarim.RuloOkunamadi', o.hatalar.join(' '))
    rm.yukle(null)
    d.saltOkunur = true
    d.rulo = { m: rm, saltOkunur: true, gerekce, sayfa: ruloSayfasiOku(json) }
    is.bantGoster(gerekce, 'uyari')
  }

  // ── Şablonlar ──
  const yeniSablon = () => {
    d.uid = null
    d.saltOkunur = false
    d.eskiHtml = null
    d.rulo = null
    d.ad = t('EvrakTasarim.YeniSablonAdi')
    m.yukle(m.tip, varsayilanEvrakTasarim(m.tip))
    tabanAl()
    ciz()
  }

  const sablonSec = (uid: string) => {
    const s = d.sablonlar.find((x) => x.uid === uid)
    if (!s) return
    d.uid = s.uid
    d.ad = s.ad
    d.merkezTaslagi = false
    if (evrakSablonuRuloMu(s.tasarim) && ruloDestekleniyorMu(m.tip)) {
      ruloAc(s.tasarim)
      tabanAl()
      ciz()
      return
    }
    d.rulo = null
    if (s.eskiHtml) {
      // Eski HTML ekstre şablonu: tuvalde varsayılan ekstre tasarımı salt okunur durur; HTML basılmaz.
      d.eskiHtml = s.eskiHtml
      d.saltOkunur = true
      m.yukle(m.tip, varsayilanEvrakTasarim(m.tip))
      tabanAl()
      ciz()
      is.bantGoster(saltOkunurMesaji(), 'bilgi')
      return
    }
    d.eskiHtml = null
    let tasarim: EvrakTasarim
    let ret: string | null = null
    try {
      tasarim = evrakTasarimCoz(m.tip, s.tasarim)
    } catch (e) {
      // Daha yeni sürümün ya da okunamayan düzen: varsayılana indirgenip kaydedilmez, salt okunur durur.
      tasarim = varsayilanEvrakTasarim(m.tip)
      ret = e instanceof SablonSurumHatasi ? YENI_SURUM_MESAJI : hataBandi(e).mesaj
    }
    d.saltOkunur = ret !== null
    m.yukle(m.tip, tasarim)
    tabanAl()
    ciz()
    if (ret !== null) is.bantGoster(ret, 'uyari')
  }

  const listeOku = async (): Promise<boolean> => {
    const okunan = m.tip
    const r = await sunucu(() => qc.fetchQuery({ queryKey: qk.evrak(okunan), queryFn: () => evrakSablonlari(okunan), staleTime: 0 }), 'EvrakTasarim.Yuklenemedi')
    if (!r.tamam || okunan !== m.tip) {
      ciz()
      return false
    }
    d.sablonlar = r.deger
    ciz()
    return true
  }

  const yukle = async () => {
    if (!(await listeOku())) return
    const ilk = d.sablonlar.find((x) => x.varsayilan) ?? d.sablonlar[0]
    if (ilk) sablonSec(ilk.uid)
  }

  const tipDegistir = async (yeniTip: EvrakTip) => {
    if (yeniTip === m.tip) return
    d.sablonlar = []
    d.uid = null
    d.saltOkunur = false
    d.eskiHtml = null
    d.rulo = null
    d.ad = t('EvrakTasarim.YeniSablonAdi')
    m.yukle(yeniTip, varsayilanEvrakTasarim(yeniTip))
    tabanAl()
    ciz()
    await yukle()
  }

  const kaydet = async (): Promise<boolean> => {
    if (d.saltOkunur) {
      is.bantGoster(saltOkunurMesaji(), 'uyari')
      return false
    }
    const mevcut = d.sablonlar.find((x) => x.uid === d.uid) ?? null
    const sayi = d.sablonlar.filter((x) => !x.eskiHtml).length
    let girdi: { ad: string; varsayilan: boolean; tasarim: string }
    try {
      const r = d.rulo
      girdi = r
        ? ruloKayitGirdisi(
            d.ad,
            () => {
              const s = r.m.ruloSablonu()
              if (r.saltOkunur || !s) throw new Error(YENI_SURUM_MESAJI)
              return ruloBelgeYaz(s)
            },
            mevcut,
            sayi,
          )
        : evrakKayitGirdisi(d.ad, m.tasarim, mevcut, sayi)
    } catch (e) {
      if (e instanceof SablonAdiGerekliHatasi) is.bantGoster(t('EvrakTasarim.AdGerekli'), 'hata')
      else if (e instanceof ResimHatasi) is.bantGoster(e.message, 'hata')
      else if (e instanceof RuloBelgeHatasi) is.bantGoster(t('EvrakTasarim.RuloKaydedilemez', e.hatalar.join(' ')), 'hata')
      else is.bantGoster(hataBandi(e).mesaj, 'hata')
      return false
    }
    const guncelleme = d.uid !== null
    const okunan = m.tip
    const r = await sunucu(() => evrakSablonKaydet(okunan, d.uid, girdi.ad, girdi.varsayilan, girdi.tasarim), 'EvrakTasarim.Kaydedilemedi')
    if (!r.tamam) return false
    d.uid = r.deger.uid
    tabanAl()
    await yazildi()
    await listeOku()
    is.bantGoster(t(guncelleme ? 'EvrakTasarim.Guncellendi' : 'EvrakTasarim.Kaydedildi'), 'basari')
    return true
  }

  const sil = async () => {
    const uid = d.uid
    if (!uid) return
    if (!(await sor(t('EvrakTasarim.Sil'), t('EvrakTasarim.SilSoru'), 'uyari'))) return
    const r = await sunucu(() => evrakSablonSil(m.tip, uid), 'EvrakTasarim.Silinemedi')
    if (!r.tamam) return
    yeniSablon()
    await yazildi()
    await listeOku()
    is.bantGoster(t('EvrakTasarim.Silindi'), 'basari')
  }

  const varsayilanYap = async () => {
    const uid = d.uid
    if (!uid) return
    const r = await sunucu(() => evrakSablonVarsayilanYap(m.tip, uid), 'EvrakTasarim.Atanamadi')
    if (!r.tamam) return
    await yazildi()
    await listeOku()
    is.bantGoster(t('EvrakTasarim.VarsayilanAtandi'), 'basari')
  }

  /** "Yeni tasarım olarak başlat" (eski HTML ekstre şablonunda): varsayılan tasarımla, aynı adla yeni şablon. */
  const yeniTasarimOlarakBaslat = () => {
    if (d.eskiHtml === null) return
    const ad = d.ad
    yeniSablon()
    d.ad = ad
    ciz()
    is.bantGoster(t('EkstreTasarim.YeniTasarimBasladi'), 'bilgi')
  }

  /** A4/A5 ↔ rulo: düzen dönüştürülmez; onaylanırsa türün varsayılan düzeniyle YENİ şablon açılır. */
  const sayfaKipiDegistir = async (sayfa: 'A4' | 'A5' | RuloSayfasi) => {
    const rulo = sayfa === 'rulo58' || sayfa === 'rulo80'
    if (d.saltOkunur || rulo === (d.rulo !== null)) {
      ciz()
      return
    }
    const adi = rulo ? ruloSayfaMetni(sayfa) : sayfa
    const metin = rulo ? t('EvrakTasarim.RuloyaGecSoru', adi) : t('EvrakTasarim.A4eGecSoru', adi)
    if (!(await sor(t('EvrakTasarim.KipDegistir'), metin))) {
      ciz()
      return
    }
    d.uid = null
    d.saltOkunur = false
    d.eskiHtml = null
    d.ad = t('EvrakTasarim.YeniSablonAdi')
    if (rulo) {
      const rm = ruloKur()
      rm.ruloYukle(varsayilanRuloSablonu(EVRAK_RULO_TURU[m.tip as keyof typeof EVRAK_RULO_TURU], sayfa))
      d.rulo = { m: rm, saltOkunur: false, gerekce: null, sayfa }
    } else {
      d.rulo = null
      const yeni = varsayilanEvrakTasarim(m.tip)
      yeni.sayfaTipi = sayfa
      m.yukle(m.tip, yeni)
    }
    tabanAl()
    ciz()
    is.bantGoster(t(rulo ? 'EvrakTasarim.RuloBasladi' : 'EvrakTasarim.A4Basladi'), 'bilgi')
  }

  // ── Merkezden al ──
  const merkezOnizle = (tasarim: string) => {
    const o = evrakMerkezOku(m.tip, tasarim)
    if (!o.gecerli) return { hata: o.mesaj }
    if (o.deger.rulo) {
      const tur = EVRAK_RULO_TURU[m.tip as keyof typeof EVRAK_RULO_TURU]
      return { gorsel: <RuloOnizleme cikti={ruloBelgeCiz(o.deger.rulo, ruloOrnekVerisi(tur))} dpi={ORNEK_DPI} /> }
    }
    const a4 = o.deger.a4
    const sayfa = EVRAK_SAYFALARI[a4.sayfaTipi]
    const html = evrakSayfalariHtml(a4, evrakTuvalOrnegi(m.tip))
    return {
      gorsel: (
        <div style={{ width: sayfa.w * PX_MM * MERKEZ_OLCEK, height: sayfa.h * PX_MM * MERKEZ_OLCEK, overflow: 'hidden', boxShadow: '0 2px 12px rgba(0,0,0,0.25)', flex: 'none' }}>
          <div style={{ transform: `scale(${MERKEZ_OLCEK})`, transformOrigin: '0 0' }} dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      ),
    }
  }

  const merkezTasarimiAc = async (secilen: MerkezTasarimi): Promise<boolean> => {
    const o = evrakMerkezOku(m.tip, secilen.tasarim)
    if (!o.gecerli) {
      is.bantGoster(o.mesaj, 'hata')
      return false
    }
    if (!(await kaydedilmemisIseSor(kaydedilmemis() && !d.saltOkunur, soru.sor, kaydet))) return false
    d.uid = null
    d.saltOkunur = false
    d.eskiHtml = null
    d.ad = secilen.sablon.baslik
    if (o.deger.rulo) {
      const rm = ruloKur()
      const s: RuloBelgeSablonu = o.deger.rulo
      rm.ruloYukle(s)
      d.rulo = { m: rm, saltOkunur: false, gerekce: null, sayfa: s.sayfaTipi }
    } else {
      d.rulo = null
      m.yukle(m.tip, o.deger.a4)
    }
    tabanAl()
    d.merkezTaslagi = true
    ciz()
    is.bantGoster(t('MerkezSablon.Alindi', secilen.sablon.baslik), 'bilgi')
    return true
  }

  // ── Araçlar ──
  const resimSec = async (degistir: boolean) => {
    let dosya: Blob | null
    try {
      dosya = await (resimDosyasi ?? resimDosyasiSec)()
    } catch {
      return
    }
    if (!dosya) return
    try {
      const e = m.secili
      const hazir = await resimKodla(dosya, m.digerResimToplami(degistir ? e : null))
      const bant = m.seciliBant
      if (degistir) {
        if (e && e.tur === 'resim' && bant !== null && bant !== 'tablo') m.resmiDegistir(bant, e.id, hazir)
      } else m.resimEkle(hazir)
    } catch (err) {
      is.bantGoster(err instanceof ResimHatasi ? err.message : hataBandi(err).mesaj, 'uyari')
    }
  }

  const yakinlikDegistir = (adim: number) => setYakinlik((z) => Math.round(Math.min(YAKINLIK_EN_COK, Math.max(YAKINLIK_EN_AZ, z + adim)) * 100) / 100)

  const odakla = () => sarmal.current?.focus({ preventScroll: true })

  const tus = (e: KeyboardEvent<HTMLDivElement>) => {
    if (d.saltOkunur || d.rulo) return
    const hedef = e.target as HTMLElement
    if (hedef.tagName === 'INPUT' || hedef.tagName === 'SELECT' || hedef.tagName === 'TEXTAREA' || hedef.isContentEditable) return
    const k = tusKarsiligi(e)
    if (!k) return
    const ctrl = e.ctrlKey || e.metaKey
    if ((k === 'Z' || k === 'Y' || k === 'D') && !ctrl) return
    if (m.tus(k, ctrl, e.shiftKey)) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  useEffect(() => {
    dizaynPlatformunuKur()
    void yukle()
    // Açılışta bir kez okunur.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Çizim ──
  const rulo = d.rulo
  const saltOkunur = d.saltOkunur
  const sablonSecenekleri: Secenek[] = [{ deger: YENI, metin: t('EvrakTasarim.YeniSablon') }, ...d.sablonlar.map((s) => ({ deger: s.uid, metin: evrakSablonEtiketi(s) }))]
  const seciliKayit = d.sablonlar.find((x) => x.uid === d.uid)
  const tipAdi = evrakTipAdi(tip)

  return (
    <ArkaOfisPenceresi baslik={td(BASLIK[kip])} kapat={kapat} is={is} genislik={1480} yukseklik={920} enAzGenislik={1100} enAzYukseklik={640} kaydir={false}>
      <div ref={sarmal} tabIndex={-1} onKeyDown={tus} data-evrak-tasarimcisi={kip} style={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0, outline: 'none' }}>
        {/* ── Üst çubuk ── */}
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8, gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {kip === 'evrak' && <Secim deger={tip} secenekler={EVRAK_KIPI_TIPLERI} genislik={130} aria-label={tipAdi} degisti={(v) => void tipDegistir(v)} />}
            <Secim
              deger={d.merkezTaslagi ? null : (d.uid ?? YENI)}
              secenekler={sablonSecenekleri}
              yerTutucu={t('EvrakTasarim.SablonSec')}
              genislik={230}
              aria-label={t('EvrakTasarim.SablonSec')}
              degisti={(v) => (v === YENI ? yeniSablon() : sablonSec(v))}
            />
            <Kutu
              deger={d.ad}
              yerTutucu={t('EvrakTasarim.SablonAdi')}
              genislik={170}
              aria-label={t('EvrakTasarim.SablonAdi')}
              degisti={(v) => {
                d.ad = v
                ciz()
              }}
            />
            <Dugme simge="ContentSaveOutline" metin={t('EvrakTasarim.Kaydet')} tur="vurgu" disabled={saltOkunur} tik={() => void kaydet()} />
            {d.eskiHtml !== null && !makbuz && (
              <Dugme simge="FilePlusOutline" metin={t('EkstreTasarim.YeniTasarimOlarakBaslat')} tur="vurgu" tik={yeniTasarimOlarakBaslat} />
            )}
            {seciliKayit && !seciliKayit.varsayilan && !seciliKayit.eskiHtml && (
              <Dugme simge="StarOutline" metin={t('EvrakTasarim.Varsayilan')} tik={() => void varsayilanYap()} />
            )}
            {d.uid !== null && <Dugme simge="TrashCanOutline" tur="tehlike" ipucu={t('EvrakTasarim.Sil')} tik={() => void sil()} />}
            <Dugme simge="CloudDownloadOutline" ipucu={t('MerkezSablon.MerkezdenAl')} tik={() => setMerkezAcik(true)} />
            {!rulo && (
              <>
                <Ayrac />
                <Dugme simge="Undo" ipucu={t('EvrakTasarim.GeriAl')} disabled={!m.geriAlinabilir || saltOkunur} tik={() => m.geriAl()} />
                <Dugme simge="Redo" ipucu={t('EvrakTasarim.Yinele')} disabled={!m.yinelenebilir || saltOkunur} tik={() => m.yinele()} />
                <Ayrac />
                <Dugme simge="MagnifyMinusOutline" ipucu={t('EvrakTasarim.Uzaklas')} tik={() => yakinlikDegistir(-YAKINLIK_ADIMI)} />
                <div data-yakinlik style={{ width: 48, textAlign: 'center', fontSize: 12 }}>
                  %{Math.round(yakinlik * 100)}
                </div>
                <Dugme simge="MagnifyPlusOutline" ipucu={t('EvrakTasarim.Yakinlas')} tik={() => yakinlikDegistir(YAKINLIK_ADIMI)} />
              </>
            )}
          </div>
          {!rulo && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginLeft: 'auto' }}>
              <div data-ozet style={{ fontSize: 11, opacity: 0.75 }}>
                {evrakOzeti(tip, m.tasarim)}
              </div>
              <Dugme simge="EyeOutline" metin={t('EvrakTasarim.Onizle')} tik={() => setOnizleme(true)} />
            </div>
          )}
        </div>

        {rulo ? (
          <RuloBelgeKipi
            key={d.uid ?? 'yeni'}
            m={rulo.m}
            is={is}
            saltOkunur={rulo.saltOkunur}
            gerekce={rulo.gerekce}
            saltOkunurSayfa={rulo.sayfa}
            baslik={tipAdi}
            sayfaIstendi={(s) => void sayfaKipiDegistir(s)}
          />
        ) : (
          <div style={{ display: 'flex', flex: '1 1 auto', minHeight: 0 }}>
            {/* ── Araç kutusu ── */}
            <div style={{ width: 150, flex: 'none', paddingRight: 8, marginRight: 8, borderRight: '1px solid var(--tb-border)', display: 'flex', flexDirection: 'column', boxSizing: 'border-box' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: '1 1 auto' }}>
                <BolumBasligi style={{ margin: '0 0 4px 4px' }}>{buyuk(t('EvrakTasarim.AracKutusu'))}</BolumBasligi>
                {EVRAK_ARACLARI.map((a) => (
                  <AracDugmesi key={a} simge={ARAC_SIMGESI[a]} metin={td('EvrakTasarim.Arac.' + a)} disabled={saltOkunur} tik={() => m.elemanEkle(a)} />
                ))}
                <AracDugmesi simge="ImageOutline" metin={t('EvrakTasarim.Arac.resim')} disabled={saltOkunur} tik={() => void resimSec(false)} />
                <Kutucuk style={{ marginTop: 8 }}>
                  <div style={{ fontSize: 10, opacity: 0.75 }}>{t('EvrakTasarim.AracBilgi')}</div>
                </Kutucuk>
              </div>
              <Kutucuk>
                <div style={{ fontSize: 10, opacity: 0.75 }}>{t('EvrakTasarim.Ipucu')}</div>
              </Kutucuk>
            </div>
            {/* ── Kâğıt ── */}
            <div style={{ flex: '1 1 auto', minWidth: 0, overflow: 'auto', background: 'var(--tb-surface-sunken)', display: 'flex', alignItems: 'flex-start' }}>
              <EvrakTuvali m={m} yakinlik={yakinlik} ornek={ornek} saltOkunur={saltOkunur} odakla={odakla} />
            </div>
            {/* ── Özellikler ── */}
            <EvrakOzellikPaneli
              m={m}
              saltOkunur={saltOkunur}
              baslikOlduguGibi={makbuz}
              ruloIste={(s) => void sayfaKipiDegistir(s)}
              resmiDegistir={() => void resimSec(true)}
            />
          </div>
        )}
      </div>
      {onizleme && d.eskiHtml !== null && <EskiEkstrePenceresi ad={d.ad} html={d.eskiHtml} kapat={() => setOnizleme(false)} />}
      {onizleme && d.eskiHtml === null && (
        <EvrakOnizlemePenceresi
          tasarim={m.tasarim}
          ornek={ornek}
          saltOkunurMesaji={saltOkunur ? saltOkunurMesaji() : null}
          bildir={(mesaj, onem) => is.bantGoster(mesaj, onem)}
          kapat={() => setOnizleme(false)}
        />
      )}
      {merkezAcik && (
        <MerkezdenAlPenceresi
          tur={tip}
          turAdi={tipAdi}
          enYuksek={EVRAK_EN_YUKSEK}
          onizle={merkezOnizle}
          kapat={() => setMerkezAcik(false)}
          al={(s) => void merkezTasarimiAc(s)}
        />
      )}
      {soru.cizim}
    </ArkaOfisPenceresi>
  )
}

