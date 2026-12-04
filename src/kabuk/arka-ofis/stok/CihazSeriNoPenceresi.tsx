// CİHAZ SERİ NO — seri takipli satırın serileri (Hızlı Satış `CihazSeriNoDialog`). Üstte ürün adı ve sayaç
// (adet tutmazsa kırmızı); okutma kutusu ve Yapıştır; seri listesi (seri, durum notu, sil); altta ipucu,
// İptal ve Tamam. Enter kutuda metin varsa ekler, kutu boşken onaylar; Esc vazgeçer. Adet miktara eşit olmadan
// onaylanmaz. Okutma anı durum sorgusu (yalnız `stock.read` izninde) uyarıdır; yeniden alış onay ister.
import { useRef, useState } from 'react'
import { Diyalog, EylemDugmesi, KasaAlan, KasaSimgeleri, Simge, sor } from '@/bilesen'
import type { Para } from '@/govde/ortak/para'
import {
  mukerrerMesaji,
  seriAdetTamam,
  seriEkle,
  seriListesi,
  seriListesiHatasi,
  seriSayaci,
  seriSil,
  type SeriDurumUyarisi,
  type SeriListesi,
} from '@/govde/arka-ofis/stok/cihaz-seri-no'
import { t } from '@/metin'

/** Okutma anı durum sorgusu: uyarı türü ve metni. */
export type SeriDurumSorgusu = (seri: string) => Promise<{ uyari: SeriDurumUyarisi; metin: string }>

export interface CihazSeriNoOzellikleri {
  urunAd: string
  miktar: Para
  seriler: readonly string[]
  /** Null = sorgu yok (stock.read yok). */
  durumSorgusu?: SeriDurumSorgusu | null
  /** Onaylanırsa seri listesi, vazgeçilirse null. */
  kapat: (seriler: string[] | null) => void
}

