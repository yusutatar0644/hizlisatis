// Ayar pencerelerinin ortak parçaları (AyarFormu.cs): rozetli başlık, kenarlı bölümler,
// anahtar satırı, satır tablosu, ileti bandı ve sağda İptal / Kaydet. Hızlı Satış'ın
// form ölçüleriyle aynıdır; renkler tema belirteçlerindendir.
import { useState, type CSSProperties, type ReactNode } from 'react'
import {
  Anahtar,
  Diyalog,
  EylemDugmesi,
  KasaAlan,
  KasaSecim,
  MesgulKatmani,
  OnayKutusu,
  ONEM_RENGI,
  ONEM_SIMGESI,
  ONEM_ZEMINI,
  SetDugme,
  Simge,
  KasaSimgeleri,
  type Onem,
  type SimgeAdi,
} from '@/bilesen'
import { t } from '@/metin'
import type { Bant } from './ayar-pencere'

const KENAR = '1px solid var(--tb-border)'

/** Web DialogHeader: açık zeminli yuvarlak simge, kalın başlık, altında soluk açıklama. */
export function AyarBasligi({ simge, baslik, aciklama, sag }: { simge: SimgeAdi; baslik: string; aciklama?: ReactNode; sag?: ReactNode }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', columnGap: 14, alignItems: 'center', marginBottom: 16 }}>
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: 10,
          background: 'color-mix(in srgb, #059669 12%, transparent)',
          color: '#059669',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Simge ad={simge} boyut={22} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <div style={{ fontSize: 20, fontWeight: 600 }}>{baslik}</div>
        {aciklama != null && <Soluk punto={14}>{aciklama}</Soluk>}
      </div>
      {sag}
    </div>
  )
}

export function Soluk({ children, punto = 13, style }: { children: ReactNode; punto?: number; style?: CSSProperties }) {
  return <div style={{ fontSize: punto, opacity: 0.7, overflowWrap: 'anywhere', ...style }}>{children}</div>
}

/** Bölümün büyük harfli soluk başlığı (web uppercase tracking-wider). */
export function UstBaslik({ children }: { children: string }) {
  return <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: 1, opacity: 0.65 }}>{children.toLocaleUpperCase('tr-TR')}</div>
}

/** Web `rounded-lg border p-4` bölümü. */
export function AyarBolumu({ children, id, style }: { children: ReactNode; id?: string; style?: CSSProperties }) {
  return (
    <section id={id} style={{ border: KENAR, borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', gap: 12, ...style }}>
      {children}
    </section>
  )
}

/** Çerçeveli satır: solda ad ve açıklama, sağda denetim (Sistem Parametreleri). */
export function AyarSatiri({ ad, aciklama, children }: { ad: string; aciklama?: ReactNode; children: ReactNode }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', columnGap: 16, alignItems: 'center', border: KENAR, borderRadius: 10, padding: '10px 12px' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <div style={{ fontSize: 15 }}>{ad}</div>
        {aciklama != null && <Soluk>{aciklama}</Soluk>}
      </div>
      <div>{children}</div>
    </div>
  )
}

/** Etiketli form alanı (TbFormField); zorunluysa yıldız. */
export function FormAlani({ etiket, zorunlu, children, style }: { etiket: string; zorunlu?: boolean; children: ReactNode; style?: CSSProperties }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, ...style }}>
      <span style={{ fontSize: 12, color: 'var(--tb-text-secondary)' }}>
        {etiket}
        {zorunlu && <span style={{ color: 'var(--tb-danger)' }}> *</span>}
      </span>
      {children}
    </label>
  )
}

