// BELGE FORMU — Hızlı Satış `SatisFaturaFormDialog` ve onun kopyası `PosEvrakFormDialog`'un ortak gövdesi
// (iki C# penceresi düzen olarak birebir aynıdır; fark başlık, alt başlık ve e-Belge düğmesidir). Durum,
// denetim ve girdi kurucuları gövdededir (`BelgeModeli`, Y3); bu bileşen yalnız çizer ve kullanıcının
// değişikliğini modele yazar. Hesap sunucudadır (G2/G7): satır ve toplam kırılımı önizlemeden gelir.
//
// Düzen (kasa-belge-formu): üstte Bilgiler kartı (sekmeli), ortada Hareket kartı (okutma + giriş kutuları +
// satır ızgarası + 340'lık satır ayrıntısı), altta solda Tahsilat/Ödeme kartı, sağda toplam kartı (alt
// iskonto şeridiyle), en altta sağa yaslı eylemler. Kartların sol çizgisi panel tonundadır.
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlanSecimliKutu,
  EylemDugmesi,
  HapSecici,
  Izgara,
  KasaAlan,
  KasaDugme,
  KasaSecim,
  KasaSimgeleri,
  MesgulKatmani,
  OnayKutusu,
  SekmeSeridi,
  Simge,
  TarihKutusu,
  sor,
  type IzgaraSutunu,
  type Onem,
  type SecimSecenegi,
  type SimgeAdi,
} from '@/bilesen'
import { t } from '@/metin'
import { Para } from '@/govde/ortak/para'
import { TransTypeCatalog, type TransType } from '@/govde/ortak/evrak-turu-sabitleri'
import { FIRMA_MODULU } from '@/govde/yetki/firma-modulu'
import { BelgeModeli, type BelgeAcilisi, type BildirimTuru } from '@/govde/arka-ofis/fatura/belge-modeli'
import {
  KDV_DURUMLARI,
  ODEME_DURUMU,
  ODEME_TIPI,
  ODEME_TIPLERI,
  listeIskontosuElleDegisti,
  paraGoster,
  satirBirimSecenekleri,
  seriTakipli,
  urunAlaniDuzelt,
  type EvrakAltIskontosu,
  type EvrakSatiri,
  type FaturaOdemesi,
  type OdemeTipi,
  type VergiBicimi,
} from '@/govde/arka-ofis/fatura/belge-tipleri'
import { HareketGirisi } from '@/govde/arka-ofis/fatura/hareket-girisi'
import { qk, YAZIM_KOKLERI } from '@/tel/api/arka-ofis/fatura/qk'
import {
  belgeKaynagi,
  dovizKatalogu,
  istisnaKodlari,
  personelSecenekleri,
  vergiKatalogu,
  type VergiKatalogu,
} from '@/tel/api/arka-ofis/fatura/kaynaklar'
import { useOturum } from '@/kabuk/oturum/baglam'
import { ArkaOfisPenceresi, FormAlani, useArkaOfisIsi } from '../ortak'
import { HareketGirisKutulari } from './HareketGirisKutulari'
import UrunAraPenceresi from './UrunAraPenceresi'
import EvrakKurlariPenceresi from './EvrakKurlariPenceresi'
import FaturaKurPenceresi from './FaturaKurPenceresi'

export interface BelgeFormuSonucu {
  kaydedildi: boolean
  uid: string | null
  belgeNo: string | null
}

export interface BelgeFormuOzellikleri {
  /** `pos`: POS evrakı düzeltmesi (yalnız düzeltme kipi); `satis`: satış faturası. */
  varyant: 'pos' | 'satis'
  acilis: BelgeAcilisi
  kapat: (sonuc: BelgeFormuSonucu) => void
}

const BILDIRIM_ONEMI: Record<BildirimTuru, Onem> = { basari: 'basari', uyari: 'uyari', hata: 'hata', bilgi: 'bilgi' }
const BOS_VERGI: VergiKatalogu = { vergiler: [], tevkifatlar: [] }
const KDV_SECENEKLERI = [0, 1, 10, 20]
const SATIR_YUKSEKLIGI = 40

type PanelTonu = 'bilgi' | 'hareket' | 'odeme'

function tonRengi(ton: PanelTonu, ek = ''): string {
  return `var(--color-kasa-panel-${ton}${ek})`
}

// ── küçük parçalar ────────────────────────────────────────────────────────────────────────────────

/** Kart başlığı: rozetli simge, kalın başlık, altında alt yazı; sağda araçlar. Ton verilirse şerit tonun zeminindedir. */
function KartBasligi({ simge, baslik, alt, sag, ton }: { simge: SimgeAdi; baslik: ReactNode; alt?: ReactNode; sag?: ReactNode; ton?: PanelTonu }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 16px',
        borderBottom: '1px solid var(--tb-border)',
        background: ton ? tonRengi(ton, '-ton') : undefined,
      }}
    >
      <div
        style={{
          width: 40,
          height: 40,
          flex: 'none',
          borderRadius: 10,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: ton ? tonRengi(ton, '-rozet') : 'var(--tb-accent-subtle)',
          color: ton ? tonRengi(ton) : 'var(--tb-accent)',
        }}
      >
        <Simge ad={simge} boyut={20} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, color: 'var(--color-kasa-metin)' }}>
        <span style={{ fontSize: 17, fontWeight: 600 }}>{baslik}</span>
        {alt != null && alt !== '' && <span style={{ fontSize: 12, opacity: 0.7 }}>{alt}</span>}
      </div>
      {sag != null && <div style={{ marginLeft: 'auto', paddingLeft: 12, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>{sag}</div>}
    </div>
  )
}

/** Beyaz, yuvarlak köşeli kart; ton verilirse solda tonun 3'lük çizgisi. */
function PanelKart({ baslik, ton, children, style }: { baslik?: ReactNode; ton?: PanelTonu; children: ReactNode; style?: CSSProperties }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        borderRadius: 14,
        border: '1px solid var(--tb-border)',
        borderLeft: ton ? `3px solid ${tonRengi(ton)}` : undefined,
        overflow: 'hidden',
        boxShadow: '0 1px 3px 0 #140f172a',
        background: 'var(--color-kasa-kart)',
        color: 'var(--color-kasa-metin)',
        ...style,
      }}
    >
      {baslik}
      {children}
    </div>
  )
}

/** Form düğmesi (C# `FormDugmesi`): eylem düğmesi, 44 yükseklik, en az 120. */
function FormDugmesi({ metin, simge, onClick, disabled, title, style, tur }: {
  metin: string
  simge?: SimgeAdi
  onClick: () => void
  disabled?: boolean
  title?: string
  style?: CSSProperties
  tur?: 'onay' | 'normal'
}) {
  return (
    <EylemDugmesi
      simge={simge}
      metin={metin}
      tur={tur ?? 'normal'}
      disabled={disabled}
      title={title}
      onClick={onClick}
      style={{ height: 44, minWidth: 120, ...style }}
    />
  )
}

/** Küçük silme düğmesi (✕). */
function SilDugmesi({ onClick, title, boyut = 32 }: { onClick: () => void; title?: string; boyut?: number }) {
  return (
    <KasaDugme kip="kenarli" title={title} aria-label={title ?? '✕'} onClick={onClick} style={{ width: boyut, height: boyut, minWidth: boyut, padding: 0, flex: 'none' }}>
      ✕
    </KasaDugme>
  )
}

