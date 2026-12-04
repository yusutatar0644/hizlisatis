// Diyalog: setin TbDialogPanel (satış ekranındaki kipli panel) ve TbDialogWindow (arka ofis
// penceresi) karşılığı. Ana pencerenin içinde kipli katman olarak çizilir; odak içeride döner.
// Esc vazgeçer; değiştirici tuşsuz Enter, Tamam görünür ve etkinse kabul eder (odaklı düğme,
// açılır liste ve çok satırlı kutu Enter'ı kendisi kullanır).

import clsx from 'clsx'
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { odaklanabilirler, tabDondur } from './odak'
import { SetDugme } from './SetDugme'
import { Simge } from './simge'

/** DialogButtons: None · OK · Cancel · Apply birleşimleri. */
export interface DiyalogDugmeleri {
  tamam?: boolean
  iptal?: boolean
  uygula?: boolean
}

export const TAMAM_IPTAL: DiyalogDugmeleri = { tamam: true, iptal: true }

/**
 * Ölçü kipi:
 * - `sabit`: verilen genişlik/yükseklik, ortada; ana pencereden büyükse sığdırılır, içerik kayar.
 * - `oturt`: ana pencerenin boyu kadar (16 px boşlukla), verilen genişlikte, yatayda ortada.
 * - `kapla`: bütün pencere.
 */
export type DiyalogOlcusu = 'sabit' | 'oturt' | 'kapla'

/** `panel`: TbDialogPanel (karartma + vurgu çerçeve); `pencere`: TbDialogWindow (başlık çubuklu pencere). */
export type DiyalogCercevesi = 'panel' | 'pencere'

export interface DiyalogOzellikleri {
  acik: boolean
  baslik?: string
  /** Description: başlığın altında ikincil renkte açıklama. */
  aciklama?: string
  /** Varsayılan Tamam + İptal. `{}` alt şeridin düğmesizidir. */
  dugmeler?: DiyalogDugmeleri
  /** Alt şerit (düğmeler ve `altIcerik`); kapatılınca Enter kabul etmez, Esc yine vazgeçer. */
  altSerit?: boolean
  /** FooterContent: alt şeridin solunda. */
  altIcerik?: ReactNode
  tamamMetni?: string
  iptalMetni?: string
  uygulaMetni?: string
  /** IsOKEnabled: Tamam ve Uygula etkin mi. */
  tamamEtkin?: boolean
  /** Tamam / Enter. */
  kabul?: () => void
  /** İptal / Esc / kapatma düğmesi. */
  vazgec: () => void
  uygula?: () => void
  cerceve?: DiyalogCercevesi
  olcu?: DiyalogOlcusu
  genislik?: number
  yukseklik?: number
  enAzGenislik?: number
  enAzYukseklik?: number
  /** Başlık şeridi (pencerede başlık çubuğu, panelde başlık yazısı); kendi başlığını çizen içerik kapatır.
   *  Başlık erişilebilirlik adı olarak kalır. */
  baslikSeridi?: boolean
  /** İçerik dolgusu (Padding); varsayılan 14 16. */
  dolgu?: string
  /** İçerik kayar mı (ScrollViewer); kendi satırlarını dolduran içerik kapatır. */
  kaydir?: boolean
  className?: string
  children?: ReactNode
}

const PANEL_BOSLUGU = 16

function enterKendisininMi(hedef: EventTarget | null): boolean {
  if (!(hedef instanceof HTMLElement)) return false
  if (hedef instanceof HTMLTextAreaElement) return true
  if (hedef.isContentEditable) return true
  if (hedef instanceof HTMLButtonElement || hedef instanceof HTMLAnchorElement) return true
  const rol = hedef.getAttribute('role')
  return rol === 'combobox' || rol === 'listbox' || rol === 'option' || rol === 'button'
}

