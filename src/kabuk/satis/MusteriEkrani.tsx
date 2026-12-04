// MÜŞTERİ EKRANI — ikinci monitörün penceresi (Hızlı Satış MusteriEkraniPenceresi). Görünüm BİLEREK tektir:
// koyu degrade zemin, uzaktan okunan büyük toplam; kasiyerin tema tercihi müşterinin ekranını değiştirmez.
// Üstte tür (SATIŞ/İADE) ve program adı, ortada satırlar (karşılamada "Hoş geldiniz"), altta toplam ve
// indirim; satış bitince yalnız ✓ ve teşekkür mesajı. Resim yoktur (Y10). Veri satış penceresinden köprüyle
// metin olarak gelir (`musteriVeriDinle`); bu pencere hesap yapmaz.
import { useEffect, useState } from 'react'
import { t } from '@/metin'
import { musteriEkraniOku, type MusteriEkraniVerisi } from './ekran/musteri-ekrani-veri'

const SOLUK = 'rgba(255,255,255,0.6)'
const CIZGI = 'rgba(255,255,255,0.1)'
const TOPLAM_RENGI = '#6EE7B7'

export function MusteriEkraniGorunumu({ veri }: { veri: MusteriEkraniVerisi }) {
  const zemin = 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)'
  if (veri.mesaj) {
    return (
      <div data-musteri-ekrani="mesaj" style={{ height: '100vh', width: '100vw', background: zemin, color: '#fff', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 16, padding: 32, boxSizing: 'border-box' }}>
        <div style={{ fontSize: 72, color: TOPLAM_RENGI, lineHeight: 1 }}>✓</div>
        <div data-musteri-mesaj="" style={{ fontSize: 44, fontWeight: 700, textAlign: 'center', overflowWrap: 'anywhere' }}>
          {veri.mesaj}
        </div>
      </div>
    )
  }
  return (
    <div data-musteri-ekrani="sepet" style={{ height: '100vh', width: '100vw', background: zemin, color: '#fff', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', margin: '24px 32px 0' }}>
        <span data-musteri-tur="" style={{ fontSize: 20, fontWeight: 600, color: SOLUK, flex: 1 }}>
          {t(veri.iade ? 'MusteriEkrani.Iade' : 'MusteriEkrani.Satis')}
        </span>
        <span style={{ fontSize: 20, color: SOLUK }}>{t('Uygulama.Ad')}</span>
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', margin: '12px 32px' }}>
        {veri.karsilama ? (
          <div style={{ fontSize: 30, color: SOLUK, textAlign: 'center', marginTop: 64 }}>{t('MusteriEkrani.HosGeldiniz')}</div>
        ) : (
          veri.satirlar.map((s, i) => (
            <div key={i} data-musteri-satiri="" style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', alignItems: 'center', borderBottom: `1px solid ${CIZGI}`, padding: '12px 0' }}>
              <span style={{ fontSize: 24, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.ad}</span>
              <span style={{ fontSize: 22, color: SOLUK, margin: '0 16px' }}>{s.miktar}</span>
              <span style={{ fontSize: 24, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{s.tutar}</span>
            </div>
          ))
        )}
      </div>
      <div style={{ background: 'rgba(0,0,0,0.3)', padding: '20px 32px', display: 'flex', alignItems: 'center' }}>
        <span style={{ fontSize: 28, fontWeight: 600, color: SOLUK, flex: 1 }}>{t('MusteriEkrani.Toplam')}</span>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
          {veri.indirim && <span style={{ fontSize: 22, color: SOLUK }}>{t('MusteriEkrani.Indirim', veri.indirim)}</span>}
          <span data-musteri-toplam="" style={{ fontSize: 64, fontWeight: 800, color: TOPLAM_RENGI, fontVariantNumeric: 'tabular-nums' }}>
            {veri.toplam}
          </span>
        </div>
      </div>
    </div>
  )
}

export function MusteriEkrani() {
  const [veri, setVeri] = useState<string>('')
  useEffect(() => window.hizlipos.musteriVeriDinle(setVeri), [])
  useEffect(() => {
    document.title = t('MusteriEkrani.Baslik')
  }, [])
  return <MusteriEkraniGorunumu veri={musteriEkraniOku(veri)} />
}
