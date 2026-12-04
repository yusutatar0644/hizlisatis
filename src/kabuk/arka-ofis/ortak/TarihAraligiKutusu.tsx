// TARİH ARALIĞI KUTUSU — Hızlı Satış `Kabuk/ArkaOfis/TarihAraligiKutusu.cs` karşılığı (görünüş ve
// işleyiş NES e-Dönüşüm portalının seçicisine göredir):
//
// - KUTU: takvim simgesi + "01.01.2026 – 31.12.2026" (boşsa soluk yer tutucu); aralık varken sağda × temizler.
// - SOL PANEL: iki ya da daha çok tarih alanı verilirse "TARİH ALANI" radyo kartları; her zaman "SEÇİM"
//   kipleri — Tarih Aralığı · Ay Seç. Etkin öğe kart gibi görünür.
// - TARİH ARALIĞI: yan yana iki ay, her biri kendi « (yıl) ‹ (ay) "Eyl 2026" › » gezintisiyle; Pzt–Paz
//   başlıkları; uçlar dolu yuvarlak, aradaki günler açık ton band; komşu ay günleri soluk ve bantsız; bugün
//   kalın ve altı çizili. İlk tık başlangıç, ikincisi bitiş; `maxGun` aşan ve takvim sınırı dışındaki gün pasif.
// - AY SEÇ: « yıl » gezintisi ve 12 ay; seçilen ay ayın ilk–son günüdür (en geç tarihe kırpılır).
// - ALT ŞERİT: Tarih Aralığı'nda elle yazılabilen başlangıç/bitiş kutuları (Enter = Onayla); durum metni,
//   İptal ve Onayla. Seçim Onayla'ya kadar geçicidir; İptal/Esc/dışarı tıklama değiştirmeden kapatır.
//
// Dokunmatik: gün hücresinin tamamı (40×38) basılır, gezinti ve alt şerit düğmeleri en az 34'lüktür.
// Kurallar gövdededir (`@/govde/arka-ofis/ortak/tarih-araligi`). Tarihler `YYYY-MM-DD` metnidir.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Acilir, SetDugme, Simge, type SimgeAdi } from '@/bilesen'
import { t, type MetinAnahtari } from '@/metin'
import {
  AYLAR_KISA,
  BICIM_HATASI,
  GUN_BASLIKLARI,
  acilisAylari,
  aralikHatasi,
  aralikMetni,
  ayAraligi,
  ayBasi,
  ayBasligi,
  ayEkle,
  ayIzgarasi,
  aySecilebilir,
  bicim,
  bugunYerel,
  elleTarih,
  gunDurumunuBul,
  gunOf,
  gunTikla as kuralGunTikla,
  seciliAy as kuralSeciliAy,
  yilOf,
  type AralikSecimi,
  type AralikSiniri,
  type Gun,
} from '@/govde/arka-ofis/ortak/tarih-araligi'
import './arka-ofis.css'

export interface TarihAraligi {
  baslangic: string | null
  bitis: string | null
}

/** Aralığın uygulanabileceği tarih alanı (iki ya da daha çoksa sol panelde "Tarih Alanı" seçimi). */
export interface TarihAlani {
  deger: string
  ad: string
  aciklama?: string
}

export interface TarihAraligiKutusuOzellikleri {
  deger: TarihAraligi
  /** Aralık onaylandı ya da temizlendi (Onayla, ×). */
  degisti: (a: TarihAraligi) => void
  tarihAlanlari?: readonly TarihAlani[]
  seciliAlan?: string
  /** Tarih alanı Onayla'da değişti; `degisti`'den önce çağrılır. */
  alanDegisti?: (alan: string) => void
  /** Kasa boyu: 48 yükseklik, 10 köşe, 15'lik yazı. Varsayılan 36. */
  buyuk?: boolean
  yerTutucu?: string
  /** En çok gün sayısı (iki uç dahil). */
  maxGun?: number
  minTarih?: string
  maxTarih?: string
  style?: CSSProperties
  'aria-label'?: string
}

