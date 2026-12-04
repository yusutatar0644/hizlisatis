// Ana ekranın metin kutuları (KasaStilleri.axaml): kasaBarkod (52 / 22), kasaAlan (48 / 17) ve
// kasaFormAlan (40 / 15). Odakta mavi kenar + %20 mavi halka; üzerine gelince kenar değişmez.
// Girdi kutunun genişliğine sığar (en az genişliği 0): dar sütunda kendi doğal genişliğiyle taşmaz.
// `para` kipi TbMoneyBox'tır: sağa hizalı, eş aralıklı yazı; okunamayan tutarda kırmızı kenar.

import clsx from 'clsx'
import { useEffect, useRef, useState, type CSSProperties, type InputHTMLAttributes, type ReactNode, type Ref } from 'react'
import { paraBicimle, paraKutusuCoz, yalnizSayi, type BicimSecenekleri } from './para-metni'

type GirdiOzellikleri = Omit<InputHTMLAttributes<HTMLInputElement>, 'ref' | 'size'>

interface Olcu {
  yukseklik: number
  kose: number
  dolgu: string
  yazi: number
  kalinlik: number
  ipucuYazi: number
  ipucuKalinlik: number
}

const OLCULER = {
  barkod: { yukseklik: 52, kose: 10, dolgu: '0', yazi: 22, kalinlik: 600, ipucuYazi: 18, ipucuKalinlik: 400 },
  alan: { yukseklik: 48, kose: 10, dolgu: '0 14px', yazi: 17, kalinlik: 600, ipucuYazi: 16, ipucuKalinlik: 400 },
  form: { yukseklik: 40, kose: 8, dolgu: '0 12px', yazi: 15, kalinlik: 400, ipucuYazi: 15, ipucuKalinlik: 400 },
} as const satisfies Record<string, Olcu>

export type KasaKutuOlcusu = keyof typeof OLCULER

export interface KasaKutuOzellikleri extends GirdiOzellikleri {
  /** PlaceholderText */
  ipucu?: string
  /** InnerLeftContent (simge vb.) */
  solIcerik?: ReactNode
  /** InnerRightContent (düğme, para birimi) */
  sagIcerik?: ReactNode
  /** Kırmızı kenar (TbMoneyBox :error, doğrulama hatası). */
  hata?: boolean
  kutuSinifi?: string
  kutuStili?: CSSProperties
  ref?: Ref<HTMLInputElement>
}

function KasaKutu({
  olcu,
  ipucu,
  solIcerik,
  sagIcerik,
  hata,
  disabled,
  kutuSinifi,
  kutuStili,
  className,
  style,
  ref,
  ...kalan
}: KasaKutuOzellikleri & { olcu: KasaKutuOlcusu }) {
  const o: Olcu = OLCULER[olcu]
  return (
    <div
      className={clsx('kasa-kutu', kutuSinifi)}
      data-hata={hata ? 'true' : undefined}
      data-devre-disi={disabled ? 'true' : undefined}
      style={
        {
          display: 'flex',
          alignItems: 'center',
          height: o.yukseklik,
          minHeight: o.yukseklik,
          borderRadius: o.kose,
          fontSize: o.yazi,
          fontWeight: o.kalinlik,
          '--kutu-ipucu-boyu': `${o.ipucuYazi}px`,
          '--kutu-ipucu-kalinlik': o.ipucuKalinlik,
          ...kutuStili,
        } as CSSProperties
      }
    >
      {solIcerik}
      <input
        ref={ref}
        placeholder={ipucu}
        disabled={disabled}
        aria-invalid={hata || undefined}
        className={className}
        style={{ flex: 1, minWidth: 0, height: '100%', padding: o.dolgu, ...style }}
        spellCheck={false}
        autoComplete="off"
        {...kalan}
      />
      {sagIcerik}
    </div>
  )
}

/** Satış ekranının barkod kutusu: 52 px, 22 px yarı kalın; ipucu 18 normal Kasa.MetinSoluk. */
export function BarkodKutusu(p: KasaKutuOzellikleri) {
  return <KasaKutu olcu="barkod" {...p} />
}

/** Para kipi ayarları (TbMoneyBox). */
export interface ParaKipi extends BicimSecenekleri {
  /** Biçimsiz ondalık değer (`"1234.50"`); null = boş. */
  deger: string | null
  /** Enter ya da odak çıkışında okunan değer değiştiyse. */
  degerDegisti: (deger: string | null) => void
  /** OnlyNumbers: yalnız rakam ve ayırıcı yazılır. */
  yalnizSayi?: boolean
  /** Sağda gösterilen para birimi ("TRY"). */
  paraBirimi?: string
}

export interface KasaAlanOzellikleri extends KasaKutuOzellikleri {
  /** `alan` (48 px, varsayılan) ya da `form` (40 px). */
  olcu?: 'alan' | 'form'
  para?: ParaKipi
}

/** Form alanı (kasaAlan / kasaFormAlan); `para` verilirse tutar kutusu olur. */
export function KasaAlan({ olcu = 'alan', para, ...p }: KasaAlanOzellikleri) {
  if (para) return <ParaAlani olcu={olcu} para={para} {...p} />
  return <KasaKutu olcu={olcu} {...p} />
}

function ParaAlani({ olcu, para, onBlur, onKeyDown, onChange, sagIcerik, style, ...p }: KasaKutuOzellikleri & { olcu: 'alan' | 'form'; para: ParaKipi }) {
  const secenek: BicimSecenekleri = { hane: para.hane, sifirlariAt: para.sifirlariAt }
  const [metin, setMetin] = useState(() => paraBicimle(para.deger, secenek))
  const [hata, setHata] = useState(false)
  const bilinen = useRef(para.deger)

  // Dışarıdan gelen değer (ve basamak değişimi) metni yeniden yazar.
  useEffect(() => {
    if (para.deger === bilinen.current) return
    bilinen.current = para.deger
    setMetin(paraBicimle(para.deger, { hane: para.hane, sifirlariAt: para.sifirlariAt }))
    setHata(false)
  }, [para.deger, para.hane, para.sifirlariAt])

  const coz = () => {
    const r = paraKutusuCoz(metin, secenek)
    setHata(r.hata)
    setMetin(r.metin)
    if (r.deger !== bilinen.current) {
      bilinen.current = r.deger
      para.degerDegisti(r.deger)
    }
  }

  return (
    <KasaKutu
      olcu={olcu}
      {...p}
      hata={hata || p.hata}
      title={hata ? `“${metin.trim()}” bir tutar değil` : p.title}
      inputMode="decimal"
      value={metin}
      style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', ...style }}
      onChange={e => {
        setMetin(para.yalnizSayi ? yalnizSayi(e.target.value) : e.target.value)
        onChange?.(e)
      }}
      onBlur={e => {
        coz()
        onBlur?.(e)
      }}
      onKeyDown={e => {
        if (e.key === 'Enter') coz()
        onKeyDown?.(e)
      }}
      sagIcerik={
        sagIcerik ??
        (para.paraBirimi ? (
          <span style={{ marginRight: 8, color: 'var(--tb-text-secondary)' }}>{para.paraBirimi}</span>
        ) : undefined)
      }
    />
  )
}
