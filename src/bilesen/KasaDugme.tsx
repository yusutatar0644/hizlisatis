// Button.kasa (KasaStilleri.axaml) ve kasaSegment kabı. Düğme gerçek <button>'dır; zemin örtüsü
// (PART_Ortu) ayrı katmandır, üzerine gelince %6 beyaz; basılıyken %98; devre dışı %45.

import clsx from 'clsx'
import type { ButtonHTMLAttributes, CSSProperties, ReactNode, Ref } from 'react'
import type { KasaDegradesi } from './degrade'
import { useDegrade } from './degrade-kanca'
import { Simge, type SimgeAdi } from './simge'

export type KasaKipi =
  | 'kenarli'
  | 'koyu'
  | 'cekmeceOge'
  | 'cekmeceGrup'
  | 'gorunum'
  | 'acikYuzey'
  | 'eylem'
  | 'hap'
  | 'doviz'
  | 'kategori'
  | 'segment'
  | 'tus'
  | 'numTus'
  | 'morHap'
  | 'satirEylem'

const KIP_SINIFI: Record<KasaKipi, string> = {
  kenarli: 'kd-kenarli',
  koyu: 'kd-koyu',
  cekmeceOge: 'kd-cekmece-oge',
  cekmeceGrup: 'kd-cekmece-grup',
  gorunum: 'kd-gorunum',
  acikYuzey: 'kd-acik-yuzey',
  eylem: 'kd-eylem',
  hap: 'kd-hap',
  doviz: 'kd-doviz',
  kategori: 'kd-kategori',
  segment: 'kd-segment',
  tus: 'kd-tus',
  numTus: 'kd-num-tus',
  morHap: 'kd-mor-hap',
  satirEylem: 'kd-satir-eylem',
}

export interface KasaDugmeOzellikleri extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'ref'> {
  /** XAML sınıfları (`kasa` dışındakiler); birden çok kip birlikte verilebilir. */
  kip?: KasaKipi | readonly KasaKipi[]
  /** golgeSm · golgeMd · golgeLg */
  golge?: 'sm' | 'md' | 'lg'
  /** `etkin` (çekmece, görünüm, döviz, kategori, segment) ve `acik` (hap) sınıfı. */
  etkin?: boolean
  /** cekmeceOge.kucuk */
  kucuk?: boolean
  /** cekmeceOge.tehlike */
  tehlike?: boolean
  /** Degrade zemin (Kasa.Degrade*): açı kutu ölçüsünden hesaplanır. */
  zemin?: KasaDegradesi
  /** İçerik yatay hizası (HorizontalContentAlignment). */
  hiza?: 'orta' | 'sol' | 'yay'
  ref?: Ref<HTMLButtonElement>
  children?: ReactNode
}

function refleriBirlestir<T>(...refler: (Ref<T> | undefined)[]) {
  return (el: T | null) => {
    for (const r of refler) {
      if (typeof r === 'function') r(el)
      else if (r) (r as { current: T | null }).current = el
    }
  }
}

export function KasaDugme({
  kip,
  golge,
  etkin,
  kucuk,
  tehlike,
  zemin,
  hiza,
  className,
  style,
  type = 'button',
  ref,
  children,
  ...kalan
}: KasaDugmeOzellikleri) {
  const kipler = kip == null ? [] : typeof kip === 'string' ? [kip] : kip
  const degradeRef = useDegrade<HTMLButtonElement>(zemin)
  // Döviz hapında degrade yalnız etkinken görünür (doviz.etkin → DegradeMaviKoyu).
  const stil: CSSProperties = {
    justifyContent: hiza === 'sol' ? 'flex-start' : hiza === 'yay' ? 'stretch' : undefined,
    ...style,
  }
  return (
    <button
      type={type}
      ref={refleriBirlestir(ref, degradeRef)}
      className={clsx(
        'kasa-dugme',
        kipler.map(k => KIP_SINIFI[k]),
        golge && `kd-golge-${golge}`,
        className,
      )}
      data-etkin={etkin ? 'true' : undefined}
      data-kucuk={kucuk ? 'true' : undefined}
      data-tehlike={tehlike ? 'true' : undefined}
      style={stil}
      {...kalan}
    >
      <span className="kasa-dugme-ortu" aria-hidden />
      <span className="kasa-dugme-icerik" style={hiza === 'yay' ? { justifyContent: 'stretch' } : undefined}>
        {children}
      </span>
    </button>
  )
}

/** Border.kasaSegment: içinde `kip="segment"` düğmeler; seçili olan dolu mavi. */
export function KasaSegment<T extends string>({
  secenekler,
  deger,
  degisti,
  className,
}: {
  secenekler: readonly { deger: T; etiket: ReactNode }[]
  deger: T
  degisti: (d: T) => void
  className?: string
}) {
  return (
    <div className={clsx('kasa-segment', className)} role="radiogroup">
      {secenekler.map(s => (
        <KasaDugme
          key={s.deger}
          kip="segment"
          etkin={s.deger === deger}
          role="radio"
          aria-checked={s.deger === deger}
          onClick={() => degisti(s.deger)}
        >
          {s.etiket}
        </KasaDugme>
      ))}
    </div>
  )
}

export type EylemTuru = 'onay' | 'secili' | 'silme' | 'normal'

const EYLEM_ZEMINI: Record<EylemTuru, KasaDegradesi | undefined> = {
  onay: 'yesil',
  secili: 'maviKoyu',
  silme: 'kirmizi',
  normal: undefined,
}

/**
 * Form eylem düğmesi (KasaKaynak.EylemDugmesi): 48 px, en az 150, simge 18 + 14 Bold metin.
 * `onay` yeşil, `secili` mavi→çivit, `silme` kırmızı degradedir; `normal` kenarlı.
 */
export function EylemDugmesi({
  simge,
  metin,
  tur = 'normal',
  className,
  style,
  ...kalan
}: Omit<KasaDugmeOzellikleri, 'kip' | 'zemin' | 'children'> & { simge?: SimgeAdi; metin: ReactNode; tur?: EylemTuru }) {
  const zemin = EYLEM_ZEMINI[tur]
  return (
    <KasaDugme
      kip={zemin ? undefined : 'kenarli'}
      zemin={zemin}
      golge="sm"
      className={className}
      style={{
        height: 48,
        minWidth: 150,
        padding: '0 16px',
        color: zemin ? 'var(--color-kasa-beyaz)' : undefined,
        ...style,
      }}
      {...kalan}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {simge && <Simge ad={simge} boyut={18} />}
        <span style={{ fontSize: 14, fontWeight: 700 }}>{metin}</span>
      </span>
    </KasaDugme>
  )
}