/** Metin kutusu (kasaFormAlan, 40 px). `esAralikli` kod/numara alanlarında. */
export function Kutu({
  deger,
  degisti,
  esAralikli,
  ...kalan
}: {
  deger: string
  degisti: (d: string) => void
  esAralikli?: boolean
  ipucu?: string
  disabled?: boolean
  type?: string
  maxLength?: number
  inputMode?: 'text' | 'numeric' | 'decimal' | 'email' | 'tel'
  autoFocus?: boolean
  'data-ilk-odak'?: string
  style?: CSSProperties
  'aria-label'?: string
}) {
  return <KasaAlan olcu="form" value={deger} onChange={(e) => degisti(e.target.value)} style={{ fontFamily: esAralikli ? 'var(--font-mono)' : undefined, ...kalan.style }} {...kalan} />
}

/** Çok satırlı alan (adres). */
export function CokSatirliKutu({ deger, degisti, yukseklik = 64 }: { deger: string; degisti: (d: string) => void; yukseklik?: number }) {
  return (
    <textarea
      value={deger}
      onChange={(e) => degisti(e.target.value)}
      style={{
        height: yukseklik,
        resize: 'none',
        padding: '8px 12px',
        borderRadius: 8,
        fontSize: 15,
        border: '1px solid var(--tb-control-border)',
        background: 'var(--tb-input)',
        color: 'inherit',
      }}
    />
  )
}

/** Açılır seçim (kasaFormAlan ComboBox). */
export function Secici<T extends string | number>({
  deger,
  degisti,
  secenekler,
  genislik,
  disabled,
}: {
  deger: T | null
  degisti: (d: T) => void
  secenekler: readonly { deger: T; etiket: string }[]
  genislik?: number
  disabled?: boolean
}) {
  return <KasaSecim olcu="form" secenekler={secenekler} deger={deger} degisti={degisti} disabled={disabled} style={genislik ? { width: genislik } : undefined} />
}

export function AnahtarKutusu({ acik, degisti, disabled }: { acik: boolean; degisti: (a: boolean) => void; disabled?: boolean }) {
  return <Anahtar acik={acik} degisti={degisti} disabled={disabled} />
}

export { OnayKutusu }

/** Tablonun satır kutusu; sütunlar her satırda aynı `kolonlar` tanımıyla hizalanır. */
export function AyarTablosu({
  kolonlar,
  basliklar,
  children,
  bos,
  yukseklik,
}: {
  kolonlar: string
  basliklar: readonly { metin: string; sag?: boolean }[]
  children: ReactNode
  bos?: string
  yukseklik?: number
}) {
  return (
    <div style={{ border: KENAR, borderRadius: 10, overflow: 'hidden' }}>
      <div style={{ display: 'grid', gridTemplateColumns: kolonlar, columnGap: 8, padding: '9px 12px', borderBottom: KENAR, background: 'color-mix(in srgb, #94A3B8 8%, transparent)' }}>
        {basliklar.map((b, i) => (
          <div key={i} style={{ fontSize: 12, fontWeight: 600, letterSpacing: 0.5, opacity: 0.65, textAlign: b.sag ? 'right' : 'left' }}>
            {b.metin.toLocaleUpperCase('tr-TR')}
          </div>
        ))}
      </div>
      <div style={{ maxHeight: yukseklik, overflowY: yukseklik ? 'auto' : undefined }}>
        {children}
        {bos && <div style={{ padding: '40px 16px', textAlign: 'center', fontSize: 14, opacity: 0.7 }}>{bos}</div>}
      </div>
    </div>
  )
}

export function TabloSatiri({ kolonlar, children, son, secili, onClick, onDoubleClick }: { kolonlar: string; children: ReactNode; son?: boolean; secili?: boolean; onClick?: () => void; onDoubleClick?: () => void }) {
  return (
    <div
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      style={{
        display: 'grid',
        gridTemplateColumns: kolonlar,
        columnGap: 8,
        alignItems: 'center',
        padding: '8px 12px',
        borderBottom: son ? 'none' : KENAR,
        background: secili ? 'var(--tb-grid-row-selected)' : undefined,
        cursor: onClick ? 'pointer' : undefined,
      }}
    >
      {children}
    </div>
  )
}

