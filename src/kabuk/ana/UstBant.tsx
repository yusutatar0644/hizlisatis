// ÜST BANT: hamburger · program adı (tıklanınca Hakkında; sürüm ipucunda) · barkod yuvası (satış ekranı
// barkod kutusunu buraya çizer) · kullanıcı menüsü (Şifre Değiştir · Oturumu Kapat) · kapatma menüsü
// (Aşağı İndir · Programı Kapat). Bandın düğmeleri komut çalıştırıcıdan geçer (Y5). Sepet sekmeleri
// satış ekranının sağ yarısındadır.
//
// Hızlı Satış'tan farklar: bağlantı ve kuyruk hapları yoktur (çevrimdışı kip ve kuyruk yok, Y1);
// marka logosu yoktur (markasız, Y9).
import { Acilir, KasaDugme, Simge } from '@/bilesen'
import { komutCalistir } from '@/kabuk/komut-calistirici'
import { useOturum } from '@/kabuk/oturum/baglam'
import { t } from '@/metin'
import { useRef, useState, type ReactNode } from 'react'
import '@/kabuk/arka-ofis/ortak/arka-ofis.css'
import { ustBantYuvasiYaz } from './ust-bant-yuvasi'

export interface UstBantOzellikleri {
  surum: string
  hamburger: () => void
}

interface MenuOgesi {
  metin: string
  simge: string
  calistir: () => void
}

function BantMenusu({ capaIcerik, etiket, ogeler, veri, kenarli }: { capaIcerik: ReactNode; etiket: string; ogeler: readonly MenuOgesi[]; veri: string; kenarli?: boolean }) {
  const [acik, setAcik] = useState(false)
  const capa = useRef<HTMLButtonElement>(null)
  return (
    <>
      <KasaDugme
        ref={capa}
        kip={kenarli ? 'kenarli' : 'acikYuzey'}
        title={etiket}
        aria-label={etiket}
        aria-haspopup="menu"
        data-bant-menusu={veri}
        onClick={() => setAcik((a) => !a)}
        style={kenarli ? { height: 40, padding: '0 14px', borderRadius: 10, gap: 8 } : { width: 40, height: 40, borderRadius: 10 }}
      >
        {capaIcerik}
      </KasaDugme>
      <Acilir acik={acik} kapat={() => setAcik(false)} capa={capa} yerlesim="altSag" ofset={4}>
        <div
          role="menu"
          style={{
            background: 'var(--tb-popup)',
            border: '1px solid var(--tb-border)',
            borderRadius: 8,
            boxShadow: 'var(--tb-shadow-popup)',
            padding: '4px 0',
            minWidth: 180,
            fontSize: 'var(--tb-font-size-m)',
            color: 'var(--tb-text-primary)',
          }}
        >
          {ogeler.map((o) => (
            <button
              key={o.metin}
              type="button"
              role="menuitem"
              className="tb-menu-oge"
              onClick={() => {
                setAcik(false)
                o.calistir()
              }}
              style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '7px 12px', border: 0, background: 'transparent', color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
            >
              <Simge ad={o.simge} boyut={16} />
              <span>{o.metin}</span>
            </button>
          ))}
        </div>
      </Acilir>
    </>
  )
}

export function UstBant({ surum, hamburger }: UstBantOzellikleri) {
  const oturum = useOturum()
  const ad = oturum.kullanici.adSoyad || oturum.kullanici.kullaniciAdi
  const komut = (id: string) => () => void komutCalistir(id)
  return (
    <div
      data-ust-bant=""
      style={{
        height: 64,
        flex: 'none',
        boxSizing: 'border-box',
        padding: '0 14px',
        background: 'var(--color-kasa-kart)',
        borderBottom: '1px solid var(--color-kasa-kenar)',
        position: 'relative',
        zIndex: 1,
        display: 'grid',
        gridTemplateColumns: 'auto auto minmax(0, 1fr) auto auto',
        columnGap: 12,
        alignItems: 'center',
      }}
    >
      <KasaDugme kip="acikYuzey" title={t('Bant.Menu')} aria-label={t('Bant.Menu')} onClick={hamburger} style={{ width: 40, height: 40, borderRadius: 10 }}>
        <Simge ad="Menu" boyut={24} />
      </KasaDugme>
      <KasaDugme kip="acikYuzey" onClick={komut('hesap.hakkinda')} title={surum ? 'v' + surum : undefined} style={{ padding: '4px 8px', borderRadius: 8 }}>
        <span style={{ fontSize: 19, fontWeight: 800, letterSpacing: 0.2, color: 'var(--color-kasa-metin)' }}>{t('Uygulama.Ad')}</span>
      </KasaDugme>
      <div ref={ustBantYuvasiYaz} data-ust-bant-yuvasi="" style={{ minWidth: 0, margin: '0 12px' }} />
      <BantMenusu
        veri="kullanici"
        kenarli
        etiket={t('Ekran.Kullanici')}
        capaIcerik={
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Simge ad="AccountOutline" boyut={18} />
            <span style={{ fontSize: 14, fontWeight: 600, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ad}</span>
          </span>
        }
        ogeler={[
          { metin: t('Cmd.SifreDegistir'), simge: 'LockOutline', calistir: komut('hesap.sifre') },
          { metin: t('Bant.OturumuKapat'), simge: 'Logout', calistir: komut('cikis') },
        ]}
      />
      <BantMenusu
        veri="kapat"
        etiket={t('Bant.Cikis')}
        capaIcerik={<Simge ad="Power" boyut={22} />}
        ogeler={[
          // Tam ekranda pencere düğmeleri görünmez: program görev çubuğuna iner, sepet ve oturum kalır.
          { metin: t('Bant.AsagiIndir'), simge: 'WindowMinimize', calistir: () => void window.hizlipos.pencere.kucult() },
          { metin: t('Bant.ProgramiKapat'), simge: 'Power', calistir: komut('programiKapat') },
        ]}
      />
    </div>
  )
}
