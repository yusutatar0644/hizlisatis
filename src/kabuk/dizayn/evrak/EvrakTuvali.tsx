// EVRAK TUVALİ (Hızlı Satış `EvrakTasarimYuzeyi` + tuvalin bant şeritleri) — beyaz kâğıtta sırayla
// Belge Başlığı, Kalem Tablosu, Toplamlar ve Dipnot. Her bandın üstünde seçim şeridi (ad · yükseklik)
// durur; bant yüzeyi 5 mm noktalı ızgara üzerinde öğeleri BASILAN çıktıyla aynı motorla çizer
// (`bantIcHtml`). Seçili öğe vurgulu çerçeve ve sekiz tutamaç alır; sürükleme taşır, tutamaç
// boyutlandırır. Tablo yüzeyi başlık + üç örnek satırı gösterir; tıklanan kolon seçilir.
// Ölçek 1 mm = 96/25,4 px × yakınlıktır. Durum gövdededir (`EvrakTasarimcisi`), tuval yalnız çizer.
import { EVRAK_BANTLARI, mmSayi, TABLO, type EvrakSecimi, type EvrakTasarimcisi } from '@/govde/dizayn/evrak-tasarimcisi'
import { bantIcHtml, kalemSatirHtml, tabloBaslikHtml, type EvrakVerisi } from '@/govde/evrak/render'
import type { BantAd, EvrakElemani } from '@/govde/evrak/tasarim'
import { useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { buyuk, td } from '../ortak/metin'

/** 1 mm kaç px (yakınlık 1'de) — `PxMm`. */
export const PX_MM = 96 / 25.4

const TUTAMAC = 8
const EN_AZ_ISABET = 6
const ALT_PAY = 16
const ORNEK_SATIR = 3
const TUTAMACLAR: readonly { ad: string; x: number; y: number }[] = [
  { ad: 'nw', x: 0, y: 0 },
  { ad: 'n', x: 0.5, y: 0 },
  { ad: 'ne', x: 1, y: 0 },
  { ad: 'e', x: 1, y: 0.5 },
  { ad: 'se', x: 1, y: 1 },
  { ad: 's', x: 0.5, y: 1 },
  { ad: 'sw', x: 0, y: 1 },
  { ad: 'w', x: 0, y: 0.5 },
]
const IMLEC: Record<string, string> = { nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize' }

/** 5 mm noktalı ızgara (rgba(15,23,42,31/255), yarıçap 0,6). */
function izgaraZemini(olcek: number): CSSProperties {
  const adim = 5 * olcek
  return {
    backgroundColor: '#ffffff',
    backgroundImage: 'radial-gradient(circle, rgba(15,23,42,0.12) 0.6px, transparent 0.7px)',
    backgroundSize: `${adim}px ${adim}px`,
    backgroundPosition: '0 0',
  }
}

function cerceve(secili: boolean): CSSProperties {
  return secili
    ? { outline: '2px solid color-mix(in srgb, var(--tb-accent) 60%, transparent)', outlineOffset: -2 }
    : { outline: '1px solid color-mix(in srgb, var(--tb-text-secondary) 30%, transparent)', outlineOffset: -1 }
}

function yerel(e: ReactPointerEvent<HTMLElement>): { x: number; y: number } {
  const r = e.currentTarget.getBoundingClientRect()
  return { x: e.clientX - r.left, y: e.clientY - r.top }
}

function kutuPx(el: EvrakElemani, o: number): { x: number; y: number; w: number; h: number } {
  const w = Math.max(el.w * o, EN_AZ_ISABET)
  const h = Math.max(el.h * o, EN_AZ_ISABET)
  // İnce öğe (çizgi) isabet kutusu ortalanır.
  return { x: el.x * o - (w - el.w * o) / 2, y: el.y * o - (h - el.h * o) / 2, w, h }
}

function isabet(elemanlar: readonly EvrakElemani[], p: { x: number; y: number }, o: number): EvrakElemani | null {
  for (let i = elemanlar.length - 1; i >= 0; i--) {
    const el = elemanlar[i]!
    const k = kutuPx(el, o)
    if (p.x >= k.x && p.x <= k.x + k.w && p.y >= k.y && p.y <= k.y + k.h) return el
  }
  return null
}

function tutamacBul(el: EvrakElemani, p: { x: number; y: number }, o: number): string | null {
  const yari = TUTAMAC / 2 + 1
  for (const t of TUTAMACLAR) {
    const x = (el.x + el.w * t.x) * o
    const y = (el.y + el.h * t.y) * o
    if (Math.abs(p.x - x) <= yari && Math.abs(p.y - y) <= yari) return t.ad
  }
  return null
}

interface BantSeridiOzellikleri {
  ad: string
  yukMm: number | null
  secili: boolean
  genislik: number
  sec: () => void
  disabled: boolean
}

/** Bandın seçim şeridi: büyük harfli ad, sağda yükseklik. */
function BantSeridi({ ad, yukMm, secili, genislik, sec, disabled }: BantSeridiOzellikleri) {
  return (
    <button
      type="button"
      data-bant-seridi
      disabled={disabled}
      onClick={sec}
      style={{
        display: 'flex',
        alignItems: 'center',
        width: genislik,
        padding: '2px 8px',
        border: 0,
        borderRadius: 0,
        cursor: disabled ? 'default' : 'pointer',
        background: secili ? 'var(--tb-accent)' : 'var(--tb-accent-subtle)',
        color: secili ? 'var(--tb-text-on-accent, #fff)' : 'var(--tb-text-primary)',
        boxSizing: 'border-box',
      }}
    >
      <span style={{ fontSize: 10, fontWeight: 700 }}>{buyuk(ad)}</span>
      {yukMm !== null && <span style={{ marginLeft: 'auto', fontSize: 10 }}>{mmSayi(yukMm)} mm</span>}
    </button>
  )
}

interface YuzeyOrtak {
  m: EvrakTasarimcisi
  olcek: number
  ornek: EvrakVerisi
  saltOkunur: boolean
  odakla: () => void
}

/** Elemanlı bandın yüzeyi: ızgara, öğeler, seçim çerçevesi ve tutamaçlar; sürükleme. */
function BantYuzeyi({ m, olcek, ornek, saltOkunur, odakla, bant }: YuzeyOrtak & { bant: BantAd }) {
  const t = m.tasarim
  const b = t.bantlar[bant]
  const icerik = m.icerikGenisligi
  const surukleme = useRef<{ x: number; y: number } | null>(null)
  const [uzerinde, setUzerinde] = useState<string | null>(null)
  const [imlec, setImlec] = useState('default')
  const secili = m.seciliBant === bant
  const seciliEl = secili ? m.secili : null

  const bas = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (saltOkunur || e.button !== 0) return
    odakla()
    const p = yerel(e)
    const tutamac = seciliEl ? tutamacBul(seciliEl, p, olcek) : null
    let basladi = false
    if (seciliEl && tutamac) basladi = m.surukleBasla(bant, seciliEl.id, 'boyut', tutamac)
    else {
      const el = isabet(b.elemanlar, p, olcek)
      if (el) basladi = m.surukleBasla(bant, el.id, 'tasi')
      else m.bantSec(bant)
    }
    if (basladi) {
      surukleme.current = p
      e.currentTarget.setPointerCapture?.(e.pointerId)
    }
    e.preventDefault()
  }

  const hareket = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (saltOkunur) return
    const p = yerel(e)
    const s = surukleme.current
    if (s) {
      m.surukleHareket((p.x - s.x) / olcek, (p.y - s.y) / olcek)
      return
    }
    const tutamac = seciliEl ? tutamacBul(seciliEl, p, olcek) : null
    const el = isabet(b.elemanlar, p, olcek)
    setUzerinde(el?.id ?? null)
    setImlec(tutamac ? (IMLEC[tutamac] ?? 'default') : el ? 'move' : 'default')
  }

  const birak = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!surukleme.current) return
    surukleme.current = null
    e.currentTarget.releasePointerCapture?.(e.pointerId)
    m.surukleBitir()
  }

  const hover = uzerinde !== null && uzerinde !== seciliEl?.id ? b.elemanlar.find((x) => x.id === uzerinde) : undefined

  return (
    <div
      data-bant={bant}
      onPointerDown={bas}
      onPointerMove={hareket}
      onPointerUp={birak}
      onPointerCancel={birak}
      onPointerLeave={() => setUzerinde(null)}
      style={{ position: 'relative', width: icerik * olcek, height: b.yukMm * olcek, overflow: 'hidden', cursor: imlec, touchAction: 'none', ...izgaraZemini(olcek), ...cerceve(secili) }}
    >
      <div
        style={{ position: 'absolute', left: 0, top: 0, width: `${icerik}mm`, height: `${b.yukMm}mm`, transform: `scale(${olcek / PX_MM})`, transformOrigin: '0 0', pointerEvents: 'none' }}
        dangerouslySetInnerHTML={{ __html: bantIcHtml(b.elemanlar, ornek.alanlar) }}
      />
      {hover && (
        <div
          style={{
            position: 'absolute',
            left: hover.x * olcek,
            top: hover.y * olcek,
            width: hover.w * olcek,
            height: hover.h * olcek,
            outline: '1px solid color-mix(in srgb, var(--tb-accent) 50%, transparent)',
            pointerEvents: 'none',
          }}
        />
      )}
      {seciliEl && (
        <div data-secili-eleman={seciliEl.id} style={{ position: 'absolute', left: seciliEl.x * olcek, top: seciliEl.y * olcek, width: seciliEl.w * olcek, height: seciliEl.h * olcek, outline: '1px solid var(--tb-accent)', pointerEvents: 'none' }}>
          {TUTAMACLAR.map((h) => (
            <div
              key={h.ad}
              style={{
                position: 'absolute',
                left: seciliEl.w * olcek * h.x - TUTAMAC / 2,
                top: seciliEl.h * olcek * h.y - TUTAMAC / 2,
                width: TUTAMAC,
                height: TUTAMAC,
                background: '#ffffff',
                border: '1px solid var(--tb-accent)',
                borderRadius: 1.5,
                boxSizing: 'border-box',
              }}
            />
          ))}
        </div>
      )}
    </div>
  )
}

