// "KAYIT BULUNAMADI" — okutulan barkod ne anlık görüntüde ne sunucuda bulununca açılan modal (Hızlı
// Satış KayitBulunamadiPenceresi). Köşede kaybolan küçük bildirim, ekrana bakmadan okutan kasiyerin
// gözünden kaçıyordu; bu pencere satışı durdurur ve iri yazıyla ne olduğunu söyler.
//
// DÜĞMESİZDİR ve yalnız ESC ile kapanır: okuyucu bir sonraki barkodu okuttuğunda gelen Enter pencereyi
// sessizce kapatmasın, kasiyer bulunamayan ürünü GÖRMÜŞ olsun. Öteki her tuş YUTULUR (arkadaki satışa
// ve ana pencerenin tuş dinleyicilerine sızmaz). Sağ üstteki kapat simgesi fare içindir ve odak almaz.
//
// Seçenek: `arama` bulunamayan barkod/kod (boşsa satırı çizilmez). Sonuç: yok — kapanış `null` verir.
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { KASA_DEGRADELERI, Simge, degradeCss } from '@/bilesen'
import { t } from '@/metin'
import type { SatisDiyalogOzellikleri } from './diyalog-ac'

export interface KayitBulunamadiPenceresiSecenek {
  arama: string
}
export type KayitBulunamadiPenceresiSonuc = never

export default function KayitBulunamadiPenceresi({ secenek, bitir }: SatisDiyalogOzellikleri<KayitBulunamadiPenceresiSecenek, KayitBulunamadiPenceresiSonuc>) {
  const kok = useRef<HTMLDivElement>(null)
  const bitirRef = useRef(bitir)
  bitirRef.current = bitir

  useEffect(() => {
    const el = kok.current
    if (!el) return
    el.focus()
    const tus = (e: KeyboardEvent) => {
      e.stopPropagation()
      e.preventDefault()
      if (e.type === 'keydown' && e.key === 'Escape') bitirRef.current(null)
    }
    // Yakalama aşamasında belge düzeyinde: odak başka yere düşse bile tuşlar arkadaki ekrana inmez.
    document.addEventListener('keydown', tus, true)
    document.addEventListener('keypress', tus, true)
    document.addEventListener('keyup', tus, true)
    return () => {
      document.removeEventListener('keydown', tus, true)
      document.removeEventListener('keypress', tus, true)
      document.removeEventListener('keyup', tus, true)
    }
  }, [])

  return createPortal(
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'center', background: 'var(--tb-scrim)' }}>
      <div
        ref={kok}
        role="dialog"
        aria-modal="true"
        aria-label={t('Satis.KayitYok.Baslik')}
        tabIndex={-1}
        style={{
          position: 'relative',
          width: 560,
          maxWidth: '100%',
          boxSizing: 'border-box',
          border: '1px solid var(--color-kasa-kirmizi)',
          background: 'var(--color-kasa-kart)',
          color: 'var(--color-kasa-metin)',
          outline: 'none',
          overflow: 'hidden',
        }}
      >
        <div style={{ height: 8, background: degradeCss(KASA_DEGRADELERI.kirmizi, 560, 8) }} />
        <button
          type="button"
          tabIndex={-1}
          title={t('Satis.KayitYok.Kapat')}
          aria-label={t('Satis.KayitYok.Kapat')}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => bitir(null)}
          style={{ position: 'absolute', top: 8, right: 0, padding: 10, background: 'transparent', border: 0, color: 'inherit', cursor: 'pointer', display: 'flex' }}
        >
          <Simge ad="Close" boyut={22} />
        </button>
        <div style={{ padding: '34px 36px 30px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
          <div
            style={{
              width: 96,
              height: 96,
              borderRadius: 48,
              background: 'var(--color-kasa-kirmizi-zemin)',
              color: 'var(--color-kasa-kirmizi)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Simge ad="BarcodeOff" boyut={52} />
          </div>
          <div style={{ fontSize: 38, fontWeight: 700, marginTop: 18 }}>{t('Satis.KayitYok.Baslik')}</div>
          {secenek.arama.length > 0 && (
            <div
              style={{
                fontSize: 26,
                fontWeight: 600,
                letterSpacing: 1.5,
                marginTop: 8,
                color: 'var(--color-kasa-kirmizi)',
                fontFamily: 'var(--font-mono)',
                overflowWrap: 'anywhere',
              }}
            >
              {secenek.arama}
            </div>
          )}
          <div style={{ fontSize: 15, marginTop: 22, color: 'var(--color-kasa-metin-soluk)' }}>{t('Satis.KayitYok.Ipucu')}</div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
