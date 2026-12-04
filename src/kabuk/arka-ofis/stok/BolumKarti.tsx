// Kasa belge formunun bölüm kartı (Hızlı Satış kasa-belge-formu): 14 köşe, 1 kenar, hafif gölge, kart zemini;
// başlıkta 40×40 rozet (10 köşe, vurgu soluk zemin, 20'lik vurgu simgesi), 17 yarı kalın başlık ve isteğe bağlı
// alt metin; başlığın yanında araçlar. Stok fişi ve hesap kartı formları kullanır.
import { Simge, type SimgeAdi } from '@/bilesen'
import type { CSSProperties, ReactNode } from 'react'

export interface BolumKartiOzellikleri {
  simge: SimgeAdi | (string & {})
  baslik: string
  altBaslik?: string
  /** Başlığın sağındaki araçlar (12 sol boşluk, 8 aralık). */
  araclar?: ReactNode
  /** Gövde dolgusu; varsayılan 20 16 20 20. */
  dolgu?: string
  style?: CSSProperties
  govdeStili?: CSSProperties
  children: ReactNode
}

export function BolumKarti({ simge, baslik, altBaslik, araclar, dolgu = '16px 20px 20px 20px', style, govdeStili, children }: BolumKartiOzellikleri) {
  return (
    <section
      style={{
        background: 'var(--color-kasa-kart)',
        border: '1px solid var(--tb-border)',
        borderRadius: 14,
        boxShadow: '0 1px 3px #0F172A14',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        ...style,
      }}
    >
      <header style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 20px', borderBottom: '1px solid var(--tb-divider)', flex: 'none' }}>
        <div style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--tb-accent-subtle)', display: 'grid', placeItems: 'center', flex: 'none' }}>
          <Simge ad={simge} boyut={20} style={{ color: 'var(--tb-accent)' }} />
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 17, fontWeight: 600 }}>{baslik}</div>
          {altBaslik && <div style={{ fontSize: 13, color: 'var(--tb-text-secondary)' }}>{altBaslik}</div>}
        </div>
        {araclar && <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 12, flex: '1 1 auto', minWidth: 0 }}>{araclar}</div>}
      </header>
      <div style={{ padding: dolgu, display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0, ...govdeStili }}>{children}</div>
    </section>
  )
}
