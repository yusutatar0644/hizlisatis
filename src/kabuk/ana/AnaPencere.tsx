// ANA PENCERE (Hızlı Satış `AnaPencere`): tek pencere. Üst bant (72 px) → salt okuma bandı
// (kapatılamaz) → erişim kısıtı bandı (kapatılabilir) → satış alanı; çekmece üstte açılır.
// Komut çalıştırıcının ortamını (görünürlük, görünüm, müşteri ekranı, çıkış, programı kapat)
// burada verir, küresel klavyeyi dinler ve açık arka ofis penceresini çizer (Y5).
//
// Hızlı Satış'tan farklar: lisans yenileme bandı yoktur (cihaz belgesi/lisans kapsam dışı, Y10);
// bağlantı ve kuyruk hapları yoktur (Y1).
import { etkinGorunum, gorunumAyarla, seciliGorunum, type Gorunum } from '@/bilesen'
import { erisimBandiMetni, erisimUyarisiniPlanla } from '@/govde/yetki/erisim-uyarisi'
import { YEREL_ANAHTARLAR } from '@/govde/ayar/yerel-ayar'
import { MesajBandi } from '@/kabuk/arka-ofis/ortak/MesajBandi'
import { barkodaDon, klavyeDinle, ortamAyarla, pencereKapat, useAcikPencere } from '@/kabuk/komut-calistirici'
import { useOturum } from '@/kabuk/oturum/baglam'
import { useSurum } from '@/kabuk/giris/surum-kanca'
import { hataYakala } from '@/kabuk/hata/hata-yakalayici'
import { HataSiniri } from '@/kabuk/hata/HataSiniri'
import SatisEkrani from '@/kabuk/satis/SatisEkrani'
import { t } from '@/metin'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Cekmece } from './Cekmece'
import { gorunurlukDurumu } from './gorunurluk'
import { UstBant } from './UstBant'

/** Görünüm seçiminin depodaki karşılığı (Hızlı Satış `GorunumUygula`). */
function gorunumKaydi(g: Gorunum): string {
  return g === 'gunduz' ? 'aydinlik' : g === 'gece' ? 'karanlik' : ''
}

export function AnaPencere() {
  const oturum = useOturum()
  const surum = useSurum()
  const acikPencere = useAcikPencere()
  const [cekmece, setCekmece] = useState(false)
  const [gorunum, setGorunum] = useState<Gorunum>(() => seciliGorunum())
  const [erisimGorunur, setErisimGorunur] = useState(false)
  const [erisimKapatildi, setErisimKapatildi] = useState<number | null>(null)

  // Ortam her çizimde güncel oturumu okusun diye ref üzerinden verilir.
  const oturumRef = useRef(oturum)
  oturumRef.current = oturum

  const gorunumSec = useCallback((g: Gorunum) => {
    setGorunum(g)
    gorunumAyarla(g)
    void window.hizlipos.depo.ayarYaz(YEREL_ANAHTARLAR.gorunum, gorunumKaydi(g)).catch((e: unknown) => hataYakala(e, 'AnaPencere.gorunumSec'))
  }, [])

  useEffect(
    () =>
      ortamAyarla({
        gorunurluk: () => gorunurlukDurumu(oturumRef.current),
        gorunumDegistir: () => gorunumSec(etkinGorunum() === 'gece' ? 'gunduz' : 'gece'),
        musteriEkraniAc: async () => {
          await window.hizlipos.pencere.musteriEkraniAc()
        },
        cikis: () => oturumRef.current.cikis(),
        programiKapat: () => window.hizlipos.pencere.programiKapat(),
      }),
    [gorunumSec],
  )

  useEffect(() => klavyeDinle(window), [])

  // Pencere etkinleşince imleç barkoda döner (ODAK KURALI).
  useEffect(() => {
    const f = () => barkodaDon()
    window.addEventListener('focus', f)
    return () => window.removeEventListener('focus', f)
  }, [])

  // Erişim kısıtı uyarısı (G70): bitişe 10 dakika kala görünür; bitişte Ben yeniden sorulur.
  const bitis = oturum.hak.erisimBitisi
  const bitisMs = bitis?.getTime() ?? null
  useEffect(
    () => erisimUyarisiniPlanla(bitisMs == null ? null : new Date(bitisMs), { onGorunur: setErisimGorunur, tazele: () => void oturumRef.current.tazele() }),
    [bitisMs],
  )

  const cekmeceKapat = useCallback(() => {
    setCekmece((acik) => {
      if (acik) queueMicrotask(barkodaDon)
      return false
    })
  }, [])

  const hamburger = () => {
    void oturum.tazele()
    setCekmece(true)
  }

  const Bilesen = acikPencere?.Bilesen
  return (
    <div data-ana-pencere="" style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', background: 'var(--color-kasa-zemin)', overflow: 'hidden' }}>
      <UstBant surum={surum} hamburger={hamburger} />
      {oturum.hak.saltOkunur && <MesajBandi bant={{ onem: 'uyari', mesaj: t('Durum.SaltOkunur') }} />}
      {erisimGorunur && bitis && erisimKapatildi !== bitisMs && (
        <MesajBandi bant={{ onem: 'uyari', mesaj: erisimBandiMetni(bitis) }} kapat={() => setErisimKapatildi(bitisMs)} />
      )}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', position: 'relative' }}>
        <HataSiniri yer="SatisEkrani">
          <SatisEkrani />
        </HataSiniri>
      </div>
      <Cekmece acik={cekmece} kapat={cekmeceKapat} surum={surum} gorunum={gorunum} gorunumSec={gorunumSec} />
      {acikPencere && Bilesen && (
        <HataSiniri yer={acikPencere.id} sifirlaAnahtari={acikPencere.id} hataOldu={pencereKapat}>
          <Bilesen kapat={pencereKapat} secenek={acikPencere.secenek} />
        </HataSiniri>
      )}
    </div>
  )
}
