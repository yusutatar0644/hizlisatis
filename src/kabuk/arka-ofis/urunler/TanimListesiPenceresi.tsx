// TANIM LİSTESİ (Hızlı Satış `TanimListesiDialog`, 440×520, en az 380) — Marka / Model / Üretim yeri
// serbest listesi. Üstte yeni değer kutusu + Ekle (Enter ekler); altında değerler, her birinin sağında
// çöp düğmesi. Yeni değer ürün adının yazım biçimiyle eklenir; yapıştırılan olduğu gibi kalır. Her
// yazım sunucuya anında gider ve güncel liste yeniden okunur (Y1). Kapanışta kart eklenen değeri seçer.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { KasaAlan, Simge } from '@/bilesen'
import { t } from '@/metin'
import { useAdKutusu, useArkaOfisIsi } from '@/kabuk/arka-ofis/ortak'
import type { TanimAnahtari } from '@/govde/arka-ofis/urunler/liste'
import { tanimEkle, tanimSil } from '@/tel/api/arka-ofis/urunler/api'
import { Pencere } from './parcalar'

export interface TanimListesiSonucu {
  liste: string[]
  degisti: boolean
  /** Bu pencerede eklenen son değer (silinmediyse). */
  eklenen: string | null
}

export interface TanimListesiPenceresiOzellikleri {
  anahtar: TanimAnahtari
  baslik: 'TanimListesi.Marka' | 'TanimListesi.Model' | 'TanimListesi.UretimYeri'
  liste: readonly string[]
  /** Ürün adının yazım biçimi (`aynen` · `kelime` · `buyuk`). */
  adYazimi: string
  kapat: (s: TanimListesiSonucu) => void
}

export default function TanimListesiPenceresi({ anahtar, baslik, liste: ilkListe, adYazimi, kapat }: TanimListesiPenceresiOzellikleri) {
  const is = useArkaOfisIsi()
  const [liste, setListe] = useState<string[]>([...ilkListe])
  const [yeni, setYeni] = useState('')
  const degisti = useRef(false)
  const eklenen = useRef<string | null>(null)
  const kutu = useRef<HTMLInputElement>(null)
  const adKutusu = useAdKutusu(yeni, setYeni, adYazimi)

  useEffect(() => kutu.current?.focus(), [])

  const kapanis = () => kapat({ liste, degisti: degisti.current, eklenen: eklenen.current })

  const ekle = async () => {
    const deger = adKutusu.bicimle().trim()
    if (!deger || is.mesgul) return
    let sonuc: string[] | null = null
    if (!(await is.tekYazim(async () => (sonuc = await tanimEkle(anahtar, deger))))) return
    setListe(sonuc ?? [])
    eklenen.current = deger
    degisti.current = true
    setYeni('')
    adKutusu.acilisDegeri('')
    kutu.current?.focus()
  }

  const sil = async (deger: string) => {
    if (is.mesgul) return
    let sonuc: string[] | null = null
    if (!(await is.tekYazim(async () => (sonuc = await tanimSil(anahtar, deger))))) return
    setListe(sonuc ?? [])
    if (eklenen.current === deger) eklenen.current = null
    degisti.current = true
  }

  const tus = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    e.stopPropagation()
    void ekle()
  }

  return (
    <Pencere baslik={t(baslik)} aciklama={t('TanimListesi.Aciklama')} kapat={kapanis} is={is} genislik={440} yukseklik={520} enAzGenislik={380}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <div style={{ flex: '1 1 auto', minWidth: 0 }}>
          <KasaAlan olcu="form" ref={kutu} value={yeni} ipucu={t('TanimListesi.YeniDeger')} {...adKutusu.girdi} onKeyDown={tus} aria-label={t('TanimListesi.YeniDeger')} />
        </div>
        <button
          type="button"
          className="tb-dugme"
          disabled={yeni.trim().length === 0}
          onClick={() => void ekle()}
          style={{ height: 40, minWidth: 96, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
        >
          <Simge ad="Plus" boyut={16} />
          <span>{t('TanimListesi.Ekle')}</span>
        </button>
      </div>
      {liste.length === 0 ? (
        <div
          data-bos=""
          style={{ height: 48, borderRadius: 8, border: '1px dashed var(--tb-border)', display: 'grid', placeItems: 'center', fontSize: 12, color: 'var(--tb-text-secondary)' }}
        >
          {t('TanimListesi.Bos')}
        </div>
      ) : (
        <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {liste.map(d => (
            <div key={d} data-tanim="" style={{ borderRadius: 8, border: '1px solid var(--tb-border)', padding: '4px 4px 4px 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d}</span>
              <button
                type="button"
                className="tb-dugme"
                data-tur="sade"
                title={t('TanimListesi.Sil', d)}
                aria-label={t('TanimListesi.Sil', d)}
                onClick={() => void sil(d)}
                style={{ width: 32, height: 30, padding: 0, display: 'grid', placeItems: 'center', color: 'var(--tb-danger)' }}
              >
                <Simge ad="TrashCanOutline" boyut={15} />
              </button>
            </div>
          ))}
        </div>
      )}
    </Pencere>
  )
}