/** İleti bandı (TbMessageBar). */
export function BantKutusu({ bant, kapat }: { bant: Bant | null; kapat: () => void }) {
  if (!bant) return null
  const onem: Onem = bant.onem
  return (
    <div
      role={onem === 'hata' ? 'alert' : 'status'}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '8px 12px',
        margin: '0 0 8px',
        borderRadius: 6,
        border: `1px solid ${ONEM_RENGI[onem]}`,
        background: ONEM_ZEMINI[onem],
        flex: 'none',
      }}
    >
      <span style={{ color: ONEM_RENGI[onem], display: 'flex' }}>
        <Simge ad={ONEM_SIMGESI[onem]} boyut={16} />
      </span>
      <span style={{ flex: 1, fontSize: 'var(--tb-font-size-m)', overflowWrap: 'anywhere' }}>{bant.mesaj}</span>
      <button type="button" aria-label={t('tb.Common.Close')} onClick={kapat} style={{ display: 'flex', opacity: 0.7 }}>
        <Simge ad="Close" boyut={14} />
      </button>
    </div>
  )
}

/** Sağa yaslı İptal / Kaydet (pencerenin hazır alt şeridi yerine; kasa kart formlarıyla aynı). */
export function AyarAlti({ vazgec, kaydet, kaydetEtkin = true, kaydetMetni, ek }: { vazgec: () => void; kaydet: () => void; kaydetEtkin?: boolean; kaydetMetni?: string; ek?: ReactNode }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16, flex: 'none' }}>
      {ek}
      <EylemDugmesi simge={KasaSimgeleri.Kapat} metin={t('tb.Common.Cancel')} onClick={vazgec} style={{ height: 44, minWidth: 120 }} />
      <EylemDugmesi simge={KasaSimgeleri.Sec} metin={kaydetMetni ?? t('tb.Common.Save')} tur="onay" onClick={kaydet} disabled={!kaydetEtkin} style={{ height: 44, minWidth: 140 }} />
    </div>
  )
}

/**
 * Özellik ızgarası pencerelerinin alt şeridi (Hızlı Satış TbDialogWindow): çökük zeminli, üstü çizgili
 * şerit; sağda setin düz İptal ve vurgulu Kaydet düğmeleri (26 px). Diyalog'un 14/16 dolgusunu aşar.
 */
export function AyarAltiTb({ vazgec, kaydet, kaydetEtkin = true, kaydetMetni }: { vazgec: () => void; kaydet: () => void; kaydetEtkin?: boolean; kaydetMetni?: string }) {
  return (
    <div
      style={{
        flex: 'none',
        margin: '12px -16px -14px',
        padding: '10px 16px',
        display: 'flex',
        justifyContent: 'flex-end',
        gap: 8,
        background: 'var(--tb-surface-sunken)',
        borderTop: '1px solid var(--tb-divider)',
      }}
    >
      <SetDugme style={{ minWidth: 84 }} onClick={vazgec}>
        {t('tb.Common.Cancel')}
      </SetDugme>
      <SetDugme tur="vurgu" style={{ minWidth: 84 }} disabled={!kaydetEtkin} onClick={kaydet}>
        {kaydetMetni ?? t('tb.Common.Save')}
      </SetDugme>
    </div>
  )
}

/**
 * Pencere çerçevesi: Diyalog + ileti bandı + meşgul örtüsü. Sunucu işi sürerken pencere
 * kapanmaz (Esc ve İptal yok sayılır) — sonucu okuyacak kimse kalmazdı.
 */
