// Satış diyaloglarının ortak yapı taşları: Müşteri Seç görünümlü arama kutusu (kasaAlan + sol
// simge), para kutusunun değerini DOM'dan okuma, kart çerçevesi ve ölçü sabitleri.
// Düğme ve kutu ölçüleri Hızlı Satış'ın KasaStilleri değerleridir (kutu 48, düğme 48 × en az 150).
import { KasaAlan, Simge, type KasaAlanOzellikleri } from '@/bilesen'
import { paraKutusuCoz } from '@/bilesen/para-metni'
import type { CSSProperties, ReactNode, Ref } from 'react'

/** Arama kutusu: kasaAlan, solda 20 px büyüteç (Müşteri Seç / Ürün Ara / Seri Seç). */
export function AramaKutusu({ ipucu, ref, ...kalan }: Omit<KasaAlanOzellikleri, 'solIcerik' | 'ipucu'> & { ipucu: string; ref?: Ref<HTMLInputElement> }) {
  return (
    <KasaAlan
      ref={ref}
      ipucu={ipucu}
      solIcerik={<Simge ad="Magnify" boyut={20} style={{ margin: '0 8px 0 14px', color: 'var(--color-kasa-metin-ikincil, var(--tb-text-secondary))', pointerEvents: 'none' }} />}
      {...kalan}
    />
  )
}

/**
 * Para kutusunun şu anki değeri (biçimsiz ondalık metin; boş/okunamaz = null). Enter ile kabul
 * edilirken kutunun kendi çözümü henüz duruma yansımamış olabilir; bu yüzden değer kutudan okunur.
 */
export function kutuParasi(kutu: HTMLInputElement | null | undefined, hane: number, sifirlariAt = false): string | null {
  if (!kutu) return null
  return paraKutusuCoz(kutu.value, { hane, sifirlariAt }).deger
}

/** Liste kartı: yuvarlatılmış çerçeve (10 köşe, 1 px kenar), ızgara yüzeyi. */
export function ListeKarti({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        borderRadius: 10,
        overflow: 'hidden',
        border: '1px solid var(--tb-border)',
        background: 'var(--tb-grid-surface)',
        ...style,
      }}
    >
      {children}
    </div>
  )
}

/** Sayı ve yardım metni (12 px, soluk). */
export function SolukYazi({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div style={{ fontSize: 12, color: 'var(--tb-text-secondary)', opacity: 0.85, ...style }}>{children}</div>
}