export function Diyalog({
  acik,
  baslik,
  aciklama,
  dugmeler = TAMAM_IPTAL,
  altSerit = true,
  altIcerik,
  tamamMetni = 'Tamam',
  iptalMetni = 'İptal',
  uygulaMetni = 'Uygula',
  tamamEtkin = true,
  kabul,
  vazgec,
  uygula,
  cerceve = 'panel',
  olcu = 'sabit',
  genislik,
  yukseklik,
  enAzGenislik,
  enAzYukseklik,
  baslikSeridi = true,
  dolgu = '14px 16px',
  kaydir = true,
  className,
  children,
}: DiyalogOzellikleri) {
  const panel = useRef<HTMLDivElement>(null)
  const icerik = useRef<HTMLDivElement>(null)
  const onceki = useRef<Element | null>(null)

  // İlk odak: `data-ilk-odak` işaretli öğe, yoksa içeriğin ilk odaklanabilir öğesi, yoksa panelin
  // kendisi (Enter kabul eder). Alt şeridin düğmeleri ilk odağı almaz: İptal odaklıyken Enter
  // vazgeçmek olurdu.
  const ilkOdagaGit = () => {
    const p = panel.current
    if (!p) return
    const hedef =
      p.querySelector<HTMLElement>('[data-ilk-odak]') ?? (icerik.current ? odaklanabilirler(icerik.current)[0] : undefined) ?? p
    hedef.focus()
  }

  useLayoutEffect(() => {
    if (!acik) return
    onceki.current = document.activeElement
    ilkOdagaGit()
    return () => {
      const o = onceki.current
      if (o instanceof HTMLElement && o.isConnected) o.focus()
    }
  }, [acik])

  // Katman açıkken arkadaki odak kaçağı (fare ile dışarı tıklama) içeri alınır.
  useEffect(() => {
    if (!acik) return
    const odak = (e: FocusEvent) => {
      const p = panel.current
      if (!p || p.contains(e.target as Node)) return
      if (e.target instanceof Element && e.target.closest('[data-acilir]')) return
      // Üstte başka bir diyalog varsa ona karışılmaz.
      const katmanlar = document.querySelectorAll('[data-diyalog-katmani]')
      if (katmanlar[katmanlar.length - 1] !== p.parentElement) return
      ilkOdagaGit()
    }
    document.addEventListener('focusin', odak)
    return () => document.removeEventListener('focusin', odak)
  }, [acik])

  if (!acik) return null

  const tamamGorunur = altSerit && !!dugmeler.tamam

  const tus = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented) return
    if (e.key === 'Tab') {
      if (panel.current && tabDondur(panel.current, e.shiftKey)) e.preventDefault()
      return
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      vazgec()
      return
    }
    if (e.key === 'Enter' && !e.altKey && !e.ctrlKey && !e.shiftKey && !e.metaKey) {
      if (!tamamGorunur || !tamamEtkin || enterKendisininMi(e.target)) return
      e.preventDefault()
      e.stopPropagation()
      kabul?.()
    }
  }

  const kapla = olcu === 'kapla'
  const bosluk = kapla ? 0 : PANEL_BOSLUGU
  const katmanStili: CSSProperties = {
    position: 'fixed',
    inset: 0,
    zIndex: 900,
    display: 'flex',
    justifyContent: 'center',
    alignItems: olcu === 'sabit' ? 'center' : 'stretch',
    padding: bosluk,
    background: cerceve === 'panel' ? 'var(--tb-scrim)' : 'transparent',
  }
  const panelStili: CSSProperties = {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    boxSizing: 'border-box',
    // Pencere çerçevesinde ölçü, Hızlı Satış penceresinin istemci alanıdır: sistem başlık çubuğunun
    // yerini tutan 32 px şerit ve 1 px kenarlık ölçüye eklenir; içerik alanı aynı kalır.
    width: kapla ? '100%' : pencereEki(cerceve, genislik, 2),
    height: kapla ? '100%' : olcu === 'oturt' ? '100%' : pencereEki(cerceve, yukseklik, PENCERE_BASLIK_YUKSEKLIGI + 2),
    minWidth: enAzGenislik,
    minHeight: enAzYukseklik,
    maxWidth: '100%',
    maxHeight: '100%',
    background: 'var(--tb-surface)',
    color: 'var(--tb-text-primary)',
    fontFamily: "'Inter', sans-serif",
    fontSize: 'var(--tb-font-size-m)',
    overflow: 'hidden',
    ...(cerceve === 'panel'
      ? {
          border: '2px solid var(--tb-accent)',
          borderRadius: kapla ? 0 : 'var(--tb-radius-l)',
          boxShadow: kapla ? undefined : 'var(--tb-shadow-panel)',
        }
      : {
          border: '1px solid var(--tb-border)',
          borderRadius: kapla ? 0 : 8,
          boxShadow: kapla ? undefined : 'var(--tb-shadow-page)',
        }),
  }

  return createPortal(
    <div data-diyalog-katmani="" style={katmanStili}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={baslik}
        tabIndex={-1}
        className={clsx('tb-diyalog', className)}
        style={panelStili}
        onKeyDown={tus}
      >
        {cerceve === 'pencere' ? (
          baslikSeridi && <PencereBasligi baslik={baslik} kapat={vazgec} kapla={kapla} />
        ) : (
          baslik &&
          baslikSeridi && (
            <div style={{ padding: '12px 16px 0', flex: 'none' }}>
              <div style={{ fontWeight: 600, fontSize: 'var(--tb-font-size-l)', overflowWrap: 'anywhere' }}>{baslik}</div>
            </div>
          )
        )}
        {aciklama && (
          <div style={{ margin: cerceve === 'panel' ? '8px 16px 0' : '14px 16px 0', color: 'var(--tb-text-secondary)', flex: 'none' }}>
            {aciklama}
          </div>
        )}
        <div
          style={{
            flex: '1 1 auto',
            minHeight: 0,
            overflowY: kaydir ? 'auto' : 'hidden',
            overflowX: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div ref={icerik} style={{ padding: dolgu, flex: kaydir ? 'none' : '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            {children}
          </div>
        </div>
        {altSerit && (
          <div
            style={{
              flex: 'none',
              display: 'grid',
              gridTemplateColumns: '1fr auto',
              alignItems: 'center',
              background: 'var(--tb-surface-sunken)',
              borderTop: '1px solid var(--tb-divider)',
              padding: '10px 16px',
            }}
          >
            <div style={{ justifySelf: 'start', marginRight: 12 }}>{altIcerik}</div>
            <div style={{ display: 'flex', gap: 8 }}>
              {dugmeler.uygula && (
                <SetDugme style={{ minWidth: 84 }} disabled={!tamamEtkin} onClick={uygula}>
                  {uygulaMetni}
                </SetDugme>
              )}
              {dugmeler.iptal && (
                <SetDugme style={{ minWidth: 84 }} onClick={vazgec}>
                  {iptalMetni}
                </SetDugme>
              )}
              {dugmeler.tamam && (
                <SetDugme tur="vurgu" style={{ minWidth: 84 }} disabled={!tamamEtkin} onClick={kabul}>
                  {tamamMetni}
                </SetDugme>
              )}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

const PENCERE_BASLIK_YUKSEKLIGI = 32

function pencereEki(cerceve: DiyalogCercevesi, deger: number | undefined, ek: number): number | undefined {
  return cerceve === 'pencere' && deger !== undefined ? deger + ek : deger
}

/**
 * Arka ofis penceresinin başlık çubuğu. Hızlı Satış bu pencereleri işletim sisteminin kendi
 * penceresiyle açar; burada aynı pencere ana pencerenin içinde çizildiği için Windows 11 başlık
 * çubuğu ölçüsü kullanılır: 32 px, 12 px başlık, 46×32 kapat düğmesi (üzerine gelince #C42B1C).
 */
function PencereBasligi({ baslik, kapat, kapla }: { baslik?: string; kapat: () => void; kapla?: boolean }) {
  // Ana pencereyi kaplayan sayfada şerit sayfanın başlığıdır: 52 px, 15 yarı kalın başlık ve tek, yuvarlak,
  // renkli zeminli kapatma düğmesi.
  if (kapla) {
    return (
      <div
        style={{
          flex: 'none',
          height: 52,
          display: 'flex',
          alignItems: 'center',
          padding: '0 12px 0 16px',
          background: 'var(--tb-surface)',
          borderBottom: '1px solid var(--tb-divider)',
          userSelect: 'none',
        }}
      >
        <div style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{baslik}</div>
        <YuvarlakKapatDugmesi kapat={kapat} />
      </div>
    )
  }
  return (
    <div
      style={{
        flex: 'none',
        height: 32,
        display: 'flex',
        alignItems: 'center',
        background: 'var(--tb-surface)',
        userSelect: 'none',
      }}
    >
      <div style={{ flex: 1, minWidth: 0, paddingLeft: 12, fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {baslik}
      </div>
      <button type="button" tabIndex={-1} aria-label="Kapat" className="tb-pencere-kapat" onClick={kapat}>
        <Simge ad="Close" boyut={16} />
      </button>
    </div>
  )
}

/** Tam sayfa pencerelerin kapatma düğmesi: 36 px yuvarlak, tehlike renginde zemin, beyaz ×. */
export function YuvarlakKapatDugmesi({ kapat, etiket = 'Kapat', disabled }: { kapat: () => void; etiket?: string; disabled?: boolean }) {
  return (
    <button type="button" className="yuvarlak-kapat" data-kapat-dugmesi="" title={etiket} aria-label={etiket} disabled={disabled} onClick={kapat}>
      <Simge ad="Close" boyut={20} />
    </button>
  )
}
