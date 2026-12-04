// GİRİŞ EKRANI: HizliPOS'un kendi tasarımı (Hızlı Satış'ın marka panelli girişi alınmaz).
// Gece mavisi zeminde ortada tek kart: sunucu çipi · Hoş geldiniz · Kullanıcı Adı [Hatırla] ·
// Şifre (göster/gizle, Şifremi unuttum) · [Şifreyi kaydet] · Giriş Yap · bilgi notu. Üstte
// program adı ve saat.
//
// Firma adresi tanım dosyasından (`.env`, `sunucu=`) okunur ve açılışta firma kimliği işlemiyle
// doğrulanır (Y2, G44); program içinde adres girilmez. Adres tanımsız ya da doğrulanamamışsa kart
// nedeni ve dosya yolunu gösterir, giriş açılmaz; "Yeniden dene" dosyayı yeniden okur.
//
// Sıra (G70): parola → giriş kodu → zorunlu şifre değişimi → e-posta adımı → ana pencere.
// "Şifreyi kaydet" işaretliyse doğrulanan şifre ana süreçte, işletim sisteminin anahtar deposuyla
// şifreli saklanır (Y1); şifre ekrana geri inmez. Kayıt varken şifre kutusu boş bırakılır, ana
// süreç kayıtlı şifreyi kendisi koyar. Ağ hatası "sunucuya ulaşılamıyor" uyarısıdır, sunucunun
// reddi kendi nedeniyle ayrı görünür.
import { MesgulKatmani, Simge } from '@/bilesen'
import { EPOSTA_NEDEN, epostaNedenMesaji, type IkinciAdim } from '@/govde/oturum/eposta'
import type { EpostaPencereSonucu, GirisYaniti } from '@/govde/oturum/giris-akisi'
import { hataSinifi, sunucuMesaji } from '@/govde/oturum/hata-sinifi'
import { HATIRLA_ANAHTARLARI, hatirlaKayitlari, hatirlanabilirMi, hatirlananiOku } from '@/govde/oturum/hatirla'
import type { BantDurumu } from '@/kabuk/arka-ofis/ortak/MesajBandi'
import { hataYakala } from '@/kabuk/hata/hata-yakalayici'
import SifreDegistirPenceresi from '@/kabuk/hesap/SifreDegistirPenceresi'
import { kapanisNedeniniAl, oturumAcildi } from '@/kabuk/oturum/oturum-asamasi'
import { t } from '@/metin'
import type { SunucuDurumu } from '@/kopru-tipi'
import { girisYap, oturumGetir } from '@/tel/api/oturum/oturum'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { EpostaDogrulamaPenceresi } from './EpostaDogrulamaPenceresi'
import { GirisKoduPenceresi } from './GirisKoduPenceresi'
import { useSurum } from './surum-kanca'
import './giris.css'

/** Giriş ekranının üstünde açılan tek alt pencere; sonuç sözle döner. */
function useAltPencere() {
  const [pencere, setPencere] = useState<ReactNode>(null)
  const ac = useCallback(<T,>(ciz: (bitir: (sonuc: T) => void) => ReactNode): Promise<T> => {
    return new Promise<T>((coz) => {
      let bitti = false
      const bitir = (sonuc: T) => {
        if (bitti) return
        bitti = true
        setPencere(null)
        coz(sonuc)
      }
      setPencere(ciz(bitir))
    })
  }, [])
  return { pencere, ac }
}

/** Sunucu oturumunu kapatır ve belirteci unutur (en iyi çaba). */
async function oturumuBirak(): Promise<void> {
  try {
    await window.hizlipos.oturum.kapat()
  } catch {
    /* ana süreç belirteci yine unutur */
  }
}

/**
 * Kayıtlı şifre varken şifre kutusunun gösterdiği yer tutucu değer: görünmez ayraç
 * karakterleri, kutuda nokta olarak görünür. Gerçek şifre değildir ve sunucuya gitmez;
 * kutuya yazılan ilk karakter onu siler.
 */
