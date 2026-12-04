// CARİ HESAP EKSTRESİ (Hızlı Satış `EkstreDialog`, 520 genişlik): rozetli başlık (Evrak simgesi, "Cari Hesap Ekstresi",
// altında ünvan), Başlangıç (ay başı) · Bitiş (bugün), Tasarım Şablonu (varsayılan sistem şablonu + firmanın bantlı
// şablonları) ve notu; altta İptal · Önizle · yeşil Yazdır / PDF. Önizle evrak önizleme penceresini açar (Yazdır ve
// PDF Kaydet oradadır); Yazdır / PDF ekstreyi PDF dosyasına yazar. Basım `ekstreBasimiHazirla`dadır (tel + gövde).
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { EylemDugmesi, KasaSecim, KasaSimgeleri, Simge, TarihKutusu } from '@/bilesen'
import { ayBasi, bugunYerel } from '@/govde/arka-ofis/ortak/tarih-araligi'
import { SablonSurumHatasi } from '@/govde/ortak/sablon-surumu'
import { yazdirma } from '@/govde/yazdirma'
import { ArkaOfisPenceresi, FormAlani, hataBandi, useArkaOfisIsi } from '@/kabuk/arka-ofis/ortak'
import { t } from '@/metin'
import { ekstreBasimiHazirla, ekstreSablonlari, type EkstreBasimi } from '@/tel/api/arka-ofis/musteriler/ekstre'
import type { CariOzeti } from '@/tel/api/arka-ofis/ortak-modeller'
import { qk } from '@/tel/api/arka-ofis/musteriler/qk'
import { SISTEM_EKSTRE_SABLONU } from '@/govde/evrak/ekstre'
import EvrakOnizlemePenceresi from './EvrakOnizlemePenceresi'

export interface EkstreOzellikleri {
  musteri: CariOzeti
  kapat: () => void
}

const DUGME = { height: 44, minWidth: 120 } as const

export default function EkstrePenceresi({ musteri, kapat }: EkstreOzellikleri) {
  const is = useArkaOfisIsi()
  const [bas, setBas] = useState<string | null>(() => ayBasi(bugunYerel()))
  const [bit, setBit] = useState<string | null>(() => bugunYerel())
  const [secim, setSecim] = useState<string | null>(null)
  const [onizleme, setOnizleme] = useState<EkstreBasimi | null>(null)
  const [hazirlaniyor, setHazirlaniyor] = useState(false)

  const sablonlar = useQuery({ queryKey: qk.ekstreSablonlari(), queryFn: ekstreSablonlari, retry: false })
  const liste = sablonlar.data?.sablonlar ?? []
  const secili = secim ?? sablonlar.data?.secim ?? SISTEM_EKSTRE_SABLONU
  const secenekler = [
    { deger: SISTEM_EKSTRE_SABLONU, etiket: t('Ekstre.SistemSablonu') },
    ...liste.map(s => ({ deger: s.uid, etiket: s.isDefault ? s.name + t('Ekstre.VarsayilanRozet') : s.name })),
  ]

  /** Tarih denetimi ve basım; hata bantta söylenir, null döner. */
  const hazirla = async (): Promise<EkstreBasimi | null> => {
    if (!bas || !bit) {
      is.bantGoster(t('Ekstre.TarihSec'), 'hata')
      return null
    }
    if (bas > bit) {
      is.bantGoster(t('Ekstre.TarihSirasi'), 'hata')
      return null
    }
    setHazirlaniyor(true)
    try {
      return await ekstreBasimiHazirla(musteri, bas, bit, liste, secili, bugunYerel())
    } catch (e) {
      if (e instanceof SablonSurumHatasi) is.bantGoster(e.message, 'uyari')
      else is.bantGoster(t('Ekstre.Uretilemedi', hataBandi(e).mesaj), 'hata')
      return null
    } finally {
      setHazirlaniyor(false)
    }
  }

  const onizle = async () => {
    const b = await hazirla()
    if (b) setOnizleme(b)
  }

  const yazdir = async () => {
    const b = await hazirla()
    if (!b) return
    let kaydedildi = false
    if (await is.calistir(async () => (kaydedildi = await yazdirma().pdfKaydet(b.dosyaAdi, b.html))) && kaydedildi) kapat()
  }

  const mesgul = hazirlaniyor || is.mesgul

  return (
    <ArkaOfisPenceresi baslik={t('Ekstre.CariHesapEkstresi')} kapat={kapat} is={{ ...is, mesgul }} genislik={520} yukseklik={430} dugmeler={{}} altSerit={false}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 12, alignItems: 'center', marginBottom: 2 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--tb-accent-subtle)', display: 'grid', placeItems: 'center' }}>
            <Simge ad={KasaSimgeleri.Evrak} boyut={20} style={{ color: 'var(--tb-accent)' }} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 17, fontWeight: 600 }}>{t('Ekstre.CariHesapEkstresi')}</div>
            <div style={{ fontSize: 13, opacity: 0.7, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{musteri.ad}</div>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 16 }}>
          <FormAlani etiket={t('Ekstre.Baslangic')}>
            <TarihKutusu deger={bas} degisti={setBas} aria-label={t('Ekstre.Baslangic')} />
          </FormAlani>
          <FormAlani etiket={t('Ekstre.Bitis')}>
            <TarihKutusu deger={bit} degisti={setBit} aria-label={t('Ekstre.Bitis')} />
          </FormAlani>
        </div>
        <div>
          <FormAlani etiket={t('Ekstre.Sablon')}>
            <KasaSecim olcu="form" aria-label={t('Ekstre.Sablon')} secenekler={secenekler} deger={secili} degisti={setSecim} />
          </FormAlani>
          <div style={{ fontSize: 12, marginTop: 4, color: 'var(--tb-text-secondary)' }}>{t('Ekstre.SablonIpucu')}</div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 8 }}>
          <EylemDugmesi simge={KasaSimgeleri.Kapat} metin={t('tb.Common.Cancel')} style={DUGME} onClick={() => !mesgul && kapat()} />
          <EylemDugmesi simge={KasaSimgeleri.Onizle} metin={t('Ekstre.Onizle')} style={DUGME} disabled={mesgul} onClick={() => void onizle()} />
          <EylemDugmesi simge={KasaSimgeleri.Yazici} metin={t('Ekstre.YazdirPdf')} tur="onay" style={DUGME} disabled={mesgul} onClick={() => void yazdir()} />
        </div>
      </div>
      {onizleme && (
        <EvrakOnizlemePenceresi
          baslik={onizleme.baslik}
          html={onizleme.html}
          dosyaAdi={onizleme.dosyaAdi}
          kapat={() => {
            setOnizleme(null)
            kapat()
          }}
        />
      )}
    </ArkaOfisPenceresi>
  )
}
