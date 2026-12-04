// TarihKutusu (Hızlı Satış Kabuk/Bilesenler/TarihKutusu.cs): düzenlenebilir "gg.aa.yyyy" metni +
// sağda takvim düğmesi. Enter ya da odak çıkışı uygular; geçersiz metin eski değere döner. F4 ya
// da Alt+↓ takvimi açar. Takvim pazartesi başlar, 6×7 gün; bugün kenarlı, seçili gün vurgu dolgulu.
// Değer `YYYY-MM-DD` metnidir; null = boş.

import clsx from 'clsx'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Acilir } from './Acilir'
import { Simge } from './simge'
import { GUN_ADLARI, ayBasligi, ayKaydir, ayOf, bugun, takvimGunleri, tarihCoz, tarihYaz, type AyAnahtari } from './tarih-metni'

export interface TarihKutusuOzellikleri {
  deger: string | null
  /** Tarih uygulandı (Enter, odak çıkışı ya da takvimden gün) ve değişti. */
  degisti: (deger: string | null) => void
  disabled?: boolean
  className?: string
  style?: CSSProperties
  id?: string
  'aria-label'?: string
}

export function TarihKutusu({ deger, degisti, disabled, className, style, id, 'aria-label': ariaEtiketi }: TarihKutusuOzellikleri) {
  const [metin, setMetin] = useState(() => tarihYaz(deger))
  const [acik, setAcik] = useState(false)
  const [ay, setAy] = useState<AyAnahtari>(() => ayOf(deger ?? bugun()))
  const kutu = useRef<HTMLDivElement>(null)
  const girdi = useRef<HTMLInputElement>(null)

  useEffect(() => setMetin(tarihYaz(deger)), [deger])

  const sec = (yeni: string | null) => {
    setMetin(tarihYaz(yeni))
    if (yeni !== deger) degisti(yeni)
  }

  const uygula = () => {
    const ham = metin.trim()
    if (ham.length === 0) return sec(null)
    const t = tarihCoz(ham)
    if (t) sec(t)
    else setMetin(tarihYaz(deger))
  }

  const ac = () => {
    if (disabled) return
    setAy(ayOf(deger ?? bugun()))
    setAcik(true)
  }

  const gunSec = (g: string) => {
    setAcik(false)
    sec(g)
    girdi.current?.focus()
  }

  const bugunTarihi = bugun()

  return (
    <div
      ref={kutu}
      className={clsx('kasa-kutu', className)}
      data-acik={acik ? 'true' : undefined}
      data-devre-disi={disabled ? 'true' : undefined}
      style={{ display: 'grid', gridTemplateColumns: '1fr auto', height: 40, minWidth: 160, borderRadius: 8, ...style }}
    >
      <input
        ref={girdi}
        id={id}
        aria-label={ariaEtiketi}
        value={metin}
        disabled={disabled}
        placeholder="gg.aa.yyyy"
        inputMode="numeric"
        spellCheck={false}
        autoComplete="off"
        style={{ padding: '0 4px 0 12px', fontSize: 15, height: '100%' }}
        onChange={e => setMetin(e.target.value)}
        onBlur={uygula}
        onKeyDown={e => {
          if (e.key === 'Enter') {
            e.preventDefault()
            e.stopPropagation()
            uygula()
          } else if (e.key === 'F4' || (e.key === 'ArrowDown' && e.altKey)) {
            e.preventDefault()
            ac()
          }
        }}
      />
      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        title="Takvimi aç (F4)"
        aria-label="Takvimi aç (F4)"
        onMouseDown={e => e.preventDefault()}
        onClick={() => (acik ? setAcik(false) : ac())}
        style={{ display: 'flex', alignItems: 'center', padding: '0 10px', border: 0, background: 'transparent', color: 'var(--color-kasa-metin-ikincil)' }}
      >
        <Simge ad="CalendarMonthOutline" boyut={18} />
      </button>
      <Acilir acik={acik} kapat={() => setAcik(false)} capa={kutu} yerlesim="altSag" ofset={4}>
        <Takvim ay={ay} ayDegisti={setAy} secili={deger} bugun={bugunTarihi} sec={gunSec} />
      </Acilir>
    </div>
  )
}

function Takvim({
  ay,
  ayDegisti,
  secili,
  bugun: bugunTarihi,
  sec,
}: {
  ay: AyAnahtari
  ayDegisti: (a: AyAnahtari) => void
  secili: string | null
  bugun: string
  sec: (g: string) => void
}) {
  const ilk = useRef<HTMLButtonElement>(null)
  useEffect(() => ilk.current?.focus(), [])
  const gunler = takvimGunleri(ay)
  const ayDugmesi = (simge: 'ChevronLeft' | 'ChevronRight', ipucu: string, yon: number) => (
    <button
      type="button"
      className="kasa-acilir-dugme"
      title={ipucu}
      aria-label={ipucu}
      onClick={() => ayDegisti(ayKaydir(ay, yon))}
      style={{ width: 30, height: 30, borderRadius: 6, borderWidth: 1 }}
    >
      <Simge ad={simge} boyut={16} />
    </button>
  )
  // Açılışta odak seçili güne (yoksa bugüne, yoksa ayın ilk gününe) gider; Esc kapatır.
  const odakGunu = gunler.find(g => g.tarih === secili) ?? gunler.find(g => g.tarih === bugunTarihi) ?? gunler.find(g => !g.disarida)!
  return (
    <div className="kasa-acilir-yuzey" style={{ padding: 12 }}>
      <div style={{ width: 7 * 36 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', alignItems: 'center', marginBottom: 8 }}>
          {ayDugmesi('ChevronLeft', 'Önceki ay', -1)}
          <div style={{ textAlign: 'center', fontSize: 14, fontWeight: 600 }}>{ayBasligi(ay)}</div>
          {ayDugmesi('ChevronRight', 'Sonraki ay', 1)}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', marginBottom: 4 }}>
          {GUN_ADLARI.map(g => (
            <div
              key={g}
              style={{ height: 28, lineHeight: '28px', textAlign: 'center', fontSize: 12, fontWeight: 600, color: 'var(--color-kasa-metin-ikincil)' }}
            >
              {g}
            </div>
          ))}
        </div>
        <div role="grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', justifyItems: 'center' }}>
          {gunler.map(g => {
            const seciliMi = g.tarih === secili
            return (
              <button
                key={g.tarih}
                ref={g === odakGunu ? ilk : undefined}
                type="button"
                className="kasa-acilir-dugme"
                data-secili={seciliMi ? 'true' : undefined}
                aria-pressed={seciliMi}
                aria-label={tarihYaz(g.tarih)}
                onClick={() => sec(g.tarih)}
                style={{
                  width: 32,
                  height: 32,
                  margin: 2,
                  borderRadius: 6,
                  borderWidth: g.tarih === bugunTarihi && !seciliMi ? 1 : 0,
                  fontSize: 13,
                  fontWeight: seciliMi ? 700 : 500,
                  opacity: g.disarida && !seciliMi ? 0.45 : 1,
                }}
              >
                {g.gun}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