const KAYITLI_MASKE = '\u2063'.repeat(10)

/** Ana sürecin şifre kaydı durumu; köprü yoksa ya da hata verirse kayıt yok sayılır. */
async function sifreKaydiOku(kullanici: string): Promise<{ kullanilabilir: boolean; kayitli: boolean }> {
  try {
    return await window.hizlipos.oturum.sifreKaydi(kullanici)
  } catch {
    return { kullanilabilir: false, kayitli: false }
  }
}

/** Programın simgesi (kaynak/icon.png ile aynı çizim). */
function Logo({ boyut = 34 }: { boyut?: number }) {
  return (
    <svg width={boyut} height={boyut} viewBox="0 0 512 512" aria-hidden>
      <defs>
        <linearGradient id="hp-logo-z" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0f766e" />
          <stop offset="1" stopColor="#0f172a" />
        </linearGradient>
      </defs>
      <rect x="16" y="16" width="480" height="480" rx="104" fill="url(#hp-logo-z)" stroke="rgba(255,255,255,0.18)" strokeWidth="8" />
      <path d="M156 112h200v268l-25-18-25 18-25-18-25 18-25-18-25 18-25-18-25 18z" fill="#fff" />
      <rect x="190" y="160" width="132" height="18" rx="9" fill="#0f766e" />
      <rect x="190" y="204" width="96" height="18" rx="9" fill="#94a3b8" />
      <rect x="190" y="248" width="132" height="18" rx="9" fill="#94a3b8" />
    </svg>
  )
}