/** Odak dışında modelden yazılan, odak çıkışında (ya da Enter'da) modele yazan metin kutusu (C# `Metin(...)`). */
function MetinKutusu({ deger, yaz, ipucu, mono, etiket, style }: {
  deger: string
  yaz: (v: string) => void
  ipucu?: string
  mono?: boolean
  etiket?: string
  style?: CSSProperties
}) {
  const [metin, setMetin] = useState(deger)
  const odakta = useRef(false)
  useEffect(() => {
    if (!odakta.current) setMetin(deger)
  }, [deger])
  const isle = () => {
    if (metin !== deger) yaz(metin)
  }
  return (
    <KasaAlan
      olcu="form"
      aria-label={etiket}
      value={metin}
      ipucu={ipucu}
      style={{ fontFamily: mono ? 'var(--font-mono)' : undefined, ...style }}
      onChange={e => setMetin(e.target.value)}
      onFocus={() => {
        odakta.current = true
      }}
      onBlur={() => {
        odakta.current = false
        isle()
      }}
      onKeyDown={e => {
        if (e.key === 'Enter') isle()
      }}
    />
  )
}

/** Ondalık hücre/kutu metni: geçersiz ya da negatif değer null (kutu eski değerde kalır). */
function ondalikOku(metin: string): Para | null {
  const ham = metin.trim().replace(/\s/g, '')
  if (!/^[0-9.,]+$/.test(ham)) return null
  const virgul = ham.lastIndexOf(',')
  const nokta = ham.lastIndexOf('.')
  let normal = ham
  if (virgul >= 0 && nokta >= 0) normal = virgul > nokta ? ham.replace(/\./g, '').replace(',', '.') : ham.replace(/,/g, '')
  else if (virgul >= 0) normal = ham.replace(',', '.')
  else if ((ham.match(/\./g) ?? []).length > 1) normal = ham.replace(/\./g, '')
  try {
    const p = Para.oku(normal)
    return p.negatifMi() ? null : p
  } catch {
    return null
  }
}

/** Izgara içinde düzenlenen hücre (C# DataGrid hücre düzenleme): Enter/odak çıkışı yazar, Esc geri alır. */
function HucreKutusu({ deger, yaz, sag, etiket }: { deger: string; yaz: (v: string) => boolean; sag?: boolean; etiket: string }) {
  const [metin, setMetin] = useState(deger)
  const odakta = useRef(false)
  useEffect(() => {
    if (!odakta.current) setMetin(deger)
  }, [deger])
  const isle = () => {
    if (metin === deger) return
    if (!yaz(metin)) setMetin(deger)
  }
  return (
    <input
      aria-label={etiket}
      value={metin}
      spellCheck={false}
      autoComplete="off"
      onChange={e => setMetin(e.target.value)}
      onFocus={e => {
        odakta.current = true
        e.currentTarget.select()
      }}
      onBlur={() => {
        odakta.current = false
        isle()
      }}
      onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
        e.stopPropagation() // ızgaranın gezinme tuşlarına gitmez
        if (e.key === 'Enter') {
          e.preventDefault()
          isle()
        } else if (e.key === 'Escape') {
          setMetin(deger)
        }
      }}
      style={{
        width: '100%',
        height: '100%',
        border: 0,
        outline: 'none',
        background: 'transparent',
        color: 'inherit',
        font: 'inherit',
        textAlign: sag ? 'right' : 'left',
        fontFamily: sag ? 'var(--font-mono)' : undefined,
      }}
    />
  )
}

function OzetSatiri({ etiket, deger }: { etiket: string; deger: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
      <span style={{ opacity: 0.75 }}>{etiket}</span>
      <span style={{ fontFamily: 'var(--font-mono)' }}>{deger}</span>
    </div>
  )
}

function BolumBasligi({ children }: { children: ReactNode }) {
  return <div style={{ fontWeight: 600, opacity: 0.8, marginTop: 6 }}>{children}</div>
}

function sayiMetni(n: number, hane: number): string {
  return n.toLocaleString('tr-TR', { minimumFractionDigits: hane, maximumFractionDigits: hane })
}

function oranMetni(p: Para): string {
  return p.yuvarla(2).metin().replace('.', ',')
}

// ── form ──────────────────────────────────────────────────────────────────────────────────────────

