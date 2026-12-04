// ASKIYA AL — açıklama, müşteri (serbest ad YA DA carinin kendisi), telefon ve "askı fişi yazdır"
// (Hızlı Satış AskiyaAlDialog). Numarayı sunucu sayaçtan verir; form yalnız künyeyi toplar.
//
// MÜŞTERİNİN İKİ HÂLİ VARDIR ve ikisi aynı anda olmaz: kasiyer ya serbest bir ad yazar ("kırmızı
// montlu bey") ya da kataloğun carisini bağlar. Cari bağlıyken ad kutusu gizlenir; askı kaydı cari
// bağlıysa `id + ünvan` taşır ve çağrılan sepete MÜŞTERİ OLARAK iner. Telefon BOŞSA karttan dolar;
// kasiyerin yazdığı numara ezilmez.
//
// Seçenek (ctor sırası): `musteri` serbest ad önceden; `yazdirOnDeger`; `musteriler` seçilebilir cariler
// (boşsa Seç düğmesi yok); `sepetToplami`; `bagliMusteri` sepette zaten cari varsa askı ona bağlı doğar.
// Sonuç: `{ aciklama, musteri (cari bağlıysa ''), secilenMusteri, telefon, yazdir }`.
import { useState } from 'react'
import { Diyalog, KasaAlan, OnayKutusu, SetDugme, Simge } from '@/bilesen'
import { Para } from '@/govde/ortak/para'
import { tlBicim } from '@/govde/satis'
import { t } from '@/metin'
import { FormAlani } from '@/kabuk/arka-ofis/ortak'
import { diyalogAc, type SatisDiyalogOzellikleri } from './diyalog-ac'
import MusteriSecDialog from './MusteriSecDialog'
import type { MusteriSatiri } from './suzgec'

export interface AskiyaAlDialogSecenek {
  musteri: string
  yazdirOnDeger: boolean
  musteriler?: readonly MusteriSatiri[]
  sepetToplami: Para | string
  bagliMusteri?: MusteriSatiri | null
}
export interface AskiyaAlDialogSonuc {
  aciklama: string
  /** Serbest yazılan ad; cari BAĞLIYSA boştur (künye carinin ünvanıdır). */
  musteri: string
  secilenMusteri: MusteriSatiri | null
  telefon: string
  yazdir: boolean
}

export default function AskiyaAlDialog({ secenek, bitir }: SatisDiyalogOzellikleri<AskiyaAlDialogSecenek, AskiyaAlDialogSonuc>) {
  const musteriler = secenek.musteriler ?? []
  const [aciklama, setAciklama] = useState('')
  const [ad, setAd] = useState(secenek.musteri)
  const [telefon, setTelefon] = useState(secenek.bagliMusteri && secenek.bagliMusteri.telefon ? secenek.bagliMusteri.telefon : '')
  const [yazdir, setYazdir] = useState(secenek.yazdirOnDeger)
  const [secilen, setSecilen] = useState<MusteriSatiri | null>(secenek.bagliMusteri ?? null)
  const toplam = typeof secenek.sepetToplami === 'string' ? Para.oku(secenek.sepetToplami) : secenek.sepetToplami

  const musteriKur = (m: MusteriSatiri | null, mevcutTelefon: string) => {
    setSecilen(m)
    if (m && mevcutTelefon.trim().length === 0 && m.telefon.length > 0) setTelefon(m.telefon)
  }

  const musteriSec = async () => {
    const s = await diyalogAc(MusteriSecDialog, { musteriler, perakendeSecilebilir: false })
    if (s?.secilen) musteriKur(s.secilen, telefon)
  }

  return (
    <Diyalog
      acik
      cerceve="panel"
      baslik={t('Aski.AlBaslik')}
      aciklama={t('Aski.AlAciklama')}
      genislik={440}
      tamamMetni={t('Aski.AlBaslik')}
      kabul={() => bitir({ aciklama: aciklama.trim(), musteri: secilen ? '' : ad.trim(), secilenMusteri: secilen, telefon: telefon.trim(), yazdir })}
      vazgec={() => bitir(null)}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <FormAlani etiket={t('Aski.Aciklama')}>
          <KasaAlan olcu="form" ipucu={t('Aski.Aciklama.Ipucu')} value={aciklama} onChange={(e) => setAciklama(e.target.value)} data-ilk-odak="" />
        </FormAlani>
        <FormAlani etiket={t('Aski.MusteriOpsiyonel')} style={{ marginTop: 6 }}>
          {secilen === null ? (
            <div style={{ display: 'flex', gap: 8 }}>
              <KasaAlan olcu="form" ipucu={t('Aski.Musteri.Ipucu')} value={ad} onChange={(e) => setAd(e.target.value)} style={{ flex: 1 }} />
              {musteriler.length > 0 && <SetDugme onClick={() => void musteriSec()}>{t('Aski.MusteriSec')}</SetDugme>}
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 12px',
                borderRadius: 8,
                border: '1px solid var(--tb-border)',
                background: 'var(--tb-surface-sunken, var(--tb-grid-surface))',
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{secilen.ad}</div>
                <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--tb-text-secondary)' }}>{secilen.kod}</div>
              </div>
              <button
                type="button"
                title={t('Aski.MusteriKaldir')}
                aria-label={t('Aski.MusteriKaldir')}
                onClick={() => setSecilen(null)}
                style={{ background: 'transparent', border: 0, padding: 8, color: 'inherit', cursor: 'pointer', display: 'flex' }}
              >
                <Simge ad="Close" boyut={16} />
              </button>
            </div>
          )}
        </FormAlani>
        <FormAlani etiket={t('Aski.Telefon')} style={{ marginTop: 6 }}>
          <KasaAlan olcu="form" ipucu={t('Aski.Telefon.Ipucu')} value={telefon} onChange={(e) => setTelefon(e.target.value)} style={{ fontFamily: 'var(--font-mono)' }} />
        </FormAlani>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, padding: 10, borderRadius: 8, border: '1px solid var(--tb-border)' }}>
          <div style={{ flex: 1 }}>
            <div>{t('Aski.FisYazdir')}</div>
            <div style={{ fontSize: 11, color: 'var(--tb-text-secondary)' }}>{t('Aski.FisYazdir.Aciklama')}</div>
          </div>
          <OnayKutusu isaretli={yazdir} degisti={setYazdir} title={t('Aski.FisYazdir')} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', padding: '8px 12px', borderRadius: 8, background: 'var(--tb-surface-sunken, var(--tb-grid-surface))' }}>
          <span style={{ flex: 1, color: 'var(--tb-text-secondary)' }}>{t('Aski.SepetToplami')}</span>
          <span style={{ fontWeight: 700, fontSize: 16 }}>{tlBicim(toplam)}</span>
        </div>
      </div>
    </Diyalog>
  )
}