export function AyarCercevesi({
  baslik,
  genislik,
  yukseklik,
  enAzGenislik,
  enAzYukseklik,
  bant,
  bantKapat,
  mesgul,
  vazgec,
  kabul,
  dugmeler,
  tamamEtkin,
  tamamMetni,
  iptalMetni,
  altIcerik,
  altSerit,
  kaydir = true,
  children,
}: {
  baslik: string
  genislik: number
  yukseklik?: number
  enAzGenislik?: number
  enAzYukseklik?: number
  bant: Bant | null
  bantKapat: () => void
  mesgul: boolean
  vazgec: () => void
  kabul?: () => void
  dugmeler?: { tamam?: boolean; iptal?: boolean; uygula?: boolean }
  tamamEtkin?: boolean
  tamamMetni?: string
  iptalMetni?: string
  altIcerik?: ReactNode
  altSerit?: boolean
  kaydir?: boolean
  children: ReactNode
}) {
  return (
    <Diyalog
      acik
      cerceve="pencere"
      olcu="sabit"
      baslik={baslik}
      genislik={genislik}
      yukseklik={yukseklik}
      enAzGenislik={enAzGenislik}
      enAzYukseklik={enAzYukseklik}
      dugmeler={dugmeler ?? {}}
      altSerit={altSerit ?? !!dugmeler}
      tamamEtkin={tamamEtkin}
      tamamMetni={tamamMetni}
      iptalMetni={iptalMetni}
      altIcerik={altIcerik}
      kabul={mesgul ? undefined : kabul}
      vazgec={() => {
        if (!mesgul) vazgec()
      }}
      kaydir={kaydir}
    >
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
        <BantKutusu bant={bant} kapat={bantKapat} />
        {children}
        <MesgulKatmani gorunur={mesgul} />
      </div>
    </Diyalog>
  )
}

/**
 * Küçük eylem düğmesi: Hızlı Satış'ın pencere düğmesi (ArkaOfisDialog.Dugme): setin düz düğmesi,
 * en az 96 px, yalnız metin; onay vurgu (mavi), silme tehlike (kırmızı) olur. Simge çizilmez.
 */
export function KucukEylem({ simge, metin, onClick, tur, disabled, title }: { simge?: SimgeAdi; metin?: string; onClick: () => void; tur?: 'onay' | 'silme' | 'normal'; disabled?: boolean; title?: string }) {
  const turu = tur === 'onay' ? 'vurgu' : tur === 'silme' ? 'tehlike' : 'varsayilan'
  return (
    <SetDugme tur={turu} onClick={onClick} disabled={disabled} title={title} aria-label={metin || title} style={{ minWidth: metin ? 96 : 32 }}>
      {metin || (simge ? <Simge ad={simge} boyut={16} /> : null)}
    </SetDugme>
  )
}

/** Birden çok durumu bir kutuya: kategorili, adlı, açıklamalı özellik ızgarası (TbPropertyGrid). */
export interface OzellikSatiri {
  anahtar: string
  ad: string
  kategori: string
  aciklama?: string
  denetim: ReactNode
}