export function BelgeFormu({ varyant, acilis, kapat }: BelgeFormuOzellikleri) {
  const qc = useQueryClient()
  const oturum = useOturum()
  const is = useArkaOfisIsi()
  const isRef = useRef(is)
  isRef.current = is
  const dovizAcik = oturum.modulAcik(FIRMA_MODULU.Doviz)
  const [model] = useState(
    () =>
      new BelgeModeli(
        {
          varyant,
          acilis,
          kaynak: belgeKaynagi(qc, acilis.tur),
          dovizAcik,
          turAdi: tur => TransTypeCatalog.getByIdSafe(tur as TransType)?.transTypeName,
          bildir: (tur, mesaj) => isRef.current.bantGoster(mesaj, BILDIRIM_ONEMI[tur]),
        },
        dovizKatalogu,
      ),
  )
  useSyncExternalStore(
    cb => model.abone(cb),
    () => model.surum,
  )
  const [giris] = useState(() => new HareketGirisi())

  // Açılış bir kez; StrictMode'un sahte söküm/yeniden kurulumu modeli atmaz.
  const acildi = useRef(false)
  const atmaZamani = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (atmaZamani.current) {
      clearTimeout(atmaZamani.current)
      atmaZamani.current = null
    }
    if (!acildi.current) {
      acildi.current = true
      void model.acilis().then(() => okutRef.current?.focus())
    }
    return () => {
      atmaZamani.current = setTimeout(() => model.dispose(), 0)
    }
  }, [model])

  // Seçici katalogları: düşen katalog seçiciyi yalnız mevcut değerle bırakır.
  const vergi = useQuery({ queryKey: qk.vergiKatalogu(), queryFn: vergiKatalogu, staleTime: 60_000 }).data ?? BOS_VERGI
  const istisnalar = useQuery({ queryKey: qk.istisnaKodlari(), queryFn: istisnaKodlari, staleTime: 60_000 }).data ?? []
  const saticilar = useQuery({ queryKey: qk.personeller(), queryFn: personelSecenekleri, staleTime: 60_000 }).data ?? []

  const [sekme, setSekme] = useState(0)
  const [okutMetni, setOkutMetni] = useState('')
  const [okutAlani, setOkutAlani] = useState(0)
  const [urunAlanlari, setUrunAlanlari] = useState(false)
  const [seciliId, setSeciliId] = useState<string | null>(null)
  const [pencere, setPencere] = useState<null | 'urunAra' | 'kurlar' | 'faturaKur'>(null)
  const okutRef = useRef<HTMLInputElement>(null)
  const miktarRef = useRef<HTMLInputElement>(null)

  const duzeltme = model.kip === 'duzeltme'
  const goruntuleme = model.goruntuleme
  const meta = model.meta
  const etiket = model.odemePaneliEtiketi
  const seciliSatir = model.satirlar.find(s => String(s.id) === seciliId) ?? null
  const mesgul = is.mesgul || model.mesgul || model.yukleniyor

  const metaYaz = (f: () => void) => {
    f()
    model.degisiklik()
  }

  const miktaraOdaklan = () => {
    requestAnimationFrame(() => {
      miktarRef.current?.focus()
      miktarRef.current?.select()
    })
  }
  const okutaOdaklan = () => requestAnimationFrame(() => okutRef.current?.focus())

  // ── eylemler ──

  const okut = async (metin: string) => {
    if (!metin.trim() && giris.bekleyen) {
      miktaraOdaklan()
      return
    }
    const alan = (['barkod', 'urunKodu', 'ureticiKodu'] as const)[Math.max(0, okutAlani)] ?? 'barkod'
    const s = await model.barkodHazirla(alan, metin)
    if (s) {
      is.bantKapat()
      setOkutMetni('')
      giris.koy(s)
      miktaraOdaklan()
      return
    }
    okutaOdaklan()
  }

  const bekleyeniEkle = () => {
    const sonuc = giris.ekle(model)
    if (sonuc.hata) {
      is.bantGoster(sonuc.hata, 'hata')
      miktaraOdaklan()
      return
    }
    if (!sonuc.satir) return
    if (sonuc.uyari) is.bantGoster(sonuc.uyari, 'uyari')
    else is.bantKapat()
    setSeciliId(String(sonuc.satir.id))
    okutaOdaklan()
  }

  const kosulSec = async (uid: string) => {
    const onay = model.odemeKosuluSec(uid)
    if (!onay) return
    let ileti = onay.yenilenecek > 0
      ? t('BelgeFormu.KosulYenilenecek', onay.yenilenecek) + (onay.korunan > 0 ? ' ' + t('BelgeFormu.KosulKorunan', onay.korunan) : '')
      : t('BelgeFormu.KosulSonraki')
    if (onay.hatirlanabilir) ileti += ' ' + t('BelgeFormu.KosulHatirla', onay.ad)
    if (!(await sor(t('BelgeFormu.KosulBaslik', onay.ad), ileti, 'bilgi'))) return
    await model.kosulUygula(onay, onay.hatirlanabilir)
  }

  const evrakKurlari = () => {
    if (duzeltme && model.belgeUid) {
      if (model.kirliMi()) {
        is.bantGoster(t('BelgeFormu.OnceGuncelle'), 'uyari')
        return
      }
      setPencere('faturaKur')
      return
    }
    setPencere('kurlar')
  }

  const faturaKurKapandi = async (degisti: boolean) => {
    setPencere(null)
    const uid = model.belgeUid
    if (!degisti || !uid) return
    await is.calistir(async () => {
      const b = await belgeKaynagi(qc, model.tur).belgeGetir(uid)
      if (b) model.kurKomutuSonucunuOku(b)
    })
  }

  const kaydet = async () => {
    if (model.goruntuleme) return
    let sonuc: { uid: string; belgeNo: string } | null = null
    await is.tekYazim(async () => {
      sonuc = await model.kaydet()
    })
    if (!sonuc) return
    const s = sonuc as { uid: string; belgeNo: string }
    for (const kok of YAZIM_KOKLERI) void qc.invalidateQueries({ queryKey: [...kok] })
    kapat({ kaydedildi: true, uid: s.uid, belgeNo: s.belgeNo })
  }

  const vazgec = async () => {
    if (mesgul) return
    if (model.kirliMi() && !(await sor(t('BelgeFormu.KirliBaslik'), t('BelgeFormu.KirliMesaj')))) return
    kapat({ kaydedildi: false, uid: null, belgeNo: null })
  }

  // ── başlık ──

  const baslik = duzeltme ? t('BelgeFormu.DuzeltBaslik', model.turAdi, meta.evrakNo) : model.turAdi
  const altBaslik = varyant === 'pos' && model.carisizKalir ? t('BelgeFormu.CarisizKalir') : model.cari.unvan
  const kaliciBant =
    model.acilisKilidi
      ? { mesaj: model.acilisKilidi, onem: 'hata' as Onem }
      : model.sonucBelirsiz
        ? { mesaj: model.sonucBelirsiz, onem: 'uyari' as Onem }
        : model.satirlar.length && model.onizleme.durum !== 'bekliyor' && model.hesapKilidi
          ? { mesaj: model.hesapKilidi, onem: 'uyari' as Onem }
          : model.goruntulemeUyarisi
            ? { mesaj: model.goruntulemeUyarisi, onem: 'uyari' as Onem }
            : null
  // Geçici bildirim yoksa kalıcı kilit nedeni bantta görünür (C# `Yenile` bandı).
  useEffect(() => {
    if (!kaliciBant || is.bant) return
    is.bantGoster(kaliciBant.mesaj, kaliciBant.onem)
  }, [kaliciBant?.mesaj, is.bant === null]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Bilgiler kartı ──

  const istisnaGorunur = meta.istisnaKodu.length > 0 || model.kdvModu === 'yok' || model.satirlar.some(l => l.kdv === 0)
  const istisnaSecenekleri: SecimSecenegi<string>[] = [
    { deger: '', etiket: t('BelgeFormu.IstisnaSecilmedi') },
    ...istisnalar.map(k => ({ deger: k.kod, etiket: `${k.kod} — ${k.ad}` })),
    ...(meta.istisnaKodu && !istisnalar.some(k => k.kod === meta.istisnaKodu) ? [{ deger: meta.istisnaKodu, etiket: meta.istisnaKodu }] : []),
  ]
  const saticiSecenekleri: SecimSecenegi<string>[] = [
    { deger: '', etiket: t('BelgeFormu.SaticiYok') },
    ...saticilar.map(s => ({ deger: s.uid, etiket: s.ad })),
    ...(meta.saticiUid && !saticilar.some(s => s.uid === meta.saticiUid) ? [{ deger: meta.saticiUid, etiket: meta.saticiUid }] : []),
  ]
  const izgara7: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', columnGap: 16, rowGap: 10 }
  const alan = (sutun: number, kaplam = 1): CSSProperties => ({ gridColumn: `${sutun + 1} / span ${kaplam}` })

  const belgeSekmesi = (
    <div style={{ ...izgara7, paddingTop: 8 }}>
      <FormAlani etiket={t('BelgeFormu.EvrakNo')} style={alan(0)}>
        <MetinKutusu mono etiket={t('BelgeFormu.EvrakNo')} deger={meta.evrakNo} yaz={v => metaYaz(() => (meta.evrakNo = v))} />
      </FormAlani>
      <FormAlani etiket={t('BelgeFormu.Tarih')} style={alan(1)}>
        <TarihKutusu aria-label={t('BelgeFormu.Tarih')} deger={meta.tarih || null} degisti={v => metaYaz(() => (meta.tarih = v ?? ''))} />
      </FormAlani>
      <FormAlani etiket={t('BelgeFormu.Saat')} style={alan(2)}>
        <MetinKutusu
          etiket={t('BelgeFormu.Saat')}
          deger={meta.saat}
          yaz={v => {
            const m = /^(\d{1,2}):(\d{2})$/.exec(v.trim())
            if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return
            metaYaz(() => (meta.saat = `${m[1].padStart(2, '0')}:${m[2]}`))
          }}
        />
      </FormAlani>
      <FormAlani etiket={t('BelgeFormu.OdemeTarihi')} style={alan(3)}>
        <TarihKutusu aria-label={t('BelgeFormu.OdemeTarihi')} deger={meta.vadeTarihi || null} degisti={v => metaYaz(() => (meta.vadeTarihi = v ?? ''))} />
      </FormAlani>
      <FormAlani etiket={t('BelgeFormu.OdemeKosulu')} style={alan(4)}>
        <KasaSecim
          olcu="form"
          aria-label={t('BelgeFormu.OdemeKosulu')}
          secenekler={[{ deger: '', etiket: t('BelgeFormu.Kosulsuz') }, ...model.odemeKosullari.map(k => ({ deger: k.uid, etiket: k.ad }))]}
          deger={meta.odemeKosuluUid}
          degisti={v => v !== meta.odemeKosuluUid && void kosulSec(v)}
        />
      </FormAlani>
      <FormAlani etiket={t('BelgeFormu.KdvDurumu')} style={alan(5)}>
        <KasaSecim
          olcu="form"
          aria-label={t('BelgeFormu.KdvDurumu')}
          secenekler={KDV_DURUMLARI.map(d => ({ deger: d as string, etiket: d }))}
          deger={meta.kdvDurumu}
          degisti={v => metaYaz(() => (meta.kdvDurumu = v))}
        />
      </FormAlani>
      {dovizAcik && (
        <FormAlani etiket={t('BelgeFormu.ParaBirimi')} style={alan(6)}>
          <KasaSecim
            olcu="form"
            aria-label={t('BelgeFormu.ParaBirimi')}
            secenekler={model.dovizAdlari.map(d => ({ deger: d, etiket: d }))}
            deger={meta.para}
            degisti={v => metaYaz(() => (meta.para = v))}
          />
        </FormAlani>
      )}
      {istisnaGorunur && (
        <FormAlani etiket={t('BelgeFormu.IstisnaKodu')} style={{ ...alan(0, 2), gridRow: 2 }}>
          <KasaSecim olcu="form" aria-label={t('BelgeFormu.IstisnaKodu')} secenekler={istisnaSecenekleri} deger={meta.istisnaKodu} degisti={v => metaYaz(() => (meta.istisnaKodu = v))} />
        </FormAlani>
      )}
      <FormAlani etiket={t('BelgeFormu.Aciklama')} style={{ ...alan(2, 3), gridRow: 2 }}>
        <MetinKutusu etiket={t('BelgeFormu.Aciklama')} ipucu={t('BelgeFormu.AciklamaIpucu')} deger={meta.not} yaz={v => metaYaz(() => (meta.not = v))} />
      </FormAlani>
      <FormAlani etiket={t('BelgeFormu.Satici')} style={{ ...alan(5, 2), gridRow: 2 }}>
        <KasaSecim olcu="form" aria-label={t('BelgeFormu.Satici')} secenekler={saticiSecenekleri} deger={meta.saticiUid} degisti={v => metaYaz(() => (meta.saticiUid = v))} />
      </FormAlani>
    </div>
  )

  const c = model.cari
  const aliciSekmesi = (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', columnGap: 16, rowGap: 10, paddingTop: 8 }}>
      <FormAlani etiket={t('BelgeFormu.Unvan')} zorunlu style={alan(0, 2)}>
        <MetinKutusu etiket={t('BelgeFormu.Unvan')} deger={c.unvan} yaz={v => metaYaz(() => (c.unvan = v))} />
      </FormAlani>
      <FormAlani etiket={t('BelgeFormu.VergiNo')} zorunlu style={alan(2)}>
        <MetinKutusu etiket={t('BelgeFormu.VergiNo')} deger={c.vergiNo} yaz={v => metaYaz(() => (c.vergiNo = v))} />
      </FormAlani>
      <FormAlani etiket={t('BelgeFormu.VergiDairesi')} style={alan(3)}>
        <MetinKutusu etiket={t('BelgeFormu.VergiDairesi')} deger={c.vergiDairesi} yaz={v => metaYaz(() => (c.vergiDairesi = v))} />
      </FormAlani>
      <FormAlani etiket={t('BelgeFormu.Adres')} style={alan(0)}>
        <MetinKutusu etiket={t('BelgeFormu.Adres')} deger={c.adres} yaz={v => metaYaz(() => (c.adres = v))} />
      </FormAlani>
      <FormAlani etiket={t('BelgeFormu.Ilce')} style={alan(1)}>
        <MetinKutusu etiket={t('BelgeFormu.Ilce')} deger={c.ilce} yaz={v => metaYaz(() => (c.ilce = v))} />
      </FormAlani>
      <FormAlani etiket={t('BelgeFormu.Sehir')} style={alan(2)}>
        <MetinKutusu etiket={t('BelgeFormu.Sehir')} deger={c.sehir} yaz={v => metaYaz(() => (c.sehir = v))} />
      </FormAlani>
      <FormAlani etiket={t('BelgeFormu.Ulke')} style={alan(3)}>
        <MetinKutusu etiket={t('BelgeFormu.Ulke')} deger={c.ulke} yaz={v => metaYaz(() => (c.ulke = v))} />
      </FormAlani>
    </div>
  )

  const sv = model.sevk
  const sevkSekmesi = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 8 }}>
      <OnayKutusu isaretli={sv.farkli} degisti={v => metaYaz(() => (sv.farkli = v))}>
        {t('BelgeFormu.FarkliAdres')}
      </OnayKutusu>
      {sv.farkli ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', columnGap: 16 }}>
          <FormAlani etiket={t('BelgeFormu.Adres')} style={alan(0, 2)}>
            <MetinKutusu etiket={t('BelgeFormu.Adres')} deger={sv.adres} yaz={v => metaYaz(() => (sv.adres = v))} />
          </FormAlani>
          <FormAlani etiket={t('BelgeFormu.Ilce')} style={alan(2)}>
            <MetinKutusu etiket={t('BelgeFormu.Ilce')} deger={sv.ilce} yaz={v => metaYaz(() => (sv.ilce = v))} />
          </FormAlani>
          <FormAlani etiket={t('BelgeFormu.Sehir')} style={alan(3)}>
            <MetinKutusu etiket={t('BelgeFormu.Sehir')} deger={sv.sehir} yaz={v => metaYaz(() => (sv.sehir = v))} />
          </FormAlani>
          <FormAlani etiket={t('BelgeFormu.Ulke')} style={alan(4)}>
            <MetinKutusu etiket={t('BelgeFormu.Ulke')} deger={sv.ulke} yaz={v => metaYaz(() => (sv.ulke = v))} />
          </FormAlani>
        </div>
      ) : (
        <span style={{ opacity: 0.7, margin: '6px 0' }}>{t('BelgeFormu.SevkAyni')}</span>
      )}
    </div>
  )

  const il = model.iletisim
  const iletisimSekmesi = (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', columnGap: 16, paddingTop: 8 }}>
      <FormAlani etiket={t('BelgeFormu.Telefon')}>
        <MetinKutusu etiket={t('BelgeFormu.Telefon')} deger={il.telefon} yaz={v => metaYaz(() => (il.telefon = v))} />
      </FormAlani>
      <FormAlani etiket={t('BelgeFormu.Eposta')}>
        <MetinKutusu etiket={t('BelgeFormu.Eposta')} deger={il.eposta} yaz={v => metaYaz(() => (il.eposta = v))} />
      </FormAlani>
      <FormAlani etiket={t('BelgeFormu.KargoFirmasi')}>
        <MetinKutusu etiket={t('BelgeFormu.KargoFirmasi')} deger={il.kargoFirma} yaz={v => metaYaz(() => (il.kargoFirma = v))} />
      </FormAlani>
      <FormAlani etiket={t('BelgeFormu.KargoKodu')}>
        <MetinKutusu etiket={t('BelgeFormu.KargoKodu')} deger={il.kargoKod} yaz={v => metaYaz(() => (il.kargoKod = v))} />
      </FormAlani>
      <FormAlani etiket={t('BelgeFormu.KargoNotu')}>
        <MetinKutusu etiket={t('BelgeFormu.KargoNotu')} deger={il.kargoNot} yaz={v => metaYaz(() => (il.kargoNot = v))} />
      </FormAlani>
    </div>
  )

  const notlarSekmesi = (
    <div style={{ display: 'flex', gap: 12, paddingTop: 8, minHeight: 0 }}>
      <div>
        <FormDugmesi metin={t('BelgeFormu.NotEkle')} simge={KasaSimgeleri.Arti} onClick={() => metaYaz(() => (model.notlar = [...model.notlar, '']))} />
      </div>
      <div style={{ flex: '1 1 auto', display: 'flex', flexDirection: 'column', gap: 6, overflowY: 'auto', maxHeight: 140 }}>
        {model.notlar.length === 0 && <span style={{ opacity: 0.7 }}>{t('BelgeFormu.NotYok')}</span>}
        {model.notlar.map((n, i) => (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: '30px 1fr auto', columnGap: 8, alignItems: 'center' }}>
            <span style={{ opacity: 0.7 }}>{i + 1}</span>
            <MetinKutusu deger={n} yaz={v => metaYaz(() => (model.notlar = model.notlar.map((x, j) => (j === i ? v : x))))} />
            <SilDugmesi onClick={() => metaYaz(() => (model.notlar = model.notlar.filter((_, j) => j !== i)))} />
          </div>
        ))}
      </div>
    </div>
  )

  const bilgiKarti = (
    <PanelKart
      ton="bilgi"
      baslik={
        <KartBasligi
          simge={KasaSimgeleri.Evrak}
          ton="bilgi"
          baslik={model.turAdi}
          alt={altBaslik}
          sag={
            <>
              <span style={{ opacity: 0.7 }}>{t('BelgeFormu.OdemeDurumu')}</span>
              <fieldset disabled={goruntuleme} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
                <HapSecici
                  secenekler={[ODEME_DURUMU.Acik, ODEME_DURUMU.Kapali]}
                  secili={model.odemeDurumu === ODEME_DURUMU.Kapali ? 1 : 0}
                  degisti={i => metaYaz(() => (model.odemeDurumu = i === 1 ? ODEME_DURUMU.Kapali : ODEME_DURUMU.Acik))}
                />
              </fieldset>
              {dovizAcik && (
                <FormDugmesi metin={t('BelgeFormu.EvrakKurlari')} simge="CurrencyUsd" disabled={goruntuleme} onClick={evrakKurlari} />
              )}
            </>
          }
        />
      }
      style={{ flex: 'none' }}
    >
      <fieldset disabled={goruntuleme} style={{ border: 0, padding: '4px 16px 12px', margin: 0, minWidth: 0 }}>
        <SekmeSeridi
          secili={sekme}
          degisti={setSekme}
          sekmeler={[
            { baslik: t('BelgeFormu.Sekme.Belge'), icerik: belgeSekmesi },
            { baslik: t('BelgeFormu.Sekme.Alici'), icerik: aliciSekmesi },
            { baslik: t('BelgeFormu.Sekme.Sevk'), icerik: sevkSekmesi },
            { baslik: t('BelgeFormu.Sekme.Iletisim'), icerik: iletisimSekmesi },
            { baslik: t('BelgeFormu.Sekme.Notlar'), icerik: notlarSekmesi },
          ]}
        />
      </fieldset>
    </PanelKart>
  )

  // ── Hareket kartı ──

  const satirYaz = (_s: EvrakSatiri, f: () => void) => {
    f()
    model.satirDegisti()
  }
  const sutunlar: IzgaraSutunu<EvrakSatiri>[] = [
    { kimlik: 'sira', baslik: '#', deger: s => s.sira, genislik: 44, para: true },
    { kimlik: 'cins', baslik: t('BelgeFormu.Sutun.Cins'), deger: s => s.cins, genislik: 90 },
    { kimlik: 'barkod', baslik: t('BelgeFormu.Sutun.Barkod'), deger: s => s.barkod, genislik: 130 },
    { kimlik: 'urunKodu', baslik: t('BelgeFormu.Sutun.UrunKodu'), deger: s => s.urunKodu, genislik: 100 },
    {
      kimlik: 'ad',
      baslik: t('BelgeFormu.Sutun.UrunAdi'),
      genislik: 220,
      deger: s => <HucreKutusu etiket={t('BelgeFormu.Sutun.UrunAdi')} deger={s.ad} yaz={v => (satirYaz(s, () => (s.ad = v)), true)} />,
    },
    ...(urunAlanlari
      ? ([
        ['marka', 'BelgeFormu.Sutun.Marka'],
        ['model', 'BelgeFormu.Sutun.Model'],
        ['ureticiKodu', 'BelgeFormu.Sutun.UreticiKodu'],
      ] as const).map(([k, a]): IzgaraSutunu<EvrakSatiri> => ({
        kimlik: k,
        baslik: t(a),
        genislik: 110,
        deger: s => <HucreKutusu etiket={t(a)} deger={s[k]} yaz={v => (satirYaz(s, () => urunAlaniDuzelt(s, k, v)), true)} />,
      }))
      : []),
    {
      kimlik: 'miktar',
      baslik: t('BelgeFormu.Sutun.Miktar'),
      genislik: 90,
      para: true,
      deger: s => (
        <HucreKutusu
          sag
          etiket={t('BelgeFormu.Sutun.Miktar')}
          deger={sayiMetni(s.miktar, 3)}
          yaz={v => {
            const p = ondalikOku(v)
            if (!p) return false
            satirYaz(s, () => (s.miktar = p.sayi()))
            return true
          }}
        />
      ),
    },
    { kimlik: 'birim', baslik: t('BelgeFormu.Sutun.Birim'), deger: s => s.birim, genislik: 80 },
    {
      kimlik: 'fiyat',
      baslik: t('BelgeFormu.Sutun.Fiyat'),
      genislik: 110,
      para: true,
      deger: s => (
        <HucreKutusu
          sag
          etiket={t('BelgeFormu.Sutun.Fiyat')}
          deger={s.fiyat.yuvarla(4).metin().replace('.', ',')}
          yaz={v => {
            const p = ondalikOku(v)
            if (!p) return false
            satirYaz(s, () => (s.fiyat = p))
            return true
          }}
        />
      ),
    },
    { kimlik: 'brut', baslik: t('BelgeFormu.Sutun.Tutar'), deger: s => tutarGoster(model.satirHesabi(s)?.brut), genislik: 110, para: true },
    ...(dovizAcik ? [{ kimlik: 'doviz', baslik: t('BelgeFormu.Sutun.Doviz'), deger: (s: EvrakSatiri) => s.doviz, genislik: 64 }] : []),
    {
      kimlik: 'isk',
      baslik: t('BelgeFormu.Sutun.Iskontolar'),
      genislik: 100,
      deger: s => (s.iskontolar.length === 0 ? '—' : s.iskontolar.map(i => (i.oranli ? '%' + oranMetni(i.deger) : paraGoster(i.deger).replace(' ₺', ''))).join(' + ')),
    },
    { kimlik: 'kdv', baslik: t('BelgeFormu.Sutun.Kdv'), deger: s => `%${s.kdv}`, genislik: 64 },
    { kimlik: 'vergi', baslik: t('BelgeFormu.Sutun.Vergiler'), deger: s => (s.vergiler.length === 0 ? '—' : String(s.vergiler.length)), genislik: 70 },
    {
      kimlik: 'netVergili',
      baslik: t('BelgeFormu.Sutun.NetVergili'),
      genislik: 120,
      para: true,
      deger: s => <strong>{tutarGoster(model.satirHesabi(s)?.netVergili)}</strong>,
    },
  ]

  function tutarGoster(p: Para | undefined | null): string {
    return p ? paraGoster(p, meta.para) : '—'
  }

  const hareketAraci = (
    <fieldset disabled={goruntuleme} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 10 }}>
      <div style={{ width: 320 }}>
        <AlanSecimliKutu
          ref={okutRef}
          aria-label={t('BelgeFormu.OkutIpucu')}
          secenekler={[t('BelgeFormu.Alan.Barkod'), t('BelgeFormu.Alan.UrunKodu'), t('BelgeFormu.Alan.UreticiKodu')]}
          seciliSira={okutAlani}
          seciliDegisti={setOkutAlani}
          ipucu={t('BelgeFormu.OkutIpucu')}
          value={okutMetni}
          onChange={e => setOkutMetni(e.target.value)}
          onFocus={e => e.currentTarget.select()}
          okutuldu={m => void okut(m)}
        />
      </div>
      <HareketGirisKutulari durum={giris} ekleIstendi={bekleyeniEkle} miktarRef={miktarRef} zemin={tonRengi('hareket', '-ton')} />
      <FormDugmesi metin={t('BelgeFormu.UrunAra')} simge={KasaSimgeleri.Ara} onClick={() => setPencere('urunAra')} style={{ height: 40 }} />
      <FormDugmesi
        metin={t('BelgeFormu.SerbestSatir')}
        simge={KasaSimgeleri.Arti}
        style={{ height: 40 }}
        onClick={() => setSeciliId(String(model.serbestSatirEkle(okutMetni.trim() || undefined).id))}
      />
      <FormDugmesi
        metin={t('BelgeFormu.SatiriKaldir')}
        simge={KasaSimgeleri.Kapat}
        style={{ height: 40 }}
        onClick={() => {
          if (!is.secimVarMi(seciliSatir) || !seciliSatir) return
          model.satirSil(seciliSatir)
          setSeciliId(null)
        }}
      />
      <OnayKutusu isaretli={urunAlanlari} degisti={setUrunAlanlari}>
        {t('BelgeFormu.UrunAlanlari')}
      </OnayKutusu>
    </fieldset>
  )

  const hareketKarti = (
    <PanelKart
      ton="hareket"
      style={{ flex: '1 1 auto', minHeight: 220 }}
      baslik={
        <KartBasligi
          simge="PackageVariantClosed"
          ton="hareket"
          baslik={t('BelgeFormu.Hareket')}
          alt={t('BelgeFormu.KalemSayisi', String(model.satirlar.length))}
          sag={hareketAraci}
        />
      }
    >
      <div style={{ display: 'flex', flex: '1 1 auto', minHeight: 0 }}>
        <div style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', position: 'relative' }}>
          {model.satirlar.length === 0 ? (
            <div style={{ margin: 'auto', textAlign: 'center', opacity: 0.7, fontSize: 14, padding: 16 }}>{t('BelgeFormu.BosSatir')}</div>
          ) : (
            <Izgara
              veri={model.satirlar}
              sutunlar={sutunlar}
              satirKimligi={s => String(s.id)}
              secili={seciliSatir ? String(seciliSatir.id) : null}
              seciliDegisti={k => setSeciliId(k)}
              satirYuksekligi={SATIR_YUKSEKLIGI}
              yaziBoyu={14}
              aria-label={t('BelgeFormu.Hareket')}
              style={{ flex: '1 1 auto', opacity: model.guncelHesap ? 1 : 0.85 }}
            />
          )}
        </div>
        <fieldset
          disabled={goruntuleme}
          style={{ width: 340, flex: 'none', border: 0, borderLeft: '1px solid var(--tb-border)', margin: 0, padding: '12px 16px', minWidth: 0, overflowY: 'auto' }}
        >
          <SatirDetayi model={model} satir={seciliSatir} vergi={vergi} dovizAcik={dovizAcik} />
        </fieldset>
      </div>
    </PanelKart>
  )

  // ── Ödeme ve toplam ──

  const odemeKarti = (
    <PanelKart
      ton="odeme"
      baslik={
        <KartBasligi
          simge="Wallet"
          ton="odeme"
          baslik={etiket}
          sag={<FormDugmesi metin={t('BelgeFormu.OdemeEkle', etiket)} simge={KasaSimgeleri.Arti} disabled={goruntuleme} onClick={() => model.odemeEkle()} />}
        />
      }
    >
      <fieldset disabled={goruntuleme} style={{ border: 0, margin: 0, padding: '10px 16px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 140, overflowY: 'auto' }}>
        {model.odemeler.length === 0 && <span style={{ opacity: 0.7 }}>{t('BelgeFormu.OdemeYok', etiket)}</span>}
        {model.odemeler.map(o => (
          <OdemeSatiri key={o.id} model={model} odeme={o} dovizAcik={dovizAcik} />
        ))}
      </fieldset>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 16px 10px' }}>
        <span style={{ fontSize: 13, opacity: 0.7 }}>{t(etiket === 'Ödeme' ? 'BelgeFormu.Odenen' : 'BelgeFormu.TahsilEdilen')}</span>
        <span style={{ fontSize: 14, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{paraGoster(model.odenenToplam, meta.para)}</span>
        <span style={{ opacity: 0.7, marginLeft: 16 }}>{t('BelgeFormu.Kalan')}</span>
        <span
          data-kalan
          style={{ fontSize: 14, fontWeight: 700, fontFamily: 'var(--font-mono)', color: model.kalanBakiye.pozitifMi() ? 'var(--tb-warning)' : undefined }}
        >
          {paraGoster(model.kalanBakiye, meta.para)}
        </span>
      </div>
    </PanelKart>
  )

  const k = model.toplamlar
  const soluk = model.guncelHesap ? 1 : 0.5
  const toplamKarti = (
    <PanelKart>
      <fieldset disabled={goruntuleme} style={{ border: 0, margin: 0, padding: '6px 16px', minWidth: 0, borderBottom: '1px solid var(--tb-border)' }}>
        <AltIskontoSeridi model={model} />
      </fieldset>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(160px,1fr) minmax(140px,1fr) auto', columnGap: 20, padding: '12px 16px', alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, opacity: soluk }}>
          <OzetSatiri etiket={t('BelgeFormu.BrutToplam')} deger={paraGoster(k.brut, meta.para)} />
          <OzetSatiri etiket={t('BelgeFormu.ToplamIskonto')} deger={paraGoster(k.iskonto.carp(-1), meta.para)} />
          <OzetSatiri etiket={t('BelgeFormu.Matrah')} deger={paraGoster(k.matrah, meta.para)} />
          {k.ekVergi.pozitifMi() && <OzetSatiri etiket={t('BelgeFormu.EkVergiler')} deger={paraGoster(k.ekVergi, meta.para)} />}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, opacity: soluk }}>
          {k.kdvOranlari.map(o => (
            <OzetSatiri key={o.oran} etiket={t('BelgeFormu.KdvOrani', String(o.oran))} deger={paraGoster(o.tutar, meta.para)} />
          ))}
          <OzetSatiri etiket={t('BelgeFormu.ToplamKdv')} deger={paraGoster(k.kdv, meta.para)} />
          {k.tevkifat.pozitifMi() && <OzetSatiri etiket={t('BelgeFormu.TevkifatEksi')} deger={paraGoster(k.tevkifat.carp(-1), meta.para)} />}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
          <span style={{ fontSize: 13, opacity: 0.7 }}>{t('BelgeFormu.OdenecekTutar')}</span>
          <span data-odenecek style={{ fontSize: 26, fontWeight: 700, fontFamily: 'var(--font-mono)', opacity: soluk }}>
            {paraGoster(k.netVergili, meta.para)}
          </span>
        </div>
      </div>
    </PanelKart>
  )

  const eylemler = (
    <div style={{ gridColumn: '1 / span 2', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
      {model.acilisEksik && !model.yukleniyor && (
        <FormDugmesi metin={t('BelgeFormu.YenidenDene')} simge="Refresh" onClick={() => void model.acilisYenidenDene()} />
      )}
      <FormDugmesi metin={t('BelgeFormu.Vazgec')} simge={KasaSimgeleri.Kapat} onClick={() => void vazgec()} />
      {!goruntuleme && (
        <FormDugmesi
          tur="onay"
          metin={t(duzeltme ? 'BelgeFormu.Guncelle' : 'BelgeFormu.Kaydet')}
          simge={KasaSimgeleri.Arti}
          disabled={!model.kayitAcik || is.yaziyor}
          title={model.kilitNedeni ?? undefined}
          onClick={() => void kaydet()}
        />
      )}
    </div>
  )

  return (
    <ArkaOfisPenceresi
      baslik={baslik}
      kapat={() => void vazgec()}
      is={is}
      genislik={1200}
      yukseklik={760}
      enAzGenislik={1000}
      enAzYukseklik={640}
      altSerit={false}
      kaydir={false}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: '1 1 auto', minHeight: 0, overflow: 'auto' }}>
        {bilgiKarti}
        {hareketKarti}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', columnGap: 12, rowGap: 12, flex: 'none' }}>
          {odemeKarti}
          {toplamKarti}
          {eylemler}
        </div>
      </div>
      <MesgulKatmani gorunur={model.yukleniyor || model.mesgul} />
      {pencere === 'urunAra' && (
        <UrunAraPenceresi
          arama={okutMetni}
          kapat={async u => {
            setPencere(null)
            if (!u) {
              okutaOdaklan()
              return
            }
            const s = await model.cozulenSatirHazirla(u.urun)
            setOkutMetni('')
            if (s) {
              giris.koy(s)
              miktaraOdaklan()
            } else okutaOdaklan()
          }}
        />
      )}
      {pencere === 'kurlar' && (
        <EvrakKurlariPenceresi
          kurlar={model.kurlar}
          dovizler={model.dovizAdlari}
          kapat={kurlar => {
            setPencere(null)
            if (kurlar) model.kurlariYaz(kurlar)
          }}
        />
      )}
      {pencere === 'faturaKur' && model.belgeUid && <FaturaKurPenceresi uid={model.belgeUid} kapat={d => void faturaKurKapandi(d)} />}
    </ArkaOfisPenceresi>
  )
}

// ── satır ayrıntısı ───────────────────────────────────────────────────────────────────────────────

/** Seçili satırın ayrıntısı (masaüstü Ticari `SatirDetayi`): birim, döviz, KDV, iskonto kademeleri, ek vergiler, tevkifat, seri no, satır özeti. */
function SatirDetayi({ model, satir: s, vergi, dovizAcik }: { model: BelgeModeli; satir: EvrakSatiri | null; vergi: VergiKatalogu; dovizAcik: boolean }) {
  useEffect(() => {
    if (s && s.urunUid && !s.birimSecenekleri) void model.birimleriHazirla(s)
  }, [model, s])

  if (!s) return <span style={{ opacity: 0.7 }}>{t('BelgeFormu.DetaySecimYok')}</span>
  const degisti = () => model.satirDegisti()
  const para = model.meta.para
  const birimler = satirBirimSecenekleri(s)
  const kdvler = [...new Set([...KDV_SECENEKLERI, s.kdv])].sort((a, b) => a - b)
  const hesap = model.satirHesabi(s)
  const tevkifatGorunur = vergi.tevkifatlar.length > 0 || !!s.tevkifatKodu
  const g = (sutun: string): CSSProperties => ({ display: 'grid', gridTemplateColumns: sutun, columnGap: 6, alignItems: 'center' })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{t('BelgeFormu.DetayBaslik', s.sira, s.ad)}</div>
      <div style={g('repeat(3, minmax(0,1fr))')}>
        <FormAlani etiket={t('BelgeFormu.Sutun.Birim')}>
          <KasaSecim
            olcu="form"
            aria-label={t('BelgeFormu.Sutun.Birim')}
            secenekler={birimler.map(b => ({ deger: b.birim, etiket: b.birim }))}
            deger={birimler.find(b => b.birim.toLocaleLowerCase('tr-TR') === s.birim.toLocaleLowerCase('tr-TR'))?.birim ?? null}
            degisti={v => model.birimYaz(s, v, birimler)}
          />
        </FormAlani>
        {dovizAcik ? (
          <FormAlani etiket={t('BelgeFormu.Sutun.Doviz')}>
            <KasaSecim
              olcu="form"
              aria-label={t('BelgeFormu.Sutun.Doviz')}
              secenekler={[...new Set([...model.dovizAdlari, s.doviz])].map(d => ({ deger: d, etiket: d }))}
              deger={s.doviz}
              degisti={v => model.satirDovizYaz(s, v)}
            />
          </FormAlani>
        ) : (
          <span />
        )}
        <FormAlani etiket={t('BelgeFormu.Sutun.Kdv')}>
          <KasaSecim
            olcu="form"
            aria-label={t('BelgeFormu.Sutun.Kdv')}
            secenekler={kdvler.map(o => ({ deger: o, etiket: `%${o}` }))}
            deger={s.kdv}
            degisti={v => {
              s.kdv = v
              degisti()
            }}
          />
        </FormAlani>
      </div>

      <BolumBasligi>{t('BelgeFormu.Iskontolar')}</BolumBasligi>
      {s.iskontolar.map((i, sira) => (
        <div key={i.id} style={g('minmax(0,1fr) 70px 110px auto')}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.etiket}</span>
          <KasaSecim
            olcu="form"
            aria-label={`${i.etiket} %/₺`}
            secenekler={[{ deger: true, etiket: '%' }, { deger: false, etiket: '₺' }]}
            deger={i.oranli}
            degisti={v => {
              listeIskontosuElleDegisti(s, i, sira)
              i.oranli = v
              degisti()
            }}
          />
          <KasaAlan
            olcu="form"
            aria-label={i.etiket}
            para={{
              deger: i.deger.metin(),
              hane: 4,
              sifirlariAt: true,
              degerDegisti: d => {
                const p = d ? Para.oku(d) : Para.SIFIR
                listeIskontosuElleDegisti(s, i, sira)
                i.deger = p.negatifMi() ? Para.SIFIR : p
                degisti()
              },
            }}
          />
          <SilDugmesi
            onClick={() => {
              s.iskontolar = s.iskontolar.filter(x => x !== i)
              degisti()
            }}
          />
        </div>
      ))}
      <KasaDugme
        kip="kenarli"
        onClick={() => {
          s.iskontolar = [...s.iskontolar, model.yeniIskonto(s.iskontolar.length)]
          degisti()
        }}
      >
        {t('BelgeFormu.IskontoEkle')}
      </KasaDugme>

      <BolumBasligi>{t('BelgeFormu.EkVergiler')}</BolumBasligi>
      {s.vergiler.map(v => {
        const secenekler = vergi.vergiler.map(x => ({ deger: x.kod, etiket: `${x.kod} ${x.ad}` }))
        if (!secenekler.some(x => x.deger === v.kod)) secenekler.unshift({ deger: v.kod, etiket: v.etiket ? `${v.kod} ${v.etiket}` : v.kod })
        return (
          <div key={v.id} style={g('minmax(0,1fr) 70px 90px auto')}>
            <KasaSecim
              olcu="form"
              aria-label={t('BelgeFormu.EkVergi')}
              secenekler={secenekler}
              deger={v.kod}
              degisti={kod => {
                v.kod = kod
                v.etiket = vergi.vergiler.find(x => x.kod === kod)?.ad ?? kod
                degisti()
              }}
            />
            <KasaSecim
              olcu="form"
              aria-label={`${v.kod} biçim`}
              secenekler={[
                { deger: 1 as VergiBicimi, etiket: '%' },
                { deger: 2 as VergiBicimi, etiket: '₺' },
                { deger: 3 as VergiBicimi, etiket: t('BelgeFormu.BirimTutar') },
              ]}
              deger={v.bicim}
              degisti={b => {
                v.bicim = b
                degisti()
              }}
            />
            <KasaAlan
              olcu="form"
              aria-label={`${v.kod} değer`}
              para={{
                deger: v.deger.metin(),
                hane: 4,
                sifirlariAt: true,
                degerDegisti: d => {
                  const p = d ? Para.oku(d) : Para.SIFIR
                  v.deger = p.negatifMi() ? Para.SIFIR : p
                  degisti()
                },
              }}
            />
            <SilDugmesi
              onClick={() => {
                s.vergiler = s.vergiler.filter(x => x !== v)
                degisti()
              }}
            />
          </div>
        )
      })}
      <KasaDugme
        kip="kenarli"
        onClick={() => {
          s.vergiler = [...s.vergiler, model.yeniVergi()]
          degisti()
        }}
      >
        {t('BelgeFormu.VergiEkle')}
      </KasaDugme>

      {tevkifatGorunur && (
        <FormAlani etiket={t('BelgeFormu.Tevkifat')}>
          <KasaSecim
            olcu="form"
            aria-label={t('BelgeFormu.Tevkifat')}
            secenekler={[
              { deger: '', etiket: t('BelgeFormu.TevkifatYok') },
              ...vergi.tevkifatlar.map(x => ({ deger: x.kod, etiket: `${x.kod} ${x.ad} (${x.pay}/10)` })),
              ...(s.tevkifatKodu && !vergi.tevkifatlar.some(x => x.kod === s.tevkifatKodu) ? [{ deger: s.tevkifatKodu, etiket: s.tevkifatKodu }] : []),
            ]}
            deger={s.tevkifatKodu ?? ''}
            degisti={kod => {
              s.tevkifatKodu = kod.length === 0 ? null : kod
              degisti()
            }}
          />
        </FormAlani>
      )}

      {seriTakipli(s.takipYontemi) && (
        <FormAlani etiket={t('BelgeFormu.SeriNolar')}>
          <MetinKutusu
            etiket={t('BelgeFormu.SeriNolar')}
            ipucu="SN1, SN2…"
            deger={s.seriler}
            yaz={v => {
              s.seriler = v
              degisti()
            }}
          />
        </FormAlani>
      )}

      <BolumBasligi>{t('BelgeFormu.SatirOzeti')}</BolumBasligi>
      {(
        [
          ['BelgeFormu.BrutTutar', hesap?.brut],
          ['BelgeFormu.Iskonto', hesap?.iskonto.carp(-1)],
          ['BelgeFormu.Matrah', hesap?.matrah],
          ['BelgeFormu.EkVergi', hesap?.ekVergi],
          ['BelgeFormu.Kdv', hesap?.kdv],
          ['BelgeFormu.Tevkifat', hesap?.tevkifat.carp(-1)],
          ['BelgeFormu.Sutun.NetVergili', hesap?.netVergili],
        ] as const
      ).map(([a, d]) => (
        <OzetSatiri key={a} etiket={t(a)} deger={d ? paraGoster(d, para) : '—'} />
      ))}
    </div>
  )
}

