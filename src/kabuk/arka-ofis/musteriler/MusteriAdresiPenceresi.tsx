// MÜŞTERİ ADRESİ (Hızlı Satış `MusteriAdresiDialog`, 600×640) — kartın "Diğer adresler" satırı. Alanlar alt alta:
// Adres Türü · Başlık · (sevkte) Sevk Ünvanı · Adres · İlçe · Şehir · Ülke · Posta Kodu · Not. Yeni satır sevk
// adresidir, ülke Türkiye. Fatura adresinde sevk ünvanı YAZILMAZ (gizli kutuda kalmış metin sessizce gitmesin).
// Açılışta imleç başlıktadır; Tamam satırı karta işler (sunucuya karttan Kaydet'le gider).
import { useEffect, useId, useState } from 'react'
import { KasaAlan, KasaSecim } from '@/bilesen'
import { t } from '@/metin'
import { SEVK_ADRESI, FATURA_ADRESI, yeniAdres, type MusteriAdresi } from '@/govde/arka-ofis/musteriler/musteri-karti'
import { ArkaOfisPenceresi } from '../ortak/ArkaOfisPenceresi'
import { FormAlani } from '../ortak/FormAlani'
import { useArkaOfisIsi } from '../ortak/is-durumu'

export interface MusteriAdresiOzellikleri {
  /** Düzenlenen satır; null = yeni. */
  mevcut: MusteriAdresi | null
  /** Tamam'da satır, vazgeçte null. */
  kapat: (adres: MusteriAdresi | null) => void
}

type Metin = 'baslik' | 'unvan' | 'adres' | 'ilce' | 'sehir' | 'ulke' | 'postaKodu' | 'not'

export default function MusteriAdresiPenceresi({ mevcut, kapat }: MusteriAdresiOzellikleri) {
  const is = useArkaOfisIsi()
  const [a, setA] = useState<MusteriAdresi>(() => mevcut ?? yeniAdres())
  const baslikId = useId()
  const sevk = a.tur === SEVK_ADRESI

  useEffect(() => {
    const z = setTimeout(() => document.getElementById(baslikId)?.focus(), 0)
    return () => clearTimeout(z)
  }, [baslikId])

  const kutu = (alan: Metin, etiket: Parameters<typeof t>[0], ipucu: Parameters<typeof t>[0], id?: string) => (
    <FormAlani etiket={t(etiket)} alan={alan}>
      <KasaAlan olcu="form" id={id} aria-label={t(etiket)} ipucu={t(ipucu)} value={a[alan]} onChange={e => setA(x => ({ ...x, [alan]: e.target.value }))} />
    </FormAlani>
  )

  const tamam = () => kapat({ ...a, unvan: sevk ? a.unvan : '' })

  return (
    <ArkaOfisPenceresi
      baslik={t(mevcut ? 'MusteriKarti.AdresDuzenle' : 'MusteriKarti.AdresEkle')}
      kapat={() => kapat(null)}
      is={is}
      genislik={600}
      yukseklik={640}
      dugmeler={{ tamam: true, iptal: true }}
      tamamMetni={t('MusteriKarti.Tamam')}
      iptalMetni={t('MusteriKarti.Vazgec')}
      kabul={tamam}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <FormAlani etiket={t('MusteriKarti.AdresTuru')} alan="adresTuru">
          <KasaSecim
            olcu="form"
            aria-label={t('MusteriKarti.AdresTuru')}
            secenekler={[
              { deger: FATURA_ADRESI, etiket: t('MusteriKarti.FaturaAdresiTuru') },
              { deger: SEVK_ADRESI, etiket: t('MusteriKarti.SevkAdresiTuru') },
            ]}
            deger={sevk ? SEVK_ADRESI : FATURA_ADRESI}
            degisti={tur => setA(x => ({ ...x, tur }))}
          />
        </FormAlani>
        {kutu('baslik', 'MusteriKarti.AdresBasligi', 'MusteriKarti.AdresBasligiIpucu', baslikId)}
        {sevk && kutu('unvan', 'MusteriKarti.SevkUnvani', 'MusteriKarti.SevkUnvaniIpucu')}
        {kutu('adres', 'MusteriKarti.Adres', 'MusteriKarti.AdresIpucu')}
        {kutu('ilce', 'MusteriKarti.Ilce', 'MusteriKarti.IlceIpucu')}
        {kutu('sehir', 'MusteriKarti.Sehir', 'MusteriKarti.SehirIpucu')}
        {kutu('ulke', 'MusteriKarti.Ulke', 'MusteriKarti.UlkeIpucu')}
        {kutu('postaKodu', 'MusteriKarti.PostaKodu', 'MusteriKarti.PostaKoduIpucu')}
        {kutu('not', 'MusteriKarti.Not', 'MusteriKarti.NotIpucu')}
      </div>
    </ArkaOfisPenceresi>
  )
}