/** Sağ üstteki saat ve tarih (dakikada bir yenilenir). */
function Saat() {
  const [simdi, setSimdi] = useState(() => new Date())
  useEffect(() => {
    const z = setInterval(() => setSimdi(new Date()), 15_000)
    return () => clearInterval(z)
  }, [])
  return (
    <div className="hp-giris-saat" data-giris-saat="">
      <b>{simdi.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</b>
      <span>{simdi.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
    </div>
  )
}

function Mesaj({ bant, kapat }: { bant: BantDurumu; kapat: () => void }) {
  const simge = bant.onem === 'hata' ? 'AlertCircleOutline' : bant.onem === 'uyari' ? 'AlertOutline' : 'InformationOutline'
  return (
    <div className="hp-giris-mesaj" role="alert" data-giris-mesaj="" data-onem={bant.onem}>
      <Simge ad={simge} boyut={16} style={{ marginTop: 1 }} />
      <div style={{ overflowWrap: 'anywhere' }}>{bant.mesaj}</div>
      <button type="button" aria-label={t('tb.Common.Close')} onClick={kapat}>
        <Simge ad="Close" boyut={14} />
      </button>
    </div>
  )
}

/** Adres tanımsız ya da doğrulanamamışken kartın gösterdiği durum. */
function SunucuSorunu({ durum, mesgul, yenile }: { durum: Exclude<SunucuDurumu, { durum: 'dogrulandi' }>; mesgul: boolean; yenile: () => void }) {
  const tanimsiz = durum.durum === 'tanimsiz'
  return (
    <div className="hp-giris-durum" data-sunucu-sorunu={durum.durum}>
      <div className="hp-giris-durum-simge">
        <Simge ad={tanimsiz ? 'FileDocumentOutline' : 'ServerNetwork'} boyut={28} />
      </div>
      <h2>{tanimsiz ? t('Giris.Sunucu.Tanimsiz') : t('Giris.Sunucu.Hata')}</h2>
      <p>{durum.neden}</p>
      {tanimsiz && <p>{t('Giris.Sunucu.TanimsizAciklama')}</p>}
      <div className="hp-giris-yol">
        {durum.dosya ? (
          <>
            {t('Giris.Sunucu.Dosya')}
            <code>{durum.dosya}</code>
          </>
        ) : (
          <>
            {t('Giris.Sunucu.Aranan')}
            {(durum.durum === 'tanimsiz' ? durum.aranan : []).map((y) => (
              <code key={y}>{y}</code>
            ))}
          </>
        )}
      </div>
      <button type="button" className="hp-giris-dugme" data-tur="ikincil" style={{ marginTop: 18 }} disabled={mesgul} onClick={yenile}>
        <Simge ad="Refresh" boyut={18} />
        {t('Giris.Sunucu.YenidenDene')}
      </button>
    </div>
  )
}

export function GirisPenceresi() {
  const [sunucu, setSunucu] = useState<SunucuDurumu | null>(null)
  const [kullanici, setKullanici] = useState('')
  const [sifre, setSifre] = useState('')
  const [sifreGorunur, setSifreGorunur] = useState(false)
  const [hatirla, setHatirla] = useState(true)
  const [sifreKaydet, setSifreKaydet] = useState(false)
  const [kayit, setKayit] = useState({ kullanilabilir: false, kayitli: false })
  const [bant, setBant] = useState<BantDurumu | null>(null)
  const [mesgul, setMesgul] = useState(false)
  const kullaniciKutu = useRef<HTMLInputElement>(null)
  const sifreKutu = useRef<HTMLInputElement>(null)
  const alt = useAltPencere()
  const surum = useSurum()
  const origin = sunucu?.durum === 'dogrulandi' ? sunucu.origin : null

  /** Tanım dosyasındaki adresin durumu; `yeniden` dosyayı yeniden okutur. */
  const sunucuyuOku = useCallback(async (yeniden: boolean): Promise<SunucuDurumu> => {
    let d: SunucuDurumu
    try {
      d = yeniden ? await window.hizlipos.oturum.sunucuYenile() : await window.hizlipos.oturum.sunucu()
    } catch (e) {
      d = { durum: 'erisilemiyor', neden: e instanceof Error ? e.message : String(e), dosya: '' }
    }
    setSunucu(d)
    return d
  }, [])

  // Açılış: girişe dönüş nedeni, hatırlanan kullanıcı, tanım dosyasındaki adres.
  useEffect(() => {
    let iptal = false
    void (async () => {
      const neden = kapanisNedeniniAl()
      if (neden) setBant({ mesaj: neden, onem: 'uyari' })
      let kayitlar: Record<string, string | null> = {}
      try {
        const d = window.hizlipos.depo
        kayitlar = {
          [HATIRLA_ANAHTARLARI.hatirla]: await d.ayarOku(HATIRLA_ANAHTARLARI.hatirla),
          [HATIRLA_ANAHTARLARI.sonKullanici]: await d.ayarOku(HATIRLA_ANAHTARLARI.sonKullanici),
        }
      } catch {
        /* depo okunamazsa kutu boş başlar */
      }
      if (iptal) return
      const h = hatirlananiOku(kayitlar)
      setHatirla(h.hatirla)
      setKullanici(h.kullanici)
      const s = await sunucuyuOku(false)
      if (iptal || s.durum !== 'dogrulandi') return
      ;(h.kullanici ? sifreKutu : kullaniciKutu).current?.focus()
    })()
    return () => {
      iptal = true
    }
  }, [sunucuyuOku])

  // Kayıtlı şifre kullanıcı adına bağlıdır: ad değişince durum yeniden sorulur.
  useEffect(() => {
    if (!origin) return
    let iptal = false
    void sifreKaydiOku(kullanici).then((d) => {
      if (iptal) return
      setKayit(d)
      if (d.kayitli) setSifreKaydet(true)
      setSifre((s) => (d.kayitli ? (s === '' ? KAYITLI_MASKE : s) : s === KAYITLI_MASKE ? '' : s))
    })
    return () => {
      iptal = true
    }
  }, [origin, kullanici])

  const kayitliSifreVar = kayit.kayitli && sifre === KAYITLI_MASKE
  const sifreKaydiAcik = kayit.kullanilabilir && hatirlanabilirMi(kullanici)

  const yenile = async () => {
    setMesgul(true)
    setSunucu(null)
    setBant(null)
    try {
      const s = await sunucuyuOku(true)
      if (s.durum === 'dogrulandi') (kullanici ? sifreKutu : kullaniciKutu).current?.focus()
    } finally {
      setMesgul(false)
    }
  }

  /** "Girişte kod" adımı: doğrulandıysa oturumu açılmış yanıt. */
  const kodAdimi = (adim: IkinciAdim) =>
    alt.ac<{ sonuc: GirisYaniti | null; biletGecersiz: boolean }>((bitir) => (
      <GirisKoduPenceresi adim={adim} bitti={(sonuc, biletGecersiz) => bitir({ sonuc, biletGecersiz })} />
    ))

  /** Zorunlu şifre değişimi: true = şifre değişti. */
  const sifreAdimi = () =>
    alt.ac<boolean>((bitir) => <SifreDegistirPenceresi kapat={() => bitir(false)} secenek={{ zorunlu: true, sonuc: bitir }} />)

  /** E-posta adımı; doğrulamada karttaki adres kutuya hazır gelir. */
  const epostaAdimi = async (y: GirisYaniti): Promise<EpostaPencereSonucu> => {
    let kartEposta = ''
    if (y.epostaAdimi !== 'giris') {
      try {
        kartEposta = (await oturumGetir()).kullanici.eposta
      } catch {
        /* adres kutusu boş açılır; kullanıcı yazar */
      }
    }
    return alt.ac<EpostaPencereSonucu>((bitir) => (
      <EpostaDogrulamaPenceresi adim={y.epostaAdimi} kartEposta={kartEposta} maskeliEposta={y.maskeliEposta} bitti={(s) => bitir(s)} />
    ))
  }

  const giris = async () => {
    if (mesgul) return
    const ad = kullanici.trim()
    if (!origin) {
      setBant({ mesaj: t('Giris.Sunucu.HazirDegil'), onem: 'uyari' })
      return
    }
    const kayittan = kayitliSifreVar
    let maskeGeri = false
    if (!ad || (!sifre && !kayittan)) {
      setBant({ mesaj: t('Giris.Alanlar'), onem: 'uyari' })
      return
    }
    setMesgul(true)
    setBant(null)
    try {
      // Doğrulanan şifre kaydedilir ya da kutu kapalıysa kayıt silinir; kayıt varken şifre
      // boş gider, ana süreç kayıtlı şifreyi koyar (Y1).
      try {
        await window.hizlipos.oturum.sifreKaydet(sifreKaydet && sifreKaydiAcik)
      } catch {
        /* kayıt isteği gitmezse giriş yine sürer */
      }
      let y = await girisYap(ad, kayittan ? '' : sifre)
      setSifre('')
      if (y.ikinciAdim) {
        // Parola doğru, oturum açılmadı: kod doğrulanmadan ana pencereye geçilmez.
        setMesgul(false)
        const r = await kodAdimi(y.ikinciAdim)
        if (!r.sonuc) {
          if (r.biletGecersiz) setBant({ mesaj: epostaNedenMesaji(EPOSTA_NEDEN.GirisBiletiGecersiz)!, onem: 'uyari' })
          return
        }
        y = r.sonuc
      }
      if (y.sifreDegismeli) {
        // Borçlu oturumda yalnız şifre değişimi, çıkış ve Ben açıktır; vazgeçen girişte kalır.
        setMesgul(false)
        if (!(await sifreAdimi())) {
          await oturumuBirak()
          setBant({ mesaj: t('Giris.SifreDegismeli'), onem: 'uyari' })
          return
        }
      }
      let ertelendi = false
      if (y.epostaAdimi !== 'yok') {
        setMesgul(false)
        const s = await epostaAdimi(y)
        if (s === 'ertelendi') ertelendi = true
        else if (s !== 'dogrulandi') {
          await oturumuBirak()
          setBant({ mesaj: t('Eposta.GirisKapandi'), onem: 'uyari' })
          return
        }
      }
      // Yalnız kullanıcı adı hatırlanır (Y1); kutu kapalıysa ad silinir.
      try {
        for (const [a, d] of Object.entries(hatirlaKayitlari(ad, hatirla))) await window.hizlipos.depo.ayarYaz(a, d)
      } catch {
        /* hatırlama yazılamazsa giriş yine sürer */
      }
      const b = await window.hizlipos.oturum.bilgi()
      oturumAcildi({ origin: b.origin ?? origin, firmaUid: b.firmaUid ?? '' }, ertelendi)
    } catch (e) {
      // Reddedilen kayıtlı şifreyi ana süreç siler; kutu yeniden yazılmayı bekler.
      const sonDurum = kayittan ? await sifreKaydiOku(ad) : null
      const kayitSilindi = kayittan && !sonDurum!.kayitli
      if (sonDurum) setKayit(sonDurum)
      maskeGeri = kayittan && !kayitSilindi
      switch (hataSinifi(e)) {
        case 'ag':
          setBant({ mesaj: t('Giris.CevrimdisiYok'), onem: 'hata' })
          break
        case 'iptal':
          break
        case 'erisim':
        case 'sunucu':
          setBant({ mesaj: kayitSilindi ? t('Giris.KayitliSifreReddedildi') : sunucuMesaji(e), onem: 'hata' })
          if (kayitSilindi) sifreKutu.current?.focus()
          break
        default:
          hataYakala(e, 'GirisPenceresi')
          setBant({ mesaj: e instanceof Error ? e.message : String(e), onem: 'hata' })
      }
    } finally {
      setMesgul(false)
      setSifre(maskeGeri ? KAYITLI_MASKE : '')
    }
  }

  const cipDurumu = sunucu === null ? 'bekliyor' : sunucu.durum === 'dogrulandi' ? 'dogrulandi' : 'hata'
  const cipMetni =
    sunucu === null
      ? t('Giris.Sunucu.Baglaniyor')
      : origin
        ? new URL(origin).host
        : t(sunucu.durum === 'tanimsiz' ? 'Giris.Sunucu.Tanimsiz' : 'Giris.Sunucu.Hata')

  return (
    <div className="hp-giris" data-giris-penceresi="">
      <header className="hp-giris-ust">
        <div className="hp-giris-logo">
          <Logo />
          <span>{t('Uygulama.Ad')}</span>
        </div>
        <Saat />
      </header>

      <main className="hp-giris-orta">
        <div className="hp-giris-kart">
          <div className="hp-giris-cip" title={origin ?? undefined} data-sunucu-cipi={cipDurumu}>
            <span className="hp-giris-nokta" data-durum={cipDurumu} />
            <span data-sunucu-metni="">{cipMetni}</span>
          </div>

          {sunucu !== null && sunucu.durum !== 'dogrulandi' ? (
            <SunucuSorunu durum={sunucu} mesgul={mesgul} yenile={() => void yenile()} />
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void giris()
              }}
            >
              <div className="hp-giris-baslik">{t('Giris.HosGeldiniz')}</div>
              <div className="hp-giris-altbaslik">{t('Giris.AltBaslik')}</div>

              <div style={{ marginTop: 26 }}>
                <div className="hp-giris-etiket-satiri">
                  <label className="hp-giris-etiket" htmlFor="hp-giris-kullanici">
                    {t('Giris.Kullanici')}
                  </label>
                  <label className="hp-giris-hatirla" title={t('Giris.KullaniciHatirlaIpucu')}>
                    <input
                      type="checkbox"
                      checked={hatirla}
                      onChange={(e) => {
                        setHatirla(e.target.checked)
                        if (!e.target.checked) setSifreKaydet(false)
                      }}
                    />
                    {t('Giris.Hatirla')}
                  </label>
                </div>
                <div className="hp-giris-alan">
                  <Simge ad="AccountOutline" boyut={18} />
                  <input
                    ref={kullaniciKutu}
                    id="hp-giris-kullanici"
                    autoComplete="username"
                    placeholder={t('Giris.KullaniciIpucu')}
                    value={kullanici}
                    onChange={(e) => setKullanici(e.target.value)}
                    spellCheck={false}
                  />
                </div>
              </div>

              <div style={{ marginTop: 18 }}>
                <div className="hp-giris-etiket-satiri">
                  <label className="hp-giris-etiket" htmlFor="hp-giris-sifre">
                    {t('Giris.Sifre')}
                  </label>
                  <button type="button" className="hp-giris-baglanti" onClick={() => setBant({ mesaj: t('Giris.SifremiUnuttumBilgi'), onem: 'bilgi' })}>
                    {t('Giris.SifremiUnuttum')}
                  </button>
                </div>
                <div className="hp-giris-alan">
                  <Simge ad="LockOutline" boyut={18} />
                  <input
                    ref={sifreKutu}
                    id="hp-giris-sifre"
                    type={sifreGorunur && !kayitliSifreVar ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={sifre}
                    data-kayitli-maske={kayitliSifreVar ? '' : undefined}
                    onFocus={(e) => {
                      if (kayitliSifreVar) e.currentTarget.select()
                    }}
                    onChange={(e) => setSifre(e.target.value.replaceAll('\u2063', ''))}
                  />
                  {!kayitliSifreVar && (
                    <button
                      type="button"
                      className="hp-giris-goz"
                      aria-label={sifreGorunur ? t('Giris.SifreGizle') : t('Giris.SifreGoster')}
                      onClick={() => setSifreGorunur((g) => !g)}
                    >
                      <Simge ad={sifreGorunur ? 'EyeOffOutline' : 'EyeOutline'} boyut={18} />
                    </button>
                  )}
                </div>
              </div>

              <div className="hp-giris-sifre-kaydi">
                <label
                  className="hp-giris-hatirla"
                  data-kapali={sifreKaydiAcik ? undefined : ''}
                  title={kayit.kullanilabilir ? t('Giris.SifreKaydetIpucu') : t('Giris.SifreKaydiYok')}
                >
                  <input
                    type="checkbox"
                    data-sifre-kaydet=""
                    disabled={!sifreKaydiAcik}
                    checked={sifreKaydet && sifreKaydiAcik}
                    onChange={(e) => {
                      setSifreKaydet(e.target.checked)
                      if (e.target.checked) setHatirla(true)
                    }}
                  />
                  {t('Giris.SifreKaydet')}
                </label>
                {kayitliSifreVar && (
                  <span className="hp-giris-kayitli" data-kayitli-sifre="">
                    <Simge ad="ShieldCheckOutline" boyut={15} />
                    {t('Giris.KayitliSifre')}
                  </span>
                )}
              </div>

              {bant && <Mesaj bant={bant} kapat={() => setBant(null)} />}

              <div style={{ marginTop: 22 }}>
                <button type="submit" className="hp-giris-dugme" disabled={mesgul || !origin}>
                  <Simge ad="Login" boyut={18} />
                  {t('Giris.Dugme')}
                </button>
              </div>

              <div className="hp-giris-not">
                <Simge ad="InformationOutline" boyut={14} style={{ flex: 'none', marginTop: 1 }} />
                <span>{t('Giris.Bilgi')}</span>
              </div>
            </form>
          )}
          <MesgulKatmani gorunur={mesgul} ileti={t(sunucu === null ? 'Giris.Sunucu.Baglaniyor' : 'Giris.Bekleniyor')} />
        </div>
      </main>

      <footer className="hp-giris-alt">
        <span>{t('Giris.Slogan')}</span>
        {surum && <span>v{surum}</span>}
      </footer>
      {alt.pencere}
    </div>
  )
}