const HUCRE_GENISLIGI = 40
const HUCRE_YUKSEKLIGI = 38
const DAIRE_BOYU = 34
const AY_GENISLIGI = 7 * HUCRE_GENISLIGI + 24

type SecimKipi = 'aralik' | 'ay'

export function TarihAraligiKutusu({
  deger,
  degisti,
  tarihAlanlari,
  seciliAlan,
  alanDegisti,
  buyuk,
  yerTutucu,
  maxGun,
  minTarih,
  maxTarih,
  style,
  'aria-label': etiket,
}: TarihAraligiKutusuOzellikleri) {
  const kutu = useRef<HTMLDivElement>(null)
  const [acik, setAcik] = useState(false)
  const [secim, setSecim] = useState<AralikSecimi>({ bas: null, bit: null })
  const [kip, setKip] = useState<SecimKipi>('aralik')
  const [solAy, setSolAy] = useState<Gun>(() => ayBasi(bugunYerel()))
  const [sagAy, setSagAy] = useState<Gun>(() => ayEkle(bugunYerel(), 1))
  const [yil, setYil] = useState(() => yilOf(bugunYerel()))
  const [geciciAlan, setGeciciAlan] = useState('')
  const [basMetni, setBasMetni] = useState('')
  const [bitMetni, setBitMetni] = useState('')
  // Onayla'da uygulanan alan (C# `SeciliAlan` özelliği): çağıran değeri vermezse son onaylanan tutulur.
  const [uygulanmisAlan, setUygulanmisAlan] = useState<string | undefined>(seciliAlan)
  useEffect(() => setUygulanmisAlan(seciliAlan), [seciliAlan])

  const sinir: AralikSiniri = { maxGun: maxGun ?? null, minTarih: minTarih ?? null, maxTarih: maxTarih ?? null }
  const alanSecimi = (tarihAlanlari?.length ?? 0) > 1
  const dolu = !!deger.baslangic && !!deger.bitis
  const bugun = bugunYerel()

  const metinleriYaz = (s: AralikSecimi) => {
    setBasMetni(bicim(s.bas))
    setBitMetni(bicim(s.bit))
  }

  /** Paneli açar: geçici seçim değerden, aylar açılış kuralından kurulur; kip Tarih Aralığı'dır. */
  const ac = () => {
    const s: AralikSecimi = { bas: deger.baslangic, bit: deger.bitis }
    const aylar = acilisAylari(s, bugun)
    setSecim(s)
    setSolAy(aylar.sol)
    setSagAy(aylar.sag)
    setYil(yilOf(deger.baslangic ?? bugun))
    setGeciciAlan(uygulanmisAlan ?? tarihAlanlari?.[0]?.deger ?? '')
    setKip('aralik')
    metinleriYaz(s)
    setAcik(true)
  }

  const gunTikla = (g: Gun) => {
    const s = kuralGunTikla(secim, g, sinir)
    setSecim(s)
    metinleriYaz(s)
  }

  /** Ay Seç (ay 1–12): ayın ilk–son günü, sınıra kırpılır; takvimler o aya gider. */
  const aySec = (ay: number) => {
    const a = ayAraligi(yil, ay, sinir)
    if (!a) return
    setSecim(a)
    metinleriYaz(a)
    const aylar = acilisAylari(a, bugun)
    setSolAy(aylar.sol)
    setSagAy(aylar.sag)
  }

  /** Alt kutuya yazılan tarih: geçerliyse seçime ve takvime yansır; geçersizse seçim değişmez, kutu kızarır. */
  const metinUygula = (bas: boolean, metin: string) => {
    if (bas) setBasMetni(metin)
    else setBitMetni(metin)
    const e = elleTarih(metin)
    if (!e.gecerli) return
    setSecim(s => (bas ? { ...s, bas: e.tarih } : { ...s, bit: e.tarih }))
    if (e.tarih) {
      const ay = ayBasi(e.tarih)
      if (bas) setSolAy(ay)
      else if (ay !== solAy) setSagAy(ay)
    }
  }

  const basGecersiz = !elleTarih(basMetni).gecerli
  const bitGecersiz = !elleTarih(bitMetni).gecerli
  const hata = kip === 'aralik' && (basGecersiz || bitGecersiz) ? BICIM_HATASI : aralikHatasi(secim, sinir)

  const onayla = () => {
    if (hata !== null) return
    if (alanSecimi && geciciAlan !== uygulanmisAlan) {
      setUygulanmisAlan(geciciAlan)
      alanDegisti?.(geciciAlan)
    }
    setAcik(false)
    degisti({ baslangic: secim.bas, bitis: secim.bit })
  }

  const iptal = () => setAcik(false)

  const temizle = () => {
    setAcik(false)
    degisti({ baslangic: null, bitis: null })
  }

  const ayKaydir = (sol: boolean, fark: number) => (sol ? setSolAy(a => ayEkle(a, fark)) : setSagAy(a => ayEkle(a, fark)))

  const ayPaneli = (sol: boolean) => {
    const ay = sol ? solAy : sagAy
    const tam = !!secim.bas && !!secim.bit
    return (
      <div data-ay-paneli={sol ? 'sol' : 'sag'} style={{ width: AY_GENISLIGI, padding: 12, boxSizing: 'border-box' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'auto auto 1fr auto auto', alignItems: 'center', marginBottom: 6 }}>
          {gezintiDugmesi('ChevronDoubleLeft', 'TarihAraligi.OncekiYil', () => ayKaydir(sol, -12))}
          {gezintiDugmesi('ChevronLeft', 'TarihAraligi.OncekiAy', () => ayKaydir(sol, -1))}
          <div data-ay-basligi style={{ textAlign: 'center', fontSize: 14, fontWeight: 600 }}>
            {ayBasligi(ay)}
          </div>
          {gezintiDugmesi('ChevronRight', 'TarihAraligi.SonrakiAy', () => ayKaydir(sol, 1))}
          {gezintiDugmesi('ChevronDoubleRight', 'TarihAraligi.SonrakiYil', () => ayKaydir(sol, 12))}
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(7, ${HUCRE_GENISLIGI}px)`,
            gridTemplateRows: `32px repeat(6, ${HUCRE_YUKSEKLIGI}px)`,
          }}
        >
          {GUN_BASLIKLARI.map(g => (
            <div
              key={g}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 500, color: 'var(--tb-text-secondary)' }}
            >
              {g}
            </div>
          ))}
          {ayIzgarasi(ay).map(gun => {
            const d = gunDurumunuBul(gun, ay, secim, sinir, bugun)
            const uc = d.bas || d.bit
            const tekGun = d.bas && d.bit
            const band = d.arada || (uc && !tekGun && tam)
            return (
              <button
                key={gun}
                type="button"
                data-gun={gun}
                aria-label={bicim(gun)}
                disabled={d.pasif}
                onClick={() => gunTikla(gun)}
                onPointerEnter={e => {
                  if (uc || d.pasif) return
                  const daire = e.currentTarget.querySelector<HTMLElement>('[data-daire]')
                  if (daire) daire.style.background = 'var(--tb-control-hover)'
                }}
                onPointerLeave={e => {
                  if (uc) return
                  const daire = e.currentTarget.querySelector<HTMLElement>('[data-daire]')
                  if (daire) daire.style.background = ''
                }}
                style={{
                  position: 'relative',
                  width: HUCRE_GENISLIGI,
                  height: HUCRE_YUKSEKLIGI,
                  padding: 0,
                  border: 0,
                  background: 'transparent',
                  cursor: d.pasif ? 'default' : 'pointer',
                }}
              >
                {band && (
                  <span
                    aria-hidden
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: d.arada || d.bit ? 0 : '50%',
                      right: d.arada || d.bas ? 0 : '50%',
                      background: 'var(--tb-surface-sunken)',
                    }}
                  />
                )}
                <span
                  data-daire
                  style={{
                    position: 'absolute',
                    left: (HUCRE_GENISLIGI - DAIRE_BOYU) / 2,
                    top: (HUCRE_YUKSEKLIGI - DAIRE_BOYU) / 2,
                    width: DAIRE_BOYU,
                    height: DAIRE_BOYU,
                    borderRadius: DAIRE_BOYU / 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: uc ? 'var(--tb-accent)' : undefined,
                    fontSize: 14,
                    fontWeight: uc || d.bugun ? 600 : 400,
                    textDecoration: d.bugun && !uc ? 'underline' : undefined,
                    opacity: d.pasif ? 0.35 : 1,
                    color: uc ? 'var(--tb-accent-text)' : d.disari ? 'var(--tb-text-disabled)' : 'var(--tb-text-primary)',
                  }}
                >
                  {gunOf(gun)}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  const seciliAy = kuralSeciliAy(secim, sinir)
  const ayKabi = (
    <div data-ay-kabi style={{ width: 2 * AY_GENISLIGI + 1, padding: 16, boxSizing: 'border-box', display: kip === 'ay' ? 'block' : 'none' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', alignItems: 'center', marginBottom: 12 }}>
        {gezintiDugmesi('ChevronDoubleLeft', 'TarihAraligi.OncekiYil', () => setYil(y => y - 1))}
        <div data-yil-basligi style={{ textAlign: 'center', fontSize: 14, fontWeight: 600 }}>
          {yil}
        </div>
        {gezintiDugmesi('ChevronDoubleRight', 'TarihAraligi.SonrakiYil', () => setYil(y => y + 1))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)' }}>
        {AYLAR_KISA.map((ad, i) => {
          const ay = i + 1
          const secili = seciliAy?.yil === yil && seciliAy.ay === ay
          return (
            <SetDugme
              key={ad}
              tur={secili ? 'vurgu' : 'varsayilan'}
              data-ay={ay}
              data-secili={secili ? 'true' : undefined}
              disabled={!aySecilebilir(yil, ay, sinir)}
              onClick={() => aySec(ay)}
              style={{ height: 44, margin: 5, fontSize: 14 }}
            >
              {ad}
            </SetDugme>
          )
        })}
      </div>
    </div>
  )

  const tarihGirisi = (anahtar: 'TarihAraligi.BaslangicTarihi' | 'TarihAraligi.BitisTarihi', bas: boolean) => {
    const gecersiz = bas ? basGecersiz : bitGecersiz
    return (
      <input
        data-tarih-girisi={bas ? 'bas' : 'bit'}
        data-gecersiz={gecersiz ? 'true' : undefined}
        aria-label={t(anahtar)}
        placeholder={t(anahtar)}
        value={bas ? basMetni : bitMetni}
        spellCheck={false}
        autoComplete="off"
        onChange={e => metinUygula(bas, e.target.value)}
        onKeyDown={e => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          e.stopPropagation()
          onayla()
        }}
        style={{
          width: 150,
          height: 40,
          boxSizing: 'border-box',
          fontSize: 14,
          padding: '0 8px',
          borderRadius: 'var(--tb-radius-m)',
          border: `1px solid ${gecersiz ? 'var(--tb-danger)' : 'var(--tb-control-border)'}`,
          background: 'var(--tb-input)',
          color: 'var(--tb-text-primary)',
          outline: 'none',
        }}
      />
    )
  }

  const durumGorunur = hata !== null && secim.bas !== null

  return (
    <div
      ref={kutu}
      aria-label={etiket}
      data-tarih-araligi=""
      style={{
        display: 'grid',
        gridTemplateColumns: '1fr auto',
        boxSizing: 'border-box',
        height: buyuk ? 48 : 36,
        minWidth: buyuk ? 280 : 240,
        borderRadius: buyuk ? 10 : 6,
        border: '1px solid var(--tb-control-border)',
        background: 'var(--tb-input)',
        ...style,
      }}
    >
      <button
        type="button"
        data-tarih-araligi-ac=""
        aria-label={etiket ?? yerTutucu ?? t('TarihAraligi.YerTutucu')}
        onClick={ac}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          minWidth: 0,
          padding: '0 8px 0 12px',
          border: 0,
          background: 'transparent',
          textAlign: 'left',
          cursor: 'pointer',
        }}
      >
        <Simge ad="CalendarMonthOutline" boyut={buyuk ? 20 : 16} style={{ color: 'var(--tb-text-secondary)', flex: 'none' }} />
        <span
          data-kutu-metni=""
          style={{
            fontSize: buyuk ? 15 : 14,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            color: dolu ? 'var(--tb-text-primary)' : 'var(--tb-text-secondary)',
          }}
        >
          {dolu ? aralikMetni(deger.baslangic!, deger.bitis!) : (yerTutucu ?? t('TarihAraligi.YerTutucu'))}
        </span>
      </button>
      {dolu && (
        <button
          type="button"
          data-tarih-araligi-temizle=""
          title={t('TarihAraligi.Temizle')}
          aria-label={t('TarihAraligi.Temizle')}
          onClick={temizle}
          style={{ display: 'flex', alignItems: 'center', padding: '0 10px', border: 0, background: 'transparent', cursor: 'pointer' }}
        >
          <Simge ad="Close" boyut={14} style={{ color: 'var(--tb-text-secondary)' }} />
        </button>
      )}
      <Acilir acik={acik} kapat={iptal} capa={kutu} yerlesim="altSol" ofset={4}>
        <div
          data-tarih-araligi-paneli=""
          style={{
            display: 'grid',
            gridTemplateColumns: 'auto auto',
            borderRadius: 8,
            border: '1px solid var(--tb-border)',
            overflow: 'hidden',
            boxShadow: '0 8px 24px 0 #00000026',
            background: 'var(--tb-popup)',
            color: 'var(--tb-text-primary)',
          }}
        >
          <div
            style={{
              width: 210,
              boxSizing: 'border-box',
              padding: 12,
              borderRight: '1px solid var(--tb-border)',
              background: 'var(--tb-surface-sunken)',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            {alanSecimi && (
              <>
                <BolumBasligi anahtar="TarihAraligi.TarihAlani" />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 8 }}>
                  {tarihAlanlari!.map(a => (
                    <AlanKarti key={a.deger} alan={a} secili={a.deger === geciciAlan} sec={() => setGeciciAlan(a.deger)} />
                  ))}
                </div>
              </>
            )}
            <BolumBasligi anahtar="TarihAraligi.Secim" />
            <KartDugmesi etkin={kip === 'aralik'} tik={() => setKip('aralik')} veri="aralik">
              <KipIcerigi simge="CalendarMonthOutline" anahtar="TarihAraligi.KipAralik" etkin={kip === 'aralik'} />
            </KartDugmesi>
            <KartDugmesi etkin={kip === 'ay'} tik={() => setKip('ay')} veri="ay">
              <KipIcerigi simge="ViewGridOutline" anahtar="TarihAraligi.KipAy" etkin={kip === 'ay'} />
            </KartDugmesi>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ flex: '1 1 auto' }}>
              <div data-takvimler="" style={{ display: kip === 'aralik' ? 'flex' : 'none' }}>
                {ayPaneli(true)}
                <div style={{ width: 1, background: 'var(--tb-border)' }} />
                {ayPaneli(false)}
              </div>
              {ayKabi}
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr auto',
                alignItems: 'center',
                padding: '10px 12px',
                borderTop: '1px solid var(--tb-border)',
              }}
            >
              <div style={{ display: kip === 'aralik' ? 'flex' : 'none', gap: 8 }}>
                {tarihGirisi('TarihAraligi.BaslangicTarihi', true)}
                {tarihGirisi('TarihAraligi.BitisTarihi', false)}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, gridColumn: 2 }}>
                {durumGorunur && (
                  <span data-durum-metni="" style={{ fontSize: 12, maxWidth: 220, color: 'var(--tb-text-secondary)' }}>
                    {hata}
                  </span>
                )}
                <SetDugme data-tarih-iptal="" onClick={iptal} style={{ minHeight: 40, padding: '0 16px', fontSize: 14 }}>
                  {t('TarihAraligi.Iptal')}
                </SetDugme>
                <SetDugme
                  tur="vurgu"
                  data-tarih-onayla=""
                  disabled={hata !== null}
                  onClick={onayla}
                  style={{ minHeight: 40, padding: '0 16px', fontSize: 14 }}
                >
                  {t('TarihAraligi.Onayla')}
                </SetDugme>
              </div>
            </div>
          </div>
        </div>
      </Acilir>
    </div>
  )
}

function gezintiDugmesi(simge: SimgeAdi, ipucu: MetinAnahtari, tik: () => void) {
  return (
    <SetDugme
      tur="sade"
      title={t(ipucu)}
      aria-label={t(ipucu)}
      onClick={tik}
      style={{ width: 34, height: 34, minWidth: 0, minHeight: 0, padding: 0, borderRadius: 6 }}
    >
      <Simge ad={simge} boyut={18} style={{ color: 'var(--tb-text-secondary)' }} />
    </SetDugme>
  )
}

/** Sol panel bölüm başlığı: aralıklı büyük harf ("TARİH ALANI", "SEÇİM"). */
function BolumBasligi({ anahtar }: { anahtar: MetinAnahtari }) {
  return (
    <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: 0.6, margin: '4px 0 2px 4px', color: 'var(--tb-text-secondary)' }}>
      {t(anahtar).toLocaleUpperCase('tr-TR')}
    </div>
  )
}

/** Sol paneldeki seçilebilir öğe: etkin olan kart gibi görünür (zemin + kenar + gölge). */
function KartDugmesi({ etkin, tik, children, veri, etiket }: { etkin: boolean; tik: () => void; children: ReactNode; veri: string; etiket?: string }) {
  return (
    <button
      type="button"
      className={etkin ? undefined : 'tb-menu-oge'}
      data-kart={veri}
      data-etkin={etkin ? 'true' : undefined}
      aria-label={etiket}
      onClick={tik}
      style={{
        display: 'block',
        width: '100%',
        boxSizing: 'border-box',
        textAlign: 'left',
        padding: '8px 10px',
        minHeight: 40,
        borderRadius: 8,
        border: `1px solid ${etkin ? 'var(--tb-border)' : 'transparent'}`,
        background: etkin ? 'var(--tb-popup)' : 'transparent',
        boxShadow: etkin ? '0 1px 3px 0 #0000001A' : undefined,
        color: 'var(--tb-text-primary)',
        cursor: 'pointer',
      }}
    >
      {children}
    </button>
  )
}

function KipIcerigi({ simge, anahtar, etkin }: { simge: SimgeAdi; anahtar: MetinAnahtari; etkin: boolean }) {
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <Simge ad={simge} boyut={16} style={{ color: 'var(--tb-text-secondary)' }} />
      <span style={{ fontSize: 14, fontWeight: etkin ? 600 : 400, opacity: etkin ? 1 : 0.8 }}>{t(anahtar)}</span>
    </span>
  )
}

function AlanKarti({ alan, secili, sec }: { alan: TarihAlani; secili: boolean; sec: () => void }) {
  return (
    <KartDugmesi etkin={secili} tik={sec} veri={`alan:${alan.deger}`} etiket={alan.ad}>
      <span style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 10 }}>
        <span
          aria-hidden
          style={{
            width: 16,
            height: 16,
            boxSizing: 'border-box',
            borderRadius: 8,
            marginTop: 2,
            border: `1.5px solid ${secili ? 'var(--tb-accent)' : 'var(--tb-border-strong)'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {secili && <span style={{ width: 8, height: 8, borderRadius: 4, background: 'var(--tb-accent)' }} />}
        </span>
        <span>
          <span style={{ display: 'block', fontSize: 14, fontWeight: secili ? 600 : 400, opacity: secili ? 1 : 0.8 }}>{alan.ad}</span>
          {alan.aciklama && <span style={{ display: 'block', fontSize: 12, color: 'var(--tb-text-secondary)' }}>{alan.aciklama}</span>}
        </span>
      </span>
    </KartDugmesi>
  )
}