export function OzellikIzgarasi({ satirlar, kategoriAdi, baslik }: { satirlar: readonly OzellikSatiri[]; kategoriAdi?: (k: string) => string; baslik?: string }) {
  const [odak, setOdak] = useState<string | null>(null)
  const [kategorili, setKategorili] = useState(true)
  const [arama, setArama] = useState('')
  const [kapali, setKapali] = useState<readonly string[]>([])
  const sorgu = arama.trim().toLocaleLowerCase('tr-TR')
  const gorunen = satirlar.filter((s) => sorgu.length === 0 || s.ad.toLocaleLowerCase('tr-TR').includes(sorgu))
  const kategoriler: string[] = []
  if (kategorili) for (const s of gorunen) if (!kategoriler.includes(s.kategori)) kategoriler.push(s.kategori)
  const seciliSatir = satirlar.find((s) => s.anahtar === odak)
  const siralama = (a: OzellikSatiri, b: OzellikSatiri) => a.ad.localeCompare(b.ad, 'tr-TR')
  const satirCiz = (s: OzellikSatiri) => (
    <div
      key={s.anahtar}
      onFocusCapture={() => setOdak(s.anahtar)}
      data-ozellik={s.anahtar}
      style={{ display: 'grid', gridTemplateColumns: '115px 1fr', columnGap: 6, alignItems: 'center', padding: '2px 6px', minHeight: 28, borderBottom: '1px solid var(--tb-divider)', background: odak === s.anahtar ? 'var(--tb-surface-sunken)' : undefined }}
    >
      <div style={{ fontSize: 'var(--tb-font-size-m)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={s.ad}>
        {s.ad}
      </div>
      <div>{s.denetim}</div>
    </div>
  )
  const arac: CSSProperties = { width: 26, height: 26, padding: 0, minWidth: 26 }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, border: '1px solid var(--tb-border)', background: 'var(--tb-surface)' }}>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 4, padding: 4 }}>
        <button type="button" className="tb-dugme" data-tur={kategorili ? 'vurgu' : 'sade'} title={t('tb.PropertyGrid.Categorized')} aria-pressed={kategorili} onClick={() => setKategorili(true)} style={arac}>
          <Simge ad="FormatListBulletedSquare" boyut={16} />
        </button>
        <button type="button" className="tb-dugme" data-tur={!kategorili ? 'vurgu' : 'sade'} title={t('tb.PropertyGrid.Alphabetical')} aria-pressed={!kategorili} onClick={() => setKategorili(false)} style={arac}>
          <Simge ad="SortAscending" boyut={16} />
        </button>
        <div style={{ position: 'relative', flex: 1 }}>
          <span style={{ position: 'absolute', left: 6, top: 5, display: 'flex', color: 'var(--tb-text-secondary)' }}>
            <Simge ad="Magnify" boyut={16} />
          </span>
          <input
            value={arama}
            onChange={(e) => setArama(e.target.value)}
            placeholder={t('tb.PropertyGrid.Search')}
            aria-label={t('tb.PropertyGrid.Search')}
            style={{ width: '100%', boxSizing: 'border-box', height: 26, padding: '0 8px 0 28px', border: '1px solid var(--tb-control-border)', borderRadius: 'var(--tb-radius-m)', background: 'var(--tb-input)', color: 'var(--tb-text-primary)', fontSize: 'var(--tb-font-size-l)', fontFamily: "'Inter', sans-serif" }}
          />
        </div>
      </div>
      {baslik && (
        <div style={{ flex: 'none', padding: '3px 6px', fontSize: 'var(--tb-font-size-m)', color: 'var(--tb-text-secondary)', background: 'var(--tb-surface-sunken)', borderTop: '1px solid var(--tb-divider)' }}>{baslik}</div>
      )}
      <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
        {kategorili
          ? kategoriler.map((k) => {
              const acik = !kapali.includes(k)
              return (
                <div key={k}>
                  {k && (
                    <button
                      type="button"
                      onClick={() => setKapali((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]))}
                      aria-expanded={acik}
                      style={{ display: 'flex', alignItems: 'center', gap: 4, width: '100%', padding: '3px 6px', fontSize: 'var(--tb-font-size-l)', fontWeight: 600, background: 'var(--tb-surface)', borderBottom: '1px solid var(--tb-divider)', textAlign: 'left' }}
                    >
                      <Simge ad={acik ? 'ChevronDown' : 'ChevronRight'} boyut={14} />
                      {kategoriAdi ? kategoriAdi(k) : k}
                    </button>
                  )}
                  {acik && gorunen.filter((s) => s.kategori === k).map(satirCiz)}
                </div>
              )
            })
          : [...gorunen].sort(siralama).map(satirCiz)}
      </div>
      <div style={{ flex: 'none', minHeight: 44, padding: '4px 8px', background: 'var(--tb-surface-sunken)', borderTop: '1px solid var(--tb-divider)', fontSize: 'var(--tb-font-size-m)', color: 'var(--tb-text-secondary)' }}>
        {seciliSatir && <div style={{ fontWeight: 600, color: 'var(--tb-text-primary)' }}>{seciliSatir.ad}</div>}
        {seciliSatir?.aciklama ?? ''}
      </div>
    </div>
  )
}
