// RULO BELGE KİPİ (Hızlı Satış `RuloBelgeKipi`) — evrak/makbuz tasarımcısında Sayfa Boyutu Rulo 58/80
// mm iken görünen satır tabanlı rulo düzenleyicisi: üst şeritte Sayfa Boyutu ve Test bas, altında ortak
// satır editörü; sağ panelin başında bu cihazın Fiş / Rulo yazıcısı. Aynı rulo ailesinde 58 ↔ 80
// kâğıdı değiştirilir; A4/A5 seçimi pencereye sorulur (düzen dönüştürülmez). Okunamayan ya da daha
// yeni sürümün düzeni editörü boş ve kilitli açar, ortada gerekçe durur. Test bas açık (kaydedilmemiş
// olabilir) düzeni örnek veriyle yazdırma hizmetine verir; yazıcı tanımlı değilse sistem yazdırması.
import { EVRAK_SAYFA_SECENEKLERI } from '@/govde/dizayn/evrak-tasarimcisi'
import type { SatirTasarimcisi } from '@/govde/dizayn/satir-tasarimcisi'
import { YENI_SURUM_MESAJI } from '@/govde/ortak/sablon-surumu'
import {
  baglantiAdi,
  baskiBasarili,
  dilAdi,
  DPILER,
  depodanAyarKaynagi,
  profilHedefi,
  rasterMi,
  VARSAYILAN_DPI,
  yazdirma,
  type KasaYaziciAyari,
  type YaziciProfili,
} from '@/govde/yazdirma'
import type { ArkaOfisIsi } from '@/kabuk/arka-ofis/ortak'
import { t } from '@/metin'
import { useEffect, useState } from 'react'
import { Dugme, Kutucuk, Secim, type Secenek } from '../ortak/kontroller'
import { buyuk } from '../ortak/metin'
import { SatirEditoru } from '../ortak/SatirEditoru'
import { useTasarimci } from '../ortak/tasarimci-kancasi'
import { RULO_SAYFALARI, ruloSayfaMetni, type RuloSayfasi } from './EvrakOzellikPaneli'

/** Bu cihazın Fiş / Rulo yazıcısı (profil + kasa ayarından); okunamazsa tanımsız. */
export interface FisYazicisiBilgisi {
  tanimli: boolean
  profil: YaziciProfili | null
  /** Yazıcı bölümünün metni ("Bu cihaz: …" ya da "tanımlı değil"). */
  metin: string
}

const MM = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1, useGrouping: false })

/**
 * Yazıcı bölümünün metni (Hızlı Satış `RuloBelgeKipi.YaziciBolumunuTazele`): tanımsızsa uyarı; basım
 * genişliği biliniyorsa bağlantı · dil · dpi · mm, otomatikse bağlantı · dil · dpi · otomatik.
 */
export function cihazMetni(tanimli: boolean, p: YaziciProfili | null, kasa?: KasaYaziciAyari): string {
  if (!tanimli || !p) return t('RuloTasarim.Yazici.Tanimsiz')
  const baglanti = baglantiAdi(p, kasa)
  if (p.genislikNokta > 0) {
    const noktaMm = p.dpi === 203 ? 8 : p.dpi / 25.4
    return t('EtiketTasarim.Yazici.BuCihaz', baglanti, dilAdi(p.dil), p.dpi, MM.format(p.genislikNokta / noktaMm))
  }
  return t('EtiketTasarim.Yazici.BuCihazOtomatik', baglanti, dilAdi(p.dil), p.dpi)
}

/** Yazıcı bilgisini yerel ayardan bir kez okur. */
export function useFisYazicisi(): FisYazicisiBilgisi {
  const [b, setB] = useState<FisYazicisiBilgisi>({ tanimli: false, profil: null, metin: cihazMetni(false, null) })
  useEffect(() => {
    let iptal = false
    void (async () => {
      try {
        const a = depodanAyarKaynagi(window.hizlipos.depo)
        const [p, k] = await Promise.all([a.profil(), a.kasa()])
        const tanimli = p.dil === 'WindowsCizimi' || profilHedefi(p, k) !== null
        if (!iptal) setB({ tanimli, profil: p, metin: cihazMetni(tanimli, p, k) })
      } catch {
        // Ayar okunamadı: yazıcı tanımsız sayılır (test bas sistem yazdırmasına gider).
      }
    })()
    return () => {
      iptal = true
    }
  }, [])
  return b
}

export type SayfaSecimi = 'A4' | 'A5' | RuloSayfasi