export default function CihazSeriNoPenceresi({ urunAd, miktar, seriler, durumSorgusu, kapat }: CihazSeriNoOzellikleri) {
  const [liste, setListe] = useState<SeriListesi>(() => seriListesi(miktar, seriler))
  const listeRef = useRef(liste)
  listeRef.current = liste
  const [notlar, setNotlar] = useState<Record<string, string>>({})
  const [okutma, setOkutma] = useState('')
  const [uyari, setUyari] = useState<string | null>(null)
  const kutu = useRef<HTMLInputElement>(null)

  const guncelle = (l: SeriListesi) => {
    listeRef.current = l
    setListe(l)
  }

  const ekle = async (metin: string | null | undefined) => {
    const sonuc = seriEkle(listeRef.current, metin)
    guncelle(sonuc.liste)
    setUyari(sonuc.mukerrer.length > 0 ? mukerrerMesaji(sonuc.mukerrer) : null)
    if (!durumSorgusu) return
    for (const seri of sonuc.eklenen) {
      let durum: { uyari: SeriDurumUyarisi; metin: string }
      try {
        durum = await durumSorgusu(seri)
      } catch {
        // Sorgu yalnız uyarıdır: düşerse seri listede kalır, karar sunucunun kayıt bekçisindedir.
        continue
      }
      if (durum.uyari === 'yok') continue
      if (durum.uyari === 'yenidenAlisOnayi' && !(await sor(t('CihazSeri.YenidenAlisBaslik'), durum.metin))) {
        guncelle(seriSil(listeRef.current, seri))
        continue
      }
      setNotlar(n => ({ ...n, [seri]: durum.uyari === 'yenidenAlisOnayi' ? t('CihazSeri.YenidenAlis') : durum.metin }))
    }
  }

  const onayla = () => {
    const hata = seriListesiHatasi(listeRef.current)
    if (hata) {
      setUyari(hata)
      return
    }
    kapat([...listeRef.current.seriler])
  }

  const yapistir = async () => {
    let metin: string | null = null
    try {
      metin = await navigator.clipboard.readText()
    } catch {
      return
    }
    await ekle(metin)
    kutu.current?.focus()
  }

  const tamam = seriAdetTamam(liste)

  return (
    <Diyalog acik cerceve="pencere" baslik={t('CihazSeri.Baslik')} genislik={620} yukseklik={560} enAzYukseklik={420} dugmeler={{}} altSerit={false} vazgec={() => kapat(null)} kaydir={false}>
      <div style={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ fontSize: 16, fontWeight: 600, overflowWrap: 'anywhere' }}>{urunAd}</div>
          <div data-sayac="" style={{ fontSize: 16, fontWeight: 700, color: tamam ? 'var(--color-kasa-metin)' : 'var(--color-kasa-kirmizi)' }}>
            {t('CihazSeri.Sayac', seriSayaci(liste))}
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, marginBottom: 12 }}>
          <KasaAlan
            ref={kutu}
            autoFocus
            value={okutma}
            ipucu={t('CihazSeri.OkutIpucu')}
            solIcerik={<Simge ad={KasaSimgeleri.BarkodOku} boyut={20} style={{ margin: '0 8px 0 14px', color: 'var(--color-kasa-metin-ikincil)' }} />}
            onChange={e => setOkutma(e.target.value)}
            onPaste={e => {
              // Çok satırlı pano metni tek satırlı kutuda kaybolmasın: doğrudan listeye eklenir.
              e.preventDefault()
              void ekle(e.clipboardData.getData('text'))
            }}
            onKeyDown={e => {
              if (e.key !== 'Enter' || e.altKey || e.ctrlKey || e.shiftKey || e.metaKey) return
              e.preventDefault()
              e.stopPropagation()
              if (okutma.trim().length === 0) {
                onayla()
                return
              }
              const metin = okutma
              setOkutma('')
              void ekle(metin)
            }}
          />
          <EylemDugmesi simge="ContentPaste" metin={t('CihazSeri.Yapistir')} onClick={() => void yapistir()} />
        </div>
        <div
          style={{
            flex: '1 1 auto',
            minHeight: 0,
            overflow: 'auto',
            borderRadius: 10,
            border: '1px solid var(--tb-border)',
            background: 'var(--tb-grid-surface)',
            padding: 4,
          }}
        >
          {liste.seriler.length === 0 ? (
            <div style={{ display: 'grid', placeItems: 'center', height: '100%', color: 'var(--tb-text-secondary)' }}>{t('CihazSeri.Bos')}</div>
          ) : (
            liste.seriler.map(seri => (
              <div key={seri} data-seri={seri} style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', columnGap: 12, alignItems: 'center', margin: '2px 8px' }}>
                <span style={{ fontSize: 15, fontFamily: 'var(--font-mono)' }}>{seri}</span>
                <span style={{ fontSize: 12, opacity: 0.75, overflowWrap: 'anywhere' }}>{notlar[seri] ?? ''}</span>
                <button
                  type="button"
                  className="tb-dugme"
                  data-tur="sade"
                  aria-label={t('MusteriKarti.SatirSil')}
                  onClick={() => guncelle(seriSil(listeRef.current, seri))}
                  style={{ width: 44, height: 40, display: 'grid', placeItems: 'center', color: 'var(--color-kasa-kirmizi)' }}
                >
                  <Simge ad={KasaSimgeleri.Cop} boyut={18} />
                </button>
              </div>
            ))
          )}
        </div>
        {uyari && <div style={{ color: 'var(--color-kasa-kirmizi)', fontSize: 13, marginTop: 8 }}>{uyari}</div>}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', columnGap: 8, alignItems: 'center', marginTop: 14 }}>
          <div style={{ fontSize: 12, opacity: 0.6 }}>{t('CihazSeri.KlavyeIpucu')}</div>
          <EylemDugmesi simge={KasaSimgeleri.Kapat} metin={t('Musteri.Iptal')} onClick={() => kapat(null)} />
          <EylemDugmesi simge={KasaSimgeleri.Sec} metin={t('CihazSeri.Tamam')} tur="onay" onClick={onayla} />
        </div>
      </div>
    </Diyalog>
  )
}