// ── ödeme satırı ──────────────────────────────────────────────────────────────────────────────────

/** Ödeme bloğunun satırı (masaüstü Ticari `OdemeBlogu`): tip · hesap · açıklama · tutar · döviz · sil. */
function OdemeSatiri({ model, odeme: o, dovizAcik }: { model: BelgeModeli; odeme: FaturaOdemesi; dovizAcik: boolean }) {
  if (o.tip === ODEME_TIPI.Kapida) {
    // Kapıda ödeme seçenek değildir: yalnız okunan belgede, salt okunur "Kapıda ödeme — <kargo carisi>" satırı.
    return (
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', columnGap: 12, alignItems: 'center' }}>
        <span>{o.kargoCariAdi ? `${o.tip} — ${o.kargoCariAdi}` : o.tip}</span>
        <span style={{ fontFamily: 'var(--font-mono)' }}>{paraGoster(o.tutar, o.doviz)}</span>
        {dovizAcik && <span style={{ opacity: 0.7 }}>{o.doviz}</span>}
      </div>
    )
  }
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `120px minmax(0,2fr) minmax(0,1fr) 110px ${dovizAcik ? '72px ' : ''}auto`, columnGap: 6, alignItems: 'center' }}>
      <KasaSecim
        olcu="form"
        aria-label="Ödeme tipi"
        secenekler={ODEME_TIPLERI.map(x => ({ deger: x as string, etiket: x }))}
        deger={o.tip}
        degisti={v => model.odemeTipiYaz(o, v as OdemeTipi)}
      />
      <KasaSecim
        olcu="form"
        aria-label={t('BelgeFormu.HesapSec')}
        secenekler={[{ deger: '', etiket: t('BelgeFormu.HesapSec') }, ...model.tipHesaplari(o.tip).map(h => ({ deger: h.uid, etiket: h.ad }))]}
        deger={o.hesapUid}
        degisti={v => model.odemeHesabiYaz(o, v)}
      />
      <MetinKutusu
        ipucu={t('BelgeFormu.AciklamaKisa')}
        deger={o.aciklama}
        yaz={v => {
          o.aciklama = v
          model.odemeDegisti()
        }}
      />
      <KasaAlan
        olcu="form"
        aria-label="Ödeme tutarı"
        para={{
          deger: o.tutar.metin(),
          hane: 2,
          degerDegisti: d => {
            const p = d ? Para.oku(d) : Para.SIFIR
            o.tutar = p.negatifMi() ? Para.SIFIR : p
            model.odemeDegisti()
          },
        }}
      />
      {dovizAcik && (
        <KasaSecim
          olcu="form"
          aria-label={t('BelgeFormu.Sutun.Doviz')}
          secenekler={[...new Set([...model.dovizAdlari, o.doviz])].map(d => ({ deger: d, etiket: d }))}
          deger={o.doviz}
          degisti={v => {
            o.doviz = v
            model.odemeDegisti()
          }}
        />
      )}
      <SilDugmesi onClick={() => model.odemeSil(o)} />
    </div>
  )
}