export interface RuloBelgeKipiOzellikleri {
  m: SatirTasarimcisi
  is: ArkaOfisIsi
  saltOkunur: boolean
  /** Salt okunurda editörün ortasındaki gerekçe. */
  gerekce: string | null
  /** Salt okunurda Sayfa Boyutu kutusunun değeri (düzenin kendi sayfası). */
  saltOkunurSayfa: RuloSayfasi | null
  /** Test baskısının başlığı (belge adı). */
  baslik: string
  /** A4/A5 seçildi: karar pencerenin. */
  sayfaIstendi: (s: 'A4' | 'A5') => void
}

export function RuloBelgeKipi({ m, is, saltOkunur, gerekce, saltOkunurSayfa, baslik, sayfaIstendi }: RuloBelgeKipiOzellikleri) {
  useTasarimci(m)
  const yazici = useFisYazicisi()
  const sablon = m.sablon
  const mevcut: RuloSayfasi | null = sablon ? (sablon.genislikMm === 58 ? 'rulo58' : 'rulo80') : saltOkunurSayfa
  const sayfalar: Secenek<SayfaSecimi>[] = [...EVRAK_SAYFA_SECENEKLERI, ...RULO_SAYFALARI.map((s) => ({ deger: s, metin: ruloSayfaMetni(s) }))]

  const sayfaSec = (s: SayfaSecimi) => {
    if (saltOkunur) return
    if (s === 'rulo58' || s === 'rulo80') {
      if (sablon && s !== mevcut) m.genislikAyarla(s === 'rulo58' ? 58 : 80)
      return
    }
    sayfaIstendi(s)
  }

  const onizlemeDpi = () => {
    const p = yazici.profil
    return yazici.tanimli && p && rasterMi(p) && DPILER.includes(p.dpi) ? { dpi: p.dpi, ornek: false } : { dpi: VARSAYILAN_DPI, ornek: true }
  }

  const testBas = async () => {
    if (saltOkunur) return is.bantGoster(YENI_SURUM_MESAJI, 'uyari')
    if (!m.sablon) return
    const hatalar = m.hatalar()
    if (hatalar.length > 0) return is.bantGoster(t('RuloTasarim.Basilamaz', hatalar.join(' ')), 'hata')
    await is.calistir(async () => {
      const a = await yazdirma().ruloCiktisiBas(m.onizleme(), baslik)
      if (a.sistemHatasi && !a.sistemBasarili) return is.bantGoster(t('FisTasarim.YazdirilamadiOnek', a.sistemHatasi), 'hata')
      if (a.eslemeYok) {
        if (a.sistemBasarili) is.bantGoster(t('RuloTasarim.SistemAcildi'), 'bilgi')
        return
      }
      if (a.sistemeGecildi) return
      const s = a.son
      if (baskiBasarili(s)) return is.bantGoster(t('RuloTasarim.TestGonderildi', s.yaziciAdi), 'basari')
      is.bantGoster(s.mesaj, s.tur === 'durumEngeli' ? 'uyari' : 'hata')
    })
  }

  const yaziciBolumu = (
    <Kutucuk style={{ marginBottom: 8 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ fontSize: 10, fontWeight: 700, opacity: 0.7 }}>{buyuk(t('Yazici.FisBaslik'))}</div>
        <div data-cihaz-metni style={{ fontSize: 12 }}>
          {yazici.metin}
        </div>
      </div>
    </Kutucuk>
  )

  return (
    <div data-rulo-kipi style={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', minHeight: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8, gap: 6 }}>
        <div style={{ fontSize: 12, opacity: 0.75 }}>{t('EvrakTasarim.Oz.SayfaBoyutu')}</div>
        <Secim deger={mevcut} secenekler={sayfalar} genislik={170} disabled={saltOkunur} aria-label={t('EvrakTasarim.Oz.SayfaBoyutu')} degisti={sayfaSec} />
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
          <Dugme simge="PrinterOutline" metin={t('RuloTasarim.TestBas')} disabled={saltOkunur || !sablon} tik={() => void testBas()} />
        </div>
      </div>
      <SatirEditoru
        m={m}
        bildir={(mesaj, onem) => is.bantGoster(mesaj, onem)}
        ustAlan={yaziciBolumu}
        bosMetin={gerekce ?? t('RuloTasarim.SablonYok')}
        saltOkunur={saltOkunur}
        onizlemeDpi={onizlemeDpi}
      />
    </div>
  )
}
