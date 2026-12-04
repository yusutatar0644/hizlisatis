// ÇEKMECE: soldan kayan 300 px açık panel (HizliPOS'un kendi tasarımı, Y10). Yukarıdan aşağı:
// başlık (logo · ad · alt başlık · yuvarlak kapat), iki grup sekmesi (İşlemler · Ayarlar),
// Satış Ekranı satırı, seçili grubun öğeleri (renkli simge kutulu satırlar, alt menü akordeonu),
// kullanıcı kartı ve üstünde açılan kullanıcı menüsü (Profilim · Şifre Değiştir · Hakkında ·
// görünüm seçici · Oturumu Kapat · Programı Kapat), en altta sürüm ve sunucu satırı.
//
// Renkler pencerelerin tema belirteçleridir (`--tb-*`): gündüzde açık, gecede koyu görünür.
// Öğeler komut defterinden (CEKMECE) gelir ve `ogeGorunur` ile oturumun rolü/modülleriyle
// süzülür (G67); tıklama komut çalıştırıcıdan geçer (Y5). Raporlar grubu yoktur; tek rapor
// İşlemler'de Bankalar'ın altındadır. Kullanıcı menüsünde Vardiya yoktur (Y10).
import { Simge, useDegrade, YuvarlakKapatDugmesi, type Gorunum } from '@/bilesen'
import { CEKMECE, ogeGorunur, type CekmeceOgesi } from '@/kabuk/komutlar'
import { komutCalistir, komutEtkinMi, useKomutDurumu } from '@/kabuk/komut-calistirici'
import { useOturum } from '@/kabuk/oturum/baglam'
import { t, type MetinAnahtari } from '@/metin'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { gorunurlukDurumu } from './gorunurluk'

export interface CekmeceOzellikleri {
  acik: boolean
  kapat: () => void
  surum: string
  gorunum: Gorunum
  gorunumSec: (g: Gorunum) => void
}

const GENISLIK = 300

function BolumBasligi({ metin }: { metin: string }) {
  return <div className="cekmece-bolum">{metin}</div>
}

function Satir({
  baslik,
  simge,
  kucuk,
  etkin,
  tehlike,
  sag,
  disabled,
  onClick,
  kimlik,
}: {
  baslik: string
  simge: string
  kucuk?: boolean
  etkin?: boolean
  tehlike?: boolean
  sag?: ReactNode
  disabled?: boolean
  onClick: () => void
  kimlik?: string
}) {
  return (
    <button
      type="button"
      className="cekmece-satir"
      data-kucuk={kucuk ? '' : undefined}
      data-etkin={etkin ? 'true' : undefined}
      data-tehlike={tehlike ? 'true' : undefined}
      data-cekmece-oge={kimlik}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="cekmece-satir-simge">
        <Simge ad={simge} boyut={kucuk ? 16 : 18} />
      </span>
      <span className="cekmece-satir-metin">{baslik}</span>
      {sag ?? <span />}
    </button>
  )
}

const GORUNUMLER: readonly { g: Gorunum; metin: MetinAnahtari; simge: string }[] = [
  { g: 'gunduz', metin: 'Cekmece.Gunduz', simge: 'WhiteBalanceSunny' },
  { g: 'gece', metin: 'Cekmece.Gece', simge: 'WeatherNight' },
  { g: 'sistem', metin: 'Cekmece.Sistem', simge: 'Monitor' },
]

