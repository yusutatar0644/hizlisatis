// Uygulama kökü (Hızlı Satış `App` + `Kabuk`): sorgu istemcisi, bildirim katmanları (mesaj kutusu,
// tost, baskı seçimi, onay kodu istemi), açılış işleri ve giriş ↔ ana pencere geçişi.
//
// Açılışta bir kez: küresel hata yakalayıcı (Y7), gövdenin platform kancaları (tuval, rulo resim,
// PDF resim çevirici), baskı seçimi sorusu, 401 kancası; yerel görünüm/palet uygulanır ve yerel
// dosyanın durumu denetlenir — bozuk ya da yazılamaz dosyada satış başlamaz (Y4), kalıcı uyarı
// gösterilir. Origin ya da firma değişince ve oturum düşünce önbellek temizlenir (G44).
import { MesajKutusuKatmani, TostKatmani, gorunumAyarla, mesajGoster, paletAyarla, VARSAYILAN_PALET } from '@/bilesen'
import { gorunumKipi, YEREL_ANAHTARLAR, yerelAyarOku } from '@/govde/ayar/yerel-ayar'
import { OnayKoduIstemiKatmani } from '@/kabuk/ayarlar/onay/onay-kodu-istemi'
import { BaskiSecimiKatmani, baskiSecimiBagla } from '@/kabuk/cihaz/BaskiSecimiKatmani'
import { t } from '@/metin'
import { apiYapilandir } from '@/tel/api/istemci'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { AnaPencere } from './ana/AnaPencere'
import { GirisPenceresi } from './giris/GirisPenceresi'
import { hataYakala, hataYakalayiciKur } from './hata/hata-yakalayici'
import { HataSiniri } from './hata/HataSiniri'
import { sayfaZincirleriniSifirla } from '@/tel/api/sayfalama'
import { onbellekTemizleyiciBagla, oturumKapandi, useAcikOturum } from './oturum/oturum-asamasi'
import { OturumSaglayici } from './oturum/OturumSaglayici'
import { dizaynPlatformunuKur } from './dizayn/ortak/platform'
import { kapanisIstegi } from './komut-calistirici'
import { platformCizimiKaydet } from './platform-cizim'

/** Sorgu istemcisi: odakta kendiliğinden yeniden sorma kapalı (oturum izleyicisi kendi sorar). */
export function sorguIstemcisiKur(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: false } } })
}

let acilisYapildi = false

/** Açılış işleri: modül düzeyinde bir kez (StrictMode çift çağrısı ikinci kez kurmaz). */
function acilisIsleri(qc: QueryClient): void {
  onbellekTemizleyiciBagla(() => {
    qc.clear()
    sayfaZincirleriniSifirla()
  })
  if (acilisYapildi) return
  acilisYapildi = true
  hataYakalayiciKur()
  platformCizimiKaydet()
  dizaynPlatformunuKur()
  baskiSecimiBagla()
  apiYapilandir({ onUnauthorized: () => oturumKapandi() })
  window.hizlipos.olayDinle((o) => {
    // Oturum düştü ya da adres değişti: yeniden giriş gerekir (G44); program kapanışını ana süreç yönetir.
    if (o.tur === 'oturum-dustu' || o.tur === 'adres-degisti') oturumKapandi()
    else if (o.tur === 'kapanis-istegi') void kapanisIstegi().catch((e: unknown) => hataYakala(e, 'Uygulama.kapanis'))
  })
}

/** Yerel görünüm ve palet (Yerel Ayarlar) açılışta uygulanır. */
async function yerelGorunumuUygula(): Promise<void> {
  const [g, p] = await Promise.all([window.hizlipos.depo.ayarOku(YEREL_ANAHTARLAR.gorunum), window.hizlipos.depo.ayarOku(YEREL_ANAHTARLAR.palet)])
  const a = yerelAyarOku({ [YEREL_ANAHTARLAR.gorunum]: g, [YEREL_ANAHTARLAR.palet]: p })
  gorunumAyarla(gorunumKipi(a.gorunum))
  paletAyarla(a.palet || VARSAYILAN_PALET)
}

export function Uygulama() {
  const [qc] = useState(sorguIstemcisiKur)
  const [depoBozuk, setDepoBozuk] = useState<string | null>(null)
  const acik = useAcikOturum()

  useEffect(() => {
    acilisIsleri(qc)
    return () => onbellekTemizleyiciBagla(null)
  }, [qc])

  useEffect(() => {
    void yerelGorunumuUygula().catch((e: unknown) => hataYakala(e, 'Uygulama.yerelGorunum'))
    void window.hizlipos.depo
      .durum()
      .then((d) => {
        if (d.saglam) return
        const mesaj = t('YerelDosya.Bozuk', `${d.neden}\n${d.yol}`)
        setDepoBozuk(mesaj)
        void mesajGoster({ mesaj, onem: 'hata' })
      })
      .catch((e: unknown) => hataYakala(e, 'Uygulama.depoDurumu'))
  }, [])

  return (
    <QueryClientProvider client={qc}>
      <div data-depo-bozuk={depoBozuk !== null ? 'true' : undefined} style={{ position: 'fixed', inset: 0 }}>
        {depoBozuk !== null ? (
          <div role="alert" style={{ height: '100%', display: 'grid', placeItems: 'center', padding: 32, background: 'var(--tb-bg)', color: 'var(--tb-text-primary)' }}>
            <div style={{ maxWidth: 560, whiteSpace: 'pre-wrap', fontSize: 'var(--tb-font-size-l)', overflowWrap: 'anywhere' }}>{depoBozuk}</div>
          </div>
        ) : acik ? (
          <OturumSaglayici key={acik.origin + '|' + acik.firmaUid} acik={acik}>
            <HataSiniri yer="AnaPencere" sifirlaAnahtari={acik.firmaUid}>
              <AnaPencere />
            </HataSiniri>
          </OturumSaglayici>
        ) : (
          <HataSiniri yer="GirisPenceresi">
            <GirisPenceresi />
          </HataSiniri>
        )}
      </div>
      <BaskiSecimiKatmani />
      <OnayKoduIstemiKatmani />
      <MesajKutusuKatmani />
      <TostKatmani />
    </QueryClientProvider>
  )
}
