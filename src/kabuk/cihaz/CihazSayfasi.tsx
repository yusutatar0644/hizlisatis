// Cihaz ayar pencerelerinin ortak yüzü (Hızlı Satış YaziciAyarlariPenceresi / TeraziAyarlariPenceresi):
// 34 px başlık şeridi (simge + başlık, sağda "Ayarları Kaydet"), tuval zemininde kenarlı kartlar,
// altta sürüm durum çubuğu. Alanlar setin 26 px denetimleridir (etiket üstte, 11 px soluk).
import type { CSSProperties, InputHTMLAttributes, ReactNode } from 'react'
import { Diyalog, Simge } from '@/bilesen'
import { t } from '@/metin'
import { useSurum } from '@/kabuk/giris/surum-kanca'
import { BantKutusu } from '../ayarlar/ortak/AyarFormu'
import type { Bant } from '../ayarlar/ortak/ayar-pencere'

export function CihazSayfasi({
  baslik,
  simge,
  genislik,
  yukseklik,
  enAzGenislik,
  enAzYukseklik,
  bant,
  bantKapat,
  mesgul,
  kapat,
  kaydet,
  kaydetEtkin,
  children,
}: {
  baslik: string
  simge: string
  genislik: number
  yukseklik: number
  enAzGenislik?: number
  enAzYukseklik?: number
  bant: Bant | null
  bantKapat: () => void
  mesgul: boolean
  kapat: () => void
  kaydet: () => void
  kaydetEtkin: boolean
  children: ReactNode
}) {
  const surum = useSurum()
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
      dugmeler={{}}
      altSerit={false}
      dolgu="0"
      kaydir={false}
      vazgec={() => {
        if (!mesgul) kapat()
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, background: 'var(--tb-canvas)' }}>
        <div
          style={{ flex: 'none', height: 34, display: 'flex', alignItems: 'center', padding: '0 6px 0 12px', gap: 8, background: 'var(--tb-toolbar)', borderBottom: '1px solid var(--tb-divider)', fontSize: 'var(--tb-font-size-l)' }}
        >
          <Simge ad={simge} boyut={16} />
          <div style={{ flex: 1, fontWeight: 600, color: 'var(--tb-text-secondary)' }}>{baslik}</div>
          <button type="button" className="tb-dugme" data-tur="sade" disabled={!kaydetEtkin || mesgul} onClick={kaydet} style={{ fontWeight: 600 }}>
            <Simge ad="ContentSaveOutline" boyut={16} />
            {t('Cmd.Ayar.Kaydet')}
          </button>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <BantKutusu bant={bant} kapat={bantKapat} />
          {children}
        </div>
        <div style={{ flex: 'none', height: 24, display: 'flex', alignItems: 'center', padding: '0 8px', background: 'var(--tb-status-bar)', borderTop: '1px solid var(--tb-divider)', fontSize: 'var(--tb-font-size-s)', color: 'var(--tb-text-secondary)' }}>
          {t('Uygulama.Ad')} {surum}
        </div>
      </div>
    </Diyalog>
  )
}

/** Kenarlı kart: üstte simgeli başlık şeridi, altında 12 px dolgulu içerik (TbToolPanel). */
export function CihazKarti({ baslik, simge, children, ...kalan }: { baslik: string; simge: string; children: ReactNode } & { 'aria-label'?: string }) {
  return (
    <section {...kalan} style={{ flex: 'none', background: 'var(--tb-surface)', border: '1px solid var(--tb-border)', borderRadius: 'var(--tb-radius-m)', overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, height: 26, padding: '0 8px', background: 'var(--tb-surface-sunken)', borderBottom: '1px solid var(--tb-border)', fontSize: 'var(--tb-font-size-m)', fontWeight: 600, color: 'var(--tb-text-secondary)' }}>
        <Simge ad={simge} boyut={14} />
        {baslik}
      </div>
      <div style={{ padding: 12 }}>{children}</div>
    </section>
  )
}

const DENETIM: CSSProperties = {
  height: 26,
  boxSizing: 'border-box',
  padding: '0 8px',
  border: '1px solid var(--tb-control-border)',
  borderRadius: 'var(--tb-radius-m)',
  background: 'var(--tb-input)',
  color: 'var(--tb-text-primary)',
  fontFamily: "'Inter', sans-serif",
  fontSize: 'var(--tb-font-size-l)',
  minWidth: 0,
  width: '100%',
}

/** Etiket üstte (11 px, soluk), denetim altta. */
export function TbAlan({ etiket, genislik, children, style }: { etiket?: string; genislik?: number; children: ReactNode; style?: CSSProperties }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', width: genislik, minWidth: 0, ...style }}>
      {etiket !== undefined && <span style={{ fontSize: 'var(--tb-font-size-s)', color: 'var(--tb-text-secondary)', marginBottom: 3 }}>{etiket}</span>}
      {children}
    </label>
  )
}

export function TbKutu({ deger, degisti, mono, ...kalan }: { deger: string; degisti: (d: string) => void; mono?: boolean } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return <input {...kalan} value={deger} onChange={(e) => degisti(e.target.value)} style={{ ...DENETIM, fontFamily: mono ? 'var(--font-mono, monospace)' : DENETIM.fontFamily, ...kalan.style }} />
}

export function TbSecim<T extends string | number>({ deger, degisti, secenekler }: { deger: T | null; degisti: (d: T) => void; secenekler: readonly { deger: T; etiket: string }[] }) {
  return (
    <select
      value={deger === null ? '' : String(deger)}
      onChange={(e) => {
        const s = secenekler.find((x) => String(x.deger) === e.target.value)
        if (s) degisti(s.deger)
      }}
      style={DENETIM}
    >
      {deger === null && <option value="" />}
      {secenekler.map((s) => (
        <option key={String(s.deger)} value={String(s.deger)}>
          {s.etiket}
        </option>
      ))}
    </select>
  )
}

/** Araç çubuğu düğmesi: simge + metin, çerçevesiz. */
export function TbArac({ simge, metin, onClick, disabled, title }: { simge?: string; metin: string; onClick: () => void; disabled?: boolean; title?: string }) {
  return (
    <button type="button" className="tb-dugme" data-tur="sade" onClick={onClick} disabled={disabled} title={title}>
      {simge && <Simge ad={simge} boyut={16} />}
      {metin}
    </button>
  )
}
