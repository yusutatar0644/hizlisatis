// Özellik ızgarası (setin TbPropertyGrid'i, kategorili): solda ad, sağda düzenleyici. Sayı kutusu
// yazarken değeri yerinde tutar ve geçerli her sayıyı yazar; çağıran birleşik geri al adımını
// alan anahtarıyla kurar (aynı alana art arda yazım tek adımdır). `aciklama` açıkken odaktaki
// alanın ipucu ızgaranın altında görünür (ShowDescription).
import { OnayKutusu } from '@/bilesen'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Kutu, Secim, type Secenek } from './kontroller'

interface AlanOrtak {
  anahtar: string
  etiket: string
  ipucu?: string
}

export type OzellikAlani =
  | (AlanOrtak & { tur: 'metin'; deger: string; yaz: (v: string) => void; yerTutucu?: string; mono?: boolean; odak?: () => void })
  | (AlanOrtak & { tur: 'sayi'; deger: number; yaz: (v: number) => void; min?: number; max?: number; tamSayi?: boolean })
  | (AlanOrtak & { tur: 'secim'; deger: string; secenekler: readonly Secenek[]; yaz: (v: string) => void })
  | (AlanOrtak & { tur: 'onay'; deger: boolean; yaz: (v: boolean) => void })
  | (AlanOrtak & { tur: 'renk'; deger: string; yaz: (v: string) => void; bosOlabilir?: boolean })

export interface OzellikGrubu {
  kategori: string
  alanlar: OzellikAlani[]
}

const TR = 'tr-TR'

function sayiMetni(v: number): string {
  return Number.isFinite(v) ? v.toLocaleString(TR, { maximumFractionDigits: 4, useGrouping: false }) : ''
}

function sayiOku(s: string): number | null {
  const t = s.trim().replace(/\s/g, '').replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null
  const v = Number(t)
  return Number.isFinite(v) ? v : null
}

function SayiKutusu({ alan, disabled }: { alan: Extract<OzellikAlani, { tur: 'sayi' }>; disabled?: boolean }) {
  const [metin, setMetin] = useState(sayiMetni(alan.deger))
  const odakta = useRef(false)
  useEffect(() => {
    if (!odakta.current) setMetin(sayiMetni(alan.deger))
  }, [alan.deger])
  return (
    <Kutu
      deger={metin}
      disabled={disabled}
      aria-label={alan.etiket}
      data-alan={alan.anahtar}
      odak={() => (odakta.current = true)}
      bitti={() => {
        odakta.current = false
        setMetin(sayiMetni(alan.deger))
      }}
      degisti={(s) => {
        setMetin(s)
        const v = sayiOku(s)
        if (v === null) return
        if (alan.tamSayi && !Number.isInteger(v)) return
        if (alan.min !== undefined && v < alan.min) return
        if (alan.max !== undefined && v > alan.max) return
        if (v !== alan.deger) alan.yaz(v)
      }}
      style={{ textAlign: 'right' }}
    />
  )
}

function RenkKutusu({ alan, disabled }: { alan: Extract<OzellikAlani, { tur: 'renk' }>; disabled?: boolean }) {
  const gecerli = /^#[0-9a-fA-F]{6}$/.test(alan.deger)
  return (
    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
      <input
        type="color"
        aria-label={alan.etiket}
        disabled={disabled}
        value={gecerli ? alan.deger : '#ffffff'}
        onChange={(e) => alan.yaz(e.target.value)}
        style={{ width: 30, height: 22, padding: 0, border: '1px solid var(--tb-control-border)', borderRadius: 3, background: 'none', flex: 'none' }}
      />
      <Kutu deger={alan.deger} disabled={disabled} degisti={(s) => alan.yaz(s.trim())} mono data-alan={alan.anahtar} />
    </div>
  )
}

function Duzenleyici({ alan, disabled }: { alan: OzellikAlani; disabled?: boolean }): ReactNode {
  switch (alan.tur) {
    case 'metin':
      return <Kutu deger={alan.deger} disabled={disabled} yerTutucu={alan.yerTutucu} mono={alan.mono} odak={alan.odak} degisti={alan.yaz} aria-label={alan.etiket} data-alan={alan.anahtar} />
    case 'sayi':
      return <SayiKutusu alan={alan} disabled={disabled} />
    case 'secim':
      return <Secim deger={alan.deger} secenekler={alan.secenekler} degisti={alan.yaz} disabled={disabled} aria-label={alan.etiket} />
    case 'onay':
      return <OnayKutusu isaretli={alan.deger} degisti={alan.yaz} disabled={disabled} title={alan.etiket} />
    case 'renk':
      return <RenkKutusu alan={alan} disabled={disabled} />
  }
}

export function OzellikIzgarasi({ gruplar, disabled, aciklama }: { gruplar: readonly OzellikGrubu[]; disabled?: boolean; aciklama?: boolean }) {
  const [odak, setOdak] = useState<string | null>(null)
  const tumu = gruplar.flatMap((g) => g.alanlar)
  const ipucu = tumu.find((a) => a.anahtar === odak)?.ipucu
  return (
    <div data-ozellik-izgarasi style={{ border: '1px solid var(--tb-border)', borderRadius: 3, overflow: 'hidden', opacity: disabled ? 0.6 : 1 }}>
      {gruplar.map((g) => (
        <div key={g.kategori}>
          <div style={{ background: 'var(--tb-surface-sunken)', fontSize: 11, fontWeight: 600, padding: '4px 8px', borderBottom: '1px solid var(--tb-divider)' }}>{g.kategori}</div>
          {g.alanlar.map((a) => (
            <div
              key={a.anahtar}
              onFocusCapture={() => setOdak(a.anahtar)}
              title={a.ipucu}
              style={{ display: 'grid', gridTemplateColumns: '42% 1fr', alignItems: 'center', minHeight: 30, borderBottom: '1px solid var(--tb-divider)' }}
            >
              <div style={{ padding: '0 8px', fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.etiket}</div>
              <div style={{ padding: '2px 6px 2px 0' }}>
                <Duzenleyici alan={a} disabled={disabled} />
              </div>
            </div>
          ))}
        </div>
      ))}
      {aciklama && (
        <div style={{ minHeight: 36, padding: '6px 8px', fontSize: 11, color: 'var(--tb-text-secondary)', background: 'var(--tb-surface-sunken)' }}>{ipucu ?? ''}</div>
      )}
    </div>
  )
}