// ── alt iskonto şeridi ────────────────────────────────────────────────────────────────────────────

/**
 * ALT İSKONTO şeridi (web `AltIskontoSeridi`): kayıt yoksa "Yok"; her kayıt "İsk N" (okunan artırım "Artırım") · % / ₺ · değer ·
 * SUNUCUNUN hesapladığı tutar · sil. Kaynaklı ya da set satırlı belgede düğme yerine neden yazılır (kayıt varsa kırmızı).
 */
function AltIskontoSeridi({ model }: { model: BelgeModeli }) {
  const engel = model.altIskontoEngeli
  let sira = 0
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 6 }}>
      <span style={{ fontWeight: 600 }}>{t('BelgeFormu.AltIskonto')}</span>
      {model.altIskontolar.length === 0 && <span style={{ opacity: 0.7 }}>{t('BelgeFormu.AltIskontoYok')}</span>}
      {model.altIskontolar.map((k: EvrakAltIskontosu) => {
        sira++
        const ad = k.artirim ? t('BelgeFormu.AltIskontoArtirim') : t('BelgeFormu.AltIskontoSira', String(sira))
        const tutar = model.altIskontoTutari(k)
        return (
          <div key={k.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={k.artirim ? { fontWeight: 600, color: 'var(--tb-warning)' } : undefined}>{ad}</span>
            <KasaSecim
              olcu="form"
              aria-label={`${ad} %/₺`}
              style={{ width: 64 }}
              secenekler={[{ deger: true, etiket: '%' }, { deger: false, etiket: '₺' }]}
              deger={k.oranli}
              degisti={v => {
                k.oranli = v
                model.altIskontoDegisti()
              }}
            />
            <KasaAlan
              olcu="form"
              aria-label={ad}
              kutuStili={{ width: 100 }}
              para={{
                deger: k.deger.metin(),
                hane: 2,
                degerDegisti: d => {
                  const p = d ? Para.oku(d) : Para.SIFIR
                  k.deger = p.negatifMi() ? Para.SIFIR : p
                  model.altIskontoDegisti()
                },
              }}
            />
            <span style={{ fontFamily: 'var(--font-mono)' }}>{tutar && tutar.pozitifMi() ? (k.artirim ? '+' : '−') + paraGoster(tutar, model.meta.para) : ''}</span>
            <SilDugmesi boyut={40} title={t('BelgeFormu.AltIskontoSil')} onClick={() => model.altIskontoSil(k)} />
          </div>
        )
      })}
      {engel ? (
        <span style={{ maxWidth: 520, color: model.altIskontolar.length > 0 ? 'var(--tb-danger)' : undefined, opacity: model.altIskontolar.length > 0 ? 1 : 0.7 }}>{engel}</span>
      ) : (
        <FormDugmesi metin={t('BelgeFormu.AltIskontoEkle')} simge={KasaSimgeleri.Arti} onClick={() => model.altIskontoEkle()} />
      )}
    </div>
  )
}
