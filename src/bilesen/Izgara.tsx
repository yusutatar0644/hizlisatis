// Izgara: setin TbDataGrid görünümü — TanStack Table (sütun/hücre modeli) + TanStack Virtual
// (yalnız görünen satırlar çizilir). Satır yüksekliği sık 24 · normal 30 · rahat 38; başlık
// satır boyunda, Grid.Header zemin, yarı kalın; hücre 8 px dolgu; dikey sütun çizgileri ve satır alt
// çizgisi Tb.Border; çift satırlar şeritli; seçili satır Grid.RowSelected + Selection.Fg; ızgara
// odaktayken seçili satırın etkin hücresi 2 px Tb.Focus çerçeve. Para/sayı sütunu sağa hizalı ve eş
// aralıklıdır. ↑↓ PageUp/PageDown Home/End satır, ←→ hücre gezer; Enter ve çift tık etkinleştirir.

import { createColumnHelper, tableFeatures, useTable, type RowData } from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import clsx from 'clsx'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { genislikSinirla, gezinmeTusuMu, secimiSinirla, sonrakiSatir } from './izgara-gezinme'

export type IzgaraYogunlugu = 'sik' | 'normal' | 'rahat'

export const SATIR_YUKSEKLIGI: Record<IzgaraYogunlugu, number> = { sik: 24, normal: 30, rahat: 38 }

export interface IzgaraSutunu<T extends RowData> {
  kimlik: string
  baslik: ReactNode
  /** Hücre içeriği. */
  deger: (satir: T) => ReactNode
  /** Başlangıç genişliği (px); verilmezse sütun kalan yeri paylaşır. */
  genislik?: number
  enAzGenislik?: number
  hiza?: 'sol' | 'orta' | 'sag'
  /** Para / sayı sütunu: sağa hizalı, eş aralıklı yazı (ColumnKind.Money/Number). */
  para?: boolean
  /** Sürükleyerek boyutlandırılır mı; varsayılan evet. */
  boyutlanir?: boolean
}

export interface IzgaraOzellikleri<T extends RowData> {
  veri: readonly T[]
  sutunlar: readonly IzgaraSutunu<T>[]
  satirKimligi: (satir: T) => string
  /** Seçili satırın kimliği; null = seçim yok. */
  secili: string | null
  seciliDegisti: (kimlik: string | null, satir: T | null) => void
  /** Enter ya da çift tık. */
  etkinlestir?: (satir: T) => void
  yogunluk?: IzgaraYogunlugu
  /** Satır yüksekliği (yoğunluğu ezer). */
  satirYuksekligi?: number
  /** Başlık yazı boyu (Müşteri Seç 15'e büyütür); varsayılan Tb.FontSize.M. */
  baslikYaziBoyu?: number
  /** Hücre yazı boyu; varsayılan Tb.FontSize.M. */
  yaziBoyu?: number
  /** Seçim kutuları açıkken seçili satır açık vurgu tonudur, yazı rengi korunur. */
  kutulu?: boolean
  /** Veri yokken gövdede gösterilir. */
  bos?: ReactNode
  /** Sütun genişliği değişti (kalıcılık için). */
  genislikDegisti?: (kimlik: string, genislik: number) => void
  className?: string
  style?: CSSProperties
  'aria-label'?: string
}

const ozellikler = tableFeatures({})