export function Cekmece({ acik, kapat, surum, gorunum, gorunumSec }: CekmeceOzellikleri) {
  const oturum = useOturum()
  useKomutDurumu()
  const logo = useDegrade<HTMLDivElement>('mavi')
  const avatar = useDegrade<HTMLDivElement>('mavi')
  const [seciliGrup, setSeciliGrup] = useState(0)
  const [acikAltMenu, setAcikAltMenu] = useState<string | null>(null)
  const [kullaniciMenusu, setKullaniciMenusu] = useState(false)
  const d = useMemo(() => gorunurlukDurumu(oturum), [oturum])
  const gorunur = (o: CekmeceOgesi) => ogeGorunur(o, d)

  // Kapanınca kullanıcı menüsü de kapanır.
  useEffect(() => {
    if (!acik) setKullaniciMenusu(false)
  }, [acik])

  // Esc önce kullanıcı menüsünü, sonra çekmeceyi kapatır; olay çekmecede tüketilir.
  useEffect(() => {
    if (!acik) return
    const f = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      if (kullaniciMenusu) setKullaniciMenusu(false)
      else kapat()
    }
    window.addEventListener('keydown', f, true)
    return () => window.removeEventListener('keydown', f, true)
  }, [acik, kapat, kullaniciMenusu])

  const calistir = (komut: string | undefined) => {
    kapat()
    if (komut) void komutCalistir(komut)
  }

  const grup = CEKMECE[Math.min(seciliGrup, CEKMECE.length - 1)]!
  const ad = oturum.kullanici.adSoyad.trim() || oturum.kullanici.kullaniciAdi
  const basHarf = ad.length > 0 ? ad.slice(0, 1).toLocaleUpperCase('tr-TR') : '?'
  const rol = oturum.kullanici.rolTipi === 1 || oturum.kullanici.rolTipi === 2 ? t('Cekmece.Yonetici') : t('Cekmece.Kasiyer')
  const sunucu = oturum.origin.replace(/^https?:\/\//, '')

  const menuOgesi = (metin: MetinAnahtari, simge: string, komut: string, tehlike = false) => (
    <Satir baslik={t(metin)} simge={simge} kucuk tehlike={tehlike} kimlik={komut} onClick={() => calistir(komut)} />
  )

  return (
    <div data-cekmece={acik ? 'acik' : 'kapali'} style={{ position: 'absolute', inset: 0, zIndex: 40, pointerEvents: acik ? 'auto' : 'none' }}>
      <div onClick={kapat} style={{ position: 'absolute', inset: 0, background: 'var(--color-kasa-karartma)', opacity: acik ? 1 : 0, transition: 'opacity 0.2s' }} />
      <div
        role="navigation"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: GENISLIK,
          background: 'var(--tb-surface)',
          color: 'var(--tb-text-primary)',
          borderRadius: '0 18px 18px 0',
          boxShadow: 'var(--tb-shadow-panel)',
          transform: acik ? 'translateX(0px)' : `translateX(-${GENISLIK + 40}px)`,
          transition: 'transform 0.3s cubic-bezier(0.33, 1, 0.68, 1)',
          display: 'grid',
          gridTemplateRows: 'auto auto minmax(0, 1fr) auto',
          overflow: 'hidden',
        }}
      >
        {/* Başlık */}
        <div style={{ padding: '20px 16px 16px 20px', display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto', columnGap: 12, alignItems: 'center' }}>
          <div ref={logo} style={{ width: 44, height: 44, borderRadius: 14, display: 'grid', placeItems: 'center', color: '#ffffff', boxShadow: 'var(--tb-shadow-raised)' }}>
            <Simge ad="LightningBolt" boyut={22} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 17, fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t('Uygulama.Ad')}</div>
            <div style={{ fontSize: 12, color: 'var(--tb-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t('Cekmece.AltBaslik')}</div>
          </div>
          <YuvarlakKapatDugmesi etiket={t('Bant.Menu')} kapat={kapat} />
        </div>

        {/* Grup sekmeleri */}
        <div className="cekmece-sekmeler" role="tablist" style={{ gridTemplateColumns: `repeat(${CEKMECE.length}, minmax(0, 1fr))` }}>
          {CEKMECE.map((g, i) => (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={i === seciliGrup}
              className="cekmece-sekme"
              data-etkin={i === seciliGrup ? 'true' : undefined}
              data-cekmece-grup={g.id}
              onClick={() => {
                setSeciliGrup(i)
                setAcikAltMenu(null)
                setKullaniciMenusu(false)
              }}
            >
              <Simge ad={g.simge} boyut={18} />
              <span>{t(g.metin)}</span>
            </button>
          ))}
        </div>

        {/* Satış Ekranı ve grup öğeleri */}
        <div data-cekmece-grubu={grup.id} style={{ minHeight: 0, overflowY: 'auto', padding: '4px 12px 12px' }}>
          <Satir baslik={t('Cekmece.SatisEkrani')} simge="CartOutline" etkin onClick={kapat} />
          <BolumBasligi metin={t(grup.bolum)} />
          {grup.ogeler.filter(gorunur).map((oge) => {
            const cocuklar = (oge.cocuklar ?? []).filter(gorunur)
            if (oge.cocuklar) {
              if (cocuklar.length === 0) return null
              const altAcik = acikAltMenu === oge.id
              return (
                <div key={oge.id}>
                  <Satir
                    baslik={t(oge.metin)}
                    simge={oge.simge}
                    kimlik={oge.id}
                    onClick={() => setAcikAltMenu(altAcik ? null : oge.id)}
                    sag={<Simge ad="ChevronRight" boyut={18} style={{ color: 'var(--tb-text-secondary)', transition: 'transform 0.15s', transform: `rotate(${altAcik ? 90 : 0}deg)` }} />}
                  />
                  {altAcik && (
                    <div className="cekmece-alt-menu">
                      {cocuklar.map((c) => (
                        <Satir key={c.id} baslik={t(c.metin)} simge={c.simge} kucuk kimlik={c.id} disabled={!!c.komut && !komutEtkinMi(c.komut)} onClick={() => calistir(c.komut)} />
                      ))}
                    </div>
                  )}
                </div>
              )
            }
            return <Satir key={oge.id} baslik={t(oge.metin)} simge={oge.simge} kimlik={oge.id} disabled={!!oge.komut && !komutEtkinMi(oge.komut)} onClick={() => calistir(oge.komut)} />
          })}
        </div>

        {/* Kullanıcı kartı, menüsü ve sürüm */}
        <div style={{ position: 'relative', padding: '12px 12px 10px', borderTop: '1px solid var(--tb-divider)' }}>
          {kullaniciMenusu && (
            <div role="menu" data-kullanici-menusu="" className="cekmece-kullanici-menusu">
              {menuOgesi('Cekmece.Profilim', 'AccountOutline', 'hesap.profil')}
              {menuOgesi('Cekmece.SifreDegistir', 'LockOutline', 'hesap.sifre')}
              {menuOgesi('Cekmece.Hakkinda', 'InformationOutline', 'hesap.hakkinda')}
              <div className="cekmece-ayrac" />
              <div className="cekmece-bolum" style={{ margin: '4px 10px 6px' }}>
                {t('Cekmece.Gorunum')}
              </div>
              <div className="cekmece-sekmeler" style={{ margin: '0 4px', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                {GORUNUMLER.map((x) => (
                  <button key={x.g} type="button" className="cekmece-sekme" data-dikey="" data-etkin={gorunum === x.g ? 'true' : undefined} data-gorunum={x.g} onClick={() => gorunumSec(x.g)}>
                    <Simge ad={x.simge} boyut={16} />
                    <span>{t(x.metin)}</span>
                  </button>
                ))}
              </div>
              <div className="cekmece-ayrac" />
              {menuOgesi('Cekmece.Cikis', 'Logout', 'cikis', true)}
              {menuOgesi('Cekmece.ProgramiKapat', 'Power', 'programiKapat', true)}
            </div>
          )}
          <button type="button" className="cekmece-kullanici" data-kullanici-dugmesi="" data-etkin={kullaniciMenusu ? 'true' : undefined} aria-expanded={kullaniciMenusu} onClick={() => setKullaniciMenusu((a) => !a)}>
            <div ref={avatar} style={{ width: 40, height: 40, borderRadius: '50%', display: 'grid', placeItems: 'center', fontSize: 15, fontWeight: 700, color: '#ffffff' }}>
              {basHarf}
            </div>
            <span style={{ minWidth: 0, textAlign: 'left' }}>
              <span style={{ display: 'block', fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ad}</span>
              <span style={{ display: 'block', fontSize: 12, color: 'var(--tb-text-secondary)' }}>{rol}</span>
            </span>
            <Simge ad="ChevronRight" boyut={18} style={{ color: 'var(--tb-text-secondary)', transition: 'transform 0.15s', transform: `rotate(${kullaniciMenusu ? 90 : -90}deg)` }} />
          </button>
          <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 11, color: 'var(--tb-text-secondary)', minWidth: 0 }}>
            <span style={{ flex: 'none' }}>{t('Uygulama.Ad') + ' · v' + surum}</span>
            <span style={{ flex: 'none' }}>·</span>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sunucu}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
