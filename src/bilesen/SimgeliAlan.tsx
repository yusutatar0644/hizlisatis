// SimgeliAlan (Hızlı Satış Kabuk/Bilesenler/SimgeliAlan.axaml): üstte etiket (14 orta) ve sağa yaslı
// isteğe bağlı bağlantı (12 orta, vurgu rengi, üzerine gelince altı çizili); altında solunda 16 px
// simge olan 44 px kutu (köşe 8, 14 px, Tb.Input zemin, Tb.Border kenar, odakta Tb.Accent). Parola
// kipinde sağda göster/gizle düğmesi (28×28, köşe 6). Renkler setin belirteçlerinden (görünüm izlenir).

import { useId, useState, type InputHTMLAttributes, type Ref } from 'react'
import { Simge, type SimgeAdi } from './simge'

export interface SimgeliAlanOzellikleri extends Omit<InputHTMLAttributes<HTMLInputElement>, 'ref' | 'type'> {
  etiket: string
  simge: SimgeAdi
  /** Parola kutusu: gizli yazılır, göz düğmesiyle gösterilir. */
  parola?: boolean
  baglanti?: { metin: string; tikla: () => void }
  ipucu?: string
  ref?: Ref<HTMLInputElement>
}

export function SimgeliAlan({ etiket, simge, parola, baglanti, ipucu, id, ref, style, ...kalan }: SimgeliAlanOzellikleri) {
  const [goster, setGoster] = useState(false)
  const kendiKimligi = useId()
  const kimlik = id ?? kendiKimligi
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center' }}>
        <label htmlFor={kimlik} style={{ fontSize: 14, fontWeight: 500, color: 'var(--tb-text-primary)' }}>
          {etiket}
        </label>
        {baglanti && (
          <button type="button" className="simgeli-baglanti" onClick={baglanti.tikla}>
            {baglanti.metin}
          </button>
        )}
      </div>
      <div className="simgeli-kutu">
        <span style={{ display: 'flex', margin: '0 8px 0 12px', color: 'var(--tb-text-secondary)', pointerEvents: 'none' }}>
          <Simge ad={simge} boyut={16} />
        </span>
        <input
          ref={ref}
          id={kimlik}
          type={parola && !goster ? 'password' : 'text'}
          placeholder={ipucu}
          spellCheck={false}
          autoComplete={parola ? 'current-password' : 'off'}
          style={{ flex: 1, minWidth: 0, height: '100%', ...style }}
          {...kalan}
        />
        {parola && (
          <button
            type="button"
            tabIndex={-1}
            className="simgeli-goz"
            aria-label={goster ? 'Parolayı gizle' : 'Parolayı göster'}
            onMouseDown={e => e.preventDefault()}
            onClick={() => setGoster(g => !g)}
          >
            <Simge ad={goster ? 'EyeOffOutline' : 'EyeOutline'} boyut={16} />
          </button>
        )}
      </div>
    </div>
  )
}