export function Izgara<T extends RowData>({
  veri,
  sutunlar,
  satirKimligi,
  secili,
  seciliDegisti,
  etkinlestir,
  yogunluk = 'normal',
  satirYuksekligi,
  baslikYaziBoyu,
  yaziBoyu,
  kutulu,
  bos,
  genislikDegisti,
  className,
  style,
  'aria-label': ariaEtiketi,
}: IzgaraOzellikleri<T>) {
  const satirBoyu = satirYuksekligi ?? SATIR_YUKSEKLIGI[yogunluk]
  const kaydirici = useRef<HTMLDivElement>(null)
  const [odakta, setOdakta] = useState(false)
  const [etkinSutun, setEtkinSutun] = useState(0)
  const [genislikler, setGenislikler] = useState<Record<string, number>>({})

  const sutunTanimlari = useMemo(() => {
    const yardimci = createColumnHelper<typeof ozellikler, T>()
    return sutunlar.map(s =>
      yardimci.display({
        id: s.kimlik,
        header: () => s.baslik,
        cell: ({ row }) => s.deger(row.original),
      }),
    )
  }, [sutunlar])

  const tablo = useTable({
    features: ozellikler,
    columns: sutunTanimlari,
    data: veri,
    getRowId: (satir: T) => satirKimligi(satir),
  })
  const satirlar = tablo.getRowModel().rows
  const seciliSira = secili == null ? -1 : satirlar.findIndex(r => r.id === secili)

  const sanal = useVirtualizer({
    count: satirlar.length,
    getScrollElement: () => kaydirici.current,
    estimateSize: () => satirBoyu,
    overscan: 8,
    scrollPaddingStart: satirBoyu,
  })

  // Seçili satır listeden düştüyse seçim kalkar (veri yenilendi).
  useEffect(() => {
    if (secili != null && seciliSira < 0) seciliDegisti(null, null)
  }, [secili, seciliSira, seciliDegisti])

  const sutunSablonu = sutunlar
    .map(s => {
      const g = genislikler[s.kimlik] ?? s.genislik
      return g != null ? `${g}px` : `minmax(${s.enAzGenislik ?? 60}px, 1fr)`
    })
    .join(' ')
  const toplamEnAz = sutunlar.reduce((t, s) => t + (genislikler[s.kimlik] ?? s.genislik ?? s.enAzGenislik ?? 60), 0)

  const satirSec = (i: number) => {
    const r = satirlar[i]
    if (!r) return
    seciliDegisti(r.id, r.original)
    sanal.scrollToIndex(i, { align: 'auto' })
  }

  const tus = (e: KeyboardEvent<HTMLDivElement>) => {
    if (gezinmeTusuMu(e.key)) {
      e.preventDefault()
      const gorunen = Math.max(1, Math.floor(((kaydirici.current?.clientHeight ?? satirBoyu * 10) - satirBoyu) / satirBoyu))
      const y = sonrakiSatir(seciliSira, satirlar.length, e.key, gorunen)
      if (y >= 0 && y !== seciliSira) satirSec(y)
      else if (y >= 0) sanal.scrollToIndex(y, { align: 'auto' })
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      setEtkinSutun(c => Math.min(sutunlar.length - 1, Math.max(0, c + (e.key === 'ArrowLeft' ? -1 : 1))))
    } else if (e.key === 'Enter' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      const r = satirlar[seciliSira]
      if (r && etkinlestir) {
        e.preventDefault()
        e.stopPropagation()
        etkinlestir(r.original)
      }
    }
  }

  const hiza = (s: IzgaraSutunu<T>): CSSProperties['justifyContent'] =>
    s.hiza === 'orta' ? 'center' : s.hiza === 'sag' || (s.para && s.hiza == null) ? 'flex-end' : 'flex-start'

  const hucreStili = (s: IzgaraSutunu<T>, son: boolean): CSSProperties => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: hiza(s),
    padding: '0 8px',
    minWidth: 0,
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
    borderRight: son ? undefined : '1px solid var(--tb-border)',
    fontFamily: s.para ? 'var(--font-mono)' : undefined,
    fontVariantNumeric: s.para ? 'tabular-nums' : undefined,
  })

  const boyutlandir = (s: IzgaraSutunu<T>, baslangicX: number, baslangicG: number, el: HTMLElement, isaretci: number) => {
    el.setPointerCapture(isaretci)
    const hareket = (e: PointerEvent) => {
      const g = genislikSinirla(baslangicG + e.clientX - baslangicX, s.enAzGenislik ?? 40)
      setGenislikler(o => ({ ...o, [s.kimlik]: g }))
    }
    const bitir = (e: PointerEvent) => {
      el.removeEventListener('pointermove', hareket)
      el.removeEventListener('pointerup', bitir)
      el.releasePointerCapture(isaretci)
      genislikDegisti?.(s.kimlik, genislikSinirla(baslangicG + e.clientX - baslangicX, s.enAzGenislik ?? 40))
    }
    el.addEventListener('pointermove', hareket)
    el.addEventListener('pointerup', bitir)
  }

  return (
    <div
      ref={kaydirici}
      role="grid"
      aria-label={ariaEtiketi}
      aria-rowcount={satirlar.length + 1}
      tabIndex={0}
      className={clsx('izgara', className)}
      onKeyDown={tus}
      onFocus={() => setOdakta(true)}
      onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOdakta(false)
      }}
      style={{
        position: 'relative',
        overflow: 'auto',
        background: 'var(--tb-grid-surface)',
        color: 'var(--tb-text-primary)',
        fontFamily: "'Inter', sans-serif",
        fontSize: yaziBoyu ?? 'var(--tb-font-size-m)',
        outline: 'none',
        ...style,
      }}
    >
      <div style={{ minWidth: toplamEnAz, position: 'relative' }}>
        {/* Başlık */}
        {tablo.getHeaderGroups().map(grup => (
          <div
            key={grup.id}
            role="row"
            style={{
              position: 'sticky',
              top: 0,
              zIndex: 2,
              display: 'grid',
              gridTemplateColumns: sutunSablonu,
              height: satirBoyu,
              background: 'var(--tb-grid-header)',
              borderBottom: '1px solid var(--tb-border)',
              fontWeight: 600,
              fontSize: baslikYaziBoyu ?? 'var(--tb-font-size-m)',
              boxSizing: 'border-box',
            }}
          >
            {grup.headers.map((b, i) => {
              const s = sutunlar[i]!
              const son = i === sutunlar.length - 1
              return (
                <div key={b.id} role="columnheader" style={{ ...hucreStili(s, son), position: 'relative', fontFamily: undefined }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    <tablo.FlexRender header={b} />
                  </span>
                  {s.boyutlanir !== false && (
                    <span
                      aria-hidden
                      onPointerDown={e => {
                        e.preventDefault()
                        e.stopPropagation()
                        const hucre = e.currentTarget.parentElement!
                        boyutlandir(s, e.clientX, hucre.getBoundingClientRect().width, e.currentTarget, e.pointerId)
                      }}
                      style={{ position: 'absolute', top: 0, right: -3, width: 6, height: '100%', cursor: 'col-resize', zIndex: 1 }}
                    />
                  )}
                </div>
              )
            })}
          </div>
        ))}

        {/* Gövde */}
        {satirlar.length === 0 ? (
          bos != null && <div style={{ padding: 24, display: 'flex', justifyContent: 'center' }}>{bos}</div>
        ) : (
          <div style={{ position: 'relative', height: sanal.getTotalSize() }}>
            {sanal.getVirtualItems().map(v => {
              const r = satirlar[v.index]!
              const seciliMi = v.index === seciliSira
              return (
                <div
                  key={r.id}
                  role="row"
                  aria-rowindex={v.index + 2}
                  aria-selected={seciliMi}
                  className="izgara-satir"
                  data-cift={v.index % 2 === 1 ? 'true' : undefined}
                  data-secili={seciliMi ? 'true' : undefined}
                  data-kutulu={kutulu ? 'true' : undefined}
                  onPointerDown={() => satirSec(v.index)}
                  onDoubleClick={() => etkinlestir?.(r.original)}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    height: satirBoyu,
                    transform: `translateY(${v.start}px)`,
                    display: 'grid',
                    gridTemplateColumns: sutunSablonu,
                    borderBottom: '1px solid var(--tb-border)',
                    boxSizing: 'border-box',
                  }}
                >
                  {r.getAllCells().map((h, i) => {
                    const s = sutunlar[i]!
                    const odakli = odakta && seciliMi && i === Math.min(etkinSutun, sutunlar.length - 1)
                    return (
                      <div
                        key={h.id}
                        role="gridcell"
                        style={{
                          ...hucreStili(s, i === sutunlar.length - 1),
                          boxShadow: odakli ? 'inset 0 0 0 2px var(--tb-focus)' : undefined,
                        }}
                      >
                        <tablo.FlexRender cell={h} />
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

/** Seçimi veri değişiminde geçerli tutmak için yardımcı (sıra tabanlı tüketiciler). */
export { secimiSinirla }

/**
 * Izgara kartı (WebIzgara): 10 köşe, 1 px Tb.Border; isteğe bağlı üst araç çubuğu (Toolbar zemin,
 * 10,6 dolgu) ve alt durum çubuğu (12,8 dolgu, 13 px).
 */
export function IzgaraKarti({
  arac,
  durum,
  children,
  className,
  style,
}: {
  arac?: ReactNode
  durum?: ReactNode
  children: ReactNode
  className?: string
  style?: CSSProperties
}) {
  return (
    <div
      className={className}
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        border: '1px solid var(--tb-border)',
        borderRadius: 10,
        overflow: 'hidden',
        background: 'var(--tb-grid-surface)',
        ...style,
      }}
    >
      {arac && (
        <div style={{ flex: 'none', background: 'var(--tb-toolbar)', padding: '6px 10px', borderBottom: '1px solid var(--tb-border)' }}>{arac}</div>
      )}
      <div style={{ flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column' }}>{children}</div>
      {durum && (
        <div style={{ flex: 'none', padding: '8px 12px', fontSize: 13, borderTop: '1px solid var(--tb-border)', color: 'var(--tb-text-secondary)' }}>
          {durum}
        </div>
      )}
    </div>
  )
}