/** Kalem tablosu yüzeyi: başlık + üç örnek satır; tıklanan kolon seçilir, boş yer tabloyu seçer. */
function TabloYuzeyi({ m, olcek, ornek, saltOkunur, odakla }: YuzeyOrtak) {
  const t = m.tasarim
  const icerik = m.icerikGenisligi
  const tablo = t.tablo
  const yukMm = tablo.baslikYukMm + ORNEK_SATIR * tablo.satirYukMm
  const secili = m.seciliBant === TABLO
  const html = tabloBaslikHtml(t) + ornek.kalemler.slice(0, ORNEK_SATIR).map((k) => kalemSatirHtml(t, k)).join('')
  // Seçili kolonun konumu.
  let x = 0
  let seciliKolon: { x: number; w: number } | null = null
  for (const k of tablo.kolonlar) {
    if (k.id === m.seciliKolonId) seciliKolon = { x, w: k.genislikMm }
    x += k.genislikMm
  }

  const bas = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (saltOkunur || e.button !== 0) return
    odakla()
    const p = yerel(e)
    const mmX = p.x / olcek
    let bas = 0
    let bulunan: string | null = null
    if (p.y <= yukMm * olcek) {
      for (const k of tablo.kolonlar) {
        if (mmX >= bas && mmX < bas + k.genislikMm) {
          bulunan = k.id
          break
        }
        bas += k.genislikMm
      }
    }
    m.kolonSec(bulunan)
    e.preventDefault()
  }

  return (
    <div
      data-bant={TABLO}
      onPointerDown={bas}
      style={{ position: 'relative', width: icerik * olcek, height: yukMm * olcek + ALT_PAY, overflow: 'hidden', cursor: 'pointer', background: '#ffffff', ...cerceve(secili) }}
    >
      <div
        style={{ position: 'absolute', left: 0, top: 0, width: `${icerik}mm`, transform: `scale(${olcek / PX_MM})`, transformOrigin: '0 0', pointerEvents: 'none' }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {seciliKolon && (
        <div
          data-secili-kolon={m.seciliKolonId ?? ''}
          style={{
            position: 'absolute',
            left: seciliKolon.x * olcek,
            top: 0,
            width: seciliKolon.w * olcek,
            height: yukMm * olcek,
            background: 'color-mix(in srgb, var(--tb-accent) 12%, transparent)',
            outline: '1px solid var(--tb-accent)',
            outlineOffset: -1,
            pointerEvents: 'none',
          }}
        />
      )}
      <div style={{ position: 'absolute', left: 0, right: 0, top: yukMm * olcek, height: ALT_PAY, borderTop: '1px dashed var(--tb-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, opacity: 0.7, color: '#475569', pointerEvents: 'none' }}>
        {td('EvrakTasarim.TabloDevam')}
      </div>
    </div>
  )
}

export interface EvrakTuvaliOzellikleri {
  m: EvrakTasarimcisi
  yakinlik: number
  ornek: EvrakVerisi
  saltOkunur: boolean
  /** Tuval tıklanınca klavye odağı tasarımcının sarmalayıcısına alınır. */
  odakla: () => void
}

/** Kâğıt: bant şeritleri ve yüzeyleri sırayla. */
export function EvrakTuvali({ m, yakinlik, ornek, saltOkunur, odakla }: EvrakTuvaliOzellikleri) {
  const olcek = PX_MM * yakinlik
  const genislik = m.icerikGenisligi * olcek
  const ortak: YuzeyOrtak = { m, olcek, ornek, saltOkunur, odakla }
  const sira: readonly EvrakSecimi[] = [EVRAK_BANTLARI[0]!, TABLO, ...EVRAK_BANTLARI.slice(1)]
  return (
    <div data-evrak-tuvali style={{ margin: 24, background: '#ffffff', boxShadow: '0 2px 12px 0 rgba(0,0,0,0.25)', alignSelf: 'flex-start', flex: 'none' }}>
      {sira.map((s) => (
        <div key={s}>
          <BantSeridi
            ad={td('EvrakTasarim.Bant.' + s)}
            yukMm={s === TABLO ? null : m.tasarim.bantlar[s].yukMm}
            secili={m.seciliBant === s}
            genislik={genislik}
            disabled={saltOkunur}
            sec={() => m.bantSec(s)}
          />
          {s === TABLO ? <TabloYuzeyi {...ortak} /> : <BantYuzeyi {...ortak} bant={s} />}
        </div>
      ))}
    </div>
  )
}
